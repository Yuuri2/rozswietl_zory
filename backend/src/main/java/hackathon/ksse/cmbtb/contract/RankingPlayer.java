package hackathon.ksse.cmbtb.contract;

/** Wiersz rankingu graczy (top 20 po sumie). */
public record RankingPlayer(String nick, double total, String guildName) {}
