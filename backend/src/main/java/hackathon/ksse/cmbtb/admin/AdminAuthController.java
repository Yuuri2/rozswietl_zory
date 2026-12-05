package hackathon.ksse.cmbtb.admin;

import org.springframework.http.HttpStatus;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import hackathon.ksse.cmbtb.contract.AdminLoginRequest;
import hackathon.ksse.cmbtb.contract.AdminSession;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/admin/session")
public class AdminAuthController {

	private final AdminAuthService auth;

	public AdminAuthController(AdminAuthService auth) {
		this.auth = auth;
	}

	@PostMapping
	public ResponseEntity<AdminSession> login(@Valid @RequestBody AdminLoginRequest request) {
		HttpHeaders headers = new HttpHeaders();
		headers.setCacheControl(CacheControl.noStore());
		return ResponseEntity.ok().headers(headers).body(auth.login(request));
	}

	@DeleteMapping
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void logout(CurrentAdmin admin, @RequestHeader(name = CurrentAdmin.HEADER) String token) {
		auth.logout(admin, token);
	}
}
