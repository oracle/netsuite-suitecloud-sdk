/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const { executeFlashbackRestore, getFlashbackOperation, SDK_OPERATION_STATUS } = require('@oracle/suitecloud-sdk-core').commands;

const OPERATION_ID = '32766983-a715-45c7-bfee-046e99ad76d3';
const input = {
	hostName: '1234567.app.netsuite.com', accessToken: 'test-token',
	accountId: '1234567', confirmAccount: '1234567', timestamp: '2026-11-04T11:00:00+0100',
};
const httpResponse = (statusCode, body) => ({ statusCode, body: Buffer.from(JSON.stringify(body)), headers: {} });

describe('Flashback restore submission', () => {
	it('sends only the timestamp and reports acceptance with the operation ID', async () => {
		const sendRequest = jest.fn().mockResolvedValue(httpResponse(202, { operationId: OPERATION_ID }));
		const result = await executeFlashbackRestore(input, { sendRequest });
		expect(result).toEqual({ status: SDK_OPERATION_STATUS.SUCCESS, data: { operationId: OPERATION_ID, accountId: input.accountId, accepted: true } });
		expect(sendRequest).toHaveBeenCalledTimes(1);
		const request = sendRequest.mock.calls[0][0];
		expect(request).toMatchObject({ method: 'POST', path: '/api/internal/sdf/v1/environment/snapshots?action=restore', hostName: input.hostName, accessToken: input.accessToken });
		expect(JSON.parse(request.body.toString())).toEqual({ 'restore-point-timestamp': input.timestamp });
	});

	it.each(['2026-11-04T10:00:00Z', '2026-11-04T11:00:00+01:00'])('preserves the explicit offset in %s', async (timestamp) => {
		const sendRequest = jest.fn().mockResolvedValue(httpResponse(202, { operationId: OPERATION_ID }));
		await executeFlashbackRestore({ ...input, timestamp }, { sendRequest });
		expect(JSON.parse(sendRequest.mock.calls[0][0].body.toString())).toEqual({ 'restore-point-timestamp': timestamp });
	});

	it.each([
		{ confirmAccount: '9999999' }, { confirmAccount: '' }, { accountId: undefined },
		{ timestamp: '2026-11-04T10:00:00' }, { timestamp: 'invalid' }, { timestamp: '2026-02-30T12:00:00Z' }, { timestamp: '2026-11-04T24:00:00Z' },
		{ timestamp: '2026-11-04T10:00:00+18:01' }, { timestamp: '2026-11-04T10:00:00.123Z' }, { accessToken: '' },
	])('rejects invalid input before submission: %j', async (invalid) => {
		const sendRequest = jest.fn();
		const result = await executeFlashbackRestore({ ...input, ...invalid }, { sendRequest });
		expect(result.status).toBe(SDK_OPERATION_STATUS.ERROR);
		expect(sendRequest).not.toHaveBeenCalled();
	});

	it('retains a controller rejection without retrying', async () => {
		const sendRequest = jest.fn().mockResolvedValue(httpResponse(403, { errorMessage: 'Administrator role required.' }));
		const result = await executeFlashbackRestore(input, { sendRequest });
		expect(result.errorMessages[0]).toMatch(/403.*Administrator/);
		expect(sendRequest).toHaveBeenCalledTimes(1);
	});

	it.each([
		{}, { workflowId: OPERATION_ID }, { operationId: '' }, { operationId: '../other' },
	])('requires reconciliation for malformed acceptance: %j', async (body) => {
		const sendRequest = jest.fn().mockResolvedValue(httpResponse(202, body));
		const result = await executeFlashbackRestore(input, { sendRequest });
		expect(result.status).toBe(SDK_OPERATION_STATUS.ERROR);
		expect(result.errorMessages[0]).toMatch(/reconciled/);
		expect(sendRequest).toHaveBeenCalledTimes(1);
	});

	it('treats a gateway-generated 504 as uncertain submission without retrying', async () => {
		const sendRequest = jest.fn().mockResolvedValue({ statusCode: 504, body: Buffer.from('<html>Gateway timeout</html>'), headers: {} });
		const result = await executeFlashbackRestore(input, { sendRequest });
		expect(result.errorMessages[0]).toMatch(/504.*Do not resubmit.*reconciled/);
		expect(sendRequest).toHaveBeenCalledTimes(1);
	});

	it('reconciles once if the connection drops after acceptance headers and a partial body', async () => {
		const { EventEmitter } = require('node:events');
		const https = require('node:https');
		const request = Object.assign(new EventEmitter(), { setTimeout: jest.fn(), write: jest.fn(), end: jest.fn() });
		const transport = jest.spyOn(https, 'request').mockReturnValue(request);
		try {
			const pending = executeFlashbackRestore(input);
			const response = Object.assign(new EventEmitter(), { statusCode: 202, headers: {} });
			transport.mock.calls[0][1](response);
			response.emit('data', Buffer.from('{"operationId":'));
			response.emit('error', new Error('connection reset after headers'));
			const result = await pending;
			expect(result.status).toBe(SDK_OPERATION_STATUS.ERROR);
			expect(result.errorMessages[0]).toMatch(/Do not resubmit.*reconciled/);
			expect(transport).toHaveBeenCalledTimes(1);
		} finally {
			transport.mockRestore();
		}
	});

	it('does not retry after a lost response', async () => {
		const sendRequest = jest.fn().mockRejectedValue(new Error('socket closed'));
		const result = await executeFlashbackRestore(input, { sendRequest });
		expect(result.errorMessages[0]).toMatch(/Do not resubmit/);
		expect(sendRequest).toHaveBeenCalledTimes(1);
	});

	it.each([200, 201, 302, 408])('requires reconciliation for unexpected HTTP %s without replay', async (code) => {
		const sendRequest = jest.fn().mockResolvedValue(httpResponse(code, { operationId: OPERATION_ID }));
		const result = await executeFlashbackRestore(input, { sendRequest });
		expect(result.status).toBe(SDK_OPERATION_STATUS.ERROR);
		expect(result.errorMessages[0]).toMatch(/Do not resubmit.*reconciled/);
		expect(sendRequest).toHaveBeenCalledTimes(1);
	});
});

