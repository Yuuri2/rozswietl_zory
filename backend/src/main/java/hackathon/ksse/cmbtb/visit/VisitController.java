package hackathon.ksse.cmbtb.visit;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.contract.Revealed;
import hackathon.ksse.cmbtb.contract.VisitRequest;
import hackathon.ksse.cmbtb.contract.VisitResult;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class VisitController {

	private final VisitService visits;

	public VisitController(VisitService visits) {
		this.visits = visits;
	}

	@PostMapping("/visits")
	public VisitResult visit(CurrentPlayer player, @Valid @RequestBody VisitRequest request) {
		return visits.visit(player, request);
	}

	@GetMapping("/me/revealed")
	public Revealed revealed(CurrentPlayer player) {
		return visits.getRevealed(player);
	}
}
