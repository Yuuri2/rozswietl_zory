package hackathon.ksse.cmbtb.contract;

/** Wiersz rankingu gildii (top 10 po heksach, remis: suma). */
public record RankingGuild(String name, String color, int hexCount, double total) {}
