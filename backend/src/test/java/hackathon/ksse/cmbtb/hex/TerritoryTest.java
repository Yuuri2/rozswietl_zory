package hackathon.ksse.cmbtb.hex;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class TerritoryTest {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	MutableClock clock;

	@Autowired
	GameDataCatalog gameData;

	@BeforeEach
	void cleanPlayersAndResetClock() {
		jdbc.sql("delete from players").update();
		clock.reset();
	}

	@Test
	void territoryShowsOwnerNickOnlyToOwnerAndMembersOfTheirGuild() throws Exception {
		String owner = registerAndGetToken("TerritoryOwner");
		String guildmate = registerAndGetToken("TerritoryMate");
		String outsider = registerAndGetToken("TerritoryOut");
		UUID owningGuild = createGuild();
		UUID otherGuild = createGuild();
		assignGuild("TerritoryOwner", owningGuild);
		assignGuild("TerritoryMate", owningGuild);
		assignGuild("TerritoryOut", otherGuild);

		String hex = ordinaryHex();
		postVisit(owner, hex);
		mvc.perform(post("/api/hexes/" + hex + "/claim").header(CurrentPlayer.HEADER, owner))
				.andExpect(status().isOk());

		assertThat(territoryOwnerNick(owner, hex)).isEqualTo("TerritoryOwner");
		assertThat(territoryOwnerNick(guildmate, hex)).isEqualTo("TerritoryOwner");
		assertThat(territoryOwnerNick(outsider, hex)).isNull();
		assertThat(territoryGuildName(outsider, hex)).isEqualTo("Guild-" + owningGuild.toString().replace("-", "").substring(0, 8));
	}

	private String territoryOwnerNick(String token, String hex) throws Exception {
		JsonNode ownerNick = territoryHex(token, hex).path("ownerNick");
		return ownerNick.isNull() ? null : ownerNick.asString();
	}

	private String territoryGuildName(String token, String hex) throws Exception {
		return territoryHex(token, hex).path("guild").path("name").asString();
	}

	private JsonNode territoryHex(String token, String hex) throws Exception {
		JsonNode territory = JSON.readTree(mvc.perform(get("/api/territory").header(CurrentPlayer.HEADER, token))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
		for (JsonNode candidate : territory) {
			if (candidate.path("hex").asString().equals(hex)) {
				return candidate;
			}
		}
		throw new AssertionError("Territory response did not contain the claimed hex " + hex);
	}

	private String ordinaryHex() {
		return gameData.hexGrid().cells().stream()
				.filter(hex -> gameData.zorki().stream().noneMatch(zorek -> zorek.hex().equals(hex)))
				.findFirst()
				.orElseThrow();
	}

	private String registerAndGetToken(String nick) throws Exception {
		String response = mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"" + nick + "\"}"))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		return JSON.readTree(response).get("token").asString();
	}

	private void postVisit(String token, String hex) throws Exception {
		mvc.perform(post("/api/visits")
				.header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"hex\":\"" + hex + "\",\"accuracy\":20}"))
				.andExpect(status().isOk());
	}

	private UUID createGuild() {
		UUID id = UUID.randomUUID();
		String unique = id.toString().replace("-", "");
		jdbc.sql("insert into guilds (id, name, color, code, created_at) values (:id, :name, :color, :code, :at)")
				.param("id", id)
				.param("name", "Guild-" + unique.substring(0, 8))
				.param("color", "#" + unique.substring(0, 6))
				.param("code", unique.substring(0, 6))
				.param("at", java.sql.Timestamp.from(clock.instant()))
				.update();
		return id;
	}

	private void assignGuild(String nick, UUID guildId) {
		jdbc.sql("update players set guild_id = :guild where nick = :nick")
				.param("guild", guildId).param("nick", nick).update();
	}
}
