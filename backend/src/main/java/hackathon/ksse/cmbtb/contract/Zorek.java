package hackathon.ksse.cmbtb.contract;

/** {@code GET /api/zorki} (32, po {@code nr}). {@code photo}: ścieżka {@code /photos/...} albo null. */
public record Zorek(String id, int nr, String name, double lat, double lng, String hex, String description, String funFact, String photo) {}
