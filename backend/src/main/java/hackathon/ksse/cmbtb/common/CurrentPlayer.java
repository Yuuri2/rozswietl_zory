package hackathon.ksse.cmbtb.common;

import java.util.UUID;

/**
 * Gracz z nagłówka {@code X-Player-Token}. Wystarczy parametr kontrolera:
 * {@code @GetMapping("/api/me") Me me(CurrentPlayer player)}. Brak lub zły token → 401 UNAUTHORIZED.
 */
public record CurrentPlayer(UUID id, String nick) {

	public static final String HEADER = "X-Player-Token";
}
