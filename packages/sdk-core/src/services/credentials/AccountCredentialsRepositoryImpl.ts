/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { readFile } from 'node:fs/promises';
import { getBrowserBasedCredentialsFilePath, getCiCredentialsFilePath } from './CredentialsFileProvider';
import { getExecutionContextInfo } from './ExecutionContextService';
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

/** Diagnostic read only: no passkey generation, rotation, or repository writes. */
export async function readEncryptedFileContent({ env, userHome, secureStorage }: ReadCredentialsOptions = {},): Promise<ReadCredentialsResult> {
	const { executionMode, passkey, passkeySource } = await getExecutionContextInfo(env, secureStorage);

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
	return {
		mode: SUITECLOUD_AUTH_MODE_LABELS[executionMode],
		executionMode, credentialsFile, passkeySource, passkey, content,
	};
}
