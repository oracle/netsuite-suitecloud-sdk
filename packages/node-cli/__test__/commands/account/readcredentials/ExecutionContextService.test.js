/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const { getExecutionContextInfo, ExecutionMode } = require('@oracle/suitecloud-sdk-core').services;
const passkey = 'SyntheticSuiteCloudPasskey12345678';

function mockSecureStorage(available = true) {
	return {
		isAvailable: jest.fn().mockResolvedValue(available),
		getCredentialsPasskey: jest.fn().mockResolvedValue(passkey),
		setCredentialsPasskey: jest.fn(),
	};
}

test.each([
	['browser default', {}, true, 'DEV_MACHINE', 'OS secure storage'],
	['empty variables', { SUITECLOUD_CI: '', SUITECLOUD_CI_PASSKEY: '', SUITECLOUD_FALLBACK_PASSKEY: '' }, true, 'DEV_MACHINE', 'OS secure storage'],
	['CI disabled', { SUITECLOUD_CI: '0' }, true, 'DEV_MACHINE', 'OS secure storage'],
	['CI setup', { SUITECLOUD_CI_PASSKEY: passkey }, false, 'AUTH_CI_SETUP', 'SUITECLOUD_CI_PASSKEY'],
	['CI setup with flag disabled', { SUITECLOUD_CI: '0', SUITECLOUD_CI_PASSKEY: passkey }, false, 'AUTH_CI_SETUP', 'SUITECLOUD_CI_PASSKEY'],
	['CI', { SUITECLOUD_CI: '1', SUITECLOUD_CI_PASSKEY: passkey }, false, 'CI', 'SUITECLOUD_CI_PASSKEY'],
	['Java treats false as CI', { SUITECLOUD_CI: 'false', SUITECLOUD_CI_PASSKEY: passkey }, false, 'CI', 'SUITECLOUD_CI_PASSKEY'],
	['fallback', { SUITECLOUD_FALLBACK_PASSKEY: passkey }, false, 'DEV_MACHINE_FALLBACK_PASSKEY', 'SUITECLOUD_FALLBACK_PASSKEY'],
	['fallback with CI disabled', { SUITECLOUD_CI: '0', SUITECLOUD_FALLBACK_PASSKEY: passkey }, false, 'DEV_MACHINE_FALLBACK_PASSKEY', 'SUITECLOUD_FALLBACK_PASSKEY'],
])('%s selects the Java mode and passkey source', async (_label, env, available, mode, source) => {
	const secureStorage = mockSecureStorage(available);
	expect(await getExecutionContextInfo(env, secureStorage)).toEqual({ executionMode: mode, passkey, passkeySource: source });
	if (source === 'OS secure storage') {
		expect(secureStorage.getCredentialsPasskey).toHaveBeenCalledTimes(1);
	} else {
		expect(secureStorage.getCredentialsPasskey).not.toHaveBeenCalled();
	}
	if (mode === ExecutionMode.CI || mode === ExecutionMode.AUTH_CI_SETUP) {
		expect(secureStorage.isAvailable).not.toHaveBeenCalled();
	}
});

test.each([
	['missing OS storage', {}, false, 'unavailable'],
	['fallback while storage is available', { SUITECLOUD_FALLBACK_PASSKEY: passkey }, true, 'Unset SUITECLOUD_FALLBACK_PASSKEY'],
	['CI without passkey', { SUITECLOUD_CI: '1' }, false, 'inconsistent'],
	['false flag without CI passkey', { SUITECLOUD_CI: 'false' }, true, 'inconsistent'],
	['CI and fallback', { SUITECLOUD_CI: '1', SUITECLOUD_FALLBACK_PASSKEY: passkey }, false, 'inconsistent'],
	['both passkeys', { SUITECLOUD_CI_PASSKEY: passkey, SUITECLOUD_FALLBACK_PASSKEY: passkey }, false, 'inconsistent'],
	['all variables', { SUITECLOUD_CI: '1', SUITECLOUD_CI_PASSKEY: passkey, SUITECLOUD_FALLBACK_PASSKEY: passkey }, true, 'inconsistent'],
])('%s fails without revealing the passkey', async (_label, env, available, message) => {
	const secureStorage = mockSecureStorage(available);
	await expect(getExecutionContextInfo(env, secureStorage)).rejects.toThrow(message);
	await getExecutionContextInfo(env, secureStorage).catch(error => expect(error.message).not.toContain(passkey));
	expect(secureStorage.getCredentialsPasskey).not.toHaveBeenCalled();
});

test('a missing key in an available store is not an unavailable store', async () => {
	const env = {};
	const secureStorage = mockSecureStorage();
	secureStorage.getCredentialsPasskey.mockResolvedValue(null);
	expect(await getExecutionContextInfo(env, secureStorage)).toMatchObject({ executionMode: 'DEV_MACHINE', passkey: null });
});

test('a read failure does not switch to fallback or generate a new passkey', async () => {
	const env = {};
	const secureStorage = mockSecureStorage();
	secureStorage.getCredentialsPasskey.mockRejectedValue(new Error('Read denied'));
	await expect(getExecutionContextInfo(env, secureStorage)).rejects.toThrow('Read denied');
});
