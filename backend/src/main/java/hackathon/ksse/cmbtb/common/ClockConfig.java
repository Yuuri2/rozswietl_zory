package hackathon.ksse.cmbtb.common;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Jedyne źródło czasu w aplikacji. Testy podmieniają go na {@code MutableClock}. Nie używaj {@code Instant.now()} bez zegara. */
@Configuration
public class ClockConfig {

	@Bean
	Clock clock() {
		return Clock.systemUTC();
	}
}
