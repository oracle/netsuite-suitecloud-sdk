/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { readFile } from 'node:fs/promises';
import { CredentialsFileProvider } from './CredentialsFileProvider';
import { ExecutionContextService, ExecutionMode } from './ExecutionContextService';
import { BootstrapPasswordServiceImpl } from './BootstrapPasswordServiceImpl';
import { PKCS12EncryptionServiceImpl } from './PKCS12EncryptionServiceImpl';
import { CREDENTIALS } from '../translation/TranslationKeys';
import { translationService } from '../translation/TranslationService';

export interface ReadCredentialsResult {
	mode: 'Browser based' | 'CI' | 'Fallback';
	executionMode: ExecutionMode;
	credentialsFile: string;
	passkeySource: string;
	passkey: string;
	content: string;
}

/** Diagnostic read only: no passkey generation, rotation, or repository writes. */
export class AccountCredentialsRepositoryImpl {
	private readonly passwordService: BootstrapPasswordServiceImpl = new BootstrapPasswordServiceImpl();

	constructor(
		private readonly executionContextService = new ExecutionContextService(),
		private readonly credentialsFileProvider = new CredentialsFileProvider(),
		private readonly encryptionService = new PKCS12EncryptionServiceImpl(),
	) {}

	async readEncryptedFileContent(): Promise<ReadCredentialsResult> {
		const { executionMode, passkey, passkeySource } = await this.executionContextService.getExecutionContextInfo();
		const isCI = executionMode === ExecutionMode.CI || executionMode === ExecutionMode.AUTH_CI_SETUP;
		const credentialsFile = this.credentialsFileProvider.getCredentialsFileName(!isCI);
		this.passwordService.validatePassword(passkey, credentialsFile, passkeySource);
		let encrypted: Buffer;
		try {
			encrypted = await readFile(credentialsFile);
		} catch {
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.READ_FILE, credentialsFile));
		}
		let content: string;
		try {
			content = await this.encryptionService.decrypt(encrypted, passkey);
		} catch {
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.DECRYPT_FILE, credentialsFile));
		}
		return {
			mode: isCI ? 'CI' : executionMode === ExecutionMode.DEV_MACHINE ? 'Browser based' : 'Fallback',
			executionMode, credentialsFile, passkeySource, passkey, content,
		};
	}
}
