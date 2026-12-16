/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const { EventEmitter } = require('node:events');
jest.mock('child_process', () => ({ ...jest.requireActual('child_process'), spawn: jest.fn() }));

const { spawn } = require('child_process');
const SdkExecutor = require('../../src/SdkExecutor');
const { getAuthCredentialsById } = require('../../src/utils/AuthenticationUtils');

afterEach(() => {
	jest.restoreAllMocks();
	spawn.mockReset();
});

it.each([true, false])('applies the browser policy only to the requested token refresh (headless=%s)', async headless => {
	jest.spyOn(SdkExecutor.prototype, '_validateJavaVersion').mockImplementation(() => {});
	jest.spyOn(SdkExecutor.prototype, '_validateSdkJarExists').mockImplementation(() => {});
	jest.spyOn(SdkExecutor.prototype, '_getCustomVmArgs').mockReturnValue(['-Djava.awt.headless=false']);
	spawn.mockImplementation((command, args) => {
		const child = new EventEmitter();
		child.stdout = new EventEmitter();
		child.stderr = new EventEmitter();
		const data = args.includes('manageauth') ? { hostInfo: { hostName: 'qa.example' } } : { accessToken: 'test-token' };
		process.nextTick(() => {
			child.stdout.emit('data', JSON.stringify({ status: 'SUCCESS', data }));
			child.emit('close', 0);
		});
		return child;
	});

	await getAuthCredentialsById('qa', 'test-sdk.jar', undefined, undefined, headless ? { headless: true } : undefined);
	const launches = spawn.mock.calls.map(([, args]) => args);
	const refreshArgs = launches.find(args => args.includes('forcerefreshauthorization'));
	const metadataArgs = launches.find(args => args.includes('manageauth'));
	expect(metadataArgs).not.toContain('-Djava.awt.headless=true');
	const vmArgs = refreshArgs.slice(0, refreshArgs.indexOf('-jar'));
	const desktopPolicy = vmArgs.filter(arg => arg.startsWith('-Djava.awt.headless=')).at(-1);
	expect(desktopPolicy).toBe('-Djava.awt.headless=' + headless);
});
