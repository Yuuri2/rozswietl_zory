package hackathon.ksse.cmbtb.data;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Objects;

import org.junit.jupiter.api.Test;

import hackathon.ksse.cmbtb.contract.HexGrid;
import hackathon.ksse.cmbtb.contract.Zorek;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

class DataTest {

	private static final JsonMapper MAPPER = JsonMapper.builder().build();

	@Test
	void hexGridContains500To800UniqueResolutionNineCells() throws IOException {
		HexGrid grid = read("data/hexes.json", HexGrid.class);

		assertThat(grid.resolution()).isEqualTo(9);
		assertThat(grid.cells()).hasSizeBetween(500, 800);
		assertThat(grid.cells()).doesNotHaveDuplicates();
		assertThat(grid.cells()).allSatisfy(cell -> {
			assertThat(cell).matches("[0-9a-f]{15}");
			long h3Index = Long.parseUnsignedLong(cell, 16);
			assertThat((h3Index >>> 52) & 0x0f).isEqualTo(9);
		});
	}

	@Test
	void zorkiHaveThirtyTwoUniqueIdsAndCoordinatesWithinZoryBounds() throws IOException {
		List<Zorek> zorki = readZorki();

		assertThat(zorki).hasSize(32);
		assertThat(zorki).extracting(Zorek::id).doesNotHaveDuplicates().allSatisfy(id ->
				assertThat(id).isNotBlank());
		assertThat(zorki).allSatisfy(zorek -> {
			assertThat(zorek.lat()).isBetween(50.00, 50.07);
			assertThat(zorek.lng()).isBetween(18.60, 18.76);
		});
	}

	@Test
	void everyZorekHexIsPartOfTheCityGrid() throws IOException {
		HexGrid grid = read("data/hexes.json", HexGrid.class);
		List<Zorek> zorki = readZorki();

		assertThat(zorki).extracting(Zorek::hex).allSatisfy(hex ->
				assertThat(grid.cells()).contains(hex));
	}

	@Test
	void everyZorekPhotoPointsToAnExistingFileOfAtMost300KbInPhotos() throws IOException {
		List<Zorek> zorki = readZorki();

		assertThat(zorki).filteredOn(zorek -> zorek.photo() != null).allSatisfy(zorek -> {
			assertThat(zorek.photo()).matches("/photos/[a-z0-9-]+\\.(webp|jpg|jpeg|png)");
			try (InputStream input = resource(zorek.photo().substring(1))) {
				assertThat(input.readAllBytes().length).isLessThanOrEqualTo(300 * 1024);
			}
		});
	}

	private static List<Zorek> readZorki() throws IOException {
		try (InputStream input = resource("data/zorki.json")) {
			return MAPPER.readValue(input, new TypeReference<List<Zorek>>() {});
		}
	}

	private static <T> T read(String path, Class<T> type) throws IOException {
		try (InputStream input = resource(path)) {
			return MAPPER.readValue(input, type);
		}
	}

	private static InputStream resource(String path) {
		return Objects.requireNonNull(
				DataTest.class.getClassLoader().getResourceAsStream(path),
				"Missing classpath resource: " + path);
	}
}
