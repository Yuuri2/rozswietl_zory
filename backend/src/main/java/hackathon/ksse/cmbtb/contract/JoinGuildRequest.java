package hackathon.ksse.cmbtb.contract;

import jakarta.validation.constraints.NotNull;

/** {@code POST /api/guilds/join}. */
public record JoinGuildRequest(@NotNull String code) {}
