package hackathon.ksse.cmbtb.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** Podmienia produkcyjny {@code Clock} na {@link MutableClock}. Wstrzyknij {@code MutableClock} w teście i przesuwaj czas. */
@TestConfiguration(proxyBeanMethods = false)
public class TestClockConfig {

	@Bean
	@Primary
	MutableClock mutableClock() {
		return new MutableClock();
	}
}
