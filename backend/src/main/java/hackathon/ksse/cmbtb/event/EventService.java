package hackathon.ksse.cmbtb.event;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Random;
import java.util.Set;

import org.springframework.stereotype.Service;

import hackathon.ksse.cmbtb.common.GameProperties;
import hackathon.ksse.cmbtb.contract.EventSource;
import hackathon.ksse.cmbtb.contract.GameEvent;
import hackathon.ksse.cmbtb.data.GameDataCatalog;

@Service
public class EventService {

	private static final long CELL_ORDER_SEED = 0x6a09e667f3bcc909L;
	private static final long MULTIPLIER_SEED = 0xbb67ae8584caa73bL;

	private final Clock clock;
	private final GameProperties game;
	private final GameDataCatalog gameData;

	public EventService(Clock clock, GameProperties game, GameDataCatalog gameData) {
		this.clock = clock;
		this.game = game;
		this.gameData = gameData;
	}

	public List<GameEvent> activeEvents() {
		Instant now = clock.instant();
		Instant startsAt = now.truncatedTo(ChronoUnit.HOURS);
		long eventHour = startsAt.getEpochSecond() / 3600;
		List<GameEvent> events = generate(eventHour, startsAt);
		return events.stream().filter(event -> now.isBefore(event.endsAt())).toList();
	}

	public Optional<GameEvent> eventForHex(String hex, Instant at) {
		Instant startsAt = at.truncatedTo(ChronoUnit.HOURS);
		long eventHour = startsAt.getEpochSecond() / 3600;
		return generate(eventHour, startsAt).stream()
				.filter(event -> event.hex().equals(hex) && !at.isBefore(event.startsAt()) && at.isBefore(event.endsAt()))
				.findFirst();
	}

	/**
	 * System events rotate through the shuffled city grid. A fixed hex appears in one block of configured event
	 * hours per full grid cycle, so even an arbitrarily long admin event can be checked without scanning each hour.
	 */
	public boolean hasGeneratedEventOverlap(String hex, Instant startsAt, Instant endsAt) {
		List<String> eligible = eligibleHexes();
		int position = eligible.indexOf(hex);
		if (position < 0) return false;
		int gridSize = eligible.size();
		int count = game.events().count();
		if (count <= 0) return false;
		if (count >= gridSize) return true;

		long firstHour = Math.floorDiv(startsAt.getEpochSecond(), 3600);
		long endHourExclusive = Math.floorDiv(endsAt.getEpochSecond(), 3600)
				+ (endsAt.getEpochSecond() % 3600 == 0 && endsAt.getNano() == 0 ? 0 : 1);
		long durationHours = endHourExclusive - firstHour;
		if (durationHours <= 0) return false;
		if (durationHours >= gridSize) return true;

		int collisionStart = Math.floorMod(position - count + 1, gridSize);
		int startOffset = (int) Math.floorMod(firstHour, gridSize);
		boolean startsInsideCollisionBlock = Math.floorMod(startOffset - collisionStart, gridSize) < count;
		long hoursUntilCollision = startsInsideCollisionBlock
				? 0
				: Math.floorMod(collisionStart - startOffset, gridSize);
		return hoursUntilCollision < durationHours;
	}

	private List<GameEvent> generate(long eventHour, Instant startsAt) {
		List<Integer> multipliers = game.events().multipliers();
		if (multipliers.isEmpty()) throw new IllegalStateException("At least one event multiplier must be configured");
		List<String> eligible = eligibleHexes();
		if (game.events().count() > eligible.size()) {
			throw new IllegalStateException("Configured event count exceeds eligible city hexes");
		}
		int offset = (int) Math.floorMod(eventHour, (long) eligible.size());
		Instant endsAt = startsAt.plus(game.events().durationMinutes(), ChronoUnit.MINUTES);
		Random multiplierRandom = new Random(eventHour ^ MULTIPLIER_SEED);
		List<GameEvent> events = new ArrayList<>(game.events().count());
		for (int index = 0; index < game.events().count(); index++) {
			String hex = eligible.get((offset + index) % eligible.size());
			int multiplier = multipliers.get(multiplierRandom.nextInt(multipliers.size()));
			events.add(new GameEvent(
					systemEventId(eventHour, hex),
					EventSource.SYSTEM,
					hex,
					"Wydarzenie ×" + multiplier,
					"Odwiedź ten heks, aby zdobyć bonus.",
					game.events().bonusFactor() * (double) multiplier,
					multiplier,
					startsAt,
					endsAt));
		}
		events.sort(Comparator.comparing(GameEvent::hex));
		return List.copyOf(events);
	}

	private List<String> eligibleHexes() {
		Set<String> zorekHexes = new HashSet<>();
		gameData.zorki().forEach(zorek -> zorekHexes.add(zorek.hex()));
		List<String> eligible = new ArrayList<>(gameData.hexGrid().cells());
		eligible.removeIf(zorekHexes::contains);
		Collections.sort(eligible);
		Collections.shuffle(eligible, new Random(CELL_ORDER_SEED));
		return eligible;
	}

	private static String systemEventId(long eventHour, String hex) {
		return "SYSTEM:" + eventHour + ":" + hex;
	}
}
