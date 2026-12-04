package hackathon.ksse.cmbtb.hex;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.contract.AttackRequest;
import hackathon.ksse.cmbtb.contract.AttackResult;
import hackathon.ksse.cmbtb.contract.OwnedHex;
import hackathon.ksse.cmbtb.contract.TerritoryHex;
import hackathon.ksse.cmbtb.contract.UpgradeRequest;
import hackathon.ksse.cmbtb.contract.UpgradeResult;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class HexController {

	private final HexService hexes;

	public HexController(HexService hexes) {
		this.hexes = hexes;
	}

	@PostMapping("/hexes/{hex}/claim")
	public OwnedHex claim(CurrentPlayer player, @PathVariable String hex) {
		return hexes.claim(player, hex);
	}

	@PostMapping("/hexes/{hex}/upgrade")
	public UpgradeResult upgrade(CurrentPlayer player, @PathVariable String hex,
			@Valid @RequestBody UpgradeRequest request) {
		return hexes.upgrade(player, hex, request);
	}

	@PostMapping("/hexes/{hex}/attack")
	public AttackResult attack(CurrentPlayer player, @PathVariable String hex,
			@Valid @RequestBody AttackRequest request) {
		return hexes.attack(player, hex, request);
	}

	@DeleteMapping("/hexes/{hex}")
	public ResponseEntity<Void> abandon(CurrentPlayer player, @PathVariable String hex) {
		hexes.abandon(player, hex);
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/territory")
	public List<TerritoryHex> territory(CurrentPlayer player) {
		return hexes.territory(player);
	}
}
