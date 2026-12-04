package hackathon.ksse.cmbtb.contract;

import java.time.Instant;

/** Heks gracza widziany przez właściciela. {@code path} null = bez ulepszeń. */
public record OwnedHex(String hex, HexPath path, int level, double incomePerHour, int defense, int damage, Instant shieldUntil, Instant claimedAt) {}
