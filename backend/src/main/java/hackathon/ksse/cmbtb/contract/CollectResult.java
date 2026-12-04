package hackathon.ksse.cmbtb.contract;

import java.time.Instant;

/** {@code POST /api/zorki/{id}/collect}. */
public record CollectResult(double points, double balance, boolean firstTime, Instant nextAt) {}
