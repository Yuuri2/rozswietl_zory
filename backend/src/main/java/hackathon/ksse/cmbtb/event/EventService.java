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

	private List<GameEvent> generate(long eventHour, Instant startsAt) {
		List<Integer> multipliers = game.events().multipliers();
		if (multipliers.isEmpty()) {
			throw new IllegalStateException("At least one event multiplier must be configured");
		}

		Set<String> zorekHexes = new HashSet<>();
		gameData.zorki().forEach(zorek -> zorekHexes.add(zorek.hex()));
		List<String> eligible = new ArrayList<>(gameData.hexGrid().cells());
		eligible.removeIf(zorekHexes::contains);
		Collections.sort(eligible);
		if (game.events().count() > eligible.size()) {
			throw new IllegalStateException("Configured event count exceeds eligible city hexes");
		}
		Collections.shuffle(eligible, new Random(CELL_ORDER_SEED));

		int offset = (int) Math.floorMod(eventHour, (long) eligible.size());
		Instant endsAt = startsAt.plus(game.events().durationMinutes(), ChronoUnit.MINUTES);
		Random multiplierRandom = new Random(eventHour ^ MULTIPLIER_SEED);
		List<GameEvent> events = new ArrayList<>(game.events().count());
		for (int index = 0; index < game.events().count(); index++) {
			String hex = eligible.get((offset + index) % eligible.size());
			int multiplier = multipliers.get(multiplierRandom.nextInt(multipliers.size()));
			events.add(new GameEvent(hex, multiplier, startsAt, endsAt));
		}
		events.sort(Comparator.comparing(GameEvent::hex));
		return List.copyOf(events);
	}
}
