package hackathon.ksse.cmbtb.admin;

import java.time.Clock;
import java.sql.Timestamp;
import java.util.UUID;

import org.springframework.core.MethodParameter;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import hackathon.ksse.cmbtb.common.ApiException;
import hackathon.ksse.cmbtb.common.TokenHasher;

@Component
public class AdminTokenResolver implements HandlerMethodArgumentResolver {

	private final JdbcClient jdbc;
	private final Clock clock;
	private final AdminProperties properties;

	public AdminTokenResolver(JdbcClient jdbc, Clock clock, AdminProperties properties) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.properties = properties;
	}

	@Override
	public boolean supportsParameter(MethodParameter parameter) {
		return parameter.getParameterType() == CurrentAdmin.class;
	}

	@Override
	public CurrentAdmin resolveArgument(MethodParameter parameter, ModelAndViewContainer mavContainer,
			NativeWebRequest webRequest, WebDataBinderFactory binderFactory) {
		if (!properties.enabled()) {
			throw ApiException.unauthorized("Panel administratora jest wyłączony");
		}
		String token = webRequest.getHeader(CurrentAdmin.HEADER);
		if (token == null || token.isBlank()) {
			throw ApiException.unauthorized("Brak lub nieprawidłowa sesja administratora");
		}
		return jdbc.sql("""
				select a.id, a.username
				from admin_sessions s
				join admin_users a on a.id = s.admin_id
				where s.token_hash = :tokenHash and s.expires_at > :now
				""")
				.param("tokenHash", TokenHasher.hash(token.strip()))
				.param("now", Timestamp.from(clock.instant()))
				.query((rs, row) -> new CurrentAdmin(rs.getObject("id", UUID.class), rs.getString("username")))
				.optional()
				.orElseThrow(() -> ApiException.unauthorized("Sesja administratora wygasła lub jest nieprawidłowa"));
	}
}
