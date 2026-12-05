package hackathon.ksse.cmbtb.admin;

import java.sql.Timestamp;
import java.time.Clock;
import java.util.UUID;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import hackathon.ksse.cmbtb.common.TokenHasher;

@Component
public class AdminAccountProvisioner implements ApplicationRunner {

	private final JdbcClient jdbc;
	private final AdminProperties properties;
	private final AdminPasswordHasher passwords;
	private final Clock clock;

	public AdminAccountProvisioner(
			JdbcClient jdbc,
			AdminProperties properties,
			AdminPasswordHasher passwords,
			Clock clock) {
		this.jdbc = jdbc;
		this.properties = properties;
		this.passwords = passwords;
		this.clock = clock;
	}

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		String username = properties.username() == null ? "" : properties.username().strip();
		String password = properties.password() == null ? "" : properties.password();
		if (username.isEmpty() && password.isEmpty()) return;
		if (username.isEmpty() || password.isEmpty() || username.length() > 100 || password.length() < 12) {
			throw new IllegalStateException(
					"Configure both ADMIN_USERNAME and an ADMIN_PASSWORD of at least 12 characters");
		}

		UUID id = UUID.randomUUID();
		Timestamp now = Timestamp.from(clock.instant());
		jdbc.sql("""
				insert into admin_users (id, username, password_hash, created_at, updated_at)
				values (:id, :username, :passwordHash, :now, :now)
				on conflict (username) do update
				set password_hash = excluded.password_hash, updated_at = excluded.updated_at
				""")
				.param("id", id)
				.param("username", username)
				.param("passwordHash", passwords.hash(password))
				.param("now", now)
				.update();
		UUID adminId = jdbc.sql("select id from admin_users where username = :username")
				.param("username", username)
				.query(UUID.class)
				.single();
		jdbc.sql("delete from admin_sessions where admin_id = :adminId").param("adminId", adminId).update();
		jdbc.sql("delete from admin_login_attempts where admin_id = :adminId").param("adminId", adminId).update();
	}
}
