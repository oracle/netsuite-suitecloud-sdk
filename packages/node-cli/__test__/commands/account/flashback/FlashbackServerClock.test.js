/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const { EventEmitter } = require('node:events');
const { http } = require('@oracle/suitecloud-sdk-core');
jest.mock('@oracle/suitecloud-sdk-core', () => ({ http: { requestSuiteCloudHttps: jest.fn() } }));
const { readServerClock } = require('../../../../src/commands/account/flashback/FlashbackServerClock');

const host = 'qa.app.f.netsuite.com';
const date = 'Sun, 06 Dec 2026 12:00:00 GMT';

function respond(statusCode, headers) {
	http.requestSuiteCloudHttps.mockImplementationOnce((_, options, listener) => {
		const request = new EventEmitter();
		request.end = () => listener(Object.assign(new EventEmitter(), { statusCode, headers, resume: jest.fn() }));
		return request;
	});
}

it('reads a fresh UTC date with a credential-free HEAD on the saved host', async () => {
	respond(200, { date, age: '0', 'content-type': 'application/json; charset=utf-8' });
	expect((await readServerClock(host)).time).toBe(Date.parse('2026-12-06T12:00:00Z'));
	const [destination, options] = http.requestSuiteCloudHttps.mock.calls[0];
	expect(destination).toBe(host);
	expect(options).toMatchObject({ hostname: host, method: 'HEAD', path: '/.well-known/openid-configuration' });
	expect(options.headers).toEqual({ Accept: 'application/json', 'Cache-Control': 'no-cache, no-store' });
});

it.each([
	[302, { date }], [200, {}], [200, { date: '12/06/2026 12:00:00' }],
	[200, { date, age: '60' }], [200, { date, 'content-type': 'text/html' }],
])('rejects unusable clock responses (%i, %j)', async (status, headers) => {
	respond(status, { 'content-type': 'application/json', ...headers });
	await expect(readServerClock(host)).rejects.toThrow('current UTC time');
});
