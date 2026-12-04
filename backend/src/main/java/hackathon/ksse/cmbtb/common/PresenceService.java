package hackathon.ksse.cmbtb.common;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
public class PresenceService {

	private final JdbcClient jdbc;
	private final GameProperties game;

	public PresenceService(JdbcClient jdbc, GameProperties game) {
		this.jdbc = jdbc;
		this.game = game;
	}

	public void requirePresent(UUID playerId, String hex, Instant now) {
		Integer count = jdbc.sql("""
				select count(*)
				from player_last_hex
				where player_id = :playerId and hex = :hex and at > :cutoff
				""")
				.param("playerId", playerId)
				.param("hex", hex)
				.param("cutoff", Timestamp.from(now.minusSeconds(game.presenceMinutes() * 60L)))
				.query(Integer.class)
				.single();
		if (count == 0) {
			throw ApiException.forbidden(ErrorCode.NOT_PRESENT, "Gracz nie jest obecny w tym heksie");
		}
	}
}
