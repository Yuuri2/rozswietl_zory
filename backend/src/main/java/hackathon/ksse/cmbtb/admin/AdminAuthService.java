package hackathon.ksse.cmbtb.admin;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;

import hackathon.ksse.cmbtb.common.ApiException;
import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.common.ErrorCode;
import hackathon.ksse.cmbtb.common.TokenHasher;
import hackathon.ksse.cmbtb.contract.AdminLoginRequest;
import hackathon.ksse.cmbtb.contract.AdminSession;

@Service
public class AdminAuthService {

	private final JdbcClient jdbc;
	private final Clock clock;
	private final AdminPasswordHasher passwords;
	private final AdminProperties properties;
	private final AdminLoginAttemptLimiter attempts;

	public AdminAuthService(
			JdbcClient jdbc,
			Clock clock,
			AdminPasswordHasher passwords,
			AdminProperties properties,
			AdminLoginAttemptLimiter attempts) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.passwords = passwords;
		this.properties = properties;
		this.attempts = attempts;
	}

	public AdminSession login(AdminLoginRequest request) {
		if (!properties.enabled()) throw ApiException.unauthorized("Panel administratora jest wyłączony");
		var account = jdbc.sql("select id, password_hash from admin_users where username = :username")
				.param("username", request.username().strip())
				.query((rs, row) -> new Account(rs.getObject("id", UUID.class), rs.getString("password_hash")))
				.optional();
		if (account.isPresent() && !attempts.allow(account.orElseThrow().id())) {
			throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, ErrorCode.RATE_LIMITED,
					"Za dużo prób logowania na to konto, spróbuj za chwilę");
		}
		boolean valid = account.map(value -> passwords.matches(request.password(), value.passwordHash())).orElse(false);
		if (!valid) throw ApiException.unauthorized("Nieprawidłowy login lub hasło administratora");

		if (properties.sessionHours() < 1) {
			throw new IllegalStateException("app.admin.session-hours must be positive");
		}
		Instant expiresAt = clock.instant().plus(Duration.ofHours(properties.sessionHours()));
		String token = TokenHasher.newToken();
		jdbc.sql("delete from admin_sessions where expires_at <= :now")
				.param("now", Timestamp.from(clock.instant()))
				.update();
		jdbc.sql("insert into admin_sessions (token_hash, admin_id, expires_at, created_at) values (:hash, :adminId, :expiresAt, :createdAt)")
				.param("hash", TokenHasher.hash(token))
				.param("adminId", account.orElseThrow().id())
				.param("expiresAt", Timestamp.from(expiresAt))
				.param("createdAt", Timestamp.from(clock.instant()))
				.update();
		return new AdminSession(token, expiresAt);
	}

	public void logout(CurrentAdmin admin, String token) {
		if (token == null || token.isBlank()) return;
		jdbc.sql("delete from admin_sessions where token_hash = :hash and admin_id = :adminId")
				.param("hash", TokenHasher.hash(token))
				.param("adminId", admin.id())
				.update();
	}

	private record Account(UUID id, String passwordHash) {}
}
