package hackathon.ksse.cmbtb.guild;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.jayway.jsonpath.JsonPath;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.common.GameProperties;
import hackathon.ksse.cmbtb.common.TokenHasher;
import hackathon.ksse.cmbtb.support.IntegrationTest;
import hackathon.ksse.cmbtb.support.MutableClock;

/** Gildie (R15, R16): docs/PLAN.md C3 „Gotowe gdy”. */
@IntegrationTest
class GuildTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	MutableClock clock;

	@Autowired
	GameProperties game;

	@BeforeEach
	void clean() {
		jdbc.sql("delete from owned_hexes").update();
		jdbc.sql("delete from players").update();
		jdbc.sql("delete from guilds").update();
		clock.reset();
	}

	private String player(String nick) {
		String token = TokenHasher.newToken();
		jdbc.sql("insert into players (id, nick, token_hash, created_at) values (:id, :nick, :hash, :at)")
				.param("id", UUID.randomUUID())
				.param("nick", nick)
				.param("hash", TokenHasher.hash(token))
				.param("at", Timestamp.from(clock.instant()))
				.update();
		return token;
	}

	private void ownHex(String nick, String hex) {
		jdbc.sql("""
				insert into owned_hexes (hex, owner_id, claimed_at, settled_at)
				select :hex, id, :at, :at from players where nick = :nick
				""")
				.param("hex", hex)
				.param("nick", nick)
				.param("at", Timestamp.from(clock.instant()))
				.update();
	}

	private ResultActions create(String token, String name) throws Exception {
		return mvc.perform(post("/api/guilds").header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"name\": \"" + name + "\"}"));
	}

	private ResultActions join(String token, String code) throws Exception {
		return mvc.perform(post("/api/guilds/join").header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"code\": \"" + code + "\"}"));
	}

	private ResultActions leave(String token) throws Exception {
		return mvc.perform(post("/api/guilds/leave").header(CurrentPlayer.HEADER, token));
	}

	private String createdCode(String token, String name) throws Exception {
		String body = create(token, name).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		return JsonPath.read(body, "$.code");
	}

	private int guildCount() {
		return jdbc.sql("select count(*) from guilds").query(Integer.class).single();
	}

	@Test
	void createGives201WithPaletteColorAndCode() throws Exception {
		String ala = player("Ala");
		create(ala, "Rozświetlacze")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.name").value("Rozświetlacze"))
				.andExpect(jsonPath("$.color").value(game.guild().colors().getFirst()))
				.andExpect(jsonPath("$.code").value(org.hamcrest.Matchers.matchesPattern("[A-HJ-NP-Z2-9]{6}")))
				.andExpect(jsonPath("$.members.length()").value(1))
				.andExpect(jsonPath("$.members[0].nick").value("Ala"))
				.andExpect(jsonPath("$.hexCount").value(0));

		mvc.perform(get("/api/guilds/mine").header(CurrentPlayer.HEADER, ala))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Rozświetlacze"));
	}

	@Test
	void takenNameGives409NameTakenAlsoIgnoringCase() throws Exception {
		create(player("Ala"), "Żarki").andExpect(status().isCreated());
		create(player("Bartek"), "Żarki")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("NAME_TAKEN"));
		create(player("Celina"), "żARKI")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("NAME_TAKEN"));
	}

	@Test
	void nameLengthOutside3To24Gives400Invalid() throws Exception {
		String ala = player("Ala");
		create(ala, "Ża").andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("INVALID"));
		create(ala, "a".repeat(25)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("INVALID"));
		create(ala, "   ").andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("INVALID"));
		create(ala, "Żar").andExpect(status().isCreated());
		assertThat(guildCount()).isEqualTo(1);
	}

	@Test
	void name24CharsIsAccepted() throws Exception {
		create(player("Ala"), "Ż".repeat(24)).andExpect(status().isCreated());
	}

	@Test
	void bannedWordGives400Invalid() throws Exception {
		create(player("Ala"), "Kurwiki Żorskie")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
		create(player("Ala2"), "F u c k")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
		assertThat(guildCount()).isZero();
	}

	@Test
	void playerInGuildCreatingSecondGives409AlreadyInGuild() throws Exception {
		String ala = player("Ala");
		create(ala, "Żarki").andExpect(status().isCreated());
		create(ala, "Druga")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("ALREADY_IN_GUILD"));
		assertThat(guildCount()).isEqualTo(1);
	}

	@Test
	void playerInGuildJoiningAnotherGives409AlreadyInGuild() throws Exception {
		String ala = player("Ala");
		String bartek = player("Bartek");
		create(ala, "Żarki").andExpect(status().isCreated());
		String code = createdCode(bartek, "Świetliki");
		join(ala, code).andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("ALREADY_IN_GUILD"));
	}

	@Test
	void thirtyFirstMemberGives409GuildFull() throws Exception {
		String code = createdCode(player("Szef"), "Pełna");
		for (int i = 2; i <= 30; i++) {
			join(player("Gracz" + i), code).andExpect(status().isOk());
		}
		assertThat(jdbc.sql("select count(*) from players where guild_id is not null").query(Integer.class).single())
				.isEqualTo(30);

		join(player("Gracz31"), code)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("GUILD_FULL"));
		assertThat(jdbc.sql("select guild_id is null from players where nick = 'Gracz31'").query(Boolean.class).single())
				.isTrue();
	}

	@Test
	void joinWithLowercaseCodeWorksAndReturnsGuild() throws Exception {
		String code = createdCode(player("Ala"), "Żarki");
		join(player("Bartek"), code.toLowerCase())
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Żarki"))
				.andExpect(jsonPath("$.members.length()").value(2));
	}

	@Test
	void unknownCodeGives404NotFound() throws Exception {
		join(player("Ala"), "ZZZZZZ").andExpect(status().isNotFound()).andExpect(jsonPath("$.error").value("NOT_FOUND"));
	}

	@Test
	void mineWithoutGuildGives404NotFound() throws Exception {
		mvc.perform(get("/api/guilds/mine").header(CurrentPlayer.HEADER, player("Ala")))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.error").value("NOT_FOUND"));
	}

	@Test
	void lastMemberLeavingDeletesGuildAndKeepsHexes() throws Exception {
		String ala = player("Ala");
		String bartek = player("Bartek");
		String code = createdCode(ala, "Żarki");
		join(bartek, code).andExpect(status().isOk());
		ownHex("Ala", "891e2a0a0a3ffff");

		leave(ala).andExpect(status().isNoContent());
		assertThat(guildCount()).isEqualTo(1);
		mvc.perform(get("/api/guilds/mine").header(CurrentPlayer.HEADER, ala)).andExpect(status().isNotFound());

		leave(bartek).andExpect(status().isNoContent());
		assertThat(guildCount()).isZero();
		assertThat(jdbc.sql("select count(*) from owned_hexes h join players p on p.id = h.owner_id where p.nick = 'Ala'")
				.query(Integer.class).single()).isEqualTo(1);
	}

	@Test
	void leaveWithoutGuildGives204() throws Exception {
		leave(player("Ala")).andExpect(status().isNoContent());
	}

	@Test
	void firstTwelveGuildsGetDistinctColorsAnd13thReusesLeastUsedFirstColor() throws Exception {
		List<String> colors = new ArrayList<>();
		for (int i = 1; i <= 12; i++) {
			String body = create(player("Gracz" + i), "Gildia " + i).andExpect(status().isCreated())
					.andReturn().getResponse().getContentAsString();
			colors.add(JsonPath.read(body, "$.color"));
		}
		assertThat(colors).doesNotHaveDuplicates().containsExactlyInAnyOrderElementsOf(game.guild().colors());

		// Audyt 2026-12-05: paleta 12 kolorów nie blokuje 13. gildii; remis → pierwszy kolor z palety.
		create(player("Gracz13"), "Gildia 13")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.color").value(game.guild().colors().getFirst()));
	}

	@Test
	void guildNameWithBidiOrZeroWidthCharactersGives400Invalid() throws Exception {
		create(player("Ala"), "Żar\u200Bki")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
		create(player("Bartek"), "Gildia\u202Eakot")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
	}

	@Test
	void freedColorIsReused() throws Exception {
		String ala = player("Ala");
		create(ala, "Żarki").andExpect(status().isCreated());
		leave(ala).andExpect(status().isNoContent());
		create(player("Bartek"), "Świetliki")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.color").value(game.guild().colors().getFirst()));
	}

	@Test
	void hexCountsComeFromOwnedHexes() throws Exception {
		String ala = player("Ala");
		String bartek = player("Bartek");
		String code = createdCode(ala, "Żarki");
		join(bartek, code).andExpect(status().isOk());
		ownHex("Ala", "hex-a1");
		ownHex("Bartek", "hex-b1");
		ownHex("Bartek", "hex-b2");
		ownHex("Bartek", "hex-b3");

		mvc.perform(get("/api/guilds/mine").header(CurrentPlayer.HEADER, ala))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.hexCount").value(4))
				.andExpect(jsonPath("$.members[0].nick").value("Bartek"))
				.andExpect(jsonPath("$.members[0].hexCount").value(3))
				.andExpect(jsonPath("$.members[1].nick").value("Ala"))
				.andExpect(jsonPath("$.members[1].hexCount").value(1));
	}

	@Test
	void missingTokenGives401() throws Exception {
		mvc.perform(get("/api/guilds/mine")).andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
		mvc.perform(post("/api/guilds").contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Żarki\"}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void missingNameGives400Invalid() throws Exception {
		mvc.perform(post("/api/guilds").header(CurrentPlayer.HEADER, player("Ala"))
				.contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
	}
}
