package hackathon.ksse.cmbtb.admin;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app.admin")
public record AdminProperties(String username, String password, long sessionHours) {

	public boolean enabled() {
		return username != null && !username.isBlank() && password != null && !password.isBlank();
	}
}
