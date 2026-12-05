package hackathon.ksse.cmbtb.common;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import hackathon.ksse.cmbtb.support.IntegrationTest;

/** Limit zapytań na IP (audyt bezpieczeństwa 2026-12-05), włączony jak na produkcji. */
@IntegrationTest
@TestPropertySource(properties = "app.rate-limit.enabled=true")
class RateLimitTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	void cleanPlayers() {
		jdbc.sql("delete from players").update();
	}

	@Test
	void thirtyFirstRegistrationFromOneIpWithinTenMinutesGives429RateLimited() throws Exception {
		for (int i = 1; i <= RateLimitFilter.REGISTER_PER_10_MIN; i++) {
			register("10.0.0.1", "limit" + i).andExpect(status().isCreated());
		}
		register("10.0.0.1", "limit31")
				.andExpect(status().isTooManyRequests())
				.andExpect(header().exists("Retry-After"))
				.andExpect(jsonPath("$.error").value("RATE_LIMITED"));

		// Inny adres IP ma własny limit.
		register("10.0.0.2", "inny1").andExpect(status().isCreated());
	}

	@Test
	void apiReadsAreLimitedPerMinuteButStaticDataIsNot() throws Exception {
		for (int i = 1; i <= RateLimitFilter.API_PER_MINUTE; i++) {
			mvc.perform(get("/api/hexes").with(ip("10.0.0.3"))).andExpect(status().isOk());
		}
		mvc.perform(get("/api/hexes").with(ip("10.0.0.3"))).andExpect(status().isTooManyRequests());
		mvc.perform(get("/data/hexes.json").with(ip("10.0.0.3"))).andExpect(status().isOk());
	}

	private ResultActions register(String ip, String nick) throws Exception {
		return mvc.perform(post("/api/players").with(ip(ip))
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nick\":\"" + nick + "\"}"));
	}

	private static org.springframework.test.web.servlet.request.RequestPostProcessor ip(String address) {
		return request -> {
			request.setRemoteAddr(address);
			return request;
		};
	}
}
