package hackathon.ksse.cmbtb.visit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.Comparator;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.data.GameDataCatalog;
import hackathon.ksse.cmbtb.support.IntegrationTest;
import hackathon.ksse.cmbtb.support.MutableClock;

/** Anty-teleport (audyt bezpieczeństwa 2026-12-05): limit 20 m/s jak na produkcji (infra/vm/docker-compose.yml). */
@IntegrationTest
@TestPropertySource(properties = "game.visit.max-speed-mps=20")
class AntiTeleportTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	MutableClock clock;

	@Autowired
	GameDataCatalog gameData;

	String token;
	String start;

	@BeforeEach
	void registerAndVisitStart() throws Exception {
		jdbc.sql("delete from players").update();
		clock.reset();
		token = register("Teleport");
		start = gameData.hexGrid().cells().get(0);
		visit(start).andExpect(status().isOk());
	}

	@Test
	void farHexOneSecondLaterIsRejectedAndAcceptedAfterEnoughTime() throws Exception {
		String far = farthestFrom(start);
		double meters = gameData.distanceMeters(start, far);
		assertThat(meters).isGreaterThan(2_000);

		clock.advance(Duration.ofSeconds(1));
		visit(far).andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("INVALID"));

		long secondsNeeded = (long) Math.ceil((meters - 350) / 20) + 1;
		clock.advance(Duration.ofSeconds(secondsNeeded));
		// Punkty zależą od eventu w tym heksie (×M), więc sprawdzamy przyjęcie i odkrycie.
		visit(far).andExpect(status().isOk())
				.andExpect(jsonPath("$.accepted").value(true))
				.andExpect(jsonPath("$.discovered").value(true));
	}

	@Test
	void neighbouringHexIsAcceptedImmediately() throws Exception {
		String neighbour = gameData.hexGrid().cells().stream()
				.filter(hex -> !hex.equals(start))
				.min(Comparator.comparingDouble(hex -> gameData.distanceMeters(start, hex)))
				.orElseThrow();
		assertThat(gameData.distanceMeters(start, neighbour)).isLessThan(350);

		visit(neighbour).andExpect(status().isOk())
				.andExpect(jsonPath("$.accepted").value(true))
				.andExpect(jsonPath("$.discovered").value(true));
	}

	@Test
	void sameHexAgainIsAlwaysAccepted() throws Exception {
		visit(start).andExpect(status().isOk()).andExpect(jsonPath("$.points").value(0));
	}

	private String farthestFrom(String hex) {
		List<String> cells = gameData.hexGrid().cells();
		return cells.stream().max(Comparator.comparingDouble(other -> gameData.distanceMeters(hex, other))).orElseThrow();
	}

	private ResultActions visit(String hex) throws Exception {
		return mvc.perform(post("/api/visits")
				.header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"hex\":\"" + hex + "\",\"accuracy\":20}"));
	}

	private String register(String nick) throws Exception {
		String response = mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"" + nick + "\"}"))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		return tools.jackson.databind.json.JsonMapper.builder().build().readTree(response).get("token").asString();
	}
}
