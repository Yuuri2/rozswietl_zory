package hackathon.ksse.cmbtb.ranking;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.contract.Ranking;

/** {@code GET /api/ranking} (docs/CONTRACTS.md, właściciel: C). Wymaga tokenu jak reszta API gry. */
@RestController
public class RankingController {

	private final RankingService ranking;

	public RankingController(RankingService ranking) {
		this.ranking = ranking;
	}

	@GetMapping("/api/ranking")
	Ranking ranking(CurrentPlayer player) {
		return ranking.ranking();
	}
}
