/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const { performance } = require('node:perf_hooks');
const { http: { requestSuiteCloudHttps } } = require('@oracle/suitecloud-sdk-core');
const NodeTranslationService = require('../../../services/NodeTranslationService');
const { COMMAND_FLASHBACK } = require('../../../services/TranslationKeys');

// A credential-free HEAD on the saved account host. Never follow a redirect.
function readDiscoveryHeaders(hostName, signal = AbortSignal.timeout(10000)) {
	return new Promise((resolve, reject) => {
		const request = requestSuiteCloudHttps(hostName, {
			hostname: hostName,
			method: 'HEAD',
			path: '/.well-known/openid-configuration',
			headers: { Accept: 'application/json', 'Cache-Control': 'no-cache, no-store' },
			signal,
			rejectUnauthorized: true,
		}, response => {
			response.on('error', reject);
			response.resume();
			resolve({ statusCode: response.statusCode, headers: response.headers });
		});
		request.on('error', reject);
		request.end();
	});
}

async function readServerClock(hostName) {
	try {
		const { statusCode, headers } = await readDiscoveryHeaders(hostName);
		const { date, age } = headers;
		const mediaType = headers['content-type']?.split(';')[0].trim().toLowerCase();
		const time = Date.parse(date);
		if (statusCode === 200 && mediaType === 'application/json' && (age === undefined || age === '0') &&
			Number.isFinite(time) && new Date(time).toUTCString() === date) {
			return { time, observedAt: performance.now() };
		}
	} catch {
		// Network failure and unusable clock responses have the same recovery guidance.
	}
	throw new Error(NodeTranslationService.getMessage(COMMAND_FLASHBACK.CLOCK_UNAVAILABLE));
}

// Advance the host's UTC sample by elapsed time, independent of changes to the workstation clock.
function serverNow(reference) {
	return reference.time + (performance.now() - reference.observedAt);
}

module.exports = { readDiscoveryHeaders, readServerClock, serverNow };
