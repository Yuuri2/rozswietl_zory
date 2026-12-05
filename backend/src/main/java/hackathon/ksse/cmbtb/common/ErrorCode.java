package hackathon.ksse.cmbtb.common;

/** Kody błędów API (docs/CONTRACTS.md). Zmiana listy = zmiana kontraktu (sesja główna). */
public enum ErrorCode {
	NOT_PRESENT,
	LIMIT_REACHED,
	NOT_ENOUGH_POINTS,
	SHIELDED,
	SAME_GUILD,
	PATH_LOCKED,
	MAX_LEVEL,
	COOLDOWN,
	NOT_FREE,
	NOT_OWNER,
	NOT_IN_CITY,
	NICK_TAKEN,
	NAME_TAKEN,
	GUILD_FULL,
	ALREADY_IN_GUILD,
	INVALID,
	UNAUTHORIZED,
	NOT_FOUND,
	/** 429: limit zapytań na IP (RateLimitFilter, tylko produkcja). */
	RATE_LIMITED,
	EVENT_CONFLICT
}
