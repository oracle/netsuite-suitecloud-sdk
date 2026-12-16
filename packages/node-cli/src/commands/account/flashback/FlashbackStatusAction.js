/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const { setTimeout: delay } = require('node:timers/promises');
const { getFlashbackOperation, FLASHBACK_STATUS_OPTIONS, SDK_OPERATION_STATUS } = require('@oracle/suitecloud-sdk-core').commands;
const { isTemporaryConnectionError } = require('@oracle/suitecloud-sdk-core').http;
const BaseAction = require('../../base/BaseAction');
const { ActionResult } = require('../../../services/actionresult/ActionResult');
const NodeTranslationService = require('../../../services/NodeTranslationService');
const { COMMAND_FLASHBACK } = require('../../../services/TranslationKeys');
const { executeWithSpinner } = require('../../../ui/CliSpinner');
const { AUTHORIZATION_PROPERTIES_KEYS } = require('../../../ApplicationConstants');
const { readDiscoveryHeaders } = require('./FlashbackServerClock');
const { checkIfReauthorizationIsNeeded, getAuthCredentialsById, getAuthInfo } = require('../../../utils/AuthenticationUtils');
const { toErrorMessages } = require('../../../utils/ErrorMessageUtils');

const message = NodeTranslationService.getMessage.bind(NodeTranslationService);
const DEFAULT_INTERVAL_SECONDS = 30;
const ATTEMPT_TIMEOUT_MS = 30_000;
const TEMPORARY_HTTP_CODES = new Set([408, 429, 500, 502, 503, 504]);
// Java SDK sign-in errors are text. Retry recognizable availability failures and surface other sign-in errors.
const SDK_CREDENTIAL_CHECK_ERROR = 'There was an error when checking the authentication credentials associated with the current authid.';
// The headless SDK emits this if its PKCE refresh would require a browser.
const SDK_BROWSER_UNAVAILABLE = 'Web browsing is not supported on this system.';
// The Java SDK can wrap an OAuth error code in this message during account recovery.
const SDK_OAUTH_SERVER_ERROR = /^(?:The remote server returned an error:\s*)?server_error$/;
const TEMPORARY_AUTH_ERROR = /\boffline\b|\btimed?\s*out\b|\btemporarily unavailable\b|\bservice unavailable\b|\berror when accessing the following server:|\b(?:connection|socket) (?:reset|refused)\b|\bHTTP\s+(?:429|502|503|504)\b/i;

