package hackathon.ksse.cmbtb.guild;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;

/**
 * Prosty filtr słów dla nazw gildii (R15). Porównanie po normalizacji: małe litery, bez ogonków,
 * bez znaków innych niż litery, popularne podmiany cyfr (0→o, 1→i, 3→e, 4→a, 5→s, @→a).
 */
final class NameFilter {

	private static final List<String> BANNED = List.of(
			"kurw", "chuj", "huj", "pierdol", "jeb", "pizd", "cipa", "cipk", "dziwk", "szmat", "pedal",
			"fuck", "shit", "bitch", "cunt", "nigg", "fag", "hitler", "nazi");

	private NameFilter() {}

	static boolean isAllowed(String name) {
		String normalized = normalize(name);
		return BANNED.stream().noneMatch(normalized::contains);
	}

	static String normalize(String name) {
		String lower = name.toLowerCase(Locale.ROOT).replace('ł', 'l')
				.replace('0', 'o').replace('1', 'i').replace('3', 'e').replace('4', 'a').replace('5', 's').replace('@', 'a');
		String noAccents = Normalizer.normalize(lower, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
		return noAccents.replaceAll("[^a-z]", "");
	}
}
