package hackathon.ksse.cmbtb.contract;

import java.util.List;

/** {@code GET /api/ranking}. */
public record Ranking(List<RankingPlayer> players, List<RankingGuild> guilds) {}
