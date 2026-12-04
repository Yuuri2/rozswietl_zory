package hackathon.ksse.cmbtb.ranking;

import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Timestamp;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.common.IncomeSettler;
import hackathon.ksse.cmbtb.common.TokenHasher;
import hackathon.ksse.cmbtb.support.IntegrationTest;
import hackathon.ksse.cmbtb.support.MutableClock;

/** Ranking (R18): docs/PLAN.md C3 „Gotowe gdy”. */
@IntegrationTest
class RankingTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	MutableClock clock;

	@MockitoSpyBean
	IncomeSettler incomeSettler;

	private String viewerToken;
	private int hexSeq;
	private int colorSeq;

	@BeforeEach
	void clean() {
		jdbc.sql("delete from owned_hexes").update();
		jdbc.sql("delete from players").update();
		jdbc.sql("delete from guilds").update();
		clock.reset();
		clearInvocations(incomeSettler);
		hexSeq = 0;
		colorSeq = 0;
		viewerToken = player("Widz", 0, null);
	}

	private UUID guild(String name) {
		UUID id = UUID.randomUUID();
		jdbc.sql("insert into guilds (id, name, color, code, created_at) values (:id, :name, :color, :code, :at)")
				.param("id", id)
				.param("name", name)
				.param("color", "#00000" + Integer.toHexString(colorSeq))
				.param("code", "CODE" + String.format("%02d", colorSeq++))
				.param("at", Timestamp.from(clock.instant()))
				.update();
		return id;
	}

	private String player(String nick, double total, UUID guildId) {
		String token = TokenHasher.newToken();
		jdbc.sql("""
				insert into players (id, nick, token_hash, balance, total, guild_id, created_at)
				values (:id, :nick, :hash, 0, :total, :guild, :at)
				""")
				.param("id", UUID.randomUUID())
				.param("nick", nick)
				.param("hash", TokenHasher.hash(token))
				.param("total", total)
				.param("guild", guildId)
				.param("at", Timestamp.from(clock.instant()))
				.update();
		return token;
	}

	private void hexes(String nick, int count) {
		for (int i = 0; i < count; i++) {
			jdbc.sql("""
					insert into owned_hexes (hex, owner_id, claimed_at, settled_at)
					select :hex, id, :at, :at from players where nick = :nick
					""")
					.param("hex", "hex-" + hexSeq++)
					.param("nick", nick)
					.param("at", Timestamp.from(clock.instant()))
					.update();
		}
	}

	private ResultActions ranking() throws Exception {
		return mvc.perform(get("/api/ranking").header(CurrentPlayer.HEADER, viewerToken)).andExpect(status().isOk());
	}

	@Test
	void guildWith7HexesIsAboveGuildWith5EvenWithLowerTotal() throws Exception {
		UUID five = guild("Piątka");
		UUID seven = guild("Siódemka");
		player("P1", 5000, five);
		player("S1", 10, seven);
		player("S2", 10, seven);
		hexes("P1", 5);
		hexes("S1", 4);
		hexes("S2", 3);

		ranking()
				.andExpect(jsonPath("$.guilds.length()").value(2))
				.andExpect(jsonPath("$.guilds[0].name").value("Siódemka"))
				.andExpect(jsonPath("$.guilds[0].hexCount").value(7))
				.andExpect(jsonPath("$.guilds[0].total").value(20.0))
				.andExpect(jsonPath("$.guilds[1].name").value("Piątka"))
				.andExpect(jsonPath("$.guilds[1].hexCount").value(5))
				.andExpect(jsonPath("$.guilds[1].total").value(5000.0));
	}

	@Test
	void hexTieIsBrokenByMembersTotal() throws Exception {
		UUID poor = guild("Biedni");
		UUID rich = guild("Bogaci");
		player("B1", 100, poor);
		player("R1", 300, rich);
		player("R2", 200, rich);
		hexes("B1", 3);
		hexes("R1", 3);

		ranking()
				.andExpect(jsonPath("$.guilds[0].name").value("Bogaci"))
				.andExpect(jsonPath("$.guilds[0].total").value(500.0))
				.andExpect(jsonPath("$.guilds[1].name").value("Biedni"));
	}

	@Test
	void top20PlayersByTotalWithGuildName() throws Exception {
		UUID g = guild("Żarki");
		for (int i = 1; i <= 25; i++) {
			player("Gracz" + i, i * 10, i % 2 == 0 ? g : null);
		}

		ranking()
				.andExpect(jsonPath("$.players.length()").value(20))
				.andExpect(jsonPath("$.players[0].nick").value("Gracz25"))
				.andExpect(jsonPath("$.players[0].total").value(250.0))
				.andExpect(jsonPath("$.players[0].guildName").doesNotExist())
				.andExpect(jsonPath("$.players[1].nick").value("Gracz24"))
				.andExpect(jsonPath("$.players[1].guildName").value("Żarki"))
				.andExpect(jsonPath("$.players[19].nick").value("Gracz6"));
	}

	@Test
	void top10Guilds() throws Exception {
		for (int i = 1; i <= 12; i++) {
			UUID g = guild("Gildia" + i);
			player("Członek" + i, 0, g);
			hexes("Członek" + i, i % 6);
		}

		ranking()
				.andExpect(jsonPath("$.guilds.length()").value(10))
				.andExpect(jsonPath("$.guilds[0].hexCount").value(5))
				.andExpect(jsonPath("$.guilds[9].hexCount").value(1));
	}

	@Test
	void guildWithoutHexesHasZeroHexCount() throws Exception {
		UUID g = guild("Nowi");
		player("N1", 40, g);

		ranking()
				.andExpect(jsonPath("$.guilds[0].name").value("Nowi"))
				.andExpect(jsonPath("$.guilds[0].hexCount").value(0))
				.andExpect(jsonPath("$.guilds[0].total").value(40.0));
	}

	@Test
	void incomeIsSettledBeforeRanking() throws Exception {
		ranking();
		verify(incomeSettler, times(1)).settleAll();
	}

	@Test
	void missingTokenGives401() throws Exception {
		mvc.perform(get("/api/ranking")).andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
	}
}
