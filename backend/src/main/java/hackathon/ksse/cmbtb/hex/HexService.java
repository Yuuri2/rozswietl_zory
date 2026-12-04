package hackathon.ksse.cmbtb.hex;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import hackathon.ksse.cmbtb.common.ApiException;
import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.common.ErrorCode;
import hackathon.ksse.cmbtb.common.GameProperties;
import hackathon.ksse.cmbtb.common.IncomeSettler;
import hackathon.ksse.cmbtb.common.PresenceService;
import hackathon.ksse.cmbtb.contract.AttackRequest;
import hackathon.ksse.cmbtb.contract.AttackResult;
import hackathon.ksse.cmbtb.contract.GuildRef;
import hackathon.ksse.cmbtb.contract.HexPath;
import hackathon.ksse.cmbtb.contract.OwnedHex;
import hackathon.ksse.cmbtb.contract.TerritoryHex;
import hackathon.ksse.cmbtb.contract.UpgradeRequest;
import hackathon.ksse.cmbtb.contract.UpgradeResult;
import hackathon.ksse.cmbtb.data.GameDataCatalog;

@Service
public class HexService {

	private final JdbcClient jdbc;
	private final Clock clock;
	private final GameProperties game;
	private final GameDataCatalog gameData;
	private final PresenceService presence;
	private final IncomeSettler incomeSettler;

