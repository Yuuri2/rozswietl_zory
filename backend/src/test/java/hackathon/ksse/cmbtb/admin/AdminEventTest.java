package hackathon.ksse.cmbtb.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.common.TokenHasher;
import hackathon.ksse.cmbtb.data.GameDataCatalog;
import hackathon.ksse.cmbtb.event.EventService;
import hackathon.ksse.cmbtb.support.IntegrationTest;
import hackathon.ksse.cmbtb.support.MutableClock;

@IntegrationTest
@TestPropertySource(properties = {
		"app.admin.username=test-admin",
		"app.admin.password=test-admin-password-2026",
		"app.admin.session-hours=8"
})
class AdminEventTest {

	private static final String ADMIN_PASSWORD = "test-admin-password-2026";

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	MutableClock clock;

	@Autowired
	GameDataCatalog gameData;

	@Autowired
	EventService systemEvents;

	@BeforeEach
	void resetAdminEventsAndClock() {
		jdbc.sql("delete from admin_events").update();
		jdbc.sql("delete from admin_sessions").update();
		jdbc.sql("delete from admin_login_attempts").update();
		clock.reset();
	}

	@Test
	void adminAuthenticationIsSeparateAndStoresOnlyPasswordAndSessionHashes() throws Exception {
		String playerToken = registerPlayer("AdminTestPlayer");
		mvc.perform(get("/api/admin/events").header(CurrentPlayer.HEADER, playerToken))
				.andExpect(status().isUnauthorized());
		mvc.perform(get("/api/admin/events").header(CurrentAdmin.HEADER, playerToken))
				.andExpect(status().isUnauthorized());

		String adminToken = login("10.41.0.1", "test-admin", ADMIN_PASSWORD);
		assertThat(adminToken).hasSize(43).matches("[A-Za-z0-9_-]+");
		String passwordHash = jdbc.sql("select password_hash from admin_users where username = 'test-admin'")
				.query(String.class).single();
		assertThat(passwordHash).doesNotContain(ADMIN_PASSWORD).matches("\\d+\\$[^$]+\\$[^$]+");
		String sessionHash = jdbc.sql("select token_hash from admin_sessions")
				.query(String.class).single();
		assertThat(sessionHash).isEqualTo(TokenHasher.hash(adminToken)).isNotEqualTo(adminToken)
				.matches("[0-9a-f]{64}");

		mvc.perform(get("/api/admin/events").header(CurrentAdmin.HEADER, adminToken))
				.andExpect(status().isOk());
		mvc.perform(get("/api/me").header(CurrentPlayer.HEADER, adminToken))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void sixthAdminLoginAttemptFromOneIpIsRateLimited() throws Exception {
		for (int attempt = 1; attempt <= 5; attempt++) {
			mvc.perform(post("/api/admin/session").with(ip("10.41.0.2"))
					.contentType(MediaType.APPLICATION_JSON)
					.content("{\"username\":\"test-admin\",\"password\":\"wrong-password\"}"))
					.andExpect(status().isUnauthorized());
		}
		mvc.perform(post("/api/admin/session").with(ip("10.41.0.2"))
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"test-admin\",\"password\":\"wrong-password\"}"))
				.andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.error").value("RATE_LIMITED"));

		mvc.perform(post("/api/admin/session").with(ip("10.41.0.3"))
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"test-admin\",\"password\":\"wrong-password\"}"))
				.andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.error").value("RATE_LIMITED"));
	}

	@Test
	void adminCanCreateUpdateAndCancelScheduledAndActiveEvents() throws Exception {
		String token = login("10.41.0.4", "test-admin", ADMIN_PASSWORD);
		Instant startsAt = nextNonConflictingHour();
		String hex = firstNonConflictingHex(startsAt);

		String created = requestJson(hex, "Spotkanie", "Opis", "25.50", startsAt, startsAt.plusSeconds(3600));
		String id = mvc.perform(post("/api/admin/events").header(CurrentAdmin.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON).content(created))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.status").value("SCHEDULED"))
				.andExpect(jsonPath("$.rewardPoints").value(25.5))
				.andReturn().getResponse().getContentAsString();
		UUID eventId = tools.jackson.databind.json.JsonMapper.builder().build()
				.readTree(id).get("id").asString().transform(UUID::fromString);

		mvc.perform(get("/api/admin/events").header(CurrentAdmin.HEADER, token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(eventId.toString()));

		mvc.perform(put("/api/admin/events/" + eventId).header(CurrentAdmin.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(requestJson(hex, "Zmienione spotkanie", "Nowy opis", "40", startsAt,
						startsAt.plusSeconds(3600))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Zmienione spotkanie"))
				.andExpect(jsonPath("$.rewardPoints").value(40));

		mvc.perform(delete("/api/admin/events/" + eventId).header(CurrentAdmin.HEADER, token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("CANCELLED"))
				.andExpect(jsonPath("$.cancelledAt").isNotEmpty());

		Instant activeStart = nextNonConflictingHourWithinSession();
		String activeHex = firstNonConflictingHex(activeStart);
		String activeResponse = mvc.perform(post("/api/admin/events").header(CurrentAdmin.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(requestJson(activeHex, "Aktywne", "Opis", "10", activeStart,
						activeStart.plusSeconds(3600))))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		UUID activeId = tools.jackson.databind.json.JsonMapper.builder().build()
				.readTree(activeResponse).get("id").asString().transform(UUID::fromString);

		clock.set(activeStart);
		mvc.perform(get("/api/admin/events").header(CurrentAdmin.HEADER, token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == '" + activeId + "')].status").value("ACTIVE"));
		mvc.perform(delete("/api/admin/events/" + activeId).header(CurrentAdmin.HEADER, token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("CANCELLED"));
		mvc.perform(put("/api/admin/events/" + activeId).header(CurrentAdmin.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(requestJson(activeHex, "Edycja aktywnego", "Opis", "10", activeStart,
						activeStart.plusSeconds(3600))))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("INVALID"));
	}

	@Test
	void rejectsInvalidTimesCityAndOverlapsWithSystemOrAdminEvents() throws Exception {
		String token = login("10.41.0.5", "test-admin", ADMIN_PASSWORD);
		Instant now = clock.instant();
		String systemHex = systemEvents.activeEvents().getFirst().hex();

		mvc.perform(post("/api/admin/events").header(CurrentAdmin.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(requestJson(systemHex, "Kolizja systemowa", "Opis", "20", now,
						now.plusSeconds(1800))))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("EVENT_CONFLICT"));

		Instant startsAt = nextNonConflictingHour();
		String hex = firstNonConflictingHex(startsAt);
		String valid = requestJson(hex, "Zaplanowane", "Opis", "20", startsAt,
				startsAt.plusSeconds(3600));
		mvc.perform(post("/api/admin/events").header(CurrentAdmin.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON).content(valid))
				.andExpect(status().isCreated());

		mvc.perform(post("/api/admin/events").header(CurrentAdmin.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(requestJson(hex, "Nakładające się", "Opis", "20",
						startsAt.plusSeconds(30), startsAt.plusSeconds(1800))))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("EVENT_CONFLICT"));

		mvc.perform(post("/api/admin/events").header(CurrentAdmin.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(requestJson(hex, "Złe daty", "Opis", "20",
						startsAt.plusSeconds(3600), startsAt)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
		mvc.perform(post("/api/admin/events").header(CurrentAdmin.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(requestJson("not-a-city-hex", "Poza miastem", "Opis", "20",
						startsAt, startsAt.plusSeconds(3600))))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("NOT_IN_CITY"));
	}

	@Test
	void publicEventsExposeAdminDetailsAndFirstVisitAwardsFixedRewardOnlyOnce() throws Exception {
		String adminToken = login("10.41.0.6", "test-admin", ADMIN_PASSWORD);
		String playerToken = registerPlayer("EventPlayer");
		Instant startsAt = clock.instant();
		String hex = firstNonConflictingHex(startsAt);
		double reward = 73.5;

		String created = mvc.perform(post("/api/admin/events").header(CurrentAdmin.HEADER, adminToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(requestJson(hex, "Wizyta specjalna", "Szczegóły wydarzenia", "73.50",
						startsAt, startsAt.plusSeconds(3600))))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		String eventId = tools.jackson.databind.json.JsonMapper.builder().build()
				.readTree(created).get("id").asString();

		mvc.perform(get("/api/events").header(CurrentPlayer.HEADER, playerToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == '" + eventId + "')].source").value("ADMIN"))
				.andExpect(jsonPath("$[?(@.id == '" + eventId + "')].title").value("Wizyta specjalna"))
				.andExpect(jsonPath("$[?(@.id == '" + eventId + "')].description").value("Szczegóły wydarzenia"))
				.andExpect(jsonPath("$[?(@.id == '" + eventId + "')].rewardPoints").value(reward))
				.andExpect(jsonPath("$[?(@.id == '" + eventId + "')].multiplier").value(1));

		postVisit(playerToken, hex)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.points").value(10))
				.andExpect(jsonPath("$.eventBonus").value(reward))
				.andExpect(jsonPath("$.balance").value(10 + reward));
		postVisit(playerToken, hex)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.points").value(0))
				.andExpect(jsonPath("$.eventBonus").value(0))
				.andExpect(jsonPath("$.balance").value(10 + reward));
		assertThat(jdbc.sql("select count(*) from event_claims where event_id = :id")
				.param("id", eventId).query(Integer.class).single()).isEqualTo(1);
	}

	private String login(String address, String username, String password) throws Exception {
		String response = mvc.perform(post("/api/admin/session").with(ip(address))
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}"))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		return tools.jackson.databind.json.JsonMapper.builder().build().readTree(response)
				.get("token").asString();
	}

	private String registerPlayer(String nick) throws Exception {
		String response = mvc.perform(post("/api/players")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"" + nick + "\"}"))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		return tools.jackson.databind.json.JsonMapper.builder().build().readTree(response)
				.get("token").asString();
	}

	private org.springframework.test.web.servlet.ResultActions postVisit(String token, String hex)
			throws Exception {
		return mvc.perform(post("/api/visits").header(CurrentPlayer.HEADER, token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"hex\":\"" + hex + "\",\"accuracy\":25}"));
	}

	private Instant nextNonConflictingHour() {
		Instant candidate = clock.instant().plus(Duration.ofDays(1)).truncatedTo(java.time.temporal.ChronoUnit.HOURS);
		for (int hour = 0; hour < 1000; hour++, candidate = candidate.plusSeconds(3600)) {
			for (String hex : gameData.hexGrid().cells()) {
				if (!systemEvents.hasGeneratedEventOverlap(hex, candidate, candidate.plusSeconds(3600))) {
					return candidate;
				}
			}
		}
		throw new AssertionError("Could not find a future hour without a generated system event");
	}

	private Instant nextNonConflictingHourWithinSession() {
		Instant candidate = clock.instant().truncatedTo(java.time.temporal.ChronoUnit.HOURS).plusSeconds(3600);
		for (int hour = 0; hour < 7; hour++, candidate = candidate.plusSeconds(3600)) {
			for (String hex : gameData.hexGrid().cells()) {
				if (!systemEvents.hasGeneratedEventOverlap(hex, candidate, candidate.plusSeconds(3600))) {
					return candidate;
				}
			}
		}
		throw new AssertionError("Could not find a conflict-free hour before the admin session expires");
	}

	private String firstNonConflictingHex(Instant startsAt) {
		return gameData.hexGrid().cells().stream()
				.filter(hex -> !systemEvents.hasGeneratedEventOverlap(hex, startsAt, startsAt.plusSeconds(3600)))
				.findFirst()
				.orElseThrow(() -> new AssertionError("Could not find a non-conflicting city hex"));
	}

	private static String requestJson(
			String hex, String title, String description, String reward, Instant startsAt, Instant endsAt) {
		return "{\"hex\":\"" + hex + "\",\"title\":\"" + title + "\",\"description\":\"" + description
				+ "\",\"rewardPoints\":" + new BigDecimal(reward).toPlainString()
				+ ",\"startsAt\":\"" + startsAt + "\",\"endsAt\":\"" + endsAt + "\"}";
	}

	private static org.springframework.test.web.servlet.request.RequestPostProcessor ip(String address) {
		return request -> {
			request.setRemoteAddr(address);
			return request;
		};
	}
}
