package hackathon.ksse.cmbtb.zorek;

import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.contract.CollectResult;

@RestController
@RequestMapping("/api/zorki")
public class ZorekController {

	private final ZorekService zorki;

	public ZorekController(ZorekService zorki) {
		this.zorki = zorki;
	}

	@PostMapping("/{id}/collect")
	public CollectResult collect(CurrentPlayer player, @PathVariable String id) {
		return zorki.collect(player, id);
	}
}
