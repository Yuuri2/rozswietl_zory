package hackathon.ksse.cmbtb.contract;

/** Ciało każdego błędu API: {@code {"error": "<KOD>", "message": "<tekst>"}}. */
public record ErrorBody(String error, String message) {}
