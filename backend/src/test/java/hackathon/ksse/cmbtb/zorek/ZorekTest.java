package hackathon.ksse.cmbtb.zorek;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.contract.GameEvent;
import hackathon.ksse.cmbtb.contract.Zorek;
import hackathon.ksse.cmbtb.data.GameDataCatalog;
import hackathon.ksse.cmbtb.event.EventService;
import hackathon.ksse.cmbtb.support.IntegrationTest;
import hackathon.ksse.cmbtb.support.MutableClock;
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class ZorekTest {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	MutableClock clock;

	@Autowired
	GameDataCatalog gameData;

	@Autowired
	EventService events;

	@BeforeEach
	void cleanPlayersAndResetClock() {
		jdbc.sql("delete from players").update();
		clock.reset();
	}

	@Test
	void eventVisitAwardsDiscoveryMultiplierAndFirstClaimBonusOnlyOnce() throws Exception {
		String token = registerAndGetToken("Olek");
		GameEvent tripleEvent = nextTripleMultiplierEvent();
		clock.set(tripleEvent.startsAt());

		postVisit(token, tripleEvent.hex())
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.discovered").value(true))
				.andExpect(jsonPath("$.multiplier").value(3))
				.andExpect(jsonPath("$.points").value(30))
				.andExpect(jsonPath("$.eventBonus").value(60))
				.andExpect(jsonPath("$.balance").value(90));

		postVisit(token, tripleEvent.hex())
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.discovered").value(false))
				.andExpect(jsonPath("$.points").value(0))
				.andExpect(jsonPath("$.eventBonus").value(0))
				.andExpect(jsonPath("$.balance").value(90));
	}

	@Test
	void collectingRequiresPresenceAndThenHonorsFourHourCooldownAndMeCollection() throws Exception {
		String token = registerAndGetToken("Maja");
		Zorek zorek = gameData.zorki().get(0);

		collect(token, zorek.id())
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.error").value("NOT_PRESENT"));

		Instant firstCollectedAt = clock.instant();
		postVisit(token, zorek.hex()).andExpect(status().isOk());
		collect(token, zorek.id())
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.points").value(50))
				.andExpect(jsonPath("$.balance").value(60))
				.andExpect(jsonPath("$.firstTime").value(true))
				.andExpect(jsonPath("$.nextAt").value(firstCollectedAt.plus(Duration.ofHours(12)).toString()));

		clock.advance(Duration.ofHours(11).plusMinutes(59));
		postVisit(token, zorek.hex()).andExpect(status().isOk());
		collect(token, zorek.id())
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("COOLDOWN"));

		clock.advance(Duration.ofMinutes(1));
		postVisit(token, zorek.hex()).andExpect(status().isOk());
		Instant secondNextAt = clock.instant().plus(Duration.ofHours(12));
		collect(token, zorek.id())
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.points").value(50))
				.andExpect(jsonPath("$.balance").value(110))
				.andExpect(jsonPath("$.firstTime").value(false))
				.andExpect(jsonPath("$.nextAt").value(secondNextAt.toString()));

		var me = JSON.readTree(mvc.perform(get("/api/me").header(CurrentPlayer.HEADER, token))
				.andExpect(status().isOk())
				.andReturn()
				.getResponse()
				.getContentAsString());
		assertThat(me.path("collection").path(zorek.id()).asString()).isEqualTo(firstCollectedAt.toString());
		assertThat(me.path("cooldowns").path(zorek.id()).asString()).isEqualTo(secondNextAt.toString());
	}

	private GameEvent nextTripleMultiplierEvent() {
		for (int hour = 0; hour < 48; hour++) {
			List<GameEvent> activeEvents = events.activeEvents();
			var triple = activeEvents.stream().filter(event -> event.multiplier() == 3).findFirst();
			if (triple.isPresent()) {
				return triple.get();
			}
			clock.advance(Duration.ofHours(1));
		}
		throw new AssertionError("No deterministic event with multiplier 3 found in the tested hours");
	}

	private org.springframework.test.web.servlet.ResultActions postVisit(String token, String hex) throws Exception {
		return mvc.perform(post("/api/visits")
				.header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"hex\":\"" + hex + "\",\"accuracy\":20}"));
	}

	private org.springframework.test.web.servlet.ResultActions collect(String token, String zorekId) throws Exception {
		return mvc.perform(post("/api/zorki/" + zorekId + "/collect")
				.header(CurrentPlayer.HEADER, token));
	}

	private String registerAndGetToken(String nick) throws Exception {
		String response = mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"" + nick + "\"}"))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		return JSON.readTree(response).get("token").asString();
	}
}
