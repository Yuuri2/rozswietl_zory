package hackathon.ksse.cmbtb.player;

import java.time.Clock;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import hackathon.ksse.cmbtb.common.ApiException;
import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.common.ErrorCode;
import hackathon.ksse.cmbtb.common.GameProperties;
import hackathon.ksse.cmbtb.common.IncomeSettler;
import hackathon.ksse.cmbtb.common.TokenHasher;
import hackathon.ksse.cmbtb.contract.CreatePlayerRequest;
import hackathon.ksse.cmbtb.contract.GuildRef;
import hackathon.ksse.cmbtb.contract.Me;
import hackathon.ksse.cmbtb.contract.PlayerCreated;
import hackathon.ksse.cmbtb.contract.PlayerRef;
import hackathon.ksse.cmbtb.hex.HexService;

@Service
public class PlayerService {

	private final JdbcClient jdbc;
	private final Clock clock;
	private final GameProperties game;
	private final IncomeSettler incomeSettler;
	private final HexService hexes;

	public PlayerService(JdbcClient jdbc, Clock clock, GameProperties game, IncomeSettler incomeSettler,
			HexService hexes) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.game = game;
		this.incomeSettler = incomeSettler;
		this.hexes = hexes;
	}

	@Transactional
	public PlayerCreated create(CreatePlayerRequest request) {
		String nick = NickPolicy.normalizeAndValidate(request.nick(), game.player());
		UUID id = UUID.randomUUID();
		String token = TokenHasher.newToken();

		int inserted = jdbc.sql("""
				insert into players (id, nick, token_hash, created_at)
				values (:id, :nick, :tokenHash, :createdAt)
				on conflict (lower(nick)) do nothing
				""")
				.param("id", id)
				.param("nick", nick)
				.param("tokenHash", TokenHasher.hash(token))
				.param("createdAt", Timestamp.from(clock.instant()))
				.update();
		if (inserted == 0) {
			throw ApiException.conflict(ErrorCode.NICK_TAKEN, "Nick jest już zajęty");
		}
		return new PlayerCreated(new PlayerRef(id, nick), token);
	}

	public Me getMe(CurrentPlayer player) {
		incomeSettler.settleAll();
		PlayerProfile profile = jdbc.sql("""
				select p.id, p.nick, p.balance, p.total,
				       g.id as guild_id, g.name as guild_name, g.color as guild_color
				from players p
				left join guilds g on g.id = p.guild_id
				where p.id = :id
				""")
				.param("id", player.id())
				.query((rs, row) -> {
					UUID guildId = rs.getObject("guild_id", UUID.class);
					GuildRef guild = guildId == null ? null
							: new GuildRef(guildId, rs.getString("guild_name"), rs.getString("guild_color"));
					return new PlayerProfile(
							rs.getObject("id", UUID.class),
							rs.getString("nick"),
							rs.getDouble("balance"),
							rs.getDouble("total"),
							guild);
				})
				.optional()
				.orElseThrow(ApiException::unauthorized);

		Map<String, Instant> collection = new LinkedHashMap<>();
		jdbc.sql("select zorek_id, first_at from zorek_collections where player_id = :playerId order by zorek_id")
				.param("playerId", player.id())
				.query((rs, row) -> Map.entry(rs.getString("zorek_id"), rs.getTimestamp("first_at").toInstant()))
				.list()
				.forEach(entry -> collection.put(entry.getKey(), entry.getValue()));

		Map<String, Instant> cooldowns = new LinkedHashMap<>();
		Instant now = clock.instant();
		var ownedHexes = hexes.myHexes(player.id(), now);
		Duration cooldown = Duration.ofHours(game.zorek().cooldownHours());
		jdbc.sql("select zorek_id, last_at from zorek_collections where player_id = :playerId order by zorek_id")
				.param("playerId", player.id())
				.query((rs, row) -> Map.entry(rs.getString("zorek_id"), rs.getTimestamp("last_at").toInstant()))
				.list()
				.forEach(entry -> {
					Instant nextAt = entry.getValue().plus(cooldown);
					if (nextAt.isAfter(now)) {
						cooldowns.put(entry.getKey(), nextAt);
					}
				});
		return new Me(profile.id(), profile.nick(), profile.balance(), profile.total(), profile.guild(),
				ownedHexes, collection, cooldowns);
	}

	private record PlayerProfile(UUID id, String nick, double balance, double total, GuildRef guild) {}
}
