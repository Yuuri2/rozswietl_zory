package hackathon.ksse.cmbtb.contract;

import java.time.Instant;

/** {@code GET /api/events}: aktywne eventy, mnożnik 2, 3 albo 5. */
public record GameEvent(String hex, int multiplier, Instant startsAt, Instant endsAt) {}
