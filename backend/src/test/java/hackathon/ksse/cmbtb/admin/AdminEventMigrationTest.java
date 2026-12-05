package hackathon.ksse.cmbtb.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.EncodedResource;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ScriptUtils;

import hackathon.ksse.cmbtb.support.IntegrationTest;

@IntegrationTest
class AdminEventMigrationTest {

	@Autowired
	JdbcTemplate jdbc;

	@Test
	void migrationPreservesLegacySystemEventClaimsAsStableEventIds() {
		UUID playerId = UUID.randomUUID();
		long eventHour = 49_012;
		String hex = "891e059b07bffff";

		jdbc.execute((ConnectionCallback<Void>) connection -> {
			String originalSchema = connection.getSchema();
			String schema = "admin_event_migration_" + UUID.randomUUID().toString().replace("-", "");
			try (Statement statement = connection.createStatement()) {
				statement.execute("create schema " + schema);
				connection.setSchema(schema);
				statement.execute("create table players (id uuid primary key)");
				statement.execute("insert into players (id) values ('" + playerId + "')");
				statement.execute("""
						create table event_claims (
							player_id uuid not null references players (id) on delete cascade,
							event_hour bigint not null,
							hex text not null,
							primary key (player_id, event_hour, hex)
						)
						""");
				statement.execute("insert into event_claims (player_id, event_hour, hex) values ('"
						+ playerId + "', " + eventHour + ", '" + hex + "')");

				ScriptUtils.executeSqlScript(connection, new EncodedResource(
						new ClassPathResource("db/migration/V1_301__admin_event_management.sql")));

				try (ResultSet result = statement.executeQuery(
						"select player_id, event_id from event_claims")) {
					assertThat(result.next()).isTrue();
					assertThat(result.getObject("player_id", UUID.class)).isEqualTo(playerId);
					assertThat(result.getString("event_id")).isEqualTo("SYSTEM:" + eventHour + ":" + hex);
					assertThat(result.next()).isFalse();
				}
			} finally {
				connection.setSchema(originalSchema);
				try (Statement cleanup = connection.createStatement()) {
					cleanup.execute("drop schema if exists " + schema + " cascade");
				}
			}
			return null;
		});
	}
}
