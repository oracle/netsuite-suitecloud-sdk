/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

jest.mock('inquirer', () => ({ default: { prompt: jest.fn() } }));
jest.mock('../../../../src/utils/AuthenticationUtils', () => ({ getAuthIds: jest.fn(), getAuthCredentialsById: jest.fn() }));
jest.mock('@oracle/suitecloud-sdk-core', () => {
	const actual = jest.requireActual('@oracle/suitecloud-sdk-core');
	return { ...actual, commands: { ...actual.commands, executeFlashbackRestore: jest.fn() } };
});

jest.mock('../../../../src/commands/account/flashback/FlashbackServerClock', () => ({
	...jest.requireActual('../../../../src/commands/account/flashback/FlashbackServerClock'), readServerClock: jest.fn(),
}));

const { performance } = require('node:perf_hooks');
const { readServerClock } = require('../../../../src/commands/account/flashback/FlashbackServerClock');
const { default: { prompt } } = require('inquirer');
const { executeFlashbackRestore, SDK_OPERATION_STATUS } = require('@oracle/suitecloud-sdk-core').commands;
const FlashbackCommand = require('../../../../src/commands/account/flashback/FlashbackCommand');
const metadata = require('../../../../src/metadata/NodeCommandsMetadata.json')['account:flashback'];
const { getAuthIds, getAuthCredentialsById } = require('../../../../src/utils/AuthenticationUtils');

const authId = 'f-qa';
const accountId = '1234567';
const hostName = '1234567.app.f.netsuite.com';
const accountInfo = { companyId: accountId };
const instant = Date.parse('2026-12-06T12:00:00Z');

const log = { result: jest.fn(), info: jest.fn(), warning: jest.fn(), error: jest.fn() };

function command(interactive) {
	return FlashbackCommand.create({
		runInInteractiveMode: interactive, projectFolder: '/tmp/project', sdkPath: '/tmp/sdk', commandMetadata: metadata,
		log,
	});
}

beforeEach(() => {
	jest.resetAllMocks();
	// The workstation is a day ahead of the account host.
	jest.spyOn(Date, 'now').mockReturnValue(instant + 86400000);
	jest.spyOn(performance, 'now').mockReturnValue(1000);
	readServerClock.mockResolvedValue({ time: instant, observedAt: 1000 });
	getAuthIds.mockResolvedValue({ isSuccess: () => true, data: { [authId]: { accountInfo, hostInfo: { hostName } } } });
	getAuthCredentialsById.mockResolvedValue({ hostName, accessToken: 'test-token', accountInfo });
	executeFlashbackRestore.mockResolvedValue({ status: SDK_OPERATION_STATUS.SUCCESS, data: { accountId, accepted: true, operationId: 'op1' } });
});

afterEach(() => jest.restoreAllMocks());

it.each([
	['10 minutes ago', '2026-12-06T11:50:00+0000'],
	['30 minutes ago', '2026-12-06T11:30:00+0000'],
	['1 hour ago', '2026-12-06T11:00:00+0000'],
	['Custom duration', '2026-12-06T10:30:00+0000'],
])('previews and submits the identical timestamp for %s', async (choice, timestamp) => {
	prompt.mockResolvedValueOnce({ authId }).mockImplementationOnce(async questions => {
		const duration = questions.find(q => q.name === 'duration').choices.find(c => c.name === choice).value;
		expect(questions.find(q => q.name === 'hours').when({ duration })).toBe(choice === 'Custom duration');
		return { mode: 'relative', duration, hours: '1.5' };
	}).mockImplementationOnce(async confirmation => {
		expect(confirmation.default).toBe(false);
		expect(confirmation.message).toContain(accountId);
		expect(confirmation.message).toContain(hostName);
		expect(confirmation.message).toContain('Current NetSuite host time (UTC): 2026-12-06T12:00:00+0000');
		expect(confirmation.message).toContain('Restore point (UTC): ' + timestamp);
		expect(executeFlashbackRestore).not.toHaveBeenCalled();
		performance.now.mockReturnValue(6000);
		return { confirmed: true };
	});

	expect((await command(true).run({})).isSuccess()).toBe(true);
	expect(executeFlashbackRestore).toHaveBeenCalledTimes(1);
	expect(executeFlashbackRestore).toHaveBeenCalledWith(expect.objectContaining({ timestamp, confirmAccount: accountId, hostName }));
	expect(log.info).toHaveBeenCalledWith('Check progress');
	expect(log.info).toHaveBeenCalledWith(expect.stringContaining(
		`suitecloud account:flashback --authid ${authId} --account ${accountId} --timestamp ${timestamp}`
	));
});

