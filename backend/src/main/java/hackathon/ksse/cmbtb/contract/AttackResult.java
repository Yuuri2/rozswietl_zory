package hackathon.ksse.cmbtb.contract;

/** {@code POST /api/hexes/{hex}/attack}. */
public record AttackResult(boolean captured, int damage, int defense, double balance) {}
