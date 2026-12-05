package hackathon.ksse.cmbtb.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;

import hackathon.ksse.cmbtb.support.IntegrationTest;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@IntegrationTest
@TestPropertySource(properties = {
		"app.admin.username=test-admin",
		"app.admin.password=test-admin-password-2026",
		"app.admin.session-hours=8"
})
class AdminLoginSecurityTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@MockitoSpyBean
	AdminAuthService auth;

	@MockitoSpyBean
	AdminPasswordHasher passwords;

	@BeforeEach
	void resetLoginAttemptsAndSpies() {
		jdbc.sql("delete from admin_login_attempts").update();
		jdbc.sql("delete from admin_sessions").update();
		clearInvocations(auth, passwords);
	}

	@Test
	void oversizedKnownLengthBodyIsRejectedBeforeAuthenticationOrPasswordHashing() throws Exception {
		String body = "{\"username\":\"test-admin\",\"password\":\""
				+ "x".repeat(4100) + "\"}";

		mvc.perform(post("/api/admin/session").with(ip("10.77.0.1"))
				.contentType(MediaType.APPLICATION_JSON)
				.content(body))
				.andExpect(status().isPayloadTooLarge())
				.andExpect(jsonPath("$.error").value("INVALID"));

		verifyNoInteractions(auth, passwords);
	}

	@Test
	void oversizedUnknownLengthChunkedBodyReturnsPayloadTooLargeJson() throws Exception {
		String body = "{\"username\":\"test-admin\",\"password\":\""
				+ "x".repeat(4100) + "\"}";

		mvc.perform(post("/api/admin/session").with(ip("10.77.0.6"))
				.contentType(MediaType.APPLICATION_JSON)
				.content(body)
				.with(request -> {
					var chunkedRequest = org.mockito.Mockito.spy(request);
					org.mockito.Mockito.doReturn(-1L).when(chunkedRequest).getContentLengthLong();
					chunkedRequest.addHeader("Transfer-Encoding", "chunked");
					return chunkedRequest;
				}))
				.andExpect(status().isPayloadTooLarge())
				.andExpect(jsonPath("$.error").value("INVALID"))
				.andExpect(jsonPath("$.message").value("Żądanie logowania jest zbyt duże"));

		verifyNoInteractions(auth, passwords);
	}

	@Test
	void loginFieldsAcceptTheirMaximumLengthsAndRejectLongerValues() throws Exception {
		String maximumUsername = "u".repeat(100);
		mvc.perform(post("/api/admin/session").with(ip("10.77.0.2"))
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"" + maximumUsername + "\",\"password\":\"wrong-password\"}"))
				.andExpect(status().isUnauthorized());

		mvc.perform(post("/api/admin/session").with(ip("10.77.0.3"))
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"test-admin\",\"password\":\"" + "p".repeat(256) + "\"}"))
				.andExpect(status().isUnauthorized());

		mvc.perform(post("/api/admin/session").with(ip("10.77.0.4"))
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"" + "u".repeat(101)
						+ "\",\"password\":\"wrong-password\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));

		mvc.perform(post("/api/admin/session").with(ip("10.77.0.5"))
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"test-admin\",\"password\":\"" + "p".repeat(257) + "\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("INVALID"));
	}

	@Test
	void accountAttemptLimitIsSharedAcrossSourceIpsAndRunsBeforePasswordHashing() throws Exception {
		for (int attempt = 1; attempt <= 5; attempt++) {
			mvc.perform(post("/api/admin/session").with(ip("10.77.1." + attempt))
					.contentType(MediaType.APPLICATION_JSON)
					.content("{\"username\":\"test-admin\",\"password\":\"wrong-password\"}"))
					.andExpect(status().isUnauthorized());
		}

		clearInvocations(auth, passwords);
		mvc.perform(post("/api/admin/session").with(ip("10.77.1.6"))
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"test-admin\",\"password\":\"wrong-password\"}"))
				.andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.error").value("RATE_LIMITED"));

		verifyNoInteractions(passwords);
		assertThat(jdbc.sql("select attempts from admin_login_attempts a "
				+ "join admin_users u on u.id = a.admin_id where u.username = 'test-admin'")
				.query(Integer.class).single()).isEqualTo(6);
	}

	@Test
	void unknownLengthStreamingBodyStopsAtTheLoginBodyLimit() throws Exception {
		byte[] body = new byte[10_000];
		AtomicInteger bytesRead = new AtomicInteger();
		ServletInputStream source = new ServletInputStream() {
			private final ByteArrayInputStream input = new ByteArrayInputStream(body);

			@Override
			public int read() {
				int value = input.read();
				if (value != -1) bytesRead.incrementAndGet();
				return value;
			}

			@Override
			public int read(byte[] bytes, int offset, int length) {
				int count = input.read(bytes, offset, length);
				if (count > 0) bytesRead.addAndGet(count);
				return count;
			}

			@Override
			public boolean isFinished() {
				return input.available() == 0;
			}

			@Override
			public boolean isReady() {
				return true;
			}

			@Override
			public void setReadListener(ReadListener listener) {}
		};
		HttpServletRequest request = org.mockito.Mockito.mock(HttpServletRequest.class);
		org.mockito.Mockito.when(request.getContentLengthLong()).thenReturn(-1L);
		org.mockito.Mockito.when(request.getRemoteAddr()).thenReturn("10.77.2.1");
		org.mockito.Mockito.when(request.getInputStream()).thenReturn(source);
		HttpServletResponse response = new org.springframework.mock.web.MockHttpServletResponse();
		AdminLoginRateLimitFilter filter = new AdminLoginRateLimitFilter();

		assertThatThrownBy(() -> filter.doFilterInternal(request, response,
				(servletRequest, servletResponse) -> servletRequest.getInputStream().readAllBytes()))
				.isInstanceOf(IOException.class)
				.hasMessage("Admin login request body exceeds the allowed size");
		assertThat(bytesRead).hasValue(4097);
	}

	private static org.springframework.test.web.servlet.request.RequestPostProcessor ip(String address) {
		return request -> {
			request.setRemoteAddr(address);
			return request;
		};
	}
}
