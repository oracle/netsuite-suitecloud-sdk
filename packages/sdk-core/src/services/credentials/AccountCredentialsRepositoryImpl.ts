/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { readFile } from 'node:fs/promises';
import { getBrowserBasedCredentialsFilePath, getCiCredentialsFilePath } from './CredentialsFileProvider';
import { getExecutionContextInfo } from './ExecutionContextService';
import { rotateBrowserPasskey } from './CredentialsPasskeyRotation';
import { SecureStorageServiceImpl } from './SecureStorageServiceImpl';
import { validatePassword } from './BootstrapPasswordServiceImpl';
import { decryptCredentials } from './PKCS12EncryptionServiceImpl';
import { CREDENTIALS } from '../translation/TranslationKeys';
import { translationService } from '../translation/TranslationService';
import {
	SUITECLOUD_AUTH_MODE_LABELS,
	SUITECLOUD_AUTH_EXECUTION_MODE,
	type ReadCredentialsOptions,
	type ReadCredentialsResult,
} from './SuiteCloudAuthTypes';

/** Reads the selected credentials and optionally rotates the browser passkey. */
export async function readEncryptedFileContent(
	{ env, userHome, secureStorage = new SecureStorageServiceImpl(), rotatePasskey = false }: ReadCredentialsOptions = {},
): Promise<ReadCredentialsResult> {
	const { executionMode, passkey, passkeySource } = await getExecutionContextInfo(env, secureStorage);

	if (rotatePasskey && executionMode !== SUITECLOUD_AUTH_EXECUTION_MODE.DEV_MACHINE) {
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.ROTATION_UNSUPPORTED_CONTEXT, executionMode));
	}

	const credentialsFile = (executionMode === SUITECLOUD_AUTH_EXECUTION_MODE.CI || executionMode === SUITECLOUD_AUTH_EXECUTION_MODE.AUTH_CI_SETUP)
		? getCiCredentialsFilePath(userHome)
		: getBrowserBasedCredentialsFilePath(userHome);

	validatePassword(passkey, credentialsFile, passkeySource);

	let encrypted: Buffer;
	try {
		encrypted = await readFile(credentialsFile);
	} catch {
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.READ_FILE, credentialsFile));
	}

	let content: string;
	try {
		content = await decryptCredentials(encrypted, passkey);
	} catch {
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.DECRYPT_FILE, credentialsFile));
	}
	const currentPasskey = rotatePasskey ? await rotateBrowserPasskey(credentialsFile, encrypted, passkey, secureStorage) : passkey;
	return {
		mode: SUITECLOUD_AUTH_MODE_LABELS[executionMode],
		executionMode, credentialsFile, passkeySource, passkey: currentPasskey, content,
	};
}
