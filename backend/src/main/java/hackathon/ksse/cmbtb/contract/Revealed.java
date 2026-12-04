package hackathon.ksse.cmbtb.contract;

import java.util.List;

/** {@code GET /api/me/revealed}. */
public record Revealed(List<RevealedHex> hexes) {}
