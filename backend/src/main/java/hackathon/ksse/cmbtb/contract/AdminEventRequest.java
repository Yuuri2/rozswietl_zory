package hackathon.ksse.cmbtb.contract;

import java.math.BigDecimal;
import java.time.Instant;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AdminEventRequest(
		@NotBlank String hex,
		@NotBlank @Size(max = 80) String title,
		@NotBlank @Size(max = 500) String description,
		@NotNull @DecimalMin("0.0") @Digits(integer = 12, fraction = 2) BigDecimal rewardPoints,
		@NotNull Instant startsAt,
		@NotNull Instant endsAt) {}
