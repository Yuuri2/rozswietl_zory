package hackathon.ksse.cmbtb.contract;

import java.util.UUID;

/** Gracz w odpowiedzi rejestracji (TS: {@code Player}). */
public record PlayerRef(UUID id, String nick) {}
