package hackathon.ksse.cmbtb.contract;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AdminLoginRequest(
		@NotBlank @Size(max = 100) String username,
		@NotBlank @Size(max = 256) String password) {}
