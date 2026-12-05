package hackathon.ksse.cmbtb.common;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Limit zapytań na IP (audyt bezpieczeństwa 2026-12-05): okno stałe w pamięci, jedna instancja aplikacji na VM.
 * Włączany na produkcji ({@code APP_RATE_LIMIT_ENABLED=true}); IP klienta z {@code X-Forwarded-For} od Caddy
 * ({@code SERVER_FORWARD_HEADERS_STRATEGY=native}). Limity są hojne: wielu graczy bywa za jednym NAT-em.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@ConditionalOnProperty(name = "app.rate-limit.enabled", havingValue = "true")
public class RateLimitFilter extends OncePerRequestFilter {

	static final int API_PER_MINUTE = 600;
	static final int REGISTER_PER_10_MIN = 30;
	private static final long MINUTE_MS = 60_000;
	private static final long TEN_MINUTES_MS = 600_000;

	private final Map<String, Window> windows = new ConcurrentHashMap<>();

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		return !request.getRequestURI().startsWith("/api/");
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		boolean register = "POST".equals(request.getMethod()) && "/api/players".equals(request.getRequestURI());
		long windowMs = register ? TEN_MINUTES_MS : MINUTE_MS;
		int limit = register ? REGISTER_PER_10_MIN : API_PER_MINUTE;
		long now = System.currentTimeMillis();
		Window window = windows.compute((register ? "reg:" : "api:") + request.getRemoteAddr(),
				(key, old) -> old == null || now - old.start() >= windowMs
						? new Window(now, 1)
						: new Window(old.start(), old.count() + 1));
		if (window.count() > limit) {
			response.setStatus(429);
			response.setContentType("application/json");
			response.setCharacterEncoding("UTF-8");
			response.setHeader("Retry-After", String.valueOf(Math.max(1, (window.start() + windowMs - now) / 1000)));
			response.getWriter().write("{\"error\":\"" + ErrorCode.RATE_LIMITED
					+ "\",\"message\":\"Za dużo zapytań, spróbuj za chwilę\"}");
			return;
		}
		chain.doFilter(request, response);
	}

	@Scheduled(fixedDelay = TEN_MINUTES_MS)
	void removeExpiredWindows() {
		long now = System.currentTimeMillis();
		windows.values().removeIf(window -> now - window.start() > TEN_MINUTES_MS);
	}

	private record Window(long start, int count) {}
}
