/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { CREDENTIALS } from '../translation/TranslationKeys';
import { translationService } from '../translation/TranslationService';

export class BootstrapPasswordServiceImpl {
	validatePassword(passkey: string | null, credentialsFileName: string, passkeySource: string): asserts passkey is string {
		if (!passkey) {
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.MISSING_PASSKEY, credentialsFileName, passkeySource));
		}
		if (passkey.length < 32 || passkey.length > 100 || /[^A-Za-z0-9]/.test(passkey)) {
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.INVALID_PASSKEY, passkeySource));
		}
	}
}