	public HexService(JdbcClient jdbc, Clock clock, GameProperties game, GameDataCatalog gameData,
			PresenceService presence, IncomeSettler incomeSettler) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.game = game;
		this.gameData = gameData;
		this.presence = presence;
		this.incomeSettler = incomeSettler;
	}

	@Transactional
	public OwnedHex claim(CurrentPlayer player, String hex) {
		requireCityHex(hex);
		if (isZorekHex(hex)) {
			throw ApiException.conflict(ErrorCode.ZOREK_HEX, "Nie można przejąć heksu Żorka");
		}
		incomeSettler.settleAll();
		lockPlayer(player.id());
		Instant now = clock.instant();
		presence.requirePresent(player.id(), hex, now);
		if (countOwned(player.id()) >= game.hex().maxPerPlayer()) {
			throw ApiException.conflict(ErrorCode.LIMIT_REACHED, "Osiągnięto limit heksów");
		}

		int inserted = jdbc.sql("""
				insert into owned_hexes (hex, owner_id, claimed_at, path, level, damage, damage_until, shield_until, settled_at)
				values (:hex, :ownerId, :at, null, 0, 0, null, null, :at)
				on conflict (hex) do nothing
				""")
				.param("hex", hex)
				.param("ownerId", player.id())
				.param("at", Timestamp.from(now))
				.update();
		if (inserted == 0) {
			throw ApiException.conflict(ErrorCode.NOT_FREE, "Heks jest już zajęty");
		}
		return ownedHex(readHex(hex, false), now);
	}

	@Transactional
	public UpgradeResult upgrade(CurrentPlayer player, String hex, UpgradeRequest request) {
		requireCityHex(hex);
		incomeSettler.settleAll();
		lockPlayer(player.id());
		HexRow owned = readHex(hex, true);
		requireOwner(owned, player.id());

		if (owned.level() >= game.hex().maxLevel()) {
			throw ApiException.conflict(ErrorCode.MAX_LEVEL, "Osiągnięto maksymalny poziom");
		}
		if (owned.path() != null && !owned.path().equals(request.path().name())) {
			throw ApiException.conflict(ErrorCode.PATH_LOCKED, "Ścieżka ulepszeń jest już zablokowana");
		}
		int nextLevel = owned.level() + 1;
		double cost = game.hex().upgradeCostFactor() * (double) nextLevel * nextLevel;
		double balance = balance(player.id());
		if (balance < cost) {
			throw ApiException.conflict(ErrorCode.NOT_ENOUGH_POINTS, "Brak punktów na ulepszenie");
		}

		jdbc.sql("update players set balance = balance - :cost where id = :id")
				.param("cost", cost)
				.param("id", player.id())
				.update();
		jdbc.sql("update owned_hexes set path = :path, level = :level where hex = :hex")
				.param("path", request.path().name())
				.param("level", nextLevel)
				.param("hex", hex)
				.update();
		double newBalance = balance(player.id());
		return new UpgradeResult(ownedHex(readHex(hex, false), clock.instant()), newBalance);
	}

	@Transactional
	public AttackResult attack(CurrentPlayer player, String hex, AttackRequest request) {
		requireCityHex(hex);
		if (isZorekHex(hex)) {
			throw ApiException.conflict(ErrorCode.ZOREK_HEX, "Nie można zaatakować heksu Żorka");
		}
		incomeSettler.settleAll();
		lockPlayer(player.id());
		Instant now = clock.instant();
		presence.requirePresent(player.id(), hex, now);
		if (countOwned(player.id()) >= game.hex().maxPerPlayer()) {
			throw ApiException.conflict(ErrorCode.LIMIT_REACHED, "Osiągnięto limit heksów");
		}
		HexRow target = readHex(hex, true);
		if (target.shieldUntil() != null && target.shieldUntil().isAfter(now)) {
			throw ApiException.conflict(ErrorCode.SHIELDED, "Heks jest pod tarczą");
		}
		UUID attackerGuild = guildId(player.id());
		if (target.ownerId().equals(player.id())
				|| attackerGuild != null && attackerGuild.equals(target.ownerGuildId())) {
			throw ApiException.conflict(ErrorCode.SAME_GUILD, "Nie można atakować własnego heksu ani członka gildii");
		}

		int defense = defense(target.path(), target.level());
		int damage = effectiveDamage(target, now);
		double availableBalance = balance(player.id());
		if (request.points() > availableBalance) {
			throw ApiException.conflict(ErrorCode.NOT_ENOUGH_POINTS, "Brak punktów na atak");
		}

		boolean captured = request.points() + damage > defense;
		if (captured) {
			jdbc.sql("""
					update owned_hexes
					set owner_id = :ownerId, claimed_at = :now, path = null, level = 0,
					    damage = 0, damage_until = null, shield_until = :shieldUntil, settled_at = :now
					where hex = :hex
					""")
					.param("ownerId", player.id())
					.param("now", Timestamp.from(now))
					.param("shieldUntil", Timestamp.from(now.plus(Duration.ofMinutes(game.hex().shieldMinutes()))))
					.param("hex", hex)
					.update();
		} else {
			int updatedDamage = damage + request.points();
			jdbc.sql("""
					update owned_hexes set damage = :damage, damage_until = :damageUntil
					where hex = :hex
					""")
					.param("damage", updatedDamage)
					.param("damageUntil", Timestamp.from(now.plus(Duration.ofMinutes(game.hex().damageMinutes()))))
					.param("hex", hex)
					.update();
		}
		jdbc.sql("update players set balance = balance - :points where id = :id")
				.param("points", request.points())
				.param("id", player.id())
				.update();
		return new AttackResult(captured, captured ? 0 : damage + request.points(), defense, balance(player.id()));
	}

	@Transactional
	public void abandon(CurrentPlayer player, String hex) {
		requireCityHex(hex);
		incomeSettler.settleAll();
		lockPlayer(player.id());
		int deleted = jdbc.sql("delete from owned_hexes where hex = :hex and owner_id = :ownerId")
				.param("hex", hex)
				.param("ownerId", player.id())
				.update();
		if (deleted == 0) {
			throw ApiException.forbidden(ErrorCode.NOT_OWNER, "Gracz nie jest właścicielem heksu");
		}
	}

	public List<TerritoryHex> territory(CurrentPlayer player) {
		incomeSettler.settleAll();
		UUID currentGuild = guildId(player.id());
		Instant now = clock.instant();
		return jdbc.sql("""
				select h.hex, h.owner_id, h.claimed_at, h.path, h.level, h.damage, h.damage_until, h.shield_until,
				       h.settled_at,
				       p.nick as owner_nick, p.guild_id as owner_guild_id,
				       g.id as guild_id, g.name as guild_name, g.color as guild_color
				from owned_hexes h
				join players p on p.id = h.owner_id
				left join guilds g on g.id = p.guild_id
				order by h.hex
				""")
				.query((rs, row) -> territoryHex(readHexRow(rs, row), player.id(), currentGuild, now))
				.list();
	}

	public List<OwnedHex> myHexes(UUID playerId, Instant now) {
		return jdbc.sql("""
				select h.hex, h.owner_id, h.claimed_at, h.path, h.level, h.damage, h.damage_until, h.shield_until,
				       h.settled_at, p.nick as owner_nick, p.guild_id as owner_guild_id,
				       g.id as guild_id, g.name as guild_name, g.color as guild_color
				from owned_hexes h
				join players p on p.id = h.owner_id
				left join guilds g on g.id = p.guild_id
				where h.owner_id = :ownerId
				order by h.hex
				""")
				.param("ownerId", playerId)
				.query((rs, row) -> ownedHex(readHexRow(rs, row), now))
				.list();
	}

	private TerritoryHex territoryHex(HexRow hex, UUID viewerId, UUID viewerGuild, Instant now) {
		GuildRef guild = hex.ownerGuildId() == null ? null
				: new GuildRef(hex.ownerGuildId(), hex.guildName(), hex.guildColor());
		boolean sameGuild = viewerGuild != null && viewerGuild.equals(hex.ownerGuildId());
		String ownerNick = hex.ownerId().equals(viewerId) || sameGuild ? hex.ownerNick() : null;
		return new TerritoryHex(hex.hex(), guild, ownerNick, path(hex.path()), hex.level(),
				defense(hex.path(), hex.level()), effectiveDamage(hex, now), activeShieldUntil(hex, now));
	}

	private OwnedHex ownedHex(HexRow hex, Instant now) {
		return new OwnedHex(hex.hex(), path(hex.path()), hex.level(), currentIncome(hex, now),
				defense(hex.path(), hex.level()), effectiveDamage(hex, now), activeShieldUntil(hex, now), hex.claimedAt());
	}

	private double currentIncome(HexRow hex, Instant now) {
		double income = game.hex().baseIncome();
		if (HexPath.INCOME.name().equals(hex.path())) {
			income *= 1 + game.hex().incomeLevelFactor() * hex.level();
		}
		long fullDays = Math.max(0, Duration.between(hex.claimedAt(), now).toDays());
		return income * Math.max(0, 1 - game.hex().decayPerDay() * fullDays);
	}

	private int defense(String path, int level) {
		return game.hex().baseDefense()
				+ (HexPath.DEFENSE.name().equals(path) ? game.hex().defensePerLevel() * level : 0);
	}

	private int effectiveDamage(HexRow hex, Instant now) {
		return hex.damageUntil() != null && hex.damageUntil().isAfter(now) ? hex.damage() : 0;
	}

	private Instant activeShieldUntil(HexRow hex, Instant now) {
		return hex.shieldUntil() != null && hex.shieldUntil().isAfter(now) ? hex.shieldUntil() : null;
	}

	private void requireCityHex(String hex) {
		if (!gameData.containsHex(hex)) {
			throw ApiException.badRequest(ErrorCode.NOT_IN_CITY, "Heks nie należy do siatki Żor");
		}
	}

	private boolean isZorekHex(String hex) {
		return gameData.zorki().stream().anyMatch(zorek -> zorek.hex().equals(hex));
	}

	private void lockPlayer(UUID playerId) {
		jdbc.sql("select id from players where id = :id for update")
				.param("id", playerId)
				.query(UUID.class)
				.single();
	}

	private long countOwned(UUID ownerId) {
		return jdbc.sql("select count(*) from owned_hexes where owner_id = :ownerId")
				.param("ownerId", ownerId)
				.query(Long.class)
				.single();
	}

	private double balance(UUID playerId) {
		return jdbc.sql("select balance from players where id = :id")
				.param("id", playerId)
				.query(Double.class)
				.single();
	}

	private UUID guildId(UUID playerId) {
		return jdbc.sql("select guild_id from players where id = :id")
				.param("id", playerId)
				.query((rs, row) -> rs.getObject("guild_id", UUID.class))
				.optional()
				.orElse(null);
	}

	private void requireOwner(HexRow hex, UUID playerId) {
		if (!hex.ownerId().equals(playerId)) {
			throw ApiException.forbidden(ErrorCode.NOT_OWNER, "Gracz nie jest właścicielem heksu");
		}
	}

	private HexRow readHex(String hex, boolean forUpdate) {
		String sql = """
				select h.hex, h.owner_id, h.claimed_at, h.path, h.level, h.damage, h.damage_until,
				       h.shield_until, h.settled_at, p.nick as owner_nick, p.guild_id as owner_guild_id,
				       g.id as guild_id, g.name as guild_name, g.color as guild_color
				from owned_hexes h
				join players p on p.id = h.owner_id
				left join guilds g on g.id = p.guild_id
				where h.hex = :hex
				""" + (forUpdate ? " for update of h" : "");
		return jdbc.sql(sql)
				.param("hex", hex)
				.query(HexService::readHexRow)
				.optional()
				.orElseThrow(() -> ApiException.conflict(ErrorCode.NOT_FREE, "Heks nie ma właściciela"));
	}

	private static HexRow readHexRow(ResultSet rs, int row) throws SQLException {
		return new HexRow(
				rs.getString("hex"),
				rs.getObject("owner_id", UUID.class),
				rs.getTimestamp("claimed_at").toInstant(),
				rs.getString("path"),
				rs.getInt("level"),
				rs.getInt("damage"),
				instant(rs, "damage_until"),
				instant(rs, "shield_until"),
				instant(rs, "settled_at"),
				rs.getString("owner_nick"),
				rs.getObject("owner_guild_id", UUID.class),
				rs.getString("guild_name"),
				rs.getString("guild_color"));
	}

	private static Instant instant(ResultSet rs, String column) throws SQLException {
		Timestamp value = rs.getTimestamp(column);
		return value == null ? null : value.toInstant();
	}

	private static HexPath path(String path) {
		return path == null ? null : HexPath.valueOf(path);
	}

	private record HexRow(String hex, UUID ownerId, Instant claimedAt, String path, int level, int damage,
			Instant damageUntil, Instant shieldUntil, Instant settledAt, String ownerNick, UUID ownerGuildId,
			String guildName, String guildColor) {}
}
