package hackathon.ksse.cmbtb.data;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Set;

import org.springframework.core.io.ClassPathResource;

import com.uber.h3core.H3Core;
import com.uber.h3core.LengthUnit;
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
	private final H3Core h3;

	public GameDataCatalog(ObjectMapper objectMapper) {
		this.hexGrid = readResource(objectMapper, "data/hexes.json", HexGrid.class);
		this.zorki = List.copyOf(readResource(objectMapper, "data/zorki.json", new TypeReference<List<Zorek>>() {}));
		this.hexes = Set.copyOf(hexGrid.cells());
		try {
			this.h3 = H3Core.newInstance();
		} catch (IOException e) {
			throw new IllegalStateException("Nie można załadować biblioteki H3", e);
		}
	}

	/** Odległość w metrach między środkami dwóch komórek H3. */
	public double distanceMeters(String fromHex, String toHex) {
		return h3.greatCircleDistance(h3.cellToLatLng(fromHex), h3.cellToLatLng(toHex), LengthUnit.m);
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
