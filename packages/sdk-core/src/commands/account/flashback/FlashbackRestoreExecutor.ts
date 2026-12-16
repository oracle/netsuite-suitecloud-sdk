/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

import { SDK_OPERATION_STATUS, type OperationResult } from '../../../api/OperationResult';
import { isTemporaryConnectionError, sendSuiteCloudRequest, type SuiteCloudRequest } from '../../../services/http/SuiteCloudRequestService';
import { FLASHBACK } from '../../../services/translation/TranslationKeys';
import { translationService } from '../../../services/translation/TranslationService';

export const FLASHBACK_OPTIONS = {
	AUTH_ID: 'authid',
	TIMESTAMP: 'timestamp',
	HOURS_AGO: 'hoursago',
	MINUTES_AGO: 'minutesago',
	CONFIRM_ACCOUNT: 'account',
	JSON: 'json',
} as const;

export const FLASHBACK_STATUS_OPTIONS = { AUTH_ID: FLASHBACK_OPTIONS.AUTH_ID, OPERATION_ID: 'operationid', JSON: FLASHBACK_OPTIONS.JSON, INTERVAL: 'interval', ONCE: 'once' } as const;
export const FLASHBACK_STATUS_COMMAND = 'account:flashback:status';

type FlashbackConnection = {
	hostName: string;
	accessToken: string;
	accountId: string;
	userAgent?: string;
};

export type FlashbackRestoreInput = FlashbackConnection & {
	confirmAccount: string;
	timestamp: string;
};

export type FlashbackRestoreAccepted = {
	operationId: string;
	accountId: string;
	accepted: true;
};

const ENVIRONMENT_PATH = '/api/internal/sdf/v1/environment';
const OPERATION_ID = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,4095}$/;
const OPERATION_STATUSES = ['PENDING', 'IN_PROGRESS', 'SUCCEEDED', 'FAILED', 'CANCELED'] as const;

export type FlashbackOperation = { operationId: string; type: 'restore'; status: (typeof OPERATION_STATUSES)[number] };
const FLASHBACK_TIMEOUT_MS = 30_000;
const TIMESTAMP_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.0{1,9})?(?:Z|[+-]\d{2}:?\d{2})$/;

type Dependencies = {
	sendRequest?: typeof sendSuiteCloudRequest;
};

// Match the whole-second, offset-aware timestamps accepted by NetLedger. Date.parse alone
// normalizes invalid dates such as February 30 and times such as 24:00:00.
export function isFlashbackTimestamp(value: string): boolean {
	if (typeof value !== 'string' || !TIMESTAMP_WITH_OFFSET.test(value) || !Number.isFinite(Date.parse(value))) {
		return false;
	}
	const localTime = value.slice(0, 19);
	const localDate = new Date(localTime + 'Z');
	const offset = /[+-](\d{2}):?(\d{2})$/.exec(value);
	return localDate.toISOString().slice(0, 19) === localTime &&
		(!offset || Number(offset[1]) * 60 + Number(offset[2]) <= 18 * 60);
}

