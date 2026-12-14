/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { execFile } from 'node:child_process';
import type { AsyncEntry } from '@napi-rs/keyring';
import { CREDENTIALS } from '../translation/TranslationKeys';
import { translationService } from '../translation/TranslationService';

const SERVICE = 'Oracle Netsuite: Account Credentials';
const ACCOUNT = 'BootStrapMaterial';
const SECRET_SERVICE = 'org.freedesktop.secrets';

/** Reads the same OS credential as Java's credential-secure-storage library. */
export class SecureStorageServiceImpl {
	private secretStore?: AsyncEntry;

	constructor(private readonly platform: NodeJS.Platform = process.platform) {}

	async isAvailable(): Promise<boolean> {
		try {
			this.getSecretStore();
			if (this.platform !== 'linux') {
				return true;
			}
			// Java requires an existing, unlocked default Secret Service collection.
			const alias = await this.run('gdbus', ['call', '--session', '--dest', SECRET_SERVICE,
				'--object-path', '/org/freedesktop/secrets', '--method', `${SECRET_SERVICE}.Service.ReadAlias`, 'default']);
			const collection = alias.match(/objectpath '([^']+)'/)?.[1];
			if (!collection || collection === '/') {
				return false;
			}
			const locked = await this.run('gdbus', ['call', '--session', '--dest', SECRET_SERVICE,
				'--object-path', collection, '--method', 'org.freedesktop.DBus.Properties.Get',
				`${SECRET_SERVICE}.Collection`, 'Locked']);
			return locked.trim() === '(<false>,)';
		} catch {
			return false;
		}
	}

	async getCredentialsPasskey(): Promise<string | null> {
		try {
			if (this.platform === 'linux') {
				// Java uses custom attributes, rather than keyring-rs's service/user attributes.
				try {
					const value = await this.run('secret-tool', ['lookup', 'Type', 'Credential', 'Key', SERVICE, 'Account', ACCOUNT]);
					return value.replace(/\r?\n$/, '');
				} catch (error) {
					if ((error as { code?: number | string }).code === 1) {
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

	private getSecretStore(): AsyncEntry {
		if (!['darwin', 'linux', 'win32'].includes(this.platform)) {
			throw new Error(translationService.getMessage(CREDENTIALS.ERROR.STORAGE_UNAVAILABLE));
		}
		if (!this.secretStore) {
			// Load native binaries only when this command needs OS storage; never select Linux's kernel keyring.
			const { AsyncEntry } = require('@napi-rs/keyring') as typeof import('@napi-rs/keyring');
			this.secretStore = this.platform === 'win32'
				? AsyncEntry.withTarget(SERVICE, SERVICE, ACCOUNT)
				: new AsyncEntry(SERVICE, ACCOUNT, { linux: { store: 'secret-service' } });
		}
		return this.secretStore;
	}

	private run(command: string, args: string[]): Promise<string> {
		return new Promise((resolve, reject) => {
			execFile(command, args, { encoding: 'utf8', timeout: 15000, maxBuffer: 4096 },
				(error, stdout) => error ? reject(error) : resolve(stdout));
		});
	}
}
