package hackathon.ksse.cmbtb.common;

import java.util.UUID;

import org.springframework.core.MethodParameter;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

/** Rozwiązuje {@link CurrentPlayer} z tokenu: skrót SHA-256 porównany z {@code players.token_hash}. */
@Component
public class CurrentPlayerResolver implements HandlerMethodArgumentResolver {

	private final JdbcClient jdbc;

	public CurrentPlayerResolver(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	@Override
	public boolean supportsParameter(MethodParameter parameter) {
		return parameter.getParameterType() == CurrentPlayer.class;
	}

	@Override
	public CurrentPlayer resolveArgument(MethodParameter parameter, ModelAndViewContainer mavContainer,
			NativeWebRequest webRequest, WebDataBinderFactory binderFactory) {
		String token = webRequest.getHeader(CurrentPlayer.HEADER);
		if (token == null || token.isBlank()) {
			throw ApiException.unauthorized();
		}
		return jdbc.sql("select id, nick from players where token_hash = :hash")
				.param("hash", TokenHasher.hash(token.strip()))
				.query((rs, n) -> new CurrentPlayer(rs.getObject("id", UUID.class), rs.getString("nick")))
				.optional()
				.orElseThrow(ApiException::unauthorized);
	}
}
