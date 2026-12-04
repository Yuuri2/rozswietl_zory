package hackathon.ksse.cmbtb.contract;

/** {@code POST /api/hexes/{hex}/upgrade}. */
public record UpgradeResult(OwnedHex hex, double balance) {}
