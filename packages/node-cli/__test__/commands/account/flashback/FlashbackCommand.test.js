/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

jest.mock('../../../../src/utils/AuthenticationUtils', () => ({ checkIfReauthorizationIsNeeded: jest.fn(), getAuthCredentialsById: jest.fn() }));
jest.mock('@oracle/suitecloud-sdk-core', () => {
	const actual = jest.requireActual('@oracle/suitecloud-sdk-core');
	return { ...actual, commands: { ...actual.commands, executeFlashbackRestore: jest.fn(), getFlashbackOperation: jest.fn() } };
});

const FlashbackAction = require('../../../../src/commands/account/flashback/FlashbackAction');
const FlashbackStatusAction = require('../../../../src/commands/account/flashback/FlashbackStatusAction');
const FlashbackOutputHandler = require('../../../../src/commands/account/flashback/FlashbackOutputHandler');
const { checkIfReauthorizationIsNeeded, getAuthCredentialsById } = require('../../../../src/utils/AuthenticationUtils');
const { executeFlashbackRestore, getFlashbackOperation, FLASHBACK_STATUS_COMMAND, FLASHBACK_STATUS_OPTIONS, FLASHBACK_OPTIONS, SDK_OPERATION_STATUS } = require('@oracle/suitecloud-sdk-core').commands;
const metadata = require('../../../../src/metadata/NodeCommandsMetadata.json');
const generators = require('../../../../src/metadata/CommandGenerators.json');

const params = { authid: 'qa-admin', account: '1234567', timestamp: '2026-11-04T10:00:00+0000' };
const accepted = { operationId: '32766983-a715-45c7-bfee-046e99ad76d3.signed_receipt-123', accountId: '1234567', accepted: true };
const credentials = { hostName: '1234567.app.netsuite.com', accessToken: 'never-print-this-token', accountInfo: { companyId: '1234567' } };
let action;
let log;

beforeEach(() => {
	jest.resetAllMocks();
	checkIfReauthorizationIsNeeded.mockResolvedValue({ isSuccess: () => true, data: { needsReauthorization: false } });
	log = { info: jest.fn(), plain: jest.fn(), result: jest.fn(), warning: jest.fn(), error: jest.fn() };
	action = new FlashbackAction({ log, commandMetadata: { name: 'account:flashback' }, sdkPath: '/tmp/fake-sdk-path', executionEnvironmentContext: { toUserAgentString: () => 'test-cli' } });
	getAuthCredentialsById.mockResolvedValue(credentials);
	executeFlashbackRestore.mockResolvedValue({ status: SDK_OPERATION_STATUS.SUCCESS, data: accepted });
});

it('uses saved credentials without accepting a target host override', async () => {
	const result = await action.execute({ ...params, host: 'attacker.invalid' });
	expect(result.isSuccess()).toBe(true);
	expect(getAuthCredentialsById).toHaveBeenCalledTimes(1);
	expect(getAuthCredentialsById.mock.calls[0][0]).toBe('qa-admin');
	expect(executeFlashbackRestore).toHaveBeenCalledWith({
		hostName: credentials.hostName, accessToken: credentials.accessToken, accountId: '1234567',
		confirmAccount: '1234567', timestamp: params.timestamp, userAgent: 'test-cli',
	});
});

it('does not retry submission after an error', async () => {
	executeFlashbackRestore.mockResolvedValue({ status: SDK_OPERATION_STATUS.ERROR, errorMessages: ['Reconcile before retrying.'] });
	expect((await action.execute(params)).isSuccess()).toBe(false);
	expect(executeFlashbackRestore).toHaveBeenCalledTimes(1);
	expect(getAuthCredentialsById).toHaveBeenCalledTimes(1);
});

it('does not submit when credential refresh fails', async () => {
	getAuthCredentialsById.mockRejectedValue(['Please authenticate.']);
	expect((await action.execute(params)).isSuccess()).toBe(false);
	expect(executeFlashbackRestore).not.toHaveBeenCalled();
});

it('prints acceptance rather than completed restoration and never prints credentials', async () => {
	const result = await action.execute(params);
	new FlashbackOutputHandler({ log }).parse(result);
	expect(log.result.mock.calls[0][0]).toMatch(/accepted.*1234567.*32766983/);
	expect(log.warning.mock.calls[0][0]).toMatch(/temporarily offline|go offline/);
	expect(log.result).toHaveBeenCalledWith(`Operation ID: ${accepted.operationId}`);
	expect(log.result).toHaveBeenLastCalledWith(
		'suitecloud account:flashback:status --authid=qa-admin --operationid=32766983-a715-45c7-bfee-046e99ad76d3.signed_receipt-123'
	);
	expect(JSON.stringify(log.result.mock.calls)).not.toContain(credentials.accessToken);
});

it('preserves the receipt without emitting an executable hint for a nonstandard auth ID', async () => {
	const result = await action.execute({ ...params, authid: 'legacy;profile' });
	new FlashbackOutputHandler({ log }).parse(result);
	expect(log.result).toHaveBeenCalledTimes(2);
	expect(log.result).toHaveBeenCalledWith(`Operation ID: ${accepted.operationId}`);
	expect(JSON.stringify(log.result.mock.calls)).not.toContain('legacy;profile');
});

it('prints machine-readable acceptance without a token', async () => {
	const result = await action.execute({ ...params, json: true });
	new FlashbackOutputHandler({ log }).parse(result);
	expect(JSON.parse(log.plain.mock.calls[0][0])).toEqual(accepted);
	expect(log.warning).not.toHaveBeenCalled();
	expect(log.result).not.toHaveBeenCalled();
});

it('registers the command once and keeps option metadata aligned', () => {
	const matches = generators.filter(({ commandName }) => commandName === 'account:flashback');
	expect(matches).toHaveLength(1);
	expect(matches[0].supportsInteractiveMode).toBe(true);
	expect(Object.keys(metadata['account:flashback'].options).sort()).toEqual(Object.values(FLASHBACK_OPTIONS).sort());
	expect(metadata['account:flashback'].options.account.mandatory).toBe(true);
});

it('registers status separately and never submits a restore from the status command', async () => {
	const options = Object.keys(metadata[FLASHBACK_STATUS_COMMAND].options).sort();
	expect(options).toEqual(Object.values(FLASHBACK_STATUS_OPTIONS).sort());
	expect(generators.filter(item => item.commandName === FLASHBACK_STATUS_COMMAND)).toHaveLength(1);
	const statusAction = new FlashbackStatusAction({ log, sdkPath: '/tmp/fake', commandMetadata: { name: FLASHBACK_STATUS_COMMAND } });
	const data = { operationId: accepted.operationId, type: 'restore', status: 'SUCCEEDED' };
	getFlashbackOperation.mockResolvedValue({ status: SDK_OPERATION_STATUS.SUCCESS, data });
	const result = await statusAction.execute({ authid: 'qa-admin', operationid: accepted.operationId });
	expect(result.data).toEqual(data);
	expect(getFlashbackOperation).toHaveBeenCalledWith(expect.objectContaining({ operationId: accepted.operationId, hostName: credentials.hostName }));
	new FlashbackOutputHandler({ log }).parse(result);
	expect(log.result.mock.calls[0][0]).toContain('SUCCEEDED');
	expect(log.result).toHaveBeenCalledTimes(1);
	expect(executeFlashbackRestore).not.toHaveBeenCalled();
});
