package hackathon.ksse.cmbtb.admin;

import java.io.IOException;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import hackathon.ksse.cmbtb.common.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.ReadListener;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class AdminLoginRateLimitFilter extends OncePerRequestFilter {

	private static final long WINDOW_MS = 60_000;
	private static final int MAX_ATTEMPTS = 5;
	private static final long MAX_BODY_BYTES = 4096;
	private final Map<String, Window> windows = new ConcurrentHashMap<>();

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		return !"POST".equals(request.getMethod()) || !"/api/admin/session".equals(request.getRequestURI());
	}

	@Override
	protected void doFilterInternal(
			HttpServletRequest request,
			HttpServletResponse response,
			FilterChain chain) throws ServletException, IOException {
		if (request.getContentLengthLong() > MAX_BODY_BYTES) {
			response.setStatus(413);
			writeError(response, "Żądanie logowania jest zbyt duże");
			return;
		}
		long now = System.currentTimeMillis();
		Window window = windows.compute(request.getRemoteAddr(), (key, previous) ->
				previous == null || now - previous.start() >= WINDOW_MS
						? new Window(now, 1)
						: new Window(previous.start(), previous.attempts() + 1));
		if (window.attempts() > MAX_ATTEMPTS) {
			response.setStatus(429);
			response.setHeader("Retry-After", String.valueOf(Math.max(1, (window.start() + WINDOW_MS - now) / 1000)));
			writeError(response, "Za dużo prób logowania, spróbuj za chwilę", ErrorCode.RATE_LIMITED.name());
			return;
		}
		chain.doFilter(new BoundedBodyRequest(request), response);
	}

	private static void writeError(HttpServletResponse response, String message) throws IOException {
		writeError(response, message, ErrorCode.INVALID.name());
	}

	private static void writeError(HttpServletResponse response, String message, String code) throws IOException {
		response.setContentType("application/json");
		response.setCharacterEncoding("UTF-8");
		response.getWriter().write("{\"error\":\"" + code + "\",\"message\":\"" + message + "\"}");
	}

	@Scheduled(fixedDelay = WINDOW_MS)
	void removeExpiredWindows() {
		long now = System.currentTimeMillis();
		windows.values().removeIf(window -> now - window.start() > WINDOW_MS);
	}

	private record Window(long start, int attempts) {}

	private static final class BoundedBodyRequest extends HttpServletRequestWrapper {

		private ServletInputStream input;

		private BoundedBodyRequest(HttpServletRequest request) {
			super(request);
		}

		@Override
		public ServletInputStream getInputStream() throws IOException {
			if (input == null) input = new BoundedInputStream(super.getInputStream());
			return input;
		}

		@Override
		public BufferedReader getReader() throws IOException {
			return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
		}
	}

	private static final class BoundedInputStream extends ServletInputStream {

		private final ServletInputStream source;
		private long bytesRead;

		private BoundedInputStream(ServletInputStream source) {
			this.source = source;
		}

		@Override
		public int read() throws IOException {
			if (bytesRead >= MAX_BODY_BYTES) {
				if (source.read() == -1) return -1;
				throw new AdminRequestTooLargeException();
			}
			int value = source.read();
			if (value != -1) bytesRead++;
			return value;
		}

		@Override
		public int read(byte[] bytes, int offset, int length) throws IOException {
			if (bytesRead >= MAX_BODY_BYTES) return read() == -1 ? -1 : 0;
			int permitted = (int) Math.min(length, MAX_BODY_BYTES - bytesRead + 1);
			int count = source.read(bytes, offset, permitted);
			if (count < 0) return count;
			if (count > MAX_BODY_BYTES - bytesRead) {
				throw new AdminRequestTooLargeException();
			}
			bytesRead += count;
			return count;
		}

		@Override
		public boolean isFinished() {
			return source.isFinished();
		}

		@Override
		public boolean isReady() {
			return source.isReady();
		}

		@Override
		public void setReadListener(ReadListener listener) {
			source.setReadListener(listener);
		}
	}
}
