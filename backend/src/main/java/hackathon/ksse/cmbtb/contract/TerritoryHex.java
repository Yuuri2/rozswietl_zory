package hackathon.ksse.cmbtb.contract;

import java.time.Instant;

/** {@code GET /api/territory}. {@code ownerNick} tylko dla własnej gildii, inaczej null (R17). */
public record TerritoryHex(String hex, GuildRef guild, String ownerNick, HexPath path, int level, int defense, int damage, Instant shieldUntil) {}
