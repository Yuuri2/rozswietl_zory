package hackathon.ksse.cmbtb.common;

import org.springframework.context.annotation.Fallback;
import org.springframework.stereotype.Component;

/**
 * Awaryjna implementacja dla kontekstów bez właściwego rozliczania przychodu.
 * {@code @Fallback} daje pierwszeństwo produkcyjnemu beanowi {@link IncomeSettler}.
 */
@Component
@Fallback
public class NoopIncomeSettler implements IncomeSettler {

	@Override
	public void settleAll() {
		// celowo puste do A4
	}
}
