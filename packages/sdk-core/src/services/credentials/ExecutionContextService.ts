/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { SecureStorageServiceImpl, type SecureStorageService } from './SecureStorageServiceImpl';
import { CREDENTIALS } from '../translation/TranslationKeys';
import { translationService } from '../translation/TranslationService';
import {
	SUITECLOUD_AUTH_ENV_VARIABLES,
	CI_DISABLED_VALUE,
	OS_SECURE_STORAGE_PASSKEY_SOURCE,
	SUITECLOUD_AUTH_EXECUTION_MODE,
	type ExecutionContextInfo,
} from './SuiteCloudAuthTypes';

/** Ports Java's execution-mode rules; it never creates or rotates a passkey. */
async function getExecutionMode(
	env: NodeJS.ProcessEnv,
	secureStorage: SecureStorageService
): Promise<SUITECLOUD_AUTH_EXECUTION_MODE> {

	// Settings.isCI treats every nonempty value except "0" as true, including "false".
	const ciFlag = env[SUITECLOUD_AUTH_ENV_VARIABLES.CI];
	const ci = !!ciFlag && ciFlag !== CI_DISABLED_VALUE;
	const ciPasskey = env[SUITECLOUD_AUTH_ENV_VARIABLES.CI_PASSKEY] || '';
	const fallback = env[SUITECLOUD_AUTH_ENV_VARIABLES.FALLBACK_PASSKEY] || '';

	if (ciPasskey && !fallback) {
		return ci ? SUITECLOUD_AUTH_EXECUTION_MODE.CI : SUITECLOUD_AUTH_EXECUTION_MODE.AUTH_CI_SETUP;
	}
	if (!ci && !ciPasskey) {
		const available = await secureStorage.isAvailable();
		if (fallback) {
			if (available) {
				throw new Error(translationService.getMessage(CREDENTIALS.ERROR.FALLBACK_WITH_STORAGE));
			}
			return SUITECLOUD_AUTH_EXECUTION_MODE.DEV_MACHINE_FALLBACK_PASSKEY;
		}
		if (!available) {
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.STORAGE_UNAVAILABLE));
		}
		return SUITECLOUD_AUTH_EXECUTION_MODE.DEV_MACHINE;
	}
	throw new Error(translationService.getMessage(CREDENTIALS.ERROR.INVALID_CONTEXT));
}

export async function getExecutionContextInfo(
	env = process.env,
	secureStorage: SecureStorageService = new SecureStorageServiceImpl(),
): Promise<ExecutionContextInfo> {

	const executionMode = await getExecutionMode(env, secureStorage);
	switch (executionMode) {
		case SUITECLOUD_AUTH_EXECUTION_MODE.CI:
		case SUITECLOUD_AUTH_EXECUTION_MODE.AUTH_CI_SETUP:
			return {
				executionMode,
				passkey: env[SUITECLOUD_AUTH_ENV_VARIABLES.CI_PASSKEY]!,
				passkeySource: SUITECLOUD_AUTH_ENV_VARIABLES.CI_PASSKEY,
			};
		case SUITECLOUD_AUTH_EXECUTION_MODE.DEV_MACHINE_FALLBACK_PASSKEY:
			return {
				executionMode,
				passkey: env[SUITECLOUD_AUTH_ENV_VARIABLES.FALLBACK_PASSKEY]!,
				passkeySource: SUITECLOUD_AUTH_ENV_VARIABLES.FALLBACK_PASSKEY,
			};
		case SUITECLOUD_AUTH_EXECUTION_MODE.DEV_MACHINE:
			return {
				executionMode,
				passkey: await secureStorage.getCredentialsPasskey(),
				passkeySource: OS_SECURE_STORAGE_PASSKEY_SOURCE,
			};
	}
}
