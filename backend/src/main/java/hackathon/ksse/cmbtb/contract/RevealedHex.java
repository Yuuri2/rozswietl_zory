package hackathon.ksse.cmbtb.contract;

import java.time.Instant;

/** Odkryty heks: {@code until} = ostatnia wizyta + 12 h. */
public record RevealedHex(String hex, Instant until) {}
