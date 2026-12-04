package hackathon.ksse.cmbtb.event;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.contract.GameEvent;

@RestController
@RequestMapping("/api")
public class EventController {

	private final EventService events;

	public EventController(EventService events) {
		this.events = events;
	}

	@GetMapping("/events")
	public List<GameEvent> events(CurrentPlayer player) {
		return events.activeEvents();
	}
}
