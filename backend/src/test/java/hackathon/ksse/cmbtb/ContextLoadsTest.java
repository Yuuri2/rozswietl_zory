package hackathon.ksse.cmbtb;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

import hackathon.ksse.cmbtb.common.GameProperties;
import hackathon.ksse.cmbtb.common.IncomeSettler;
import hackathon.ksse.cmbtb.support.IntegrationTest;
import hackathon.ksse.cmbtb.support.MutableClock;

@IntegrationTest
class ContextLoadsTest {

	@Autowired
	JdbcClient jdbc;

	@Autowired
	GameProperties game;

	@Autowired
	Clock clock;

	@Autowired
	IncomeSettler incomeSettler;

	@Test
	void flywayCreatesSchemaV1() {
		List<String> tables = jdbc.sql("""
				select table_name from information_schema.tables
				where table_schema = 'public' and table_name <> 'flyway_schema_history'
				order by table_name""").query(String.class).list();

		assertThat(tables).contains("event_claims", "guilds", "owned_hexes", "player_last_hex", "players", "visits",
				"zorek_collections");
	}

	@Test
	void gamePropertiesHaveSpecDefaults() {
		// SPEC R26: wartości startowe
		assertThat(game.revealHours()).isEqualTo(12);
		assertThat(game.discoveryPoints()).isEqualTo(10);
		assertThat(game.presenceMinutes()).isEqualTo(2);
		assertThat(game.visit().maxAccuracy()).isEqualTo(50);
		assertThat(game.player().nickMin()).isEqualTo(3);
		assertThat(game.player().nickMax()).isEqualTo(16);
		assertThat(game.events().count()).isEqualTo(5);
		assertThat(game.events().multipliers()).containsExactly(2, 3, 5);
		assertThat(game.events().durationMinutes()).isEqualTo(60);
		assertThat(game.events().bonusFactor()).isEqualTo(20);
		assertThat(game.zorek().points()).isEqualTo(50);
		assertThat(game.zorek().cooldownHours()).isEqualTo(12);
		assertThat(game.hex().maxPerPlayer()).isEqualTo(5);
		assertThat(game.hex().baseIncome()).isEqualTo(5.0);
		assertThat(game.hex().decayPerDay()).isEqualTo(0.05);
		assertThat(game.hex().maxLevel()).isEqualTo(5);
		assertThat(game.hex().upgradeCostFactor()).isEqualTo(50);
		assertThat(game.hex().incomeLevelFactor()).isEqualTo(0.5);
		assertThat(game.hex().baseDefense()).isEqualTo(50);
		assertThat(game.hex().defensePerLevel()).isEqualTo(100);
		assertThat(game.hex().shieldMinutes()).isEqualTo(30);
		assertThat(game.hex().damageMinutes()).isEqualTo(60);
		assertThat(game.guild().nameMin()).isEqualTo(3);
		assertThat(game.guild().nameMax()).isEqualTo(24);
		assertThat(game.guild().maxMembers()).isEqualTo(30);
		assertThat(game.guild().codeLength()).isEqualTo(6);
		assertThat(game.guild().colors()).hasSize(12).doesNotHaveDuplicates();
		assertThat(game.ranking().topPlayers()).isEqualTo(20);
		assertThat(game.ranking().topGuilds()).isEqualTo(10);
	}

	@Test
	void clockIsMutableInTests() {
		assertThat(clock).isInstanceOf(MutableClock.class);
	}

	@Test
	void naiveIncomeSettlerIsAvailable() {
		incomeSettler.settleAll();
	}
}
