/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

jest.mock('../../../../src/utils/AuthenticationUtils', () => ({ checkIfReauthorizationIsNeeded: jest.fn(), getAuthCredentialsById: jest.fn(), getAuthInfo: jest.fn() }));
jest.mock('../../../../src/commands/account/flashback/FlashbackServerClock', () => ({ readDiscoveryHeaders: jest.fn() }));
jest.mock('@oracle/suitecloud-sdk-core', () => {
	const actual = jest.requireActual('@oracle/suitecloud-sdk-core');
	return { ...actual, commands: { ...actual.commands, getFlashbackOperation: jest.fn() } };
});
jest.mock('node:timers/promises', () => ({ setTimeout: jest.fn() }));

const { setTimeout: delay } = require('node:timers/promises');
const { getFlashbackOperation } = require('@oracle/suitecloud-sdk-core').commands;
const { readDiscoveryHeaders } = require('../../../../src/commands/account/flashback/FlashbackServerClock');
const { checkIfReauthorizationIsNeeded, getAuthCredentialsById, getAuthInfo } = require('../../../../src/utils/AuthenticationUtils');
const FlashbackStatusAction = require('../../../../src/commands/account/flashback/FlashbackStatusAction');
const FlashbackOutputHandler = require('../../../../src/commands/account/flashback/FlashbackOutputHandler');

const params = { authid: 'qa', operationid: 'test-receipt' };
const credentials = { hostName: 'qa.example', accessToken: 'test-token', accountInfo: { companyId: '123' } };
const state = status => ({ status: 'SUCCESS', data: { status, type: 'restore', operationId: params.operationid } });
const log = { info: jest.fn(), warning: jest.fn(), plain: jest.fn(), result: jest.fn(), error: jest.fn() };
const action = new FlashbackStatusAction({ log });
beforeEach(() => {
	jest.resetAllMocks();
	checkIfReauthorizationIsNeeded.mockResolvedValue({ isSuccess: () => true, data: { needsReauthorization: false } });
	getAuthCredentialsById.mockResolvedValue(credentials);
	delay.mockResolvedValue(undefined);
});

it.each([[{}, 30000], [{ interval: '12' }, 12000]])('polls through an offline account to confirmed success (%j)', async (overrides, milliseconds) => {
	checkIfReauthorizationIsNeeded.mockResolvedValueOnce({ isSuccess: () => false, errorMessages: ['Account offline'] });
	getFlashbackOperation.mockResolvedValueOnce({ status: 'ERROR', httpStatusCode: 503, errorMessages: ['unavailable'] })
		.mockResolvedValueOnce(state('PENDING')).mockResolvedValueOnce(state('IN_PROGRESS')).mockResolvedValueOnce(state('SUCCEEDED'));
	const result = await action.execute({ ...params, ...overrides });
	expect(result.data).toEqual(state('SUCCEEDED').data);
	expect(checkIfReauthorizationIsNeeded).toHaveBeenCalledTimes(2);
	expect(getAuthCredentialsById).toHaveBeenCalledTimes(1);
	expect(delay.mock.calls.map(args => args[0])).toEqual(Array(4).fill(milliseconds));
	expect(log.warning.mock.calls.flat()).toEqual([
		'The account is temporarily unavailable during the restore.',
	]);
});

it('prints the outage warning first, before printing the poll interval or starting the retry wait', async () => {
	let finishWarning;
	let warningStarted;
	const started = new Promise(resolve => { warningStarted = resolve; });
	log.warning.mockImplementationOnce(() => {
		warningStarted();
		return new Promise(resolve => { finishWarning = resolve; });
	});
	getFlashbackOperation.mockResolvedValueOnce({ status: 'ERROR', httpStatusCode: 503 })
		.mockResolvedValueOnce(state('SUCCEEDED'));
	const running = action.execute(params);
	await started;
	try {
		expect(log.info).not.toHaveBeenCalled();
		expect(delay).not.toHaveBeenCalled();
	} finally {
		finishWarning();
	}
	expect((await running).data.status).toBe('SUCCEEDED');
	expect(delay).toHaveBeenCalledTimes(1);
});

