package hackathon.ksse.cmbtb.visit;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import hackathon.ksse.cmbtb.common.ApiException;
import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.common.ErrorCode;
import hackathon.ksse.cmbtb.common.GameProperties;
import hackathon.ksse.cmbtb.common.IncomeSettler;
import hackathon.ksse.cmbtb.admin.AdminEventService;
import hackathon.ksse.cmbtb.contract.Revealed;
import hackathon.ksse.cmbtb.contract.RevealedHex;
import hackathon.ksse.cmbtb.contract.VisitRequest;
import hackathon.ksse.cmbtb.contract.VisitResult;
import hackathon.ksse.cmbtb.data.GameDataCatalog;
import hackathon.ksse.cmbtb.event.EventService;

@Service
public class VisitService {

	private final JdbcClient jdbc;
	private final Clock clock;
	private final GameProperties game;
	private final GameDataCatalog gameData;
	private final EventService events;
	private final AdminEventService adminEvents;
	private final IncomeSettler incomeSettler;

	public VisitService(JdbcClient jdbc, Clock clock, GameProperties game, GameDataCatalog gameData,
			EventService events, AdminEventService adminEvents, IncomeSettler incomeSettler) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.game = game;
		this.gameData = gameData;
		this.events = events;
		this.adminEvents = adminEvents;
		this.incomeSettler = incomeSettler;
	}

	@Transactional
	public VisitResult visit(CurrentPlayer player, VisitRequest request) {
		double accuracy = request.accuracy();
		if (!Double.isFinite(accuracy) || accuracy < 0 || accuracy > game.visit().maxAccuracy()) {
			throw ApiException.badRequest(ErrorCode.INVALID, "Dokładność lokalizacji jest nieprawidłowa");
		}
		if (!gameData.containsHex(request.hex())) {
			throw ApiException.badRequest(ErrorCode.NOT_IN_CITY, "Heks nie należy do siatki Żor");
		}

		UUID playerId = player.id();
		incomeSettler.settleAll();
		jdbc.sql("select id from players where id = :id for update")
				.param("id", playerId)
				.query(UUID.class)
				.single();

		Instant now = clock.instant();
		rejectTeleport(playerId, request.hex(), now);
		Instant previousVisit = jdbc.sql("select last_visit from visits where player_id = :playerId and hex = :hex")
				.param("playerId", playerId)
				.param("hex", request.hex())
				.query((rs, row) -> rs.getTimestamp("last_visit").toInstant())
				.optional()
				.orElse(null);
		Duration revealDuration = Duration.ofHours(game.revealHours());
		boolean discovered = previousVisit == null || !previousVisit.plus(revealDuration).isAfter(now);
		var event = adminEvents.eventForHex(request.hex(), now).or(() -> events.eventForHex(request.hex(), now));
		int multiplier = event.map(activeEvent -> activeEvent.multiplier()).orElse(1);
		double points = discovered ? game.discoveryPoints() * (double) multiplier : 0;
		double eventBonus = 0;
		if (event.isPresent()) {
			int firstClaim = jdbc.sql("""
					insert into event_claims (player_id, event_id)
					values (:playerId, :eventId)
					on conflict do nothing
					""")
					.param("playerId", playerId)
					.param("eventId", event.get().id())
					.update();
			if (firstClaim > 0) {
				eventBonus = event.get().rewardPoints();
			}
		}

		jdbc.sql("""
				insert into visits (player_id, hex, last_visit)
				values (:playerId, :hex, :at)
				on conflict (player_id, hex) do update set last_visit = excluded.last_visit
				""")
				.param("playerId", playerId)
				.param("hex", request.hex())
				.param("at", Timestamp.from(now))
				.update();
		jdbc.sql("""
				insert into player_last_hex (player_id, hex, at)
				values (:playerId, :hex, :at)
				on conflict (player_id) do update set hex = excluded.hex, at = excluded.at
				""")
				.param("playerId", playerId)
				.param("hex", request.hex())
				.param("at", Timestamp.from(now))
				.update();
		double totalPoints = points + eventBonus;
		if (totalPoints > 0) {
			jdbc.sql("update players set balance = balance + :points, total = total + :points where id = :id")
					.param("points", totalPoints)
					.param("id", playerId)
					.update();
		}

		double balance = jdbc.sql("select balance from players where id = :id")
				.param("id", playerId)
				.query(Double.class)
				.single();
		return new VisitResult(true, discovered, points, eventBonus, multiplier, balance, now.plus(revealDuration));
	}

	/** Zasięg zmiany heksa bez czekania: sąsiedni heks res 9 (środki ~300 m od siebie) z zapasem. */
	private static final double FREE_HOP_METERS = 350;

	/**
	 * Anty-teleport: serwer nie zna współrzędnych (R24), więc porównuje ostatni heks gracza z nowym. Skrypt nie
	 * „odwiedzi” całego miasta w kilka sekund; gracz z GPS-em przechodzi do sąsiedniego heksa od razu.
	 */
	private void rejectTeleport(UUID playerId, String hex, Instant now) {
		int maxSpeed = game.visit().maxSpeedMps();
		if (maxSpeed <= 0) {
			return;
		}
		jdbc.sql("select hex, at from player_last_hex where player_id = :playerId")
				.param("playerId", playerId)
				.query((rs, row) -> Map.entry(rs.getString("hex"), rs.getTimestamp("at").toInstant()))
				.optional()
				.filter(last -> !last.getKey().equals(hex))
				.ifPresent(last -> {
					long seconds = Math.max(0, Duration.between(last.getValue(), now).toSeconds());
					double allowed = FREE_HOP_METERS + (double) maxSpeed * seconds;
					if (gameData.distanceMeters(last.getKey(), hex) > allowed) {
						throw ApiException.badRequest(ErrorCode.INVALID, "Zbyt szybka zmiana położenia");
					}
				});
	}

	public Revealed getRevealed(CurrentPlayer player) {
		Instant now = clock.instant();
		Duration revealDuration = Duration.ofHours(game.revealHours());
		List<RevealedHex> hexes = jdbc.sql("""
				select hex, last_visit
				from visits
				where player_id = :playerId and last_visit > :cutoff
				order by hex
				""")
				.param("playerId", player.id())
				.param("cutoff", Timestamp.from(now.minus(revealDuration)))
				.query((rs, row) -> new RevealedHex(
						rs.getString("hex"),
						rs.getTimestamp("last_visit").toInstant().plus(revealDuration)))
				.list();
		return new Revealed(hexes);
	}

	@Scheduled(fixedDelay = 60_000)
	@Transactional
	public void cleanExpiredVisits() {
		Instant cutoff = clock.instant().minus(Duration.ofHours(game.revealHours()));
		jdbc.sql("delete from visits where last_visit <= :cutoff")
				.param("cutoff", Timestamp.from(cutoff))
				.update();
	}
}
