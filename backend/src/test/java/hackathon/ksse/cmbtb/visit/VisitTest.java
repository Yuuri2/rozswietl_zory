package hackathon.ksse.cmbtb.visit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.data.GameDataCatalog;
import hackathon.ksse.cmbtb.support.IntegrationTest;
import hackathon.ksse.cmbtb.support.MutableClock;

@IntegrationTest
class VisitTest {

	private static final String OUT_OF_CITY_HEX = "8928308280fffff";

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	MutableClock clock;

	@Autowired
	GameDataCatalog gameData;

	@Autowired
	VisitService visits;

	@BeforeEach
	void cleanPlayersAndResetClock() {
		jdbc.sql("delete from players").update();
		clock.reset();
	}

	@Test
	void firstVisitAwardsTenPointsAndRefreshesRevealedUntilFromLastVisit() throws Exception {
		String token = registerAndGetToken("Olek");
		String hex = gameData.hexGrid().cells().get(0);
		Instant firstVisitAt = clock.instant();

		mvc.perform(post("/api/visits")
				.header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(visitJson(hex, 50)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.accepted").value(true))
				.andExpect(jsonPath("$.discovered").value(true))
				.andExpect(jsonPath("$.points").value(10))
				.andExpect(jsonPath("$.balance").value(10))
				.andExpect(jsonPath("$.revealedUntil").value(firstVisitAt.plus(Duration.ofHours(12)).toString()));

		clock.advance(Duration.ofHours(1));
		Instant repeatedVisitAt = clock.instant();
		mvc.perform(post("/api/visits")
				.header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(visitJson(hex, 50)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.discovered").value(false))
				.andExpect(jsonPath("$.points").value(0))
				.andExpect(jsonPath("$.balance").value(10))
				.andExpect(jsonPath("$.revealedUntil").value(repeatedVisitAt.plus(Duration.ofHours(12)).toString()));

		mvc.perform(get("/api/me/revealed").header(CurrentPlayer.HEADER, token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.hexes[0].hex").value(hex))
				.andExpect(jsonPath("$.hexes[0].until").value(repeatedVisitAt.plus(Duration.ofHours(12)).toString()));
		mvc.perform(get("/api/me").header(CurrentPlayer.HEADER, token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.balance").value(10))
				.andExpect(jsonPath("$.total").value(10));
	}

	@Test
	void visitAtElevenHoursFiftyNineMinutesDoesNotAwardPoints() throws Exception {
		String token = registerAndGetToken("Maja");
		String hex = gameData.hexGrid().cells().get(0);
		postVisit(token, hex, 20).andExpect(status().isOk()).andExpect(jsonPath("$.points").value(10));

		clock.advance(Duration.ofHours(11).plusMinutes(59));
		postVisit(token, hex, 20)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.discovered").value(false))
				.andExpect(jsonPath("$.points").value(0))
				.andExpect(jsonPath("$.balance").value(10));
	}

	@Test
	void visitAtExactlyTwelveHoursAwardsTenPointsAgain() throws Exception {
		String token = registerAndGetToken("Nina");
		String hex = gameData.hexGrid().cells().get(0);
		postVisit(token, hex, 20).andExpect(status().isOk()).andExpect(jsonPath("$.points").value(10));

		clock.advance(Duration.ofHours(12));
		postVisit(token, hex, 20)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.discovered").value(true))
				.andExpect(jsonPath("$.points").value(10))
				.andExpect(jsonPath("$.balance").value(20));
	}

	@Test
	void accuracyAboveFiftyAndNegativeAccuracyReturn400Invalid() throws Exception {
		String token = registerAndGetToken("Pola");
		String hex = gameData.hexGrid().cells().get(0);

		postVisit(token, hex, 51)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
		postVisit(token, hex, -1)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
		assertThat(count("visits")).isZero();
	}

	@Test
	void hexOutsideCityReturns400NotInCityWithoutStoringVisit() throws Exception {
		String token = registerAndGetToken("Rafał");

		postVisit(token, OUT_OF_CITY_HEX, 10)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("NOT_IN_CITY"));
		assertThat(count("visits")).isZero();
	}

	@Test
	void expiredVisitCleanupRemovesRowsPastTwelveHours() throws Exception {
		String token = registerAndGetToken("Sonia");
		String hex = gameData.hexGrid().cells().get(0);
		postVisit(token, hex, 30).andExpect(status().isOk());
		assertThat(count("visits")).isEqualTo(1);

		clock.advance(Duration.ofHours(12).plusMinutes(1));
		visits.cleanExpiredVisits();

		assertThat(count("visits")).isZero();
	}

	@Test
	void visitRequestAndStoredVisitDataDoNotContainRawCoordinates() throws Exception {
		String token = registerAndGetToken("Tomek");
		String hex = gameData.hexGrid().cells().get(0);
		String requestBody = visitJson(hex, 25);
		assertThat(requestBody).contains("\"hex\"", "\"accuracy\"").doesNotContain("\"lat\"", "\"lng\"");

		mvc.perform(post("/api/visits")
				.header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(requestBody))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.lat").doesNotExist())
				.andExpect(jsonPath("$.lng").doesNotExist());

		Integer coordinateColumns = jdbc.sql("""
				select count(*) from information_schema.columns
				where table_schema = current_schema()
				  and table_name in ('visits', 'player_last_hex')
				  and column_name in ('lat', 'lng')
				""").query(Integer.class).single();
		assertThat(coordinateColumns).isZero();
		assertThat(jdbc.sql("select hex from visits").query(String.class).single()).isEqualTo(hex);
		assertThat(jdbc.sql("select count(*) from player_last_hex").query(Integer.class).single()).isEqualTo(1);
	}

	private org.springframework.test.web.servlet.ResultActions postVisit(String token, String hex, double accuracy)
			throws Exception {
		return mvc.perform(post("/api/visits")
				.header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(visitJson(hex, accuracy)));
	}

	private String registerAndGetToken(String nick) throws Exception {
		String response = mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"" + nick + "\"}"))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		return tools.jackson.databind.json.JsonMapper.builder().build()
				.readTree(response)
				.get("token").asString();
	}

	private static String visitJson(String hex, double accuracy) {
		return "{\"hex\":\"" + hex + "\",\"accuracy\":" + accuracy + "}";
	}

	private int count(String table) {
		return jdbc.sql("select count(*) from " + table).query(Integer.class).single();
	}
}
