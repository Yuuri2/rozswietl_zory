package hackathon.ksse.cmbtb.contract;

import java.time.Instant;

public record AdminSession(String token, Instant expiresAt) {}
