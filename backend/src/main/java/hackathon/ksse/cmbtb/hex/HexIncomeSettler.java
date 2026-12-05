package hackathon.ksse.cmbtb.hex;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import hackathon.ksse.cmbtb.common.GameProperties;
import hackathon.ksse.cmbtb.common.IncomeSettler;
import hackathon.ksse.cmbtb.contract.HexPath;

@Service
public class HexIncomeSettler implements IncomeSettler {

	private final JdbcClient jdbc;
	private final Clock clock;
	private final GameProperties game;
	/**
	 * Najkrótszy odstęp między rozliczeniami (ms; 0 = zawsze). Każde rozliczenie blokuje wiersze wszystkich graczy,
	 * więc na produkcji (APP_SETTLE_MIN_INTERVAL_MS=5000) seria GET /api/me, /territory, /ranking nie kolejkuje całej gry.
	 * Pominięcie jest bezpieczne: przychód liczy się od settled_at, więc nic nie przepada.
	 */
	private final long minIntervalMs;
	private final AtomicLong lastSettledMs = new AtomicLong(Long.MIN_VALUE);

	public HexIncomeSettler(JdbcClient jdbc, Clock clock, GameProperties game,
			@Value("${app.settle-min-interval-ms:0}") long minIntervalMs) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.game = game;
		this.minIntervalMs = minIntervalMs;
	}

	@Override
	@Transactional
	public void settleAll() {
		Instant now = clock.instant();
		long nowMs = now.toEpochMilli();
		long last = lastSettledMs.get();
		// last == MIN_VALUE: jeszcze nie rozliczano (bez tego warunku nowMs - last przepełnia long).
		if (minIntervalMs > 0 && last != Long.MIN_VALUE && nowMs >= last && nowMs - last < minIntervalMs) {
			return;
		}
		jdbc.sql("select id from players order by id for update")
				.query(UUID.class)
				.list();
		List<IncomeRow> hexes = jdbc.sql("""
				select hex, owner_id, claimed_at, path, level, settled_at
				from owned_hexes
				order by owner_id, hex
				""")
				.query((rs, row) -> new IncomeRow(
						rs.getString("hex"),
						rs.getObject("owner_id", UUID.class),
						rs.getTimestamp("claimed_at").toInstant(),
						rs.getString("path"),
						rs.getInt("level"),
						rs.getTimestamp("settled_at").toInstant()))
				.list();

		for (IncomeRow hex : hexes) {
			if (!hex.settledAt().isBefore(now)) {
				continue;
			}
			double earned = accruedIncome(hex, now);
			if (earned > 0) {
				jdbc.sql("update players set balance = balance + :earned, total = total + :earned where id = :ownerId")
						.param("earned", earned)
						.param("ownerId", hex.ownerId())
						.update();
			}
			jdbc.sql("update owned_hexes set settled_at = :now where hex = :hex")
					.param("now", Timestamp.from(now))
					.param("hex", hex.hex())
					.update();
		}
		lastSettledMs.set(nowMs);
	}

	private double accruedIncome(IncomeRow hex, Instant now) {
		double incomePerHour = game.hex().baseIncome();
		if (HexPath.INCOME.name().equals(hex.path())) {
			incomePerHour *= 1 + game.hex().incomeLevelFactor() * hex.level();
		}

		double total = 0;
		Instant cursor = hex.settledAt();
		while (cursor.isBefore(now)) {
			long fullDays = Math.max(0, Duration.between(hex.claimedAt(), cursor).toDays());
			double decay = Math.max(0, 1 - game.hex().decayPerDay() * fullDays);
			if (decay == 0) {
				break;
			}
			Instant nextDay = hex.claimedAt().plus(fullDays + 1, ChronoUnit.DAYS);
			Instant segmentEnd = nextDay.isBefore(now) ? nextDay : now;
			if (!segmentEnd.isAfter(cursor)) {
				break;
			}
			Duration segment = Duration.between(cursor, segmentEnd);
			double hours = segment.getSeconds() / 3600d + segment.getNano() / 3_600_000_000_000d;
			total += incomePerHour * decay * hours;
			cursor = segmentEnd;
		}
		return total;
	}

	private record IncomeRow(String hex, UUID ownerId, Instant claimedAt, String path, int level, Instant settledAt) {}
}
