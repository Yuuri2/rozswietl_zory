package hackathon.ksse.cmbtb.contract;

/** {@code POST /api/players} → 201 (TS: {@code RegisterResult}). Token tylko w tej odpowiedzi. */
public record PlayerCreated(PlayerRef player, String token) {}
