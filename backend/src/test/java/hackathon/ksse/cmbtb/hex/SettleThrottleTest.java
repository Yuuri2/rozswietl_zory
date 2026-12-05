package hackathon.ksse.cmbtb.hex;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.common.IncomeSettler;
import hackathon.ksse.cmbtb.data.GameDataCatalog;
import hackathon.ksse.cmbtb.support.IntegrationTest;
import hackathon.ksse.cmbtb.support.MutableClock;

/** Rozliczenie przychodu najwyżej co 5 s (audyt 2026-12-05); pominięty przychód nie przepada. */
@IntegrationTest
@TestPropertySource(properties = "app.settle-min-interval-ms=5000")
class SettleThrottleTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	MutableClock clock;

	@Autowired
	GameDataCatalog gameData;

	@Autowired
	IncomeSettler settler;

	@BeforeEach
	void clean() {
		jdbc.sql("delete from owned_hexes").update();
		jdbc.sql("delete from players").update();
		clock.reset();
	}

	@Test
	void settleWithinFiveSecondsIsSkippedAndIncomeIsCreditedByTheNextSettle() throws Exception {
		String token = register("Przychod");
		String hex = gameData.hexGrid().cells().stream()
				.filter(cell -> gameData.zorki().stream().noneMatch(z -> z.hex().equals(cell)))
				.findFirst().orElseThrow();
		mvc.perform(post("/api/visits").header(CurrentPlayer.HEADER, token).contentType(MediaType.APPLICATION_JSON)
				.content("{\"hex\":\"" + hex + "\",\"accuracy\":20}")).andExpect(status().isOk());
		mvc.perform(post("/api/hexes/" + hex + "/claim").header(CurrentPlayer.HEADER, token)).andExpect(status().isOk());
		double afterClaim = total();

		clock.advance(Duration.ofHours(1));
		settler.settleAll();
		assertThat(total()).isEqualTo(afterClaim + 5);

		clock.advance(Duration.ofSeconds(4));
		settler.settleAll();
		assertThat(total()).isEqualTo(afterClaim + 5);

		clock.advance(Duration.ofSeconds(1));
		settler.settleAll();
		assertThat(total()).isCloseTo(afterClaim + 5 + 5 * 5.0 / 3600, org.assertj.core.data.Offset.offset(1e-9));
	}

	private double total() {
		return jdbc.sql("select total from players where nick = 'Przychod'").query(Double.class).single();
	}

	private String register(String nick) throws Exception {
		String response = mvc.perform(post("/api/players").contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"" + nick + "\"}")).andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		return tools.jackson.databind.json.JsonMapper.builder().build().readTree(response).get("token").asString();
	}
}
