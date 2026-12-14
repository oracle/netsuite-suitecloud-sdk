/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

jest.mock('@napi-rs/keyring', () => ({ AsyncEntry: jest.fn() }));
jest.mock('node:child_process', () => ({ ...jest.requireActual('node:child_process'), execFile: jest.fn() }));

const { AsyncEntry } = require('@napi-rs/keyring');
const { execFile } = require('node:child_process');
const { SecureStorageServiceImpl } = require('@oracle/suitecloud-sdk-core').services;
const service = 'Oracle Netsuite: Account Credentials';
const account = 'BootStrapMaterial';
const passkey = 'SyntheticSuiteCloudPasskey12345678';
let entry;

beforeEach(() => {
	jest.resetAllMocks();
	entry = { getPassword: jest.fn().mockResolvedValue(passkey), setPassword: jest.fn().mockResolvedValue(undefined) };
	AsyncEntry.mockImplementation(() => entry);
	AsyncEntry.withTarget = jest.fn().mockReturnValue(entry);
	execFile.mockImplementation((_command, args, _options, callback) => {
		callback(null, args.includes('default') ? "(objectpath '/org/freedesktop/secrets/collection/login',)\n" : '(<false>,)\n', '');
	});
});

test('macOS uses the existing Java service and account without probing or writing its secret', async () => {
	const storage = new SecureStorageServiceImpl('darwin');
	expect(await storage.isAvailable()).toBe(true);
	expect(entry.getPassword).not.toHaveBeenCalled();
	expect(await storage.getCredentialsPasskey()).toBe(passkey);
	expect(AsyncEntry).toHaveBeenCalledWith(service, account, { linux: { store: 'secret-service' } });
	expect(execFile).not.toHaveBeenCalled();
});

test('Windows uses the exact generic credential target written by Java', async () => {
	const storage = new SecureStorageServiceImpl('win32');
	expect(await storage.isAvailable()).toBe(true);
	expect(await storage.getCredentialsPasskey()).toBe(passkey);
	expect(AsyncEntry.withTarget).toHaveBeenCalledWith(service, service, account);
});

test('Linux requires an unlocked default Secret Service collection and the Java item attributes', async () => {
	const storage = new SecureStorageServiceImpl('linux');
	expect(await storage.isAvailable()).toBe(true);
	expect(AsyncEntry).toHaveBeenCalledWith(service, account, { linux: { store: 'secret-service' } });
	execFile.mockImplementation((_command, _args, _options, callback) => callback(null, passkey + '\n', ''));
	expect(await storage.getCredentialsPasskey()).toBe(passkey);
	expect(execFile).toHaveBeenLastCalledWith('secret-tool', ['lookup', 'Type', 'Credential', 'Key', service, 'Account', account],
		expect.objectContaining({ timeout: 15000 }), expect.any(Function));
	expect(entry.getPassword).not.toHaveBeenCalled();
});

test.each(["(objectpath '/',)\n", '(<true>,)\n'])('Linux rejects an absent or locked default collection: %s', async output => {
	execFile.mockImplementation((_command, _args, _options, callback) => callback(null, output, ''));
	expect(await new SecureStorageServiceImpl('linux').isAvailable()).toBe(false);
});

test('Linux treats a missing secret as missing, and a lookup failure as a read error', async () => {
	const storage = new SecureStorageServiceImpl('linux');
	for (const code of [1, 2]) {
		execFile.mockImplementation((_command, _args, _options, callback) => callback(Object.assign(new Error('Synthetic failure'), { code }), '', ''));
		if (code === 1) {
			expect(await storage.getCredentialsPasskey()).toBeNull();
		} else {
			await expect(storage.getCredentialsPasskey()).rejects.toThrow('Unable to read');
		}
	}
});

test('an unavailable native backend is unavailable, and a denied secret read stays a read error', async () => {
	AsyncEntry.mockImplementationOnce(() => { throw new Error('Backend unavailable'); });
	expect(await new SecureStorageServiceImpl('darwin').isAvailable()).toBe(false);
	entry.getPassword.mockRejectedValue(new Error(passkey));
	const storage = new SecureStorageServiceImpl('darwin');
	expect(await storage.isAvailable()).toBe(true);
	await expect(storage.getCredentialsPasskey()).rejects.toThrow('Unable to read');
	await storage.getCredentialsPasskey().catch(error => expect(error.message).not.toContain(passkey));
});

test.each(['darwin', 'win32'])('updates the native credential on %s', async platform => {
	await new SecureStorageServiceImpl(platform).setCredentialsPasskey(passkey);
	expect(entry.setPassword).toHaveBeenCalledWith(passkey);
	expect(execFile).not.toHaveBeenCalled();
});

test('Linux updates the Java credential by sending the passkey on stdin', async () => {
	const stdin = {
		once: jest.fn(),
		end: jest.fn(),
	};
	execFile.mockImplementation((_command, _args, _options, callback) => {
		queueMicrotask(() => callback(null, ''));
		return { stdin };
	});
	await new SecureStorageServiceImpl('linux').setCredentialsPasskey(passkey);
	expect(execFile).toHaveBeenCalledWith('secret-tool', [
		'store', '--label', service, 'Type', 'Credential', 'Key', service, 'Account', account,
		'xdg:schema', 'Credential Secure Storage (libsecret)',
	], expect.objectContaining({ timeout: 15000 }), expect.any(Function));
	expect(stdin.end).toHaveBeenCalledWith(passkey);
	expect(entry.setPassword).not.toHaveBeenCalled();
});
