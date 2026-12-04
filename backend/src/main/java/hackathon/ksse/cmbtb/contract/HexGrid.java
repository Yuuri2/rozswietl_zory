package hackathon.ksse.cmbtb.contract;

import java.util.List;

/** {@code GET /api/hexes}: komórki H3 res 9 w granicach Żor. */
public record HexGrid(int resolution, List<String> cells) {}
