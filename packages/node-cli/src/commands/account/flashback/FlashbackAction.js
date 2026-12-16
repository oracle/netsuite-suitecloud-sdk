/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const NodeTranslationService = require('../../../services/NodeTranslationService');
const { COMMAND_FLASHBACK } = require('../../../services/TranslationKeys');
const { readServerClock, serverNow } = require('./FlashbackServerClock');
const { MS_PER_HOUR, MS_PER_MINUTE, isValidHoursAgo, isValidMinutesAgo, isRecentTimestamp, relativeTimestamp } = require('./FlashbackTime');
const BaseAction = require('../../base/BaseAction');
const { ActionResult } = require('../../../services/actionresult/ActionResult');
const { getAuthCredentialsById } = require('../../../utils/AuthenticationUtils');
const { toErrorMessages } = require('../../../utils/ErrorMessageUtils');
const { executeFlashbackRestore, FLASHBACK_OPTIONS, SDK_OPERATION_STATUS } = require('@oracle/suitecloud-sdk-core').commands;

module.exports = class FlashbackAction extends BaseAction {
	async execute(params) {
		try {
			const hoursAgo = params[FLASHBACK_OPTIONS.HOURS_AGO];
			const minutesAgo = params[FLASHBACK_OPTIONS.MINUTES_AGO];
			const timestamp = params[FLASHBACK_OPTIONS.TIMESTAMP];
			if ([timestamp, hoursAgo, minutesAgo].filter(value => value !== undefined).length !== 1) {
				throw new Error(NodeTranslationService.getMessage(COMMAND_FLASHBACK.TIME_OPTIONS));
			}
			if (hoursAgo !== undefined && !isValidHoursAgo(hoursAgo)) {
				throw new Error(NodeTranslationService.getMessage(COMMAND_FLASHBACK.INVALID_HOURS));
			}
			if (minutesAgo !== undefined && !isValidMinutesAgo(minutesAgo)) {
				throw new Error(NodeTranslationService.getMessage(COMMAND_FLASHBACK.INVALID_MINUTES));
			}
			// Refresh credentials before submission. Never retry the destructive POST.
			const auth = await getAuthCredentialsById(
				params[FLASHBACK_OPTIONS.AUTH_ID], this._sdkPath, this._executionEnvironmentContext
			);
			if (this._runInInteractiveMode) {
				if (params.confirmedHost !== auth.hostName || params[FLASHBACK_OPTIONS.CONFIRM_ACCOUNT] !== auth.accountInfo?.companyId) {
					throw new Error(NodeTranslationService.getMessage(COMMAND_FLASHBACK.PROFILE_CHANGED));
				}
				if (!isRecentTimestamp(timestamp, serverNow(params.clockReference))) {
					throw new Error(NodeTranslationService.getMessage(COMMAND_FLASHBACK.PREVIEW_EXPIRED));
				}
			}
			const connection = {
				hostName: auth.hostName,
				accessToken: auth.accessToken,
				accountId: auth.accountInfo?.companyId,
				userAgent: this._executionEnvironmentContext?.toUserAgentString?.(),
			};
			let restoreTimestamp = timestamp;
			if (timestamp === undefined) {
				const reference = await readServerClock(auth.hostName);
				const millisecondsAgo = minutesAgo !== undefined ? Number(minutesAgo) * MS_PER_MINUTE : Number(hoursAgo) * MS_PER_HOUR;
				restoreTimestamp = relativeTimestamp(millisecondsAgo, reference.time);
			}
			const result = await executeFlashbackRestore({
				...connection,
				confirmAccount: params[FLASHBACK_OPTIONS.CONFIRM_ACCOUNT],
				timestamp: restoreTimestamp,
			});
			const builder = result.status === SDK_OPERATION_STATUS.SUCCESS
				? ActionResult.Builder.withData(result.data)
				: ActionResult.Builder.withErrors(result.errorMessages);
			return builder.withCommandParameters(params).build();
		} catch (error) {
			return ActionResult.Builder.withErrors(toErrorMessages(error)).withCommandParameters(params).build();
		}
	}
};
