package hackathon.ksse.cmbtb.common;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import hackathon.ksse.cmbtb.admin.AdminRequestTooLargeException;
import hackathon.ksse.cmbtb.contract.ErrorBody;

/** Wszystkie błędy API mają kształt {@code {"error": "<KOD>", "message": "<tekst>"}}. */
@RestControllerAdvice
public class ApiExceptionHandler {

	@ExceptionHandler(ApiException.class)
	ResponseEntity<ErrorBody> api(ApiException e) {
		return ResponseEntity.status(e.status()).body(new ErrorBody(e.code().name(), e.getMessage()));
	}

	@ExceptionHandler({
			MethodArgumentNotValidException.class,
			HandlerMethodValidationException.class,
			HttpMessageNotReadableException.class,
			MethodArgumentTypeMismatchException.class })
	ResponseEntity<ErrorBody> invalid(Exception e) {
				for (Throwable cause = e; cause != null; cause = cause.getCause()) {
					if (cause instanceof AdminRequestTooLargeException) {
						return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE)
								.body(new ErrorBody(ErrorCode.INVALID.name(), "Żądanie logowania jest zbyt duże"));
					}
				}
		return ResponseEntity.badRequest().body(new ErrorBody(ErrorCode.INVALID.name(), "Nieprawidłowe dane żądania"));
	}

	@ExceptionHandler(NoResourceFoundException.class)
	ResponseEntity<ErrorBody> notFound(NoResourceFoundException e) {
		return ResponseEntity.status(HttpStatus.NOT_FOUND)
				.body(new ErrorBody(ErrorCode.NOT_FOUND.name(), "Nie znaleziono"));
	}
}