describe('Flashback operation status', () => {
	const lookup = { ...input, operationId: OPERATION_ID };
	const operation = { operationId: OPERATION_ID, type: 'restore', status: 'IN_PROGRESS' };

	it('uses the saved host and a read-only request and returns only operation metadata', async () => {
		const sendRequest = jest.fn().mockResolvedValue(httpResponse(200, { ...operation, secret: 'private' }));
		expect((await getFlashbackOperation(lookup, { sendRequest })).data).toEqual(operation);
		expect(sendRequest.mock.calls[0][0]).toMatchObject({
			method: 'GET', path: '/api/internal/sdf/v1/environment/operations/' + OPERATION_ID,
			accessToken: input.accessToken, hostName: input.hostName,
		});
		expect(sendRequest.mock.calls[0][0].body).toBeUndefined();
	});
	it.each(['', undefined, '..', '/other'])('rejects invalid operation IDs locally', async (operationId) => {
		const sendRequest = jest.fn();
		expect((await getFlashbackOperation({ ...lookup, operationId }, { sendRequest })).status).toBe(SDK_OPERATION_STATUS.ERROR);
		expect(sendRequest).not.toHaveBeenCalled();
	});
	it.each([[404, {}], [200, { ...operation, operationId: 'other' }], [200, { ...operation, status: 'UNKNOWN' }]])(
		'rejects missing and invalid status responses', async (statusCode, body) => {
			const sendRequest = jest.fn().mockResolvedValue(httpResponse(statusCode, body));
			expect((await getFlashbackOperation(lookup, { sendRequest })).status).toBe(SDK_OPERATION_STATUS.ERROR);
			expect(sendRequest).toHaveBeenCalledTimes(1);
		});
});
