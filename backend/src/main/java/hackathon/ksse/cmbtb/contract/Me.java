package hackathon.ksse.cmbtb.contract;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** {@code GET /api/me}. {@code collection}: id Żorka → data pierwszego odbioru; {@code cooldowns}: id Żorka → kiedy znów można odebrać. */
public record Me(UUID id, String nick, double balance, double total, GuildRef guild, List<OwnedHex> hexes, Map<String, Instant> collection, Map<String, Instant> cooldowns) {}
