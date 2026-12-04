package hackathon.ksse.cmbtb.support;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

/** Zegar testowy: start w stałej chwili, przesuwany ręcznie ({@link #advance}, {@link #set}). Bez sleep. */
public class MutableClock extends Clock {

	public static final Instant DEFAULT_START = Instant.parse("2026-12-05T10:00:00Z");

	private volatile Instant now;

	public MutableClock(Instant start) {
		this.now = start;
	}

	public MutableClock() {
		this(DEFAULT_START);
	}

	public void set(Instant instant) {
		this.now = instant;
	}

	public void advance(Duration duration) {
		this.now = now.plus(duration);
	}

	public void reset() {
		this.now = DEFAULT_START;
	}

	@Override
	public Instant instant() {
		return now;
	}

	@Override
	public ZoneId getZone() {
		return ZoneOffset.UTC;
	}

	@Override
	public Clock withZone(ZoneId zone) {
		throw new UnsupportedOperationException("MutableClock działa tylko w UTC");
	}
}
