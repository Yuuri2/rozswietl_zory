package hackathon.ksse.cmbtb.contract;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JavaType;
import tools.jackson.databind.json.JsonMapper;

/**
 * Każdy plik {@code contracts/examples/*.json} czyta się do rekordu z pakietu {@code contract} bez nieznanych pól
 * i zapisuje z powrotem do tego samego JSON-a. Rozjazd przykładów z rekordami Java = czerwony test.
 */
class ContractExamplesTest {

	static final Path EXAMPLES = Path.of("..", "contracts", "examples");

	static final JsonMapper MAPPER = JsonMapper.builder()
			.enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
			.enable(DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES)
			.enable(DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES)
			.build();

	static final Map<String, JavaType> TYPES = new LinkedHashMap<>();

	static {
		var tf = MAPPER.getTypeFactory();
		TYPES.put("admin-session.json", tf.constructType(AdminSession.class));
		TYPES.put("admin-event.json", tf.constructType(AdminEvent.class));
		TYPES.put("players.post.json", tf.constructType(PlayerCreated.class));
		TYPES.put("me.json", tf.constructType(Me.class));
		TYPES.put("hexes.json", tf.constructType(HexGrid.class));
		TYPES.put("zorki.json", tf.constructType(new TypeReference<List<Zorek>>() {}));
		TYPES.put("visit.json", tf.constructType(VisitResult.class));
		TYPES.put("revealed.json", tf.constructType(Revealed.class));
		TYPES.put("events.json", tf.constructType(new TypeReference<List<GameEvent>>() {}));
		TYPES.put("collect.json", tf.constructType(CollectResult.class));
		TYPES.put("territory.json", tf.constructType(new TypeReference<List<TerritoryHex>>() {}));
		TYPES.put("claim.json", tf.constructType(OwnedHex.class));
		TYPES.put("upgrade.json", tf.constructType(UpgradeResult.class));
		TYPES.put("attack.json", tf.constructType(AttackResult.class));
		TYPES.put("guild.json", tf.constructType(Guild.class));
		TYPES.put("ranking.json", tf.constructType(Ranking.class));
		TYPES.put("error.json", tf.constructType(ErrorBody.class));
	}

	static Stream<String> examples() {
		return TYPES.keySet().stream();
	}

	@Test
	void everyExampleFileHasAType() throws IOException {
		try (Stream<Path> files = Files.list(EXAMPLES)) {
			var names = files.map(p -> p.getFileName().toString())
					.filter(n -> n.endsWith(".json"))
					.collect(Collectors.toSet());
			assertThat(names).containsExactlyInAnyOrderElementsOf(TYPES.keySet());
		}
	}

	@ParameterizedTest
	@MethodSource("examples")
	void exampleRoundTripsThroughRecord(String file) throws IOException {
		String json = Files.readString(EXAMPLES.resolve(file));

		Object record = MAPPER.readValue(json, TYPES.get(file));
		String written = MAPPER.writeValueAsString(record);

		assertThat(normalize(MAPPER.readValue(written, Object.class)))
				.as("%s po zapisie z rekordu", file)
				.isEqualTo(normalize(MAPPER.readValue(json, Object.class)));
	}

	/** Liczby porównujemy wartością (10 == 10.0), resztę strukturalnie. */
	private static Object normalize(Object value) {
		if (value instanceof Map<?, ?> map) {
			Map<Object, Object> out = new LinkedHashMap<>();
			map.forEach((k, v) -> out.put(k, normalize(v)));
			return out;
		}
		if (value instanceof List<?> list) {
			return list.stream().map(ContractExamplesTest::normalize).toList();
		}
		if (value instanceof Number n) {
			return new BigDecimal(n.toString()).stripTrailingZeros();
		}
		return value;
	}
}
