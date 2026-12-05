package hackathon.ksse.cmbtb.event;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.admin.AdminEventService;
import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.contract.GameEvent;

@RestController
@RequestMapping("/api")
public class EventController {

	private final EventService events;
	private final AdminEventService adminEvents;

	public EventController(EventService events, AdminEventService adminEvents) {
		this.events = events;
		this.adminEvents = adminEvents;
	}

	@GetMapping("/events")
	public List<GameEvent> events(CurrentPlayer player) {
		return java.util.stream.Stream.concat(events.activeEvents().stream(), adminEvents.activeEvents().stream())
				.sorted(java.util.Comparator.comparing(GameEvent::hex).thenComparing(GameEvent::id))
				.toList();
	}
}
