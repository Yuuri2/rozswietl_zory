package hackathon.ksse.cmbtb.admin;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import hackathon.ksse.cmbtb.common.ApiException;
import hackathon.ksse.cmbtb.common.ErrorCode;
import hackathon.ksse.cmbtb.contract.AdminEvent;
import hackathon.ksse.cmbtb.contract.AdminEventRequest;
import hackathon.ksse.cmbtb.contract.AdminEventStatus;
import hackathon.ksse.cmbtb.contract.EventSource;
import hackathon.ksse.cmbtb.contract.GameEvent;
import hackathon.ksse.cmbtb.data.GameDataCatalog;
import hackathon.ksse.cmbtb.event.EventService;

@Service
public class AdminEventService {

	private final JdbcClient jdbc;
	private final Clock clock;
	private final GameDataCatalog gameData;
	private final EventService systemEvents;

	public AdminEventService(JdbcClient jdbc, Clock clock, GameDataCatalog gameData, EventService systemEvents) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.gameData = gameData;
		this.systemEvents = systemEvents;
	}

	public List<AdminEvent> listAll() {
		Instant now = clock.instant();
		return jdbc.sql("""
				select id, hex, title, description, reward_points, starts_at, ends_at,
				       created_at, updated_at, cancelled_at
				from admin_events
				order by starts_at desc, id
				""")
				.query((rs, row) -> toAdminEvent(
						rs.getObject("id", UUID.class),
						rs.getString("hex"),
						rs.getString("title"),
						rs.getString("description"),
						rs.getBigDecimal("reward_points"),
						rs.getTimestamp("starts_at").toInstant(),
						rs.getTimestamp("ends_at").toInstant(),
						rs.getTimestamp("created_at").toInstant(),
						rs.getTimestamp("updated_at").toInstant(),
						instantOrNull(rs.getTimestamp("cancelled_at")),
						now))
				.list();
	}

	public List<GameEvent> activeEvents() {
		Instant now = clock.instant();
		return jdbc.sql("""
				select id, hex, title, description, reward_points, starts_at, ends_at
				from admin_events
				where cancelled_at is null and starts_at <= :now and ends_at > :now
				order by hex, id
				""")
				.param("now", Timestamp.from(now))
				.query((rs, row) -> new GameEvent(
						rs.getObject("id", UUID.class).toString(),
						EventSource.ADMIN,
						rs.getString("hex"),
						rs.getString("title"),
						rs.getString("description"),
						rs.getBigDecimal("reward_points").doubleValue(),
						1,
						rs.getTimestamp("starts_at").toInstant(),
						rs.getTimestamp("ends_at").toInstant()))
				.list();
	}

	public Optional<GameEvent> eventForHex(String hex, Instant at) {
		return jdbc.sql("""
				select id, hex, title, description, reward_points, starts_at, ends_at
				from admin_events
				where hex = :hex and cancelled_at is null
				  and starts_at <= :at and ends_at > :at
				""")
				.param("hex", hex)
				.param("at", Timestamp.from(at))
				.query((rs, row) -> new GameEvent(
						rs.getObject("id", UUID.class).toString(),
						EventSource.ADMIN,
						rs.getString("hex"),
						rs.getString("title"),
						rs.getString("description"),
						rs.getBigDecimal("reward_points").doubleValue(),
						1,
						rs.getTimestamp("starts_at").toInstant(),
						rs.getTimestamp("ends_at").toInstant()))
				.optional();
	}

	@Transactional
	public AdminEvent create(AdminEventRequest request) {
		lockEventWrites();
		validate(request);
		UUID id = UUID.randomUUID();
		Instant now = clock.instant();
		if (hasAdminConflict(request, null) || systemEvents.hasGeneratedEventOverlap(
				request.hex(), request.startsAt(), request.endsAt())) {
			throw eventConflict();
		}
		jdbc.sql("""
				insert into admin_events
					(id, hex, title, description, reward_points, starts_at, ends_at, created_at, updated_at)
				values (:id, :hex, :title, :description, :rewardPoints, :startsAt, :endsAt, :now, :now)
				""")
				.param("id", id)
				.param("hex", request.hex())
				.param("title", request.title().strip())
				.param("description", request.description().strip())
				.param("rewardPoints", request.rewardPoints())
				.param("startsAt", Timestamp.from(request.startsAt()))
				.param("endsAt", Timestamp.from(request.endsAt()))
				.param("now", Timestamp.from(now))
				.update();
		return getById(id);
	}

	@Transactional
	public AdminEvent update(UUID id, AdminEventRequest request) {
		lockEventWrites();
		AdminEvent existing = getById(id);
		Instant now = clock.instant();
		if (existing.status() != AdminEventStatus.SCHEDULED) {
			throw ApiException.conflict(ErrorCode.INVALID, "Można edytować tylko zaplanowane wydarzenia");
		}
		validate(request);
		if (hasAdminConflict(request, id) || systemEvents.hasGeneratedEventOverlap(
				request.hex(), request.startsAt(), request.endsAt())) {
			throw eventConflict();
		}
		jdbc.sql("""
				update admin_events
				set hex = :hex, title = :title, description = :description,
				    reward_points = :rewardPoints, starts_at = :startsAt, ends_at = :endsAt, updated_at = :now
				where id = :id and cancelled_at is null
				""")
				.param("id", id)
				.param("hex", request.hex())
				.param("title", request.title().strip())
				.param("description", request.description().strip())
				.param("rewardPoints", request.rewardPoints())
				.param("startsAt", Timestamp.from(request.startsAt()))
				.param("endsAt", Timestamp.from(request.endsAt()))
				.param("now", Timestamp.from(now))
				.update();
		return getById(id);
	}

	@Transactional
	public AdminEvent cancel(UUID id) {
		lockEventWrites();
		AdminEvent existing = getById(id);
		if (existing.status() == AdminEventStatus.ENDED) {
			throw ApiException.conflict(ErrorCode.INVALID, "Zakończone wydarzenia są tylko do odczytu");
		}
		if (existing.status() == AdminEventStatus.CANCELLED) return existing;
		Instant now = clock.instant();
		jdbc.sql("""
				update admin_events set cancelled_at = :now, updated_at = :now
				where id = :id and cancelled_at is null
				""")
				.param("now", Timestamp.from(now))
				.param("id", id)
				.update();
		return getById(id);
	}

	private void validate(AdminEventRequest request) {
		if (!gameData.containsHex(request.hex())) {
			throw ApiException.badRequest(ErrorCode.NOT_IN_CITY, "Heks nie należy do siatki Żor");
		}
		if (request.rewardPoints().signum() < 0) {
			throw ApiException.badRequest(ErrorCode.INVALID, "Nagroda nie może być ujemna");
		}
		if (!request.endsAt().isAfter(request.startsAt())) {
			throw ApiException.badRequest(ErrorCode.INVALID, "Koniec wydarzenia musi być późniejszy niż początek");
		}
		if (request.startsAt().isBefore(clock.instant().minusSeconds(30))) {
			throw ApiException.badRequest(ErrorCode.INVALID, "Wydarzenie może rozpocząć się teraz lub w przyszłości");
		}
	}

	private boolean hasAdminConflict(AdminEventRequest request, UUID excludedId) {
		String exclusion = excludedId == null ? "" : "and id <> :excludedId";
		String query = """
				select exists (
					select 1 from admin_events
					where hex = :hex and cancelled_at is null
					  and starts_at < :endsAt and ends_at > :startsAt
					  %s
				)
				""".formatted(exclusion);
		var statement = jdbc.sql(query)
				.param("hex", request.hex())
				.param("startsAt", Timestamp.from(request.startsAt()))
				.param("endsAt", Timestamp.from(request.endsAt()));
		if (excludedId != null) statement.param("excludedId", excludedId);
		return statement.query(Boolean.class).single();
	}

	private void lockEventWrites() {
		jdbc.sql("lock table admin_events in exclusive mode").update();
	}

	private AdminEvent getById(UUID id) {
		Instant now = clock.instant();
		return jdbc.sql("""
				select id, hex, title, description, reward_points, starts_at, ends_at,
				       created_at, updated_at, cancelled_at
				from admin_events where id = :id
				""")
				.param("id", id)
				.query((rs, row) -> toAdminEvent(
						rs.getObject("id", UUID.class),
						rs.getString("hex"),
						rs.getString("title"),
						rs.getString("description"),
						rs.getBigDecimal("reward_points"),
						rs.getTimestamp("starts_at").toInstant(),
						rs.getTimestamp("ends_at").toInstant(),
						rs.getTimestamp("created_at").toInstant(),
						rs.getTimestamp("updated_at").toInstant(),
						instantOrNull(rs.getTimestamp("cancelled_at")),
						now))
				.optional()
				.orElseThrow(() -> ApiException.notFound("Nie znaleziono wydarzenia"));
	}

	private static AdminEvent toAdminEvent(
			UUID id,
			String hex,
			String title,
			String description,
			java.math.BigDecimal rewardPoints,
			Instant startsAt,
			Instant endsAt,
			Instant createdAt,
			Instant updatedAt,
			Instant cancelledAt,
			Instant now) {
		AdminEventStatus status = cancelledAt != null
				? AdminEventStatus.CANCELLED
				: startsAt.isAfter(now)
						? AdminEventStatus.SCHEDULED
						: endsAt.isAfter(now) ? AdminEventStatus.ACTIVE : AdminEventStatus.ENDED;
		return new AdminEvent(id, hex, title, description, rewardPoints, startsAt, endsAt, status,
				createdAt, updatedAt, cancelledAt);
	}

	private static Instant instantOrNull(Timestamp timestamp) {
		return timestamp == null ? null : timestamp.toInstant();
	}

	private static ApiException eventConflict() {
		return ApiException.conflict(ErrorCode.EVENT_CONFLICT,
				"Na wybranym heksie w tym czasie istnieje już inne wydarzenie");
	}
}