it('samples the host after the duration is chosen even if the laptop slept at the menu', async () => {
	let hostTime = instant;
	readServerClock.mockImplementation(async () => ({ time: hostTime, observedAt: performance.now() }));
	prompt.mockResolvedValueOnce({ authId }).mockImplementationOnce(async () => {
		hostTime += 3 * 3600000;
		return { mode: 'relative', duration: 1 };
	}).mockImplementationOnce(async confirmation => {
		expect(confirmation.message).toContain('Current NetSuite host time (UTC): 2026-12-06T15:00:00+0000');
		expect(confirmation.message).toContain('Restore point (UTC): 2026-12-06T14:00:00+0000');
		return { confirmed: true };
	});
	await command(true).run({});
	expect(executeFlashbackRestore).toHaveBeenCalledWith(expect.objectContaining({ timestamp: '2026-12-06T14:00:00+0000' }));
});

it('reprompts for invalid custom hours and accepts decimal hours and 48', async () => {
	prompt.mockResolvedValueOnce({ authId }).mockImplementationOnce(async questions => {
		const validate = questions.find(q => q.name === 'hours').validate;
		for (const value of ['', ' ', '0', '-1', '48.01', 'ten', 'Infinity', '0x10']) {
			expect(typeof validate(value)).toBe('string');
		}
		for (const value of ['0.01', '.5', ' 1.25 ', '48']) {
			expect(validate(value)).toBe(true);
		}
		return { mode: 'relative', duration: 'custom', hours: '48' };
	}).mockImplementationOnce(async question => {
		expect(question.message).toContain('47 hours 59 minutes');
		expect(question.message).toContain('2026-12-04T12:01:00+0000');
		performance.now.mockReturnValue(11000);
		return { confirmed: true };
	});
	await command(true).run({});
	expect(executeFlashbackRestore).toHaveBeenCalledWith(expect.objectContaining({ timestamp: '2026-12-04T12:01:00+0000' }));
});

it('validates an exact timestamp, normalizes its offset, and cancels before authorization or submission', async () => {
	prompt.mockResolvedValueOnce({ authId }).mockResolvedValueOnce({ mode: 'exact' }).mockImplementationOnce(async ({ validate }) => {
		expect(validate('2026-12-06T12:30:00+01:00')).toBe(true);
		for (const timestamp of ['2026-12-06T12:30:00', '2026-12-07T12:00:00Z', '2026-12-04T11:59:59Z']) {
			expect(typeof validate(timestamp)).toBe('string');
		}
		return { timestamp: '2026-12-06T12:30:00+01:00' };
	}).mockImplementationOnce(async question => {
		expect(question.message).toContain('2026-12-06T11:30:00+0000');
		return { confirmed: false };
	});
	await expect(command(true).run({})).rejects.toThrow('Restore canceled');
	expect(getAuthCredentialsById).not.toHaveBeenCalled();
	expect(executeFlashbackRestore).not.toHaveBeenCalled();
});

it('stops before POST when the approved restore point expires during confirmation or sign-in', async () => {
	prompt.mockResolvedValueOnce({ authId }).mockResolvedValueOnce({ mode: 'relative', duration: 'custom', hours: '48' })
		.mockResolvedValueOnce({ confirmed: true });
	getAuthCredentialsById.mockImplementationOnce(async () => {
		performance.now.mockReturnValue(62000);
		return { hostName, accessToken: 'test-token', accountInfo };
	});
	const result = await command(true).run({});
	expect(result.errorMessages.join(' ')).toContain('restore point has expired');
	expect(executeFlashbackRestore).not.toHaveBeenCalled();
});

