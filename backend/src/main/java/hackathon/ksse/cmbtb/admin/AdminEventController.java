package hackathon.ksse.cmbtb.admin;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.contract.AdminEvent;
import hackathon.ksse.cmbtb.contract.AdminEventRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/admin/events")
public class AdminEventController {

	private final AdminEventService events;

	public AdminEventController(AdminEventService events) {
		this.events = events;
	}

	@GetMapping
	public List<AdminEvent> list(CurrentAdmin admin) {
		return events.listAll();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public AdminEvent create(CurrentAdmin admin, @Valid @RequestBody AdminEventRequest request) {
		return events.create(request);
	}

	@PutMapping("/{id}")
	public AdminEvent update(CurrentAdmin admin, @PathVariable UUID id, @Valid @RequestBody AdminEventRequest request) {
		return events.update(id, request);
	}

	@DeleteMapping("/{id}")
	public AdminEvent cancel(CurrentAdmin admin, @PathVariable UUID id) {
		return events.cancel(id);
	}
}
