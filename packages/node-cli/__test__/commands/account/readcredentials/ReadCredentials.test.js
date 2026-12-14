/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const {
	readEncryptedFileContent, getBrowserBasedCredentialsFilePath, getCiCredentialsFilePath,
	decryptCredentials, SecureStorageServiceImpl,
} = require('@oracle/suitecloud-sdk-core').services;
const CommandsMetadataService = require('../../../../src/core/CommandsMetadataService');
const SdkExecutor = require('../../../../src/SdkExecutor');
const ReadCredentialsCommand = require('../../../../src/commands/account/readcredentials/ReadCredentialsCommand');
const cliRoot = path.resolve(__dirname, '../../../..');
const passkey = 'SyntheticSuiteCloudPasskey12345678';
const content = JSON.stringify({ synthetic: {
	accountInfo: { companyName: 'Synthetic ñ Company', companyId: '12345' },
	token: { accessToken: 'synthetic-access', refreshToken: 'synthetic-refresh' },
	extraMetadata: 'Preserve every field',
} });
let directory, browserFile, ciFile;

beforeAll(() => {
	directory = fs.mkdtempSync(path.join(os.tmpdir(), 'suitecloud-readcredentials-'));
	fs.mkdirSync(path.join(directory, '.suitecloud-sdk'));
	browserFile = getBrowserBasedCredentialsFilePath(directory);
	ciFile = getCiCredentialsFilePath(directory);
	const json = path.join(directory, 'synthetic.json');
	fs.writeFileSync(json, content);
	execFileSync('java', [path.join(__dirname, 'fixtures/JavaCredentials.java'), 'write', browserFile, json]);
	fs.copyFileSync(browserFile, ciFile);
}, 15000);
afterAll(() => fs.rmSync(directory, { recursive: true, force: true }));
afterEach(() => jest.restoreAllMocks());

function readTestCredentials(env = {}, available = true, storedPasskey = passkey) {
	const secureStorage = {
		isAvailable: jest.fn().mockResolvedValue(available),
		getCredentialsPasskey: jest.fn().mockResolvedValue(storedPasskey),
	};
	return readEncryptedFileContent({ env, userHome: directory, secureStorage });
}

test.each([
	['Browser based', 'DEV_MACHINE', {}, true, true],
	['Fallback', 'DEV_MACHINE_FALLBACK_PASSKEY', { SUITECLOUD_FALLBACK_PASSKEY: passkey }, false, true],
	['CI', 'CI', { SUITECLOUD_CI: '1', SUITECLOUD_CI_PASSKEY: passkey }, false, false],
	['CI', 'AUTH_CI_SETUP', { SUITECLOUD_CI_PASSKEY: passkey }, false, false],
])('reads Java files in %s (%s) mode without modifying them', async (mode, executionMode, env, available, browser) => {
	const file = browser ? browserFile : ciFile;
	const before = fs.readFileSync(file);
	const modified = fs.statSync(file).mtimeMs;
	expect(await readTestCredentials(env, available)).toMatchObject({
		mode, executionMode, credentialsFile: file, passkey, content,
	});
	expect(fs.readFileSync(file)).toEqual(before);
	expect(fs.statSync(file).mtimeMs).toBe(modified);
	expect(fs.readdirSync(path.dirname(file)).sort()).toEqual(['credentials_browser_based.p12', 'credentials_ci.p12']);
});

test('the outer passkey is required even though Java protects the entry with an empty password', async () => {
	const bytes = fs.readFileSync(browserFile);
	expect(await decryptCredentials(bytes, passkey)).toBe(content);
	await expect(decryptCredentials(bytes, '')).rejects.toThrow();
	await expect(decryptCredentials(bytes, 'WrongSyntheticPasskey123456789012')).rejects.toThrow();
	const tampered = Buffer.from(bytes);
	tampered[tampered.length - 1] ^= 1;
	await expect(decryptCredentials(tampered, passkey)).rejects.toThrow();
	await expect(decryptCredentials(Buffer.from('not-pkcs12'), passkey)).rejects.toThrow();
});

test.each([null, 'short', 'Invalid!SyntheticPasskey1234567890', passkey + '\n', 'A'.repeat(101)])('rejects missing or invalid stored passkeys: %s', async value => {
	await expect(readTestCredentials({}, true, value)).rejects.toThrow(/passkey/i);
});

test('a missing file is an error and does not create its directory', async () => {
	const home = path.join(directory, 'absent-home');
	await expect(readEncryptedFileContent({ env: { SUITECLOUD_CI_PASSKEY: passkey }, userHome: home }))
		.rejects.toThrow('Unable to read credentials file');
	expect(fs.existsSync(home)).toBe(false);
});

test('invalid environment passkeys identify the selected source without echoing the value', async () => {
	await expect(readTestCredentials({ SUITECLOUD_CI_PASSKEY: 'bad' })).rejects.toThrow('SUITECLOUD_CI_PASSKEY');
	await expect(readTestCredentials({ SUITECLOUD_FALLBACK_PASSKEY: 'bad' }, false)).rejects.toThrow('SUITECLOUD_FALLBACK_PASSKEY');
});