module.exports = class FlashbackStatusAction extends BaseAction {
	async execute(params) {
		const once = Boolean(params[FLASHBACK_STATUS_OPTIONS.ONCE]);
		const json = Boolean(params[FLASHBACK_STATUS_OPTIONS.JSON]);
		const interval = Number(params[FLASHBACK_STATUS_OPTIONS.INTERVAL] ?? DEFAULT_INTERVAL_SECONDS);
		const result = ActionResult.Builder.withCommandParameters(params);
		if (!Number.isSafeInteger(interval) || interval < 1 || interval * 1000 > 2147483647) {
			return result.withErrors([message(COMMAND_FLASHBACK.INVALID_INTERVAL)]).build();
		}
		const monitor = message(COMMAND_FLASHBACK.MONITOR, interval);
		const controller = new AbortController();
		const stop = () => controller.abort();
		process.once('SIGINT', stop);
		try {
			let credentials;
			let previousUpdate;
			let previouslyInactive = false;
			while (true) {
				controller.signal.throwIfAborted();
				const cached = Boolean(credentials);
				const checked = await this._progress(this._check(params, credentials, controller.signal), message(COMMAND_FLASHBACK.CHECKING), json);
				controller.signal.throwIfAborted();
				credentials = checked.credentials;
				const { operation, retryable, inactive } = checked;
				// F can report an inactive token just before the account goes offline.
				const needsSignIn = checked.needsSignIn || (inactive && (once || previouslyInactive));
				previouslyInactive = Boolean(inactive);
				let update;
				if (operation?.status === SDK_OPERATION_STATUS.SUCCESS) {
					const { data } = operation;
					if (once || !['PENDING', 'IN_PROGRESS'].includes(data.status)) {
						result.withData(data);
						if (!once && ['FAILED', 'CANCELED'].includes(data.status)) {
							result.withErrors([message(COMMAND_FLASHBACK.REPORTED, data.status)]);
						}
						return result.build();
					}
					update = message(COMMAND_FLASHBACK.REPORTED, data.status);
				} else {
					// Refresh an expired cached token once. A 401 with freshly obtained credentials needs attention.
					const refresh = cached && operation?.httpStatusCode === 401;
					if (!retryable && !refresh) {
						return result.withErrors(operation.errorMessages).build();
					}
					update = needsSignIn ? message(COMMAND_FLASHBACK.SIGN_IN, params[FLASHBACK_STATUS_OPTIONS.AUTH_ID]) : message(COMMAND_FLASHBACK.UNAVAILABLE);
					if (once || (json && needsSignIn)) {
						return result.withErrors([update, message(COMMAND_FLASHBACK.RECHECK)]).build();
					}
					if (refresh) credentials = undefined;
				}
				if (!json && update !== previousUpdate) {
					if (operation?.status === SDK_OPERATION_STATUS.SUCCESS) {
						await this._log.info(update);
					} else {
						await this._log.warning(update);
					}
					if (previousUpdate === undefined && !this._fitsSpinner(monitor)) {
						await this._log.info(monitor);
					}
					previousUpdate = update;
				}
				const wait = delay(interval * 1000, undefined, { signal: controller.signal });
				await this._progress(wait, monitor, json);
			}
		} catch (error) {
			return result.withErrors(controller.signal.aborted ? [message(COMMAND_FLASHBACK.STOPPED)] : toErrorMessages(error)).build();
		} finally {
			process.removeListener('SIGINT', stop);
		}
	}

	_progress(action, text, json) {
		if (json || !this._fitsSpinner('%s')) {
			return action;
		}
		// cli-spinner replaces %s with just the frame on terminals too narrow for the label.
		const label = this._fitsSpinner(text) ? text : '%s';
		return executeWithSpinner({ action, message: label });
	}

	_fitsSpinner(text) {
		return process.stdout.isTTY && process.env.TERM !== 'dumb' && process.stdout.columns > text.length + 2;
	}

	async _check(params, credentials, monitorSignal) {
		const signal = AbortSignal.any([monitorSignal, AbortSignal.timeout(ATTEMPT_TIMEOUT_MS)]);
		const cancelToken = {};
		const cancelLogin = () => cancelToken.cancel?.(signal.reason);
		signal.addEventListener('abort', cancelLogin, { once: true });
		try {
			if (!credentials) {
				const authId = params[FLASHBACK_STATUS_OPTIONS.AUTH_ID];
				// Distinguish an inactive saved credential from a temporary inability to inspect it.
				const inspection = await checkIfReauthorizationIsNeeded(authId, this._sdkPath, this._executionEnvironmentContext, cancelToken);
				signal.throwIfAborted();
				if (!inspection.isSuccess()) {
					// The SDK maps both an offline account's HTTP 500 and invalid login to the same diagnostic.
					if (!toErrorMessages(inspection.errorMessages).some(text => text.includes(SDK_CREDENTIAL_CHECK_ERROR))) {
						throw inspection.errorMessages;
					}
					const info = await getAuthInfo(authId, this._sdkPath, this._executionEnvironmentContext, cancelToken);
					signal.throwIfAborted();
					const host = info.isSuccess() && info.data?.hostInfo?.hostName;
					if (!host) throw new Error(message(COMMAND_FLASHBACK.AUTH_UNVERIFIED));
					const { statusCode, headers } = await readDiscoveryHeaders(host, signal);
					if (TEMPORARY_HTTP_CODES.has(statusCode)) return { retryable: true };
					// A public discovery response permits a headless refresh attempt. Only the authenticated GET establishes workflow status.
					if (statusCode !== 200 || headers?.['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
						throw new Error(message(COMMAND_FLASHBACK.AUTH_UNVERIFIED));
					}
				} else {
					const inactive = inspection.data?.[AUTHORIZATION_PROPERTIES_KEYS.NEEDS_REAUTHORIZATION];
					if (inactive === true) return { retryable: true, inactive: true };
					if (inactive !== false) throw new Error(message(COMMAND_FLASHBACK.AUTH_UNVERIFIED));
				}
				credentials = await getAuthCredentialsById(authId, this._sdkPath, this._executionEnvironmentContext, cancelToken, { headless: true });
			}
			signal.throwIfAborted();
			const operation = await getFlashbackOperation({
				hostName: credentials.hostName, accessToken: credentials.accessToken, accountId: credentials.accountInfo?.companyId,
				userAgent: this._executionEnvironmentContext?.toUserAgentString?.(),
				operationId: params[FLASHBACK_STATUS_OPTIONS.OPERATION_ID], signal,
			});
			return { credentials, operation, retryable: signal.aborted || TEMPORARY_HTTP_CODES.has(operation.httpStatusCode) || operation.errorCode === 'TEMPORARILY_UNAVAILABLE' };
		} catch (error) {
			const diagnostics = toErrorMessages(error);
			const oauthServerError = !credentials && diagnostics.some(text => SDK_OAUTH_SERVER_ERROR.test(text.trim()));
			if (signal.aborted || isTemporaryConnectionError(error) || oauthServerError || diagnostics.some(text => TEMPORARY_AUTH_ERROR.test(text))) {
				return { credentials, retryable: true };
			}
			if (diagnostics.some(text => text.includes(SDK_BROWSER_UNAVAILABLE))) {
				return { retryable: true, needsSignIn: true };
			}
			throw error;
		} finally {
			signal.removeEventListener('abort', cancelLogin);
		}
	}
};