it('animates the interval after the outage warning while waiting for the next poll', async () => {
	const write = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
	const fits = jest.spyOn(action, '_fitsSpinner').mockReturnValue(true);
	const tty = Object.getOwnPropertyDescriptor(process.stdout, 'isTTY');
	Object.defineProperty(process.stdout, 'isTTY', { value: true, configurable: true });
	getFlashbackOperation.mockResolvedValueOnce({ status: 'ERROR', httpStatusCode: 503 })
		.mockResolvedValueOnce(state('SUCCEEDED'));
	try {
		const result = await action.execute(params);
		expect(result.data.status).toBe('SUCCEEDED');
		const waitFrame = write.mock.calls.findIndex(([text]) => String(text).includes('Checking restore status every 30s'));
		expect(waitFrame).toBeGreaterThanOrEqual(0);
		expect(write.mock.invocationCallOrder[waitFrame]).toBeGreaterThan(log.warning.mock.invocationCallOrder[0]);
	} finally {
		if (tty) Object.defineProperty(process.stdout, 'isTTY', tty);
		else delete process.stdout.isTTY;
		fits.mockRestore();
		write.mockRestore();
	}
});

it.each(['FAILED', 'CANCELED'])('reports terminal %s in JSON and exits unsuccessfully', async terminal => {
	getFlashbackOperation.mockResolvedValue(state(terminal));
	const result = await action.execute({ ...params, json: true });
	expect(result.isSuccess()).toBe(false);
	new FlashbackOutputHandler({ log }).parseError(result);
	expect(JSON.parse(log.plain.mock.calls[0][0])).toEqual(state(terminal).data);
	expect(log.info).not.toHaveBeenCalled();
	expect(delay).not.toHaveBeenCalled();
});

it.each(['IN_PROGRESS', 'FAILED', 'CANCELED'])('--once returns a successful lookup for workflow state %s', async status => {
	getFlashbackOperation.mockResolvedValue(state(status));
	const result = await action.execute({ ...params, once: true });
	expect(result.isSuccess()).toBe(true);
	expect(result.data.status).toBe(status);
	expect(getFlashbackOperation).toHaveBeenCalledTimes(1);
	expect(delay).not.toHaveBeenCalled();
});

it.each([403, 404])('surfaces HTTP %i with no retry', async code => {
	getFlashbackOperation.mockResolvedValue({ status: 'ERROR', httpStatusCode: code, errorMessages: ['denied'] });
	expect((await action.execute(params)).errorMessages).toEqual(['denied']);
	expect(delay).not.toHaveBeenCalled();
});

it('refreshes an expired cached credential once and stops on a fresh 401', async () => {
	getFlashbackOperation.mockResolvedValueOnce(state('PENDING')).mockResolvedValue({ status: 'ERROR', httpStatusCode: 401, errorMessages: ['unauthorized'] });
	expect((await action.execute(params)).errorMessages).toEqual(['unauthorized']);
	expect(getAuthCredentialsById).toHaveBeenCalledTimes(2);
	expect(getFlashbackOperation).toHaveBeenCalledTimes(3);
});

const ambiguousInspection = { isSuccess: () => false, errorMessages: ['There was an error when checking the authentication credentials associated with the current authid.'] };
const inactiveInspection = { isSuccess: () => true, data: { needsReauthorization: true } };
const savedProfile = { isSuccess: () => true, data: { hostInfo: { hostName: credentials.hostName } } };
const discovery = (statusCode, contentType = 'application/json') => ({ statusCode, headers: { 'content-type': contentType } });

it('waits across an outage and repeated inactive inspections, then resumes after separate sign-in', async () => {
	checkIfReauthorizationIsNeeded.mockResolvedValueOnce({ isSuccess: () => false, errorMessages: ['Account temporarily unavailable'] })
		.mockResolvedValueOnce(inactiveInspection).mockResolvedValueOnce(inactiveInspection).mockResolvedValueOnce(inactiveInspection);
	getFlashbackOperation.mockResolvedValue(state('SUCCEEDED'));
	expect((await action.execute(params)).data.status).toBe('SUCCEEDED');
	expect(log.warning.mock.calls.flat()).toEqual([expect.stringContaining('temporarily unavailable'), expect.stringContaining('reauthorize SuiteCloud profile "qa"')]);
	expect(delay).toHaveBeenCalledTimes(4);
	expect(getAuthCredentialsById).toHaveBeenCalledTimes(1);
	expect(getFlashbackOperation).toHaveBeenCalledTimes(1);
});

