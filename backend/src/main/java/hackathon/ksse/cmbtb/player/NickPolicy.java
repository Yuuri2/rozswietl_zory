package hackathon.ksse.cmbtb.player;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import hackathon.ksse.cmbtb.common.ApiException;
import hackathon.ksse.cmbtb.common.ErrorCode;
import hackathon.ksse.cmbtb.common.GameProperties;

final class NickPolicy {

	private static final Set<String> BLOCKED_WORDS = Set.of("chuj", "jebac", "kurwa", "pizda", "pierdol");
	private static final Pattern WORD_SEPARATOR = Pattern.compile("[^a-z0-9]+");
	private static final Pattern DIACRITICS = Pattern.compile("\\p{M}+");

	private NickPolicy() {}

	static String normalizeAndValidate(String input, GameProperties.Player limits) {
		if (input == null) {
			throw invalidNick();
		}
		String nick = Normalizer.normalize(input.strip(), Normalizer.Form.NFC);
		int length = nick.codePointCount(0, nick.length());
		if (length < limits.nickMin() || length > limits.nickMax()
				|| nick.codePoints().anyMatch(c -> Character.isISOControl(c) || Character.getType(c) == Character.FORMAT)) {
			throw invalidNick();
		}

		String normalizedWords = DIACRITICS.matcher(
				Normalizer.normalize(nick, Normalizer.Form.NFKD).toLowerCase(Locale.ROOT))
				.replaceAll("");
		boolean containsBlockedWord = Arrays.stream(WORD_SEPARATOR.split(normalizedWords))
				.anyMatch(BLOCKED_WORDS::contains);
		if (containsBlockedWord) {
			throw invalidNick();
		}
		return nick;
	}

	private static ApiException invalidNick() {
		return ApiException.badRequest(ErrorCode.INVALID, "Nick ma nieprawidłową długość albo niedozwolone słowo");
	}
}
