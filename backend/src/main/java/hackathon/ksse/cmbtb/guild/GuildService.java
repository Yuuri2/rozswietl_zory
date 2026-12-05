package hackathon.ksse.cmbtb.guild;

import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import hackathon.ksse.cmbtb.common.ApiException;
import hackathon.ksse.cmbtb.common.CurrentPlayer;
import hackathon.ksse.cmbtb.common.ErrorCode;
import hackathon.ksse.cmbtb.common.GameProperties;
import hackathon.ksse.cmbtb.contract.Guild;
import hackathon.ksse.cmbtb.contract.GuildMember;

/** Gildie (R15, R16): zakładanie, dołączanie kodem, wychodzenie, widok własnej gildii. */
@Service
public class GuildService {

	/** Kod dołączenia: bez znaków mylących się na ekranie (I, O, 0, 1). */
	static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

	private static final SecureRandom RANDOM = new SecureRandom();

	private final JdbcClient jdbc;
	private final Clock clock;
	private final GameProperties.Guild rules;

	public GuildService(JdbcClient jdbc, Clock clock, GameProperties game) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.rules = game.guild();
	}

	@Transactional(readOnly = true)
	public Optional<Guild> mine(CurrentPlayer player) {
		return guildIdOf(player.id()).map(this::load);
	}

	@Transactional
	public Guild create(CurrentPlayer player, String rawName) {
		String name = validName(rawName);
		lockPlayerOutsideGuild(player.id());
		if (nameTaken(name)) {
			throw ApiException.conflict(ErrorCode.NAME_TAKEN, "Nazwa gildii jest zajęta");
		}
		String color = freeColor();
		UUID id = UUID.randomUUID();
		insertWithUniqueCode(id, name, color);
		jdbc.sql("update players set guild_id = :g where id = :p").param("g", id).param("p", player.id()).update();
		return load(id);
	}

	@Transactional
	public Guild join(CurrentPlayer player, String rawCode) {
		String code = rawCode.strip().toUpperCase(Locale.ROOT);
		lockPlayerOutsideGuild(player.id());
		UUID guildId = jdbc.sql("select id from guilds where code = :code for update")
				.param("code", code)
				.query(UUID.class)
				.optional()
				.orElseThrow(() -> ApiException.notFound("Nie ma gildii z tym kodem"));
		int members = jdbc.sql("select count(*) from players where guild_id = :g").param("g", guildId)
				.query(Integer.class).single();
		if (members >= rules.maxMembers()) {
			throw ApiException.conflict(ErrorCode.GUILD_FULL, "Gildia ma już " + rules.maxMembers() + " członków");
		}
		jdbc.sql("update players set guild_id = :g where id = :p").param("g", guildId).param("p", player.id()).update();
		return load(guildId);
	}

	/** Wyjście z gildii; heksy zostają przy graczu. Ostatni członek usuwa gildię (R15). */
	@Transactional
	public void leave(CurrentPlayer player) {
		Optional<UUID> guildId = guildIdOf(player.id());
		if (guildId.isEmpty()) {
			return;
		}
		jdbc.sql("select id from guilds where id = :g for update").param("g", guildId.get()).query(UUID.class).optional();
		jdbc.sql("update players set guild_id = null where id = :p").param("p", player.id()).update();
		jdbc.sql("delete from guilds g where g.id = :g and not exists (select 1 from players p where p.guild_id = g.id)")
				.param("g", guildId.get())
				.update();
	}

	private String validName(String raw) {
		String name = raw == null ? "" : raw.strip().replaceAll("\\s+", " ");
		int length = name.codePointCount(0, name.length());
		if (length < rules.nameMin() || length > rules.nameMax() || hasControlOrFormatChars(name)) {
			throw ApiException.badRequest(ErrorCode.INVALID,
					"Nazwa gildii musi mieć " + rules.nameMin() + "–" + rules.nameMax() + " znaków");
		}
		if (!NameFilter.isAllowed(name)) {
			throw ApiException.badRequest(ErrorCode.INVALID, "Nazwa gildii zawiera niedozwolone słowo");
		}
		return name;
	}

	/** Znaki sterujące i formatujące (bidi U+202E, zero-width U+200B…) pozwalają podszywać się pod inne nazwy. */
	static boolean hasControlOrFormatChars(String text) {
		return text.codePoints().anyMatch(c -> Character.isISOControl(c) || Character.getType(c) == Character.FORMAT);
	}

	/** Blokuje wiersz gracza (równoległe create/join) i sprawdza, że nie jest w gildii. */
	private void lockPlayerOutsideGuild(UUID playerId) {
		Optional<UUID> current = jdbc.sql("select guild_id from players where id = :p for update")
				.param("p", playerId)
				.query((rs, n) -> Optional.ofNullable(rs.getObject("guild_id", UUID.class)))
				.single();
		if (current.isPresent()) {
			throw ApiException.conflict(ErrorCode.ALREADY_IN_GUILD, "Już należysz do gildii");
		}
	}

	private boolean nameTaken(String name) {
		return jdbc.sql("select exists (select 1 from guilds where lower(name) = lower(:name))")
				.param("name", name).query(Boolean.class).single();
	}

	/**
	 * Najrzadziej używany kolor z palety (R15); przy remisie pierwszy z palety. Kolor nie musi być unikalny
	 * (audyt bezpieczeństwa 2026-12-05): 12 kont nie może zablokować zakładania gildii wszystkim.
	 */
	private String freeColor() {
		Map<String, Long> used = new HashMap<>();
		jdbc.sql("select color, count(*) as n from guilds group by color")
				.query((rs, n) -> Map.entry(rs.getString("color"), rs.getLong("n")))
				.list()
				.forEach(entry -> used.put(entry.getKey(), entry.getValue()));
		return rules.colors().stream()
				.min(Comparator.comparingLong(color -> used.getOrDefault(color, 0L)))
				.orElseThrow();
	}

	private void insertWithUniqueCode(UUID id, String name, String color) {
		for (int attempt = 0; attempt < 20; attempt++) {
			String code = newCode();
			boolean codeTaken = jdbc.sql("select exists (select 1 from guilds where code = :c)").param("c", code)
					.query(Boolean.class).single();
			if (codeTaken) {
				continue;
			}
			try {
				jdbc.sql("insert into guilds (id, name, color, code, created_at) values (:id, :name, :color, :code, :at)")
						.param("id", id)
						.param("name", name)
						.param("color", color)
						.param("code", code)
						.param("at", Timestamp.from(clock.instant()))
						.update();
				return;
			} catch (DuplicateKeyException e) {
				// wyścig o nazwę lub kolor z równoległym zakładaniem
				throw ApiException.conflict(ErrorCode.NAME_TAKEN, "Nazwa gildii jest zajęta");
			}
		}
		throw new IllegalStateException("Nie udało się wylosować wolnego kodu gildii");
	}

	private String newCode() {
		StringBuilder sb = new StringBuilder(rules.codeLength());
		for (int i = 0; i < rules.codeLength(); i++) {
			sb.append(CODE_ALPHABET.charAt(RANDOM.nextInt(CODE_ALPHABET.length())));
		}
		return sb.toString();
	}

	private Optional<UUID> guildIdOf(UUID playerId) {
		return jdbc.sql("select guild_id from players where id = :p and guild_id is not null")
				.param("p", playerId).query(UUID.class).optional();
	}

	private Guild load(UUID guildId) {
		record Row(String name, String color, String code) {}
		Row row = jdbc.sql("select name, color, code from guilds where id = :g").param("g", guildId)
				.query((rs, n) -> new Row(rs.getString("name"), rs.getString("color"), rs.getString("code")))
				.single();
		List<GuildMember> members = jdbc.sql("""
				select p.nick, count(h.hex)::int as hex_count
				from players p left join owned_hexes h on h.owner_id = p.id
				where p.guild_id = :g
				group by p.id, p.nick
				order by hex_count desc, p.nick
				""")
				.param("g", guildId)
				.query((rs, n) -> new GuildMember(rs.getString("nick"), rs.getInt("hex_count")))
				.list();
		int hexCount = members.stream().mapToInt(GuildMember::hexCount).sum();
		return new Guild(guildId, row.name(), row.color(), row.code(), members, hexCount);
	}
}