function useTestEnvironment(variables = {}) {
	const env = { ...process.env };
	delete env.SUITECLOUD_CI;
	delete env.SUITECLOUD_CI_PASSKEY;
	delete env.SUITECLOUD_FALLBACK_PASSKEY;
	jest.replaceProperty(process, 'env', { ...env, ...variables });
	jest.spyOn(os, 'homedir').mockReturnValue(directory);
}

test('the new command prints the selected mode, complete credentials and passkey, using no Java SDK operation', async () => {
	const metadata = new CommandsMetadataService().getCommandMetadataByName('account:readcredentials');
	useTestEnvironment();
	jest.spyOn(SecureStorageServiceImpl.prototype, 'isAvailable').mockResolvedValue(true);
	jest.spyOn(SecureStorageServiceImpl.prototype, 'getCredentialsPasskey').mockResolvedValue(passkey);
	const executeJava = jest.spyOn(SdkExecutor.prototype, 'execute').mockImplementation(() => { throw new Error('Unexpected Java call'); });
	const log = { plain: jest.fn(), error: jest.fn() };
	const command = ReadCredentialsCommand.create({
		commandMetadata: metadata, projectFolder: directory, executionPath: directory,
		log, runInInteractiveMode: false, sdkPath: directory,
	});
	const result = await command.run({});
	expect(result.isSuccess()).toBe(true);
	expect(JSON.parse(log.plain.mock.calls[0][0])).toMatchObject({
		mode: 'Browser based', credentialsFile: browserFile, passkey, content,
	});
	expect(executeJava).not.toHaveBeenCalled();
});

test('the command returns an error without printing data when decryption fails', async () => {
	useTestEnvironment({ SUITECLOUD_CI_PASSKEY: 'WrongSyntheticPasskey123456789012' });
	const metadata = new CommandsMetadataService().getCommandMetadataByName('account:readcredentials');
	const log = { plain: jest.fn(), error: jest.fn() };
	const command = ReadCredentialsCommand.create({ commandMetadata: metadata, projectFolder: directory,
		executionPath: directory, log, runInInteractiveMode: false, sdkPath: directory });
	expect((await command.run({})).isSuccess()).toBe(false);
	expect(log.plain).not.toHaveBeenCalled();
	expect(log.error).toHaveBeenCalledWith(expect.stringContaining(`Unable to decrypt credentials file "${ciFile}"`));
});

test('the actual CLI resolves browser, fallback, CI and setup files using only synthetic credentials', () => {
	const preload = path.join(directory, 'preload.cjs');
	fs.writeFileSync(preload, `
		require('node:os').homedir = () => process.env.TEST_CREDENTIALS_HOME;
		const core = require(${JSON.stringify(path.join(cliRoot, '../../node_modules/@oracle/suitecloud-sdk-core'))});
		let storedPasskey = ${JSON.stringify(passkey)};
		core.services.SecureStorageServiceImpl.prototype.isAvailable = async () => !process.env.SUITECLOUD_FALLBACK_PASSKEY;
		core.services.SecureStorageServiceImpl.prototype.getCredentialsPasskey = async () => storedPasskey;
		core.services.SecureStorageServiceImpl.prototype.setCredentialsPasskey = async value => { storedPasskey = value; };
		require(${JSON.stringify(path.join(cliRoot, 'src/SdkExecutor'))}).prototype.execute = () => { throw new Error('Unexpected Java SDK execution'); };
		require(${JSON.stringify(path.join(cliRoot, 'src/services/EnvironmentInformationService'))}).prototype.getInstalledJavaVersionString = () => 'synthetic';
	`);
	const env = { ...process.env, TEST_CREDENTIALS_HOME: directory, NO_COLOR: '1' };
	delete env.SUITECLOUD_CI;
	delete env.SUITECLOUD_CI_PASSKEY;
	delete env.SUITECLOUD_FALLBACK_PASSKEY;
	for (const [mode, variables, file] of [
		['Browser based', {}, browserFile],
		['Fallback', { SUITECLOUD_FALLBACK_PASSKEY: passkey }, browserFile],
		['CI', { SUITECLOUD_CI: '1', SUITECLOUD_CI_PASSKEY: passkey }, ciFile],
		['CI', { SUITECLOUD_CI_PASSKEY: passkey }, ciFile],
	]) {
		const run = spawnSync(process.execPath, ['--require', preload, path.join(cliRoot, 'src/suitecloud.js'), 'account:readcredentials'],
			{ encoding: 'utf8', env: { ...env, ...variables }, cwd: directory, timeout: 15000 });
		expect({ status: run.status, stderr: run.stderr }).toEqual({ status: 0, stderr: '' });
		expect(JSON.parse(run.stdout)).toMatchObject({ mode, credentialsFile: file, passkey, content });
	}

	const cliArgs = ['--require', preload, path.join(cliRoot, 'src/suitecloud.js'), 'account:readcredentials', '--rotate-passkey'];
	const rotatedHome = createRotationHome();
	const rotatedFile = getBrowserBasedCredentialsFilePath(rotatedHome);
	const rotatedRun = spawnSync(process.execPath, cliArgs,
		{ encoding: 'utf8', env: { ...env, TEST_CREDENTIALS_HOME: rotatedHome }, cwd: directory, timeout: 15000 });
	expect({ status: rotatedRun.status, stderr: rotatedRun.stderr }).toEqual({ status: 0, stderr: '' });
	const rotated = JSON.parse(rotatedRun.stdout);
	expect(rotated).toMatchObject({ mode: 'Browser based', credentialsFile: rotatedFile, content });
	expect(rotated.passkey).not.toBe(passkey);
	expect(execFileSync('java', [path.join(__dirname, 'fixtures/JavaCredentials.java'), 'read', rotatedFile, rotated.passkey],
		{ encoding: 'utf8' }).trim()).toBe(content);
	checkUnsupportedCliModes(cliArgs, env);
}, 30000);

