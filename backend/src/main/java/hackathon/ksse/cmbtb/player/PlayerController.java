package hackathon.ksse.cmbtb.player;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.contract.CreatePlayerRequest;
import hackathon.ksse.cmbtb.contract.Me;
import hackathon.ksse.cmbtb.contract.PlayerCreated;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class PlayerController {

	private final PlayerService players;

	public PlayerController(PlayerService players) {
		this.players = players;
	}

	@PostMapping("/players")
	public ResponseEntity<PlayerCreated> create(@Valid @RequestBody CreatePlayerRequest request) {
		return ResponseEntity.status(HttpStatus.CREATED).body(players.create(request));
	}

	@GetMapping("/me")
	public Me me(CurrentPlayer player) {
		return players.getMe(player);
	}
}