it.each(['inactive inspection', 'headless refresh'])('reports required sign-in with --once after %s', async reason => {
	checkIfReauthorizationIsNeeded.mockResolvedValue(reason === 'inactive inspection' ? inactiveInspection : ambiguousInspection);
	getAuthInfo.mockResolvedValue(savedProfile);
	readDiscoveryHeaders.mockResolvedValue(discovery(200));
	getAuthCredentialsById.mockRejectedValue(['Web browsing is not supported on this system.']);
	expect((await action.execute({ ...params, once: true })).errorMessages).toEqual([
		expect.stringContaining('reauthorize SuiteCloud profile "qa"'), expect.stringContaining('Run the same status command'),
	]);
	expect(getFlashbackOperation).not.toHaveBeenCalled();
	expect(delay).not.toHaveBeenCalled();
});

it('handles the F discovery and browser-required response, then reads the same operation when access returns', async () => {
	checkIfReauthorizationIsNeeded.mockResolvedValue(ambiguousInspection);
	getAuthInfo.mockResolvedValue(savedProfile);
	readDiscoveryHeaders.mockResolvedValue(discovery(200, 'application/json; charset=utf-8'));
	getAuthCredentialsById.mockRejectedValueOnce(['Web browsing is not supported on this system.']);
	getFlashbackOperation.mockResolvedValue(state('SUCCEEDED'));
	expect((await action.execute(params)).data.status).toBe('SUCCEEDED');
	expect(readDiscoveryHeaders).toHaveBeenCalledWith(credentials.hostName, expect.any(AbortSignal));
	expect(getAuthCredentialsById.mock.calls.map(call => call[4])).toEqual([{ headless: true }, { headless: true }]);
	expect(log.warning).toHaveBeenCalledWith(expect.stringContaining('reauthorize SuiteCloud profile "qa"'));
	expect(getFlashbackOperation).toHaveBeenCalledTimes(1);
	expect(getFlashbackOperation).toHaveBeenCalledWith(expect.objectContaining({ accessToken: credentials.accessToken, operationId: params.operationid }));
});

it.each([500, 302, 'text/html', 'ECONNRESET', 'CERT_HAS_EXPIRED'])('handles discovery result %s after an ambiguous SDK credential error', async response => {
	checkIfReauthorizationIsNeeded.mockResolvedValueOnce(ambiguousInspection);
	getAuthInfo.mockResolvedValue(savedProfile);
	if (typeof response === 'number') readDiscoveryHeaders.mockResolvedValue(discovery(response));
	else if (response === 'text/html') readDiscoveryHeaders.mockResolvedValue(discovery(200, response));
	else readDiscoveryHeaders.mockRejectedValue(Object.assign(new Error(response), { code: response }));
	getFlashbackOperation.mockResolvedValue(state('SUCCEEDED'));
	const result = await action.execute(params);
	if (response === 500 || response === 'ECONNRESET') {
		expect(result.data.status).toBe('SUCCEEDED');
		expect(delay).toHaveBeenCalledTimes(1);
	} else {
		expect(result.errorMessages[0]).toContain(response === 'CERT_HAS_EXPIRED' ? 'CERT_HAS_EXPIRED' : 'could not verify your SuiteCloud authorization');
		expect(getAuthCredentialsById).not.toHaveBeenCalled();
		expect(delay).not.toHaveBeenCalled();
	}
});

it.each([
	'There was an error when accessing the following server: "qa.example". Check the server address and try again.',
	'The remote server returned an error:\n\nService Unavailable',
	'The remote server returned an error:\n\nserver_error',
])('waits when OAuth inspection reports a gateway outage: %s', async error => {
	checkIfReauthorizationIsNeeded.mockResolvedValueOnce({ isSuccess: () => false, errorMessages: [error] });
	getFlashbackOperation.mockResolvedValue(state('SUCCEEDED'));
	const result = await action.execute(params);
	expect(result.data.status).toBe('SUCCEEDED');
	expect(getAuthCredentialsById).toHaveBeenCalledTimes(1);
	expect(delay).toHaveBeenCalledTimes(1);
});

