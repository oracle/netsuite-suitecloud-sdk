/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { OSKeyServiceImpl } from './OSKeyServiceImpl';
import { CREDENTIALS } from '../translation/TranslationKeys';
import { translationService } from '../translation/TranslationService';

export enum ExecutionMode {
	AUTH_CI_SETUP = 'AUTH_CI_SETUP',
	CI = 'CI',
	DEV_MACHINE = 'DEV_MACHINE',
	DEV_MACHINE_FALLBACK_PASSKEY = 'DEV_MACHINE_FALLBACK_PASSKEY',
}

export interface ExecutionContextInfo {
	executionMode: ExecutionMode;
	passkey: string | null;
	passkeySource: string;
}

/** Ports Java's execution-mode rules; it never creates or rotates a passkey. */
export class ExecutionContextService {
	constructor(private readonly osKeyService = new OSKeyServiceImpl(), private readonly env = process.env) {}

	async getExecutionMode(): Promise<ExecutionMode> {
		// Settings.isCI treats every nonempty value except "0" as true, including "false".
		const ci = !!this.env.SUITECLOUD_CI && this.env.SUITECLOUD_CI !== '0';
		const ciPasskey = this.env.SUITECLOUD_CI_PASSKEY || '';
		const fallback = this.env.SUITECLOUD_FALLBACK_PASSKEY || '';
		if (ciPasskey && !fallback) {
			return ci ? ExecutionMode.CI : ExecutionMode.AUTH_CI_SETUP;
		}
		if (!ci && !ciPasskey) {
			const available = await this.osKeyService.isAvailable();
			if (fallback) {
				if (available) {
					throw new Error(translationService.getMessage(CREDENTIALS.ERROR.FALLBACK_WITH_STORAGE));
				}
				return ExecutionMode.DEV_MACHINE_FALLBACK_PASSKEY;
			}
			if (!available) {
				throw new Error(translationService.getMessage(CREDENTIALS.ERROR.STORAGE_UNAVAILABLE));
			}
			return ExecutionMode.DEV_MACHINE;
		}
		throw new Error(translationService.getMessage(CREDENTIALS.ERROR.INVALID_CONTEXT));
	}

	async getExecutionContextInfo(): Promise<ExecutionContextInfo> {
		const executionMode = await this.getExecutionMode();
		switch (executionMode) {
			case ExecutionMode.CI:
			case ExecutionMode.AUTH_CI_SETUP:
				return { executionMode, passkey: this.env.SUITECLOUD_CI_PASSKEY!, passkeySource: 'SUITECLOUD_CI_PASSKEY' };
			case ExecutionMode.DEV_MACHINE_FALLBACK_PASSKEY:
				return { executionMode, passkey: this.env.SUITECLOUD_FALLBACK_PASSKEY!, passkeySource: 'SUITECLOUD_FALLBACK_PASSKEY' };
			case ExecutionMode.DEV_MACHINE:
				return { executionMode, passkey: await this.osKeyService.getDecryptCredentialsBootstrapMaterial(), passkeySource: 'OS secure storage' };
		}
	}
}
