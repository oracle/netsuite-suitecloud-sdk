/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { replaceCredentialsMac } from './PKCS12EncryptionServiceImpl';
import type { SecureStorageService } from './SecureStorageServiceImpl';
import { PASSKEY_FORMAT } from './SuiteCloudAuthTypes';
import { CREDENTIALS } from '../translation/TranslationKeys';
import { translationService } from '../translation/TranslationService';

export async function rotateBrowserPasskey(
	credentialsFile: string,
	original: Buffer,
	previousPasskey: string,
	secureStorage: SecureStorageService,
): Promise<string> {
	const stagingDirectory = `${credentialsFile}.rotate.lock`;
	const stagedFile = join(stagingDirectory, 'credentials.p12');
	try {
		await mkdir(stagingDirectory, { mode: 0o700 });
	} catch {
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.ROTATION_STAGE, stagingDirectory));
	}

	let keepStagedFile = false;
	try {
		const nextPasskey = randomBytes(PASSKEY_FORMAT.MIN_LENGTH).toString('hex');
		await writeFile(stagedFile, await replaceCredentialsMac(original, nextPasskey), {
			flag: 'wx',
			mode: 0o600,
			flush: true,
		});
		if (await secureStorage.getCredentialsPasskey() !== previousPasskey ||
			!(await readFile(credentialsFile)).equals(original)) {
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.ROTATION_CHANGED, credentialsFile));
		}

		try {
			await secureStorage.setCredentialsPasskey(nextPasskey);
			if (await secureStorage.getCredentialsPasskey() !== nextPasskey) {
				throw new Error(translationService.getMessage(CREDENTIALS.ERROR.WRITE_STORAGE));
			}
			await rename(stagedFile, credentialsFile);
		} catch {
			// A store operation can fail after changing the value. Read it back before rolling back.
			try {
				const storedPasskey = await secureStorage.getCredentialsPasskey();
				if (storedPasskey === nextPasskey) {
					await secureStorage.setCredentialsPasskey(previousPasskey);
				}
				if (await secureStorage.getCredentialsPasskey() !== previousPasskey) {
					throw new Error();
				}
			} catch {
				keepStagedFile = true;
				throw new Error(translationService.getMessage(CREDENTIALS.ERROR.ROTATION_RECOVERY, stagedFile));
			}
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.ROTATION_FAILED, credentialsFile));
		}
		return nextPasskey;
	} finally {
		if (!keepStagedFile) {
			await rm(stagingDirectory, { recursive: true, force: true }).catch(() => undefined);
		}
	}
}
