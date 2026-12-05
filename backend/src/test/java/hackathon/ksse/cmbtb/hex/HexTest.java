package hackathon.ksse.cmbtb.hex;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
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
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class HexTest {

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
	void claimRequiresPresenceAllowsZorekHexAndRejectsOccupiedHexes() throws Exception {
		String absent = registerAndGetToken("Absent");
		String hex = ordinaryHex(0);
		claim(absent, hex).andExpect(status().isForbidden()).andExpect(jsonPath("$.error").value("NOT_PRESENT"));

		String zorekHex = gameData.zorki().get(0).hex();
		String zorekPlayer = registerAndGetToken("Zorek");
		claim(zorekPlayer, zorekHex).andExpect(status().isForbidden()).andExpect(jsonPath("$.error").value("NOT_PRESENT"));
		postVisit(zorekPlayer, zorekHex).andExpect(status().isOk());
		claim(zorekPlayer, zorekHex).andExpect(status().isOk()).andExpect(jsonPath("$.hex").value(zorekHex));
		// Heks Żorka ma właściciela, ale Żorka nadal odbiera każdy obecny gracz (R8).
		String collector = registerAndGetToken("Collector");
		postVisit(collector, zorekHex).andExpect(status().isOk());
		mvc.perform(post("/api/zorki/{id}/collect", gameData.zorki().get(0).id()).header("X-Player-Token", collector))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.points").value(50));

		String owner = registerAndGetToken("Owner");
		String other = registerAndGetToken("Other");
		postVisit(owner, hex).andExpect(status().isOk());
		claim(owner, hex).andExpect(status().isOk());
		postVisit(other, hex).andExpect(status().isOk());
		claim(other, hex).andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("NOT_FREE"));
	}

	@Test
	void claimRejectsSixthHexAndClaimedHexAppearsInMe() throws Exception {
		String token = registerAndGetToken("SixHex");
		for (int index = 0; index < 5; index++) {
			String hex = ordinaryHex(index);
			postVisit(token, hex).andExpect(status().isOk());
			claim(token, hex).andExpect(status().isOk());
		}
		String sixthHex = ordinaryHex(5);
		postVisit(token, sixthHex).andExpect(status().isOk());
		claim(token, sixthHex)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("LIMIT_REACHED"));

		var me = JSON.readTree(mvc.perform(get("/api/me").header(CurrentPlayer.HEADER, token))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString());
		assertThat(me.path("hexes")).hasSize(5);
		assertThat(me.path("hexes").get(0).path("hex").asString()).isNotBlank();
	}

	@Test
	void lazyIncomeSettles120FirstDay114SecondDay1260OverTwentyDaysAndZeroOnDayTwentyOne()
			throws Exception {
		String token = registerAndGetToken("Income");
		String hex = ordinaryHex(0);
		postVisit(token, hex).andExpect(status().isOk());
		claim(token, hex).andExpect(status().isOk());
		setBalance("Income", 0);

		clock.advance(Duration.ofDays(1));
		assertThat(meBalance(token)).isCloseTo(120.0, within(0.000001));
		clock.advance(Duration.ofDays(1));
		assertThat(meBalance(token)).isCloseTo(234.0, within(0.000001));
		clock.advance(Duration.ofDays(18));
		assertThat(meBalance(token)).isCloseTo(1260.0, within(0.000001));
		clock.advance(Duration.ofDays(1));
		assertThat(meBalance(token)).isCloseTo(1260.0, within(0.000001));
	}

	@Test
	void newOwnerStartsDecayAtFullIncomeAfterCapture() throws Exception {
		String defender = registerAndGetToken("Defender");
		String attacker = registerAndGetToken("Attacker");
		String hex = ordinaryHex(0);
		postVisit(defender, hex).andExpect(status().isOk());
		claim(defender, hex).andExpect(status().isOk());

		clock.advance(Duration.ofDays(3));
		postVisit(attacker, hex).andExpect(status().isOk());
		setBalance("Attacker", 51);
		attack(attacker, hex, 51).andExpect(status().isOk()).andExpect(jsonPath("$.captured").value(true));

		clock.advance(Duration.ofDays(1));
		assertThat(meBalance(attacker)).isCloseTo(120.0, within(0.000001));
	}

	@Test
	void upgradesChargeEverySpecifiedCostAndExposeIncomeAndDefenseValues() throws Exception {
		String token = registerAndGetToken("Upgrader");
		String incomeHex = ordinaryHex(0);
		String defenseHex = ordinaryHex(1);
		postVisit(token, incomeHex).andExpect(status().isOk());
		claim(token, incomeHex).andExpect(status().isOk());
		postVisit(token, defenseHex).andExpect(status().isOk());
		claim(token, defenseHex).andExpect(status().isOk());
		setBalance("Upgrader", 4850);

		double[] expectedBalances = {4800, 4600, 4150, 3350, 2100};
		for (int level = 1; level <= 5; level++) {
			upgrade(token, incomeHex, "INCOME")
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.hex.level").value(level))
					.andExpect(jsonPath("$.balance").value(expectedBalances[level - 1]));
		}
		upgrade(token, incomeHex, "INCOME")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("MAX_LEVEL"));
		var me = JSON.readTree(mvc.perform(get("/api/me").header(CurrentPlayer.HEADER, token))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
		assertThat(me.path("hexes").toString()).contains("\"incomePerHour\":17.5");

		for (int level = 1; level <= 3; level++) {
			var result = upgrade(token, defenseHex, "DEFENSE")
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.hex.level").value(level));
			if (level == 3) {
				result.andExpect(jsonPath("$.hex.defense").value(350));
			}
		}
	}

	@Test
	void upgradeRejectsLockedPathAndInsufficientBalance() throws Exception {
		String token = registerAndGetToken("PathLock");
		String hex = ordinaryHex(0);
		postVisit(token, hex).andExpect(status().isOk());
		claim(token, hex).andExpect(status().isOk());
		setBalance("PathLock", 50);

		upgrade(token, hex, "DEFENSE").andExpect(status().isOk());
		upgrade(token, hex, "INCOME")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("PATH_LOCKED"));
		upgrade(token, hex, "DEFENSE")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("NOT_ENOUGH_POINTS"));
	}

	@Test
	void attacksAccumulateDamageCaptureResetUpgradesAndGrantShield() throws Exception {
		String defender = registerAndGetToken("Defend");
		String attacker = registerAndGetToken("Strike");
		String thirdPlayer = registerAndGetToken("Third");
		String hex = ordinaryHex(0);
		postVisit(defender, hex).andExpect(status().isOk());
		claim(defender, hex).andExpect(status().isOk());
		setBalance("Defend", 50);
		upgrade(defender, hex, "INCOME")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.hex.level").value(1));
		postVisit(attacker, hex).andExpect(status().isOk());
		setBalance("Strike", 100);

		attack(attacker, hex, 50)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.captured").value(false))
				.andExpect(jsonPath("$.damage").value(50))
				.andExpect(jsonPath("$.balance").value(50));
		attack(attacker, hex, 1)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.captured").value(true))
				.andExpect(jsonPath("$.damage").value(0))
				.andExpect(jsonPath("$.balance").value(49));

		var me = JSON.readTree(mvc.perform(get("/api/me").header(CurrentPlayer.HEADER, attacker))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
		assertThat(me.path("hexes").get(0).path("level").asInt()).isZero();
		assertThat(me.path("hexes").get(0).path("path").isNull()).isTrue();
		assertThat(me.path("hexes").get(0).path("shieldUntil").asString())
				.isEqualTo(clock.instant().plus(Duration.ofMinutes(30)).toString());

		postVisit(thirdPlayer, hex).andExpect(status().isOk());
		attack(thirdPlayer, hex, 1)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("SHIELDED"));
	}

	@Test
	void damageExpiresAfterSixtyOneMinutesAndCannotCaptureWithOnePoint() throws Exception {
		String defender = registerAndGetToken("OldOwner");
		String attacker = registerAndGetToken("OldDamage");
		String hex = ordinaryHex(0);
		postVisit(defender, hex).andExpect(status().isOk());
		claim(defender, hex).andExpect(status().isOk());
		setBalance("OldDamage", 100);
		postVisit(attacker, hex).andExpect(status().isOk());

		attack(attacker, hex, 50).andExpect(status().isOk()).andExpect(jsonPath("$.damage").value(50));
		clock.advance(Duration.ofMinutes(61));
		postVisit(attacker, hex).andExpect(status().isOk());
		attack(attacker, hex, 1)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.captured").value(false))
				.andExpect(jsonPath("$.damage").value(1));
		assertThat(jdbc.sql("select owner_id = (select id from players where nick = 'OldOwner') from owned_hexes where hex = :hex")
				.param("hex", hex).query(Boolean.class).single()).isTrue();
	}

	@Test
	void playersInSameGuildCannotAttackEachOther() throws Exception {
		String owner = registerAndGetToken("GuildOwner");
		String member = registerAndGetToken("GuildMember");
		UUID guild = createGuild();
		assignGuild("GuildOwner", guild);
		assignGuild("GuildMember", guild);
		String hex = ordinaryHex(0);
		postVisit(owner, hex).andExpect(status().isOk());
		claim(owner, hex).andExpect(status().isOk());
		postVisit(member, hex).andExpect(status().isOk());

		attack(member, hex, 1)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("SAME_GUILD"));
	}

	@Test
	void abandonRemovesHexWithoutReturningPoints() throws Exception {
		String token = registerAndGetToken("Abandon");
		String hex = ordinaryHex(0);
		postVisit(token, hex).andExpect(status().isOk());
		claim(token, hex).andExpect(status().isOk());
		setBalance("Abandon", 23);

		mvc.perform(delete("/api/hexes/" + hex).header(CurrentPlayer.HEADER, token))
				.andExpect(status().isNoContent());
		assertThat(meBalance(token)).isEqualTo(23.0);
		assertThat(jdbc.sql("select count(*) from owned_hexes where hex = :hex")
				.param("hex", hex).query(Integer.class).single()).isZero();
	}

	private String ordinaryHex(int index) {
		int ordinaryHexIndex = 0;
		for (String hex : gameData.hexGrid().cells()) {
			boolean isZorekHex = gameData.zorki().stream().anyMatch(zorek -> zorek.hex().equals(hex));
			if (!isZorekHex && ordinaryHexIndex++ == index) {
				return hex;
			}
		}
		throw new AssertionError("No ordinary city hex at index " + index);
	}

	private String registerAndGetToken(String nick) throws Exception {
		String response = mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"" + nick + "\"}"))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		return JSON.readTree(response).get("token").asString();
	}

	private org.springframework.test.web.servlet.ResultActions postVisit(String token, String hex) throws Exception {
		return mvc.perform(post("/api/visits")
				.header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"hex\":\"" + hex + "\",\"accuracy\":20}"));
	}

	private org.springframework.test.web.servlet.ResultActions claim(String token, String hex) throws Exception {
		return mvc.perform(post("/api/hexes/" + hex + "/claim").header(CurrentPlayer.HEADER, token));
	}

	private org.springframework.test.web.servlet.ResultActions upgrade(String token, String hex, String path)
			throws Exception {
		return mvc.perform(post("/api/hexes/" + hex + "/upgrade")
				.header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"path\":\"" + path + "\"}"));
	}

	private org.springframework.test.web.servlet.ResultActions attack(String token, String hex, int points)
			throws Exception {
		return mvc.perform(post("/api/hexes/" + hex + "/attack")
				.header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"points\":" + points + "}"));
	}

	private void setBalance(String nick, double balance) {
		jdbc.sql("update players set balance = :balance where nick = :nick")
				.param("balance", balance).param("nick", nick).update();
	}

	private double meBalance(String token) throws Exception {
		String body = mvc.perform(get("/api/me").header(CurrentPlayer.HEADER, token))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		return JSON.readTree(body).path("balance").asDouble();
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
