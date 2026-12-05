package hackathon.ksse.cmbtb.contract;

import java.time.Instant;

/** {@code POST /api/visits}. {@code points}: za odkrycie (× mnożnik), {@code eventBonus}: nagroda pierwszej wizyty eventowej albo 0. */
public record VisitResult(boolean accepted, boolean discovered, double points, double eventBonus, int multiplier, double balance, Instant revealedUntil) {}
