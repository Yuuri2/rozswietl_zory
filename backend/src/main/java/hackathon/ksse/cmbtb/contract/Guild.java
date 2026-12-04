package hackathon.ksse.cmbtb.contract;

import java.util.List;
import java.util.UUID;

/** {@code GET /api/guilds/mine}, {@code POST /api/guilds}, {@code POST /api/guilds/join}. */
public record Guild(UUID id, String name, String color, String code, List<GuildMember> members, int hexCount) {}
