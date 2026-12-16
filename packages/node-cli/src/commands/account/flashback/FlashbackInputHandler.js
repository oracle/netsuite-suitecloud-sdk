/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const { default: { prompt } } = require('inquirer');
const { FLASHBACK_OPTIONS } = require('@oracle/suitecloud-sdk-core').commands;
const BaseInputHandler = require('../../base/BaseInputHandler');
const { getAuthIds } = require('../../../utils/AuthenticationUtils');
const { INQUIRER_TYPES } = require('../../../utils/CommandUtils');
const NodeTranslationService = require('../../../services/NodeTranslationService');
const { COMMAND_FLASHBACK, COMMAND_MANAGE_ACCOUNT, SUITECLOUD_AUTH_PROXY_SERVICE, YES, NO } = require('../../../services/TranslationKeys');
const { readServerClock, serverNow } = require('./FlashbackServerClock');
const { MAX_HOURS, MS_PER_HOUR, MS_PER_MINUTE, isValidHoursAgo, isRecentTimestamp, controllerTimestamp, relativeTimestamp } = require('./FlashbackTime');

const message = NodeTranslationService.getMessage.bind(NodeTranslationService);

module.exports = class FlashbackInputHandler extends BaseInputHandler {
	async getParameters() {
		const profiles = await getAuthIds(this._sdkPath);
		if (!profiles.isSuccess()) {
			throw profiles.errorMessages;
		}
		const choices = Object.keys(profiles.data).sort();
		if (!choices.length) {
			throw new Error(message(COMMAND_MANAGE_ACCOUNT.ERRORS.CREDENTIALS_EMPTY));
		}
		const { authId } = await prompt({
			type: INQUIRER_TYPES.SELECT, name: 'authId', message: message(COMMAND_FLASHBACK.SELECT_PROFILE), choices,
		});
		const accountId = profiles.data[authId].accountInfo?.companyId;
		const host = profiles.data[authId].hostInfo?.hostName;
		if (!accountId || !host) {
			throw new Error(message(SUITECLOUD_AUTH_PROXY_SERVICE.NEED_TO_REAUTHENTICATE));
		}

		const answers = await prompt([
			{
				type: INQUIRER_TYPES.SELECT, name: 'mode', message: message(COMMAND_FLASHBACK.TIME_MODE),
				choices: [
					{ name: message(COMMAND_FLASHBACK.RELATIVE), value: 'relative' },
					{ name: message(COMMAND_FLASHBACK.EXACT), value: 'exact' },
				],
			},
			{
				type: INQUIRER_TYPES.SELECT, name: 'duration', message: message(COMMAND_FLASHBACK.DURATION),
				when: ({ mode }) => mode === 'relative',
				choices: [
					{ name: message(COMMAND_FLASHBACK.MINUTES_AGO, 10), value: 10 / 60 },
					{ name: message(COMMAND_FLASHBACK.MINUTES_AGO, 30), value: 0.5 },
					{ name: message(COMMAND_FLASHBACK.ONE_HOUR), value: 1 },
					{ name: message(COMMAND_FLASHBACK.CUSTOM), value: 'custom' },
				],
			},
			{
				type: INQUIRER_TYPES.INPUT, name: 'hours', message: message(COMMAND_FLASHBACK.ENTER_HOURS),
				when: ({ duration }) => duration === 'custom',
				validate: value => isValidHoursAgo(value) || message(COMMAND_FLASHBACK.INVALID_HOURS),
			},
		]);
		const reference = await readServerClock(host);
		if (answers.mode === 'exact') {
			const { timestamp } = await prompt({
				type: INQUIRER_TYPES.INPUT, name: 'timestamp', message: message(COMMAND_FLASHBACK.ENTER_TIMESTAMP),
				filter: value => value.trim(),
				validate: value => isRecentTimestamp(value.trim(), serverNow(reference)) || message(COMMAND_FLASHBACK.INVALID_TIMESTAMP),
			});
			answers.timestamp = timestamp;
		}
		const hours = answers.duration === 'custom' ? Number(answers.hours) : answers.duration;
		const atLimit = answers.mode === 'relative' && hours === MAX_HOURS;
		const now = serverNow(reference);
		const timestamp = answers.mode === 'exact'
			? controllerTimestamp(Date.parse(answers.timestamp))
			: relativeTimestamp(atLimit ? MAX_HOURS * MS_PER_HOUR - MS_PER_MINUTE : hours * MS_PER_HOUR, now);
		const confirmation = message(COMMAND_FLASHBACK.CONFIRM, accountId, host, timestamp, controllerTimestamp(now));
		const { confirmed } = await prompt({
			type: INQUIRER_TYPES.SELECT, name: 'confirmed',
			message: atLimit ? message(COMMAND_FLASHBACK.LIMIT_OFFER, confirmation) : confirmation,
			choices: [{ name: message(NO), value: false }, { name: message(YES), value: true }],
			default: false,
		});
		if (!confirmed) {
			throw new Error(message(COMMAND_FLASHBACK.CANCELED));
		}
		return {
			[FLASHBACK_OPTIONS.AUTH_ID]: authId,
			[FLASHBACK_OPTIONS.CONFIRM_ACCOUNT]: accountId,
			[FLASHBACK_OPTIONS.TIMESTAMP]: timestamp,
			confirmedHost: host,
			clockReference: reference,
		};
	}
};
