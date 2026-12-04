package hackathon.ksse.cmbtb.common;

import org.springframework.context.annotation.Fallback;
import org.springframework.stereotype.Component;

/**
 * Naiwna implementacja do czasu A4: nic nie rozlicza. {@code @Fallback}: gdy powstanie inny bean
 * {@link IncomeSettler}, wstrzykiwany jest tamten. A4 może tę klasę usunąć.
 */
@Component
@Fallback
public class NoopIncomeSettler implements IncomeSettler {

	@Override
	public void settleAll() {
		// celowo puste do A4
	}
}