it('stops if the same account ID now points at another host', async () => {
	prompt.mockResolvedValueOnce({ authId }).mockResolvedValueOnce({ mode: 'relative', duration: 1 }).mockResolvedValueOnce({ confirmed: true });
	getAuthCredentialsById.mockResolvedValue({ hostName: '1234567.app.netsuite.com', accessToken: 'test-token', accountInfo });
	expect((await command(true).run({})).isSuccess()).toBe(false);
	expect(executeFlashbackRestore).not.toHaveBeenCalled();
});

it('submits relative hours without prompts using the same API as an exact timestamp', async () => {
	expect((await command(false).run({ authid: authId, account: accountId, hoursago: '0.5' })).isSuccess()).toBe(true);
	expect(executeFlashbackRestore).toHaveBeenCalledWith(expect.objectContaining({ timestamp: '2026-12-06T11:30:00+0000' }));
	expect(prompt).not.toHaveBeenCalled();
});

it.each([
	['10', '2026-12-06T11:50:00+0000'],
	['20', '2026-12-06T11:40:00+0000'],
	['1', '2026-12-06T11:59:00+0000'],
	['2880', '2026-12-04T12:00:00+0000'],
])('resolves --minutesago %s from the account host clock and submits once', async (minutesago, timestamp) => {
	const result = await command(false).run({ authid: authId, account: accountId, minutesago });
	expect(result.isSuccess()).toBe(true);
	expect(executeFlashbackRestore).toHaveBeenCalledTimes(1);
	expect(executeFlashbackRestore).toHaveBeenCalledWith(expect.objectContaining({ timestamp }));
	expect(prompt).not.toHaveBeenCalled();
});

it('uses the account host clock across UTC midnight for noninteractive relative restores', async () => {
	readServerClock.mockResolvedValue({ time: Date.parse('2026-12-07T00:30:00Z'), observedAt: 1000 });
	await command(false).run({ authid: authId, account: accountId, hoursago: '1' });
	expect(readServerClock).toHaveBeenCalledWith(hostName);
	expect(executeFlashbackRestore).toHaveBeenCalledWith(expect.objectContaining({ timestamp: '2026-12-06T23:30:00+0000' }));
});

it('stops relative restores if the host clock is unavailable and still permits an explicit timestamp', async () => {
	readServerClock.mockRejectedValue(new Error('Clock unavailable'));
	const params = { authid: authId, account: accountId };
	prompt.mockResolvedValueOnce({ authId }).mockResolvedValueOnce({ mode: 'relative', duration: 1 });
	await expect(command(true).run({})).rejects.toThrow('Clock unavailable');
	const result = await command(false).run({ ...params, hoursago: '1' });
	expect(result.isSuccess()).toBe(false);
	expect(executeFlashbackRestore).not.toHaveBeenCalled();
	readServerClock.mockClear();
	await command(false).run({ ...params, timestamp: '2026-12-06T12:30:00+01:00' });
	expect(readServerClock).not.toHaveBeenCalled();
	expect(executeFlashbackRestore).toHaveBeenCalledTimes(1);
});

it.each([
	{}, { hoursago: '48.1' }, { hoursago: '' },
	{ minutesago: '0' }, { minutesago: '2881' }, { minutesago: '1.5' }, { minutesago: '10m' },
	{ timestamp: '2026-12-06T11:00:00Z', hoursago: '1' }, { timestamp: '2026-12-06T11:00:00Z', minutesago: '10' },
	{ hoursago: '1', minutesago: '10' },
])(
	'rejects missing, conflicting, or invalid time options before authentication: %j', async options => {
		expect((await command(false).run({ authid: authId, account: accountId, ...options })).isSuccess()).toBe(false);
		expect(getAuthCredentialsById).not.toHaveBeenCalled();
		expect(executeFlashbackRestore).not.toHaveBeenCalled();
		expect(prompt).not.toHaveBeenCalled();
	}
);
