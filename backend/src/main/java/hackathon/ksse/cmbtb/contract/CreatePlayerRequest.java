package hackathon.ksse.cmbtb.contract;

import jakarta.validation.constraints.NotNull;

/** {@code POST /api/players}. Długość i filtr nicku sprawdza serwis (game.player.*) → 400 INVALID. */
public record CreatePlayerRequest(@NotNull String nick) {}
