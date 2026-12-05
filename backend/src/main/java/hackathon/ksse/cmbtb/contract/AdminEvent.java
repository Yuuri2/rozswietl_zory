package hackathon.ksse.cmbtb.contract;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record AdminEvent(
		UUID id,
		String hex,
		String title,
		String description,
		BigDecimal rewardPoints,
		Instant startsAt,
		Instant endsAt,
		AdminEventStatus status,
		Instant createdAt,
		Instant updatedAt,
		Instant cancelledAt) {}
