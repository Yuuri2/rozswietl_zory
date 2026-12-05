package hackathon.ksse.cmbtb.admin;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminLoginAttemptLimiter {

	private static final int MAX_ATTEMPTS = 5;
	private static final long WINDOW_SECONDS = 60;

	private final JdbcClient jdbc;
	private final Clock clock;

	public AdminLoginAttemptLimiter(JdbcClient jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	@Transactional
	public boolean allow(UUID adminId) {
		Instant now = clock.instant();
		var attempt = jdbc.sql("""
				insert into admin_login_attempts (admin_id, window_started_at, attempts)
				values (:adminId, :now, 1)
				on conflict (admin_id) do update
				set window_started_at = case
					when admin_login_attempts.window_started_at <= :expiredBefore then :now
					else admin_login_attempts.window_started_at
				end,
				attempts = case
					when admin_login_attempts.window_started_at <= :expiredBefore then 1
					else admin_login_attempts.attempts + 1
				end
				returning attempts
				""")
				.param("adminId", adminId)
				.param("now", Timestamp.from(now))
				.param("expiredBefore", Timestamp.from(now.minusSeconds(WINDOW_SECONDS)))
				.query(Integer.class)
				.single();
		return attempt <= MAX_ATTEMPTS;
	}
}