it('returns after one browser-free attempt with --once if token refresh reports server_error', async () => {
	getAuthCredentialsById.mockRejectedValueOnce(['server_error']);
	const result = await action.execute({ ...params, once: true });
	expect(result.errorMessages).toContain('The account is temporarily unavailable during the restore.');
	expect(getFlashbackOperation).not.toHaveBeenCalled();
	expect(delay).not.toHaveBeenCalled();
});

it('keeps polling in JSON through server_error but exits when separate sign-in is required', async () => {
	checkIfReauthorizationIsNeeded.mockResolvedValueOnce({ isSuccess: () => false, errorMessages: ['server_error'] });
	getAuthCredentialsById.mockRejectedValueOnce(['Web browsing is not supported on this system.']);
	getFlashbackOperation.mockResolvedValue(state('SUCCEEDED'));
	const result = await action.execute({ ...params, json: true });
	expect(result.errorMessages).toContainEqual(expect.stringContaining('reauthorize SuiteCloud profile "qa"'));
	expect(delay).toHaveBeenCalledTimes(1);
	expect(log.warning).not.toHaveBeenCalled();
	expect(getFlashbackOperation).not.toHaveBeenCalled();
});

it.each(['access_denied', 'invalid_grant'])('stops monitoring on OAuth %s', async code => {
	const error = `The remote server returned an error:\n\n${code}`;
	checkIfReauthorizationIsNeeded.mockResolvedValueOnce({ isSuccess: () => false, errorMessages: [error] });
	expect((await action.execute(params)).errorMessages).toEqual([error]);
	expect(getFlashbackOperation).not.toHaveBeenCalled();
	expect(delay).not.toHaveBeenCalled();
});

it('rechecks authorization after the SDK would have opened a browser', async () => {
	getAuthCredentialsById.mockRejectedValueOnce(['Web browsing is not supported on this system.']);
	getFlashbackOperation.mockResolvedValue(state('SUCCEEDED'));
	const result = await action.execute(params);
	expect(result.data.status).toBe('SUCCEEDED');
	expect(checkIfReauthorizationIsNeeded).toHaveBeenCalledTimes(2);
	for (const call of getAuthCredentialsById.mock.calls) {
		expect(call[4]).toEqual({ headless: true });
	}
	expect(delay).toHaveBeenCalledTimes(1);
});

it('retries when a headless token refresh times out', async () => {
	const timeout = new AbortController();
	const timer = jest.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
	try {
		getAuthCredentialsById.mockImplementationOnce((id, sdk, context, token) => new Promise((resolve, reject) => {
			token.cancel = reject;
			timeout.abort();
		}));
		const nextAttempt = new AbortController();
		timer.mockReturnValueOnce(timeout.signal).mockReturnValue(nextAttempt.signal);
		getFlashbackOperation.mockResolvedValue(state('SUCCEEDED'));
		const result = await action.execute(params);
		expect(result.data.status).toBe('SUCCEEDED');
		expect(delay).toHaveBeenCalledTimes(1);
	} finally {
		timer.mockRestore();
	}
});

it('interrupts a pending sign-in and stops only the monitor', async () => {
	getAuthCredentialsById.mockImplementationOnce((id, sdk, context, token) => new Promise((resolve, reject) => { token.cancel = reject; }));
	const running = action.execute(params);
	await Promise.resolve();
	process.listeners('SIGINT').at(-1)();
	expect((await running).errorMessages).toEqual([expect.stringContaining('Monitoring stopped')]);
	expect(getFlashbackOperation).not.toHaveBeenCalled();
	expect(delay).not.toHaveBeenCalled();
});

it.each(['0', '-1', '1.5', 'ten', '2147484'])('rejects unusable polling interval %s before sign-in', async interval => {
	expect((await action.execute({ ...params, interval })).isSuccess()).toBe(false);
	expect(getAuthCredentialsById).not.toHaveBeenCalled();
});
