package hackathon.ksse.cmbtb.contract;

import java.time.Instant;

/** {@code GET /api/events}: systemowy event z mnożnikiem albo zarządzany event ze stałą nagrodą. */
public record GameEvent(
		String id,
		EventSource source,
		String hex,
		String title,
		String description,
		double rewardPoints,
		int multiplier,
		Instant startsAt,
		Instant endsAt) {}
