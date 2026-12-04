package hackathon.ksse.cmbtb.support;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;

/**
 * Test integracyjny: pełny kontekst, MockMvc, PostgreSQL z Testcontainers, {@link MutableClock}.
 * Kontekst (i kontener) jest współdzielony między klasami testów z tą samą konfiguracją.
 * Czyść tabele w {@code @BeforeEach} i resetuj zegar ({@code clock.reset()}).
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest
@AutoConfigureMockMvc
@Import({ TestcontainersConfig.class, TestClockConfig.class })
public @interface IntegrationTest {
}
