package hackathon.ksse.cmbtb.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.contract.AttackRequest;
import hackathon.ksse.cmbtb.support.IntegrationTest;
import jakarta.validation.Valid;

/** Format błędów API i rozwiązywanie gracza z X-Player-Token (docs/CONTRACTS.md). */
@IntegrationTest
class ApiErrorTest {

	@TestConfiguration(proxyBeanMethods = false)
	static class Endpoints {

		@Bean
		ProbeController probeController() {
			return new ProbeController();
		}
	}

	@RestController
	static class ProbeController {

		@GetMapping("/api/test/whoami")
		String whoami(CurrentPlayer player) {
			return player.nick();
		}

		@GetMapping("/api/test/shielded")
		String shielded() {
			throw ApiException.conflict(ErrorCode.SHIELDED, "Heks ma tarczę");
		}

		@PostMapping("/api/test/attack")
		int attack(@Valid @RequestBody AttackRequest request) {
			return request.points();
		}
	}

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	void cleanPlayers() {
		jdbc.sql("delete from players").update();
	}

	private String insertPlayer(String nick) {
		String token = TokenHasher.newToken();
		jdbc.sql("insert into players (id, nick, token_hash, created_at) values (:id, :nick, :hash, :at)")
				.param("id", UUID.randomUUID())
				.param("nick", nick)
				.param("hash", TokenHasher.hash(token))
				.param("at", Timestamp.from(Instant.parse("2026-12-05T10:00:00Z")))
				.update();
		return token;
	}

	@Test
	void missingTokenGives401Unauthorized() throws Exception {
		mvc.perform(get("/api/test/whoami"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.error").value("UNAUTHORIZED"))
				.andExpect(jsonPath("$.message").isString());
	}

	@Test
	void unknownTokenGives401Unauthorized() throws Exception {
		insertPlayer("Ala");
		mvc.perform(get("/api/test/whoami").header(CurrentPlayer.HEADER, "nieznany-token"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
	}

	@Test
	void validTokenResolvesPlayer() throws Exception {
		String token = insertPlayer("Ala");
		mvc.perform(get("/api/test/whoami").header(CurrentPlayer.HEADER, token))
				.andExpect(status().isOk())
				.andExpect(content().string("Ala"));
	}

	@Test
	void tokenIsStoredOnlyAsHash() {
		String token = insertPlayer("Ala");
		String stored = jdbc.sql("select token_hash from players where nick = 'Ala'").query(String.class).single();
		assertThat(stored).isNotEqualTo(token).matches("[0-9a-f]{64}");
	}

	@Test
	void newTokenHasAtLeast128Bits() {
		// R20: token ≥ 128 bitów; 32 bajty w base64url bez paddingu = 43 znaki
		assertThat(TokenHasher.newToken()).hasSize(43).matches("[A-Za-z0-9_-]+");
		assertThat(TokenHasher.newToken()).isNotEqualTo(TokenHasher.newToken());
	}

	@Test
	void apiExceptionGivesStatusAndCode() throws Exception {
		mvc.perform(get("/api/test/shielded"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("SHIELDED"))
				.andExpect(jsonPath("$.message").value("Heks ma tarczę"));
	}

	@Test
	void constraintViolationGives400Invalid() throws Exception {
		mvc.perform(post("/api/test/attack").contentType(MediaType.APPLICATION_JSON).content("{\"points\": 0}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
	}

	@Test
	void malformedJsonGives400Invalid() throws Exception {
		mvc.perform(post("/api/test/attack").contentType(MediaType.APPLICATION_JSON).content("nie-json"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
	}

	@Test
	void unknownApiPathGives404NotFound() throws Exception {
		mvc.perform(get("/api/nie-ma-takiego"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.error").value("NOT_FOUND"));
	}
}
