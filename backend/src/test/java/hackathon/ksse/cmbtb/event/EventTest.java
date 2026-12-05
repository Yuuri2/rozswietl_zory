package hackathon.ksse.cmbtb.event;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;

import hackathon.ksse.cmbtb.common.GameProperties;
import hackathon.ksse.cmbtb.contract.GameEvent;
import hackathon.ksse.cmbtb.contract.HexGrid;
import hackathon.ksse.cmbtb.contract.Zorek;
import hackathon.ksse.cmbtb.data.GameDataCatalog;
import hackathon.ksse.cmbtb.support.MutableClock;

class EventTest {

	private static final List<String> CITY_HEXES = List.of(
			"city-01", "city-02", "city-03", "city-04", "city-05", "city-06",
			"city-07", "city-08", "city-09", "city-10", "city-11", "city-12");
	private static final List<String> ZOREK_HEXES = List.of("city-02", "city-06", "city-10");

	@Test
	void generatesFiveUniqueCityHexesOutsideEveryZorekHexWithConfiguredValues() {
		MutableClock clock = new MutableClock(Instant.parse("2026-12-05T10:42:00Z"));
		EventService events = eventService(clock);

		List<GameEvent> generated = events.activeEvents();

		assertThat(generated).hasSize(5);
		assertThat(generated).extracting(GameEvent::hex).doesNotHaveDuplicates();
		assertThat(generated).allSatisfy(event -> {
			assertThat(CITY_HEXES).contains(event.hex());
			assertThat(ZOREK_HEXES).doesNotContain(event.hex());
			assertThat(List.of(2, 3, 5)).contains(event.multiplier());
			assertThat(event.source()).isEqualTo(hackathon.ksse.cmbtb.contract.EventSource.SYSTEM);
			assertThat(event.rewardPoints()).isEqualTo(20.0 * event.multiplier());
			assertThat(event.startsAt()).isEqualTo(Instant.parse("2026-12-05T10:00:00Z"));
			assertThat(event.endsAt()).isEqualTo(event.startsAt().plus(Duration.ofMinutes(60)));
		});
	}

	@Test
	void eventsAreDeterministicWithinAnHourAndUseADifferentHexSetTheNextHour() {
		MutableClock clock = new MutableClock(Instant.parse("2026-12-05T10:00:00Z"));
		EventService events = eventService(clock);

		List<GameEvent> firstGeneration = events.activeEvents();
		List<GameEvent> repeatedGeneration = events.activeEvents();
		Set<String> firstHexes = firstGeneration.stream().map(GameEvent::hex).collect(Collectors.toSet());

		assertThat(repeatedGeneration).isEqualTo(firstGeneration);

		clock.advance(Duration.ofHours(1));
		List<GameEvent> nextHour = events.activeEvents();
		Set<String> nextHourHexes = nextHour.stream().map(GameEvent::hex).collect(Collectors.toSet());

		assertThat(nextHour).hasSize(5);
		assertThat(nextHourHexes).isNotEqualTo(firstHexes);
	}

	private static EventService eventService(MutableClock clock) {
		GameDataCatalog gameData = mock(GameDataCatalog.class);
		when(gameData.hexGrid()).thenReturn(new HexGrid(9, CITY_HEXES));
		when(gameData.zorki()).thenReturn(ZOREK_HEXES.stream()
				.map(hex -> new Zorek(hex, 1, hex, 50.0, 18.0, hex, "", "", null))
				.toList());

		GameProperties game = new GameProperties(
				12,
				10,
				2,
				new GameProperties.Visit(50, 0),
				new GameProperties.Player(3, 16),
				new GameProperties.Events(5, List.of(2, 3, 5), 60, 20),
				new GameProperties.Zorek(50, 4),
				new GameProperties.Hex(5, 5, 0.05, 5, 50, 0.5, 50, 100, 30, 60),
				new GameProperties.Guild(3, 24, 30, 6, List.of()),
				new GameProperties.Ranking(20, 10));
		return new EventService(clock, game, gameData);
	}
}
