package hackathon.ksse.cmbtb.admin;

import java.util.UUID;

public record CurrentAdmin(UUID id, String username) {

	public static final String HEADER = "X-Admin-Token";
}
