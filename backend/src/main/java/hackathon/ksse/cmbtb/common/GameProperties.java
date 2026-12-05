package hackathon.ksse.cmbtb.common;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Liczby gry z {@code game.*} w application.yaml (SPEC R26). Nie wpisuj liczb gry w kod: czytaj je stąd. */
@ConfigurationProperties("game")
public record GameProperties(
		int revealHours,
		int discoveryPoints,
		int presenceMinutes,
		Visit visit,
		Player player,
		Events events,
		Zorek zorek,
		Hex hex,
		Guild guild,
		Ranking ranking) {

	/** {@code maxSpeedMps}: anty-teleport, największa prędkość między heksami w m/s; 0 = wyłączone. */
	public record Visit(int maxAccuracy, int maxSpeedMps) {}

	public record Player(int nickMin, int nickMax) {}

	public record Events(int count, List<Integer> multipliers, int durationMinutes, int bonusFactor) {}

	public record Zorek(int points, int cooldownHours) {}

	public record Hex(
			int maxPerPlayer,
			double baseIncome,
			double decayPerDay,
			int maxLevel,
			int upgradeCostFactor,
			double incomeLevelFactor,
			int baseDefense,
			int defensePerLevel,
			int shieldMinutes,
			int damageMinutes) {}

	public record Guild(int nameMin, int nameMax, int maxMembers, int codeLength, List<String> colors) {}

	public record Ranking(int topPlayers, int topGuilds) {}
}
