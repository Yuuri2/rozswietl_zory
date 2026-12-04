package hackathon.ksse.cmbtb.zorek;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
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
import hackathon.ksse.cmbtb.contract.CollectResult;
import hackathon.ksse.cmbtb.contract.Zorek;
import hackathon.ksse.cmbtb.data.GameDataCatalog;
import hackathon.ksse.cmbtb.event.EventService;

@Service
public class ZorekService {

	private final JdbcClient jdbc;
	private final Clock clock;
	private final GameProperties game;
	private final GameDataCatalog gameData;
	private final PresenceService presence;
	private final EventService events;
	private final IncomeSettler incomeSettler;

	public ZorekService(JdbcClient jdbc, Clock clock, GameProperties game, GameDataCatalog gameData,
			PresenceService presence, EventService events, IncomeSettler incomeSettler) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.game = game;
		this.gameData = gameData;
		this.presence = presence;
		this.events = events;
		this.incomeSettler = incomeSettler;
	}

	@Transactional
	public CollectResult collect(CurrentPlayer player, String id) {
		UUID playerId = player.id();
		incomeSettler.settleAll();
		jdbc.sql("select id from players where id = :id for update")
				.param("id", playerId)
				.query(UUID.class)
				.single();

		Zorek zorek = gameData.zorki().stream()
				.filter(candidate -> candidate.id().equals(id))
				.findFirst()
				.orElseThrow(() -> ApiException.notFound("Nie znaleziono Żorka"));
		Instant now = clock.instant();
		presence.requirePresent(playerId, zorek.hex(), now);

		Duration cooldown = Duration.ofHours(game.zorek().cooldownHours());
		Instant previous = jdbc.sql("""
				select last_at from zorek_collections where player_id = :playerId and zorek_id = :zorekId
				""")
				.param("playerId", playerId)
				.param("zorekId", zorek.id())
				.query((rs, row) -> rs.getTimestamp("last_at").toInstant())
				.optional()
				.orElse(null);
		if (previous != null && previous.plus(cooldown).isAfter(now)) {
			throw ApiException.conflict(ErrorCode.COOLDOWN, "Żorka można odebrać ponownie po upływie cooldownu");
		}

		if (previous == null) {
			jdbc.sql("""
					insert into zorek_collections (player_id, zorek_id, first_at, last_at)
					values (:playerId, :zorekId, :at, :at)
					""")
					.param("playerId", playerId)
					.param("zorekId", zorek.id())
					.param("at", Timestamp.from(now))
					.update();
		} else {
			jdbc.sql("""
					update zorek_collections set last_at = :at
					where player_id = :playerId and zorek_id = :zorekId
					""")
					.param("at", Timestamp.from(now))
					.param("playerId", playerId)
					.param("zorekId", zorek.id())
					.update();
		}

		int multiplier = events.eventForHex(zorek.hex(), now).map(event -> event.multiplier()).orElse(1);
		double points = game.zorek().points() * (double) multiplier;
		jdbc.sql("update players set balance = balance + :points, total = total + :points where id = :id")
				.param("points", points)
				.param("id", playerId)
				.update();
		double balance = jdbc.sql("select balance from players where id = :id")
				.param("id", playerId)
				.query(Double.class)
				.single();
		return new CollectResult(points, balance, previous == null, now.plus(cooldown));
	}
}