/** A successful result means accepted. This operation never retries the restore POST. */
export async function executeFlashbackRestore(
	input: FlashbackRestoreInput,
	dependencies: Dependencies = {}
): Promise<OperationResult<FlashbackRestoreAccepted>> {
	if (!input?.hostName || !input.accessToken || !input.accountId) {
		return failure(translationService.getMessage(FLASHBACK.ERROR.AUTH_REQUIRED));
	}
	if (!input.confirmAccount || input.confirmAccount.toUpperCase() !== input.accountId.toUpperCase()) {
		return failure(translationService.getMessage(FLASHBACK.ERROR.ACCOUNT_CONFIRMATION, input.accountId));
	}
	if (!isFlashbackTimestamp(input.timestamp)) {
		return failure(translationService.getMessage(FLASHBACK.ERROR.TIMESTAMP_REQUIRED));
	}

	const request: SuiteCloudRequest = {
		hostName: input.hostName,
		accessToken: input.accessToken,
		method: 'POST',
		path: ENVIRONMENT_PATH + '/snapshots?action=restore',
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json',
			...(input.userAgent ? { 'User-Agent': input.userAgent } : {}),
		},
		body: Buffer.from(JSON.stringify({ 'restore-point-timestamp': input.timestamp }), 'utf8'),
		timeoutMs: FLASHBACK_TIMEOUT_MS,
		timeoutMessage: translationService.getMessage(FLASHBACK.ERROR.UNKNOWN_SUBMISSION),
	};

	try {
		const response = await (dependencies.sendRequest ?? sendSuiteCloudRequest)(request);
		let body: { operationId?: unknown; errorMessage?: unknown } = {};
		try {
			body = JSON.parse(response.body.toString('utf8')) || {};
		} catch {
			// HTTP status still distinguishes rejection from an ambiguous acceptance.
		}
		if (response.statusCode !== 202) {
			// Only a definitive rejection can send the caller back to correct the input.
			const uncertain = response.statusCode < 400 || response.statusCode === 408 || response.statusCode >= 500;
			const detail = uncertain
				? translationService.getMessage(FLASHBACK.ERROR.UNKNOWN_SUBMISSION)
				: typeof body.errorMessage === 'string' ? body.errorMessage : '';
			return failure(translationService.getMessage(FLASHBACK.ERROR.HTTP_STATUS, response.statusCode) + (detail ? ` ${detail}` : ''));
		}
		if (typeof body.operationId !== 'string' || !OPERATION_ID.test(body.operationId)) {
			return failure(translationService.getMessage(FLASHBACK.ERROR.UNKNOWN_SUBMISSION));
		}
		return {
			status: SDK_OPERATION_STATUS.SUCCESS,
			data: { operationId: body.operationId, accountId: input.accountId, accepted: true },
		};
	} catch {
		return failure(translationService.getMessage(FLASHBACK.ERROR.UNKNOWN_SUBMISSION));
	}
}

export async function getFlashbackOperation(
	input: FlashbackConnection & { operationId: string; signal?: AbortSignal },
	dependencies: Dependencies = {}
): Promise<OperationResult<FlashbackOperation>> {
	if (!input?.hostName || !input.accessToken || !input.accountId) {
		return failure(translationService.getMessage(FLASHBACK.ERROR.AUTH_REQUIRED));
	}
	if (typeof input.operationId !== 'string' || !OPERATION_ID.test(input.operationId)) {
		return failure(translationService.getMessage(FLASHBACK.ERROR.OPERATION_ID));
	}
	const lookupError = translationService.getMessage(FLASHBACK.ERROR.STATUS_LOOKUP);
	let response;
	try {
		response = await (dependencies.sendRequest ?? sendSuiteCloudRequest)({
			hostName: input.hostName,
			accessToken: input.accessToken,
			method: 'GET',
			path: ENVIRONMENT_PATH + '/operations/' + encodeURIComponent(input.operationId),
			headers: { Accept: 'application/json', ...(input.userAgent ? { 'User-Agent': input.userAgent } : {}) },
			timeoutMs: FLASHBACK_TIMEOUT_MS,
			timeoutMessage: lookupError,
			signal: input.signal,
		});
	} catch (error) {
		const transient = isTemporaryConnectionError(error)
			|| (error instanceof Error && error.message === lookupError);
		return { ...failure(lookupError), ...(transient && { errorCode: 'TEMPORARILY_UNAVAILABLE' }) };
	}
	if (response.statusCode !== 200) {
		return { ...failure(translationService.getMessage(FLASHBACK.ERROR.HTTP_STATUS, response.statusCode)), httpStatusCode: response.statusCode };
	}
	try {
		const body = JSON.parse(response.body.toString('utf8'));
		if (body?.operationId !== input.operationId || body.type !== 'restore' || !OPERATION_STATUSES.includes(body.status)) {
			return failure(lookupError);
		}
		return { status: SDK_OPERATION_STATUS.SUCCESS, data: { operationId: body.operationId, type: 'restore', status: body.status } };
	} catch {
		return failure(lookupError);
	}
}

function failure(message: string): { status: typeof SDK_OPERATION_STATUS.ERROR; errorMessages: string[] } {
	return { status: SDK_OPERATION_STATUS.ERROR, errorMessages: [message] };
}
