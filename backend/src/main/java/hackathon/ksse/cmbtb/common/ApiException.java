package hackathon.ksse.cmbtb.common;

import org.springframework.http.HttpStatus;

/** Błąd gry zamieniany na {@code {"error": code, "message": message}} z podanym statusem HTTP. */
public class ApiException extends RuntimeException {

	private final HttpStatus status;
	private final ErrorCode code;

	public ApiException(HttpStatus status, ErrorCode code, String message) {
		super(message);
		this.status = status;
		this.code = code;
	}

	public ApiException(HttpStatus status, ErrorCode code) {
		this(status, code, code.name());
	}

	public static ApiException badRequest(ErrorCode code, String message) {
		return new ApiException(HttpStatus.BAD_REQUEST, code, message);
	}

	public static ApiException forbidden(ErrorCode code, String message) {
		return new ApiException(HttpStatus.FORBIDDEN, code, message);
	}

	public static ApiException notFound(String message) {
		return new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, message);
	}

	public static ApiException conflict(ErrorCode code, String message) {
		return new ApiException(HttpStatus.CONFLICT, code, message);
	}

	public static ApiException unauthorized() {
		return new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED, "Brak lub nieprawidłowy token gracza");
	}

	public static ApiException unauthorized(String message) {
		return new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED, message);
	}

	public HttpStatus status() {
		return status;
	}

	public ErrorCode code() {
		return code;
	}
}
