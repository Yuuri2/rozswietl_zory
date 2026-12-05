package hackathon.ksse.cmbtb.admin;

import java.io.IOException;

public class AdminRequestTooLargeException extends IOException {

	public AdminRequestTooLargeException() {
		super("Admin login request body exceeds the allowed size");
	}
}
