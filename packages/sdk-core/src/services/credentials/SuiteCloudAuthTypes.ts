/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import type { SecureStorageService } from './SecureStorageServiceImpl';

export enum SUITECLOUD_AUTH_EXECUTION_MODE {
	AUTH_CI_SETUP = 'AUTH_CI_SETUP',
	CI = 'CI',
	DEV_MACHINE = 'DEV_MACHINE',
	DEV_MACHINE_FALLBACK_PASSKEY = 'DEV_MACHINE_FALLBACK_PASSKEY',
}

export const SUITECLOUD_AUTH_ENV_VARIABLES = {
	CI: 'SUITECLOUD_CI',
	CI_PASSKEY: 'SUITECLOUD_CI_PASSKEY',
	FALLBACK_PASSKEY: 'SUITECLOUD_FALLBACK_PASSKEY',
} as const;

export const CI_DISABLED_VALUE = '0';
export const OS_SECURE_STORAGE_PASSKEY_SOURCE = 'OS secure storage';

export const CREDENTIALS_FILES = {
	DIRECTORY: '.suitecloud-sdk',
	BROWSER_BASED_P12_FILE: 'credentials_browser_based.p12',
	CI_P12_FILE: 'credentials_ci.p12',
} as const;

export const PASSKEY_FORMAT = {
	MIN_LENGTH: 32,
	MAX_LENGTH: 100,
	INVALID_CHARACTER: /[^A-Za-z0-9]/,
} as const;

export const SUITECLOUD_AUTH_MODE_LABELS = {
	[SUITECLOUD_AUTH_EXECUTION_MODE.AUTH_CI_SETUP]: 'CI',
	[SUITECLOUD_AUTH_EXECUTION_MODE.CI]: 'CI',
	[SUITECLOUD_AUTH_EXECUTION_MODE.DEV_MACHINE]: 'Browser based',
	[SUITECLOUD_AUTH_EXECUTION_MODE.DEV_MACHINE_FALLBACK_PASSKEY]: 'Fallback',
} as const;

export interface ExecutionContextInfo {
	executionMode: SUITECLOUD_AUTH_EXECUTION_MODE;
	passkey: string | null;
	passkeySource: string;
}

export interface ReadCredentialsOptions {
	rotatePasskey?: boolean;
	env?: NodeJS.ProcessEnv;
	userHome?: string;
	secureStorage?: SecureStorageService;
}

export interface ReadCredentialsResult {
	mode: (typeof SUITECLOUD_AUTH_MODE_LABELS)[SUITECLOUD_AUTH_EXECUTION_MODE];
	executionMode: SUITECLOUD_AUTH_EXECUTION_MODE;
	credentialsFile: string;
	passkeySource: string;
	passkey: string;
	content: string;
}

export const SECURE_STORAGE = {
	SERVICE: 'Oracle Netsuite: Account Credentials',
	ACCOUNT: 'BootStrapMaterial',
	SUPPORTED_PLATFORMS: ['darwin', 'linux', 'win32'] as readonly NodeJS.Platform[],
} as const;

const SECRET_SERVICE = 'org.freedesktop.secrets';

const LINUX_CREDENTIAL_ATTRIBUTES = ['Type', 'Credential', 'Key', SECURE_STORAGE.SERVICE, 'Account', SECURE_STORAGE.ACCOUNT] as const;

export const LINUX_SECRET_SERVICE = {
	STORE: 'secret-service',
	DBUS_COMMAND: 'gdbus',
	DBUS_ARGS: ['call', '--session', '--dest', SECRET_SERVICE],
	READ_DEFAULT_ALIAS_ARGS: [
		'--object-path', '/org/freedesktop/secrets', '--method', `${SECRET_SERVICE}.Service.ReadAlias`, 'default',
	],
	READ_LOCKED_PROPERTY_ARGS: [
		'--method', 'org.freedesktop.DBus.Properties.Get', `${SECRET_SERVICE}.Collection`, 'Locked',
	],
	COLLECTION_PATH_PATTERN: /objectpath '([^']+)'/,
	MISSING_COLLECTION_PATH: '/',
	UNLOCKED_RESPONSE: '(<false>,)',
	LOOKUP_COMMAND: 'secret-tool',
	LOOKUP_ARGS: ['lookup', ...LINUX_CREDENTIAL_ATTRIBUTES],
	// Preserve the schema that Java's libsecret provider uses to find the stored credential.
	STORE_ARGS: ['store', '--label', SECURE_STORAGE.SERVICE, ...LINUX_CREDENTIAL_ATTRIBUTES,
		'xdg:schema', 'Credential Secure Storage (libsecret)'],
	LOOKUP_NOT_FOUND_EXIT_CODE: 1,
	LOOKUP_TRAILING_NEWLINE: /\r?\n$/,
} as const;

export const SECURE_STORAGE_COMMAND_OPTIONS = {
	encoding: 'utf8',
	timeout: 15_000,
	maxBuffer: 4096,
} as const;
