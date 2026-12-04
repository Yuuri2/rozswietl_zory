package hackathon.ksse.cmbtb.data;

import java.util.Comparator;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.contract.HexGrid;
import hackathon.ksse.cmbtb.contract.Zorek;

@RestController
@RequestMapping("/api")
public class StaticDataController {

	private final HexGrid hexGrid;
	private final List<Zorek> zorki;

	@Autowired
	public StaticDataController(GameDataCatalog gameData) {
		this.hexGrid = gameData.hexGrid();
		this.zorki = gameData.zorki();
	}

	StaticDataController(tools.jackson.databind.ObjectMapper objectMapper) {
		this(new GameDataCatalog(objectMapper));
	}

	@GetMapping("/hexes")
	public HexGrid hexes() {
		return hexGrid;
	}

	@GetMapping("/zorki")
	public List<Zorek> zorki() {
		return zorki.stream().sorted(Comparator.comparingInt(Zorek::nr)).toList();
	}
}
