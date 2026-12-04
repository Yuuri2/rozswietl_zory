package hackathon.ksse.cmbtb.contract;

import jakarta.validation.constraints.NotNull;

/** {@code POST /api/hexes/{hex}/upgrade}. */
public record UpgradeRequest(@NotNull HexPath path) {}