function checkUnsupportedCliModes(cliArgs, env) {
	for (const [mode, variables] of [
		['CI', { SUITECLOUD_CI: '1', SUITECLOUD_CI_PASSKEY: passkey }],
		['AUTH_CI_SETUP', { SUITECLOUD_CI_PASSKEY: passkey }],
		['DEV_MACHINE_FALLBACK_PASSKEY', { SUITECLOUD_FALLBACK_PASSKEY: passkey }],
	]) {
		const run = spawnSync(process.execPath, cliArgs,
			{ encoding: 'utf8', env: { ...env, ...variables }, cwd: directory, timeout: 15000 });
		expect(run.status).toBe(1);
		expect(run.stdout + run.stderr).toContain(`--rotate-passkey not supported in current execution context: ${mode}`);
	}
}

function createRotationHome() {
	const home = fs.mkdtempSync(path.join(directory, 'rotation-'));
	const file = getBrowserBasedCredentialsFilePath(home);
	fs.mkdirSync(path.dirname(file));
	fs.copyFileSync(browserFile, file);
	return home;
}

function mockWritableStorage() {
	let currentPasskey = passkey;
	return {
		isAvailable: jest.fn().mockResolvedValue(true),
		getCredentialsPasskey: jest.fn(async () => currentPasskey),
		setCredentialsPasskey: jest.fn(async (value) => { currentPasskey = value; }),
	};
}

test('rotates both the secure storage passkey and browser file without changing the credential content', async () => {
	const userHome = createRotationHome();
	const secureStorage = mockWritableStorage();
	const options = { env: {}, userHome, secureStorage };
	const result = await readEncryptedFileContent({ ...options, rotatePasskey: true });
	expect(result.passkey).toMatch(/^[a-f0-9]{64}$/);
	expect(result.passkey).not.toBe(passkey);
	expect(secureStorage.setCredentialsPasskey).toHaveBeenCalledTimes(1);
	expect(await readEncryptedFileContent(options)).toEqual(result);
	const bytes = fs.readFileSync(result.credentialsFile);
	await expect(decryptCredentials(bytes, passkey)).rejects.toThrow();
	expect(fs.existsSync(`${result.credentialsFile}.rotate.lock`)).toBe(false);
});

test('restores the original passkey if replacing the browser file fails', async () => {
	const userHome = createRotationHome();
	const secureStorage = mockWritableStorage();
	const file = getBrowserBasedCredentialsFilePath(userHome);
	const original = fs.readFileSync(file);
	jest.spyOn(fsPromises, 'rename').mockRejectedValueOnce(new Error('Synthetic rename error'));
	await expect(readEncryptedFileContent({ env: {}, userHome, secureStorage, rotatePasskey: true }))
		.rejects.toThrow('The original passkey remains active.');
	expect(secureStorage.setCredentialsPasskey).toHaveBeenCalledTimes(2);
	expect(await secureStorage.getCredentialsPasskey()).toBe(passkey);
	expect(fs.readFileSync(file)).toEqual(original);
	expect(fs.existsSync(`${file}.rotate.lock`)).toBe(false);
});

test('keeps the staged file when the previous passkey cannot be restored', async () => {
	const userHome = createRotationHome();
	const secureStorage = mockWritableStorage();
	const file = getBrowserBasedCredentialsFilePath(userHome);
	const original = fs.readFileSync(file);
	jest.spyOn(fsPromises, 'rename').mockImplementationOnce(async () => {
		secureStorage.setCredentialsPasskey.mockRejectedValueOnce(new Error('Synthetic rollback error'));
		throw new Error('Synthetic rename error');
	});
	await expect(readEncryptedFileContent({ env: {}, userHome, secureStorage, rotatePasskey: true }))
		.rejects.toThrow('Unable to restore the original passkey');
	expect(fs.readFileSync(file)).toEqual(original);
	const staged = fs.readFileSync(path.join(`${file}.rotate.lock`, 'credentials.p12'));
	await expect(decryptCredentials(staged, await secureStorage.getCredentialsPasskey())).resolves.toBe(content);
});
