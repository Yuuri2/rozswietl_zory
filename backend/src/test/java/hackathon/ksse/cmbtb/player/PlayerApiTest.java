package hackathon.ksse.cmbtb.player;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.common.TokenHasher;
import hackathon.ksse.cmbtb.support.IntegrationTest;
import hackathon.ksse.cmbtb.support.MutableClock;

@IntegrationTest
class PlayerApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	MutableClock clock;

	@BeforeEach
	void cleanPlayersAndResetClock() {
		jdbc.sql("delete from players").update();
		clock.reset();
	}

	@Test
	void registrationReturnsCreatedPlayerAndOnlyPersistsTokenHash() throws Exception {
		MvcResult result = mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"Ala\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.player.nick").value("Ala"))
				.andExpect(jsonPath("$.player.id").isString())
				.andExpect(jsonPath("$.token").isString())
				.andReturn();

		String token = tools.jackson.databind.json.JsonMapper.builder().build()
				.readTree(result.getResponse().getContentAsString())
				.get("token").asString();
		String stored = jdbc.sql("select token_hash from players where nick = 'Ala'")
				.query(String.class)
				.single();

		assertThat(token).hasSize(43).matches("[A-Za-z0-9_-]+");
		assertThat(stored).isEqualTo(TokenHasher.hash(token))
				.isNotEqualTo(token)
				.matches("[0-9a-f]{64}");
	}

	@Test
	void nickTooShortReturns400Invalid() throws Exception {
		mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"Al\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
	}

	@Test
	void nickContainingBlockedWordReturns400Invalid() throws Exception {
		mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"Ala kurwa\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
	}

	@Test
	void duplicateNickIsCaseInsensitiveAndReturns409NickTaken() throws Exception {
		mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"Ala\"}"))
				.andExpect(status().isCreated());

		mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"aLA\"}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("NICK_TAKEN"));
	}

	@Test
	void getMeReturnsPlayerForValidToken() throws Exception {
		String token = registerAndGetToken("Borys");

		mvc.perform(get("/api/me").header(CurrentPlayer.HEADER, token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.nick").value("Borys"))
				.andExpect(jsonPath("$.balance").value(0))
				.andExpect(jsonPath("$.total").value(0));
	}

	@Test
	void getMeWithoutTokenReturns401Unauthorized() throws Exception {
		mvc.perform(get("/api/me"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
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
}
