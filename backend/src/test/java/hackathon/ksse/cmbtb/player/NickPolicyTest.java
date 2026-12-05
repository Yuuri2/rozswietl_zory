package hackathon.ksse.cmbtb.player;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import hackathon.ksse.cmbtb.common.ApiException;
import hackathon.ksse.cmbtb.common.ErrorCode;
import hackathon.ksse.cmbtb.common.GameProperties;

class NickPolicyTest {

	private final GameProperties.Player limits = new GameProperties.Player(3, 16);

	@Test
	void trimsValidNickAndPreservesItsSpelling() {
		assertThat(NickPolicy.normalizeAndValidate("  Łucja  ", limits)).isEqualTo("Łucja");
	}

	@Test
	void rejectsNickOutsideConfiguredLength() {
		assertInvalid("Al");
		assertInvalid("abcdefghijklmnopq");
	}

	@Test
	void rejectsBlockedWordWithoutCaseSensitivity() {
		assertInvalid("Ala KURWA");
	}

	@Test
	void rejectsBidiAndZeroWidthCharactersUsedForImpersonation() {
		assertInvalid("Ala‮kot");
		assertInvalid("Al​a");
		assertInvalid("Ala﻿");
	}

	private void assertInvalid(String nick) {
		assertThatThrownBy(() -> NickPolicy.normalizeAndValidate(nick, limits))
				.isInstanceOf(ApiException.class)
				.satisfies(exception -> assertThat(((ApiException) exception).code()).isEqualTo(ErrorCode.INVALID));
	}
}
