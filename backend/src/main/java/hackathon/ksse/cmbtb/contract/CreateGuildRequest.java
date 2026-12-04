package hackathon.ksse.cmbtb.contract;

import jakarta.validation.constraints.NotNull;

/** {@code POST /api/guilds}. */
public record CreateGuildRequest(@NotNull String name) {}
