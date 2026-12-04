package hackathon.ksse.cmbtb.contract;

import jakarta.validation.constraints.Min;

/** {@code POST /api/hexes/{hex}/attack}: 1 ≤ points ≤ saldo. */
public record AttackRequest(@Min(1) int points) {}
