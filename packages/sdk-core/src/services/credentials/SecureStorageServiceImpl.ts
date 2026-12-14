/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { execFile, type ExecFileException } from 'node:child_process';
import type { AsyncEntry } from '@napi-rs/keyring';
import { CREDENTIALS } from '../translation/TranslationKeys';
import { translationService } from '../translation/TranslationService';
import { LINUX_SECRET_SERVICE, SECURE_STORAGE, SECURE_STORAGE_COMMAND_OPTIONS } from './SuiteCloudAuthTypes';

// Interface used mostly for injecting mocked services when testing
export interface SecureStorageService {
	isAvailable(): Promise<boolean>;
	getCredentialsPasskey(): Promise<string | null>;
	setCredentialsPasskey(passkey: string): Promise<void>;
}

/** Accesses the same OS credential as Java's credential-secure-storage library. */
export class SecureStorageServiceImpl implements SecureStorageService {
	private secretStore?: AsyncEntry;

	constructor(private readonly platform: NodeJS.Platform = process.platform) {}

	async isAvailable(): Promise<boolean> {
		try {
			this.getSecretStore();
			if (this.platform !== 'linux') {
				return true;
			}
			// Java requires an existing, unlocked default Secret Service collection.
			const alias = await this.run(LINUX_SECRET_SERVICE.DBUS_COMMAND, [
				...LINUX_SECRET_SERVICE.DBUS_ARGS,
				...LINUX_SECRET_SERVICE.READ_DEFAULT_ALIAS_ARGS,
			]);
			const collection = alias.match(LINUX_SECRET_SERVICE.COLLECTION_PATH_PATTERN)?.[1];
			if (!collection || collection === LINUX_SECRET_SERVICE.MISSING_COLLECTION_PATH) {
				return false;
			}
			const locked = await this.run(LINUX_SECRET_SERVICE.DBUS_COMMAND, [
				...LINUX_SECRET_SERVICE.DBUS_ARGS,
				'--object-path', collection,
				...LINUX_SECRET_SERVICE.READ_LOCKED_PROPERTY_ARGS,
			]);
			return locked.trim() === LINUX_SECRET_SERVICE.UNLOCKED_RESPONSE;
		} catch {
			return false;
		}
	}

	async getCredentialsPasskey(): Promise<string | null> {
		try {
			if (this.platform === 'linux') {
				// Java uses custom attributes, rather than keyring-rs's service/user attributes.
				try {
					const value = await this.run(LINUX_SECRET_SERVICE.LOOKUP_COMMAND, LINUX_SECRET_SERVICE.LOOKUP_ARGS);
					return value.replace(LINUX_SECRET_SERVICE.LOOKUP_TRAILING_NEWLINE, '');
				} catch (error) {
					if ((error as ExecFileException).code === LINUX_SECRET_SERVICE.LOOKUP_NOT_FOUND_EXIT_CODE) {
						return null;
					}
					throw error;
				}
			}
			return await this.getSecretStore().getPassword();
		} catch {
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.READ_STORAGE));
		}
	}

	async setCredentialsPasskey(passkey: string): Promise<void> {
		try {
			if (this.platform === 'linux') {
				await this.run(LINUX_SECRET_SERVICE.LOOKUP_COMMAND, LINUX_SECRET_SERVICE.STORE_ARGS, passkey);
			} else {
				await this.getSecretStore().setPassword(passkey);
			}
		} catch {
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.WRITE_STORAGE));
		}
	}

	private getSecretStore(): AsyncEntry {
		if (!SECURE_STORAGE.SUPPORTED_PLATFORMS.includes(this.platform)) {
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.STORAGE_UNAVAILABLE));
		}
		if (!this.secretStore) {
			// Load native binaries only when this command needs OS storage; never select Linux's kernel keyring.
			const { AsyncEntry } = require('@napi-rs/keyring') as typeof import('@napi-rs/keyring');
			this.secretStore = this.platform === 'win32'
				? AsyncEntry.withTarget(SECURE_STORAGE.SERVICE, SECURE_STORAGE.SERVICE, SECURE_STORAGE.ACCOUNT)
				: new AsyncEntry(SECURE_STORAGE.SERVICE, SECURE_STORAGE.ACCOUNT, { linux: { store: LINUX_SECRET_SERVICE.STORE } });
		}
		return this.secretStore;
	}

	private run(command: string, args: readonly string[], input?: string): Promise<string> {
		return new Promise((resolve, reject) => {
			const child = execFile(command, args, SECURE_STORAGE_COMMAND_OPTIONS,
				(error, stdout) => error ? reject(error) : resolve(stdout));
			if (input !== undefined) {
				// Pass the secret via stdin so it is absent from the process argument list.
				// Wait for the process to exit before reporting a failure and allowing rollback.
				child.stdin!.once('error', () => undefined);
				child.stdin!.end(input);
			}
		});
	}
}
