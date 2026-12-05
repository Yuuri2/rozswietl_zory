package hackathon.ksse.cmbtb.admin;

import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

import org.springframework.stereotype.Component;

@Component
public class AdminPasswordHasher {

	private static final int ITERATIONS = 310_000;
	private static final int KEY_BITS = 256;
	private static final int SALT_BYTES = 16;
	private static final SecureRandom RANDOM = new SecureRandom();

	public String hash(String password) {
		byte[] salt = new byte[SALT_BYTES];
		RANDOM.nextBytes(salt);
		byte[] derived = derive(password, salt, ITERATIONS);
		return ITERATIONS + "$" + Base64.getEncoder().encodeToString(salt)
				+ "$" + Base64.getEncoder().encodeToString(derived);
	}

	public boolean matches(String password, String encoded) {
		try {
			String[] parts = encoded.split("\\$", -1);
			if (parts.length != 3) return false;
			int iterations = Integer.parseInt(parts[0]);
			byte[] salt = Base64.getDecoder().decode(parts[1]);
			byte[] expected = Base64.getDecoder().decode(parts[2]);
			if (iterations < 100_000 || iterations > 1_000_000 || salt.length != SALT_BYTES) return false;
			return MessageDigest.isEqual(expected, derive(password, salt, iterations));
		} catch (IllegalArgumentException exception) {
			return false;
		}
	}

	private static byte[] derive(String password, byte[] salt, int iterations) {
		PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, iterations, KEY_BITS);
		try {
			return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
		} catch (GeneralSecurityException exception) {
			throw new IllegalStateException("PBKDF2WithHmacSHA256 is not available", exception);
		} finally {
			spec.clearPassword();
		}
	}
}
