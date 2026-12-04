package hackathon.ksse.cmbtb.guild;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.common.ApiException;
import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.contract.CreateGuildRequest;
import hackathon.ksse.cmbtb.contract.Guild;
import hackathon.ksse.cmbtb.contract.JoinGuildRequest;
import jakarta.validation.Valid;

/** API gildii (docs/CONTRACTS.md, właściciel: C). */
@RestController
@RequestMapping("/api/guilds")
public class GuildController {

	private final GuildService guilds;

	public GuildController(GuildService guilds) {
		this.guilds = guilds;
	}

	@GetMapping("/mine")
	Guild mine(CurrentPlayer player) {
		return guilds.mine(player).orElseThrow(() -> ApiException.notFound("Nie należysz do gildii"));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	Guild create(CurrentPlayer player, @Valid @RequestBody CreateGuildRequest request) {
		return guilds.create(player, request.name());
	}

	@PostMapping("/join")
	Guild join(CurrentPlayer player, @Valid @RequestBody JoinGuildRequest request) {
		return guilds.join(player, request.code());
	}

	@PostMapping("/leave")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void leave(CurrentPlayer player) {
		guilds.leave(player);
	}
}
