package hackathon.ksse.cmbtb.contract;

import jakarta.validation.constraints.NotNull;

/** {@code POST /api/visits}. Bez współrzędnych (R24). accuracy > game.visit.max-accuracy → 400 INVALID. */
public record VisitRequest(@NotNull String hex, @NotNull Double accuracy) {}
