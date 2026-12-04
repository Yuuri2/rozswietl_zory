package hackathon.ksse.cmbtb.data;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import hackathon.ksse.cmbtb.contract.HexGrid;
import hackathon.ksse.cmbtb.contract.Zorek;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

class StaticApiTest {

	private final JsonMapper mapper = JsonMapper.builder().build();
	private MockMvc mvc;

	@BeforeEach
	void setUp() {
		mvc = MockMvcBuilders.standaloneSetup(new StaticDataController(mapper)).build();
	}

	@Test
	void getHexesReturnsResolutionNineGrid() throws Exception {
		String response = mvc.perform(get("/api/hexes"))
				.andExpect(status().isOk())
				.andReturn()
				.getResponse()
				.getContentAsString();

		HexGrid grid = mapper.readValue(response, HexGrid.class);
		assertThat(grid.resolution()).isEqualTo(9);
		assertThat(grid.cells()).hasSizeBetween(500, 800).doesNotHaveDuplicates();
	}

	@Test
	void getZorkiReturnsThirtyTwoEntriesSortedByNumber() throws Exception {
		String response = mvc.perform(get("/api/zorki"))
				.andExpect(status().isOk())
				.andReturn()
				.getResponse()
				.getContentAsString();

		List<Zorek> zorki = mapper.readValue(response, new TypeReference<List<Zorek>>() {});
		assertThat(zorki).hasSize(32);
		assertThat(zorki).extracting(Zorek::nr).isSorted();
		assertThat(zorki).extracting(Zorek::id).doesNotHaveDuplicates();
	}
}
