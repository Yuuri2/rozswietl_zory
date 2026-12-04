package hackathon.ksse.cmbtb.data;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Set;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import hackathon.ksse.cmbtb.contract.HexGrid;
import hackathon.ksse.cmbtb.contract.Zorek;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Component
public class GameDataCatalog {

	private final HexGrid hexGrid;
	private final List<Zorek> zorki;
	private final Set<String> hexes;

	public GameDataCatalog(ObjectMapper objectMapper) {
		this.hexGrid = readResource(objectMapper, "data/hexes.json", HexGrid.class);
		this.zorki = List.copyOf(readResource(objectMapper, "data/zorki.json", new TypeReference<List<Zorek>>() {}));
		this.hexes = Set.copyOf(hexGrid.cells());
	}

	public HexGrid hexGrid() {
		return hexGrid;
	}

	public List<Zorek> zorki() {
		return zorki;
	}

	public boolean containsHex(String hex) {
		return hexes.contains(hex);
	}

	private static <T> T readResource(ObjectMapper objectMapper, String path, Class<T> type) {
		try (InputStream input = new ClassPathResource(path).getInputStream()) {
			return objectMapper.readValue(input, type);
		} catch (IOException exception) {
			throw new IllegalStateException("Cannot load static game data: " + path, exception);
		}
	}

	private static <T> T readResource(ObjectMapper objectMapper, String path, TypeReference<T> type) {
		try (InputStream input = new ClassPathResource(path).getInputStream()) {
			return objectMapper.readValue(input, type);
		} catch (IOException exception) {
			throw new IllegalStateException("Cannot load static game data: " + path, exception);
		}
	}
}
