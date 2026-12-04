package hackathon.ksse.cmbtb.common;

/**
 * Rozliczenie przychodu z heksów (R11) do sald i sum graczy. Ranking (C) woła {@link #settleAll()} przed liczeniem.
 * Prawdziwa implementacja: A4 (pakiet {@code hex/}); do tego czasu {@link NoopIncomeSettler}.
 */
public interface IncomeSettler {

	void settleAll();
}
