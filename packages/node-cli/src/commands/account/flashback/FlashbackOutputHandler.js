/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const { extractNotInteractiveCommand } = require('../../../utils/ActionResultUtils');
const BaseOutputHandler = require('../../base/BaseOutputHandler');
const NodeTranslationService = require('../../../services/NodeTranslationService');
const { COMMAND_FLASHBACK } = require('../../../services/TranslationKeys');
const { validateAlphanumericHyphenUnderscore } = require('../../../validation/InteractiveAnswersValidator');
const { FLASHBACK_OPTIONS, FLASHBACK_STATUS_COMMAND, FLASHBACK_STATUS_OPTIONS } = require('@oracle/suitecloud-sdk-core').commands;

module.exports = class FlashbackOutputHandler extends BaseOutputHandler {
	constructor(options) {
		super(options);
		this._interactive = options.runInInteractiveMode;
		this._commandMetadata = options.commandMetadata;
	}

	parseError(result) {
		// A failed workflow still has an authoritative status, including in JSON output.
		return result.data?.type === 'restore' ? this.parse(result) : super.parseError(result);
	}

	parse(result) {
		if (result.commandParameters?.[FLASHBACK_OPTIONS.JSON]) {
			const output = JSON.stringify(result.data, null, 2);
			if (typeof this._log.plain === 'function') {
				this._log.plain(output);
			} else {
				this._log.info(output);
			}
		} else if (result.data.type === 'restore') {
			this._log.result(NodeTranslationService.getMessage(COMMAND_FLASHBACK.STATUS, result.data.operationId.split('.', 1)[0], result.data.status));
		} else {
			this._log.result(NodeTranslationService.getMessage(
				COMMAND_FLASHBACK.ACCEPTED, result.data.accountId, result.data.operationId.split('.', 1)[0]
			));
			this._log.result(NodeTranslationService.getMessage(COMMAND_FLASHBACK.RECEIPT, result.data.operationId));
			this._log.warning(NodeTranslationService.getMessage(COMMAND_FLASHBACK.PENDING));
			const authId = result.commandParameters?.[FLASHBACK_OPTIONS.AUTH_ID];
			if (typeof authId === 'string' && validateAlphanumericHyphenUnderscore(authId).result) {
				this._log.info(NodeTranslationService.getMessage(COMMAND_FLASHBACK.CHECK_PROGRESS));
				this._log.result(
					`suitecloud ${FLASHBACK_STATUS_COMMAND} --${FLASHBACK_STATUS_OPTIONS.AUTH_ID}=${authId} --${FLASHBACK_STATUS_OPTIONS.OPERATION_ID}=${result.data.operationId}`
				);
				if (this._interactive && validateAlphanumericHyphenUnderscore(result.data.accountId).result) {
					const command = extractNotInteractiveCommand(this._commandMetadata.name, this._commandMetadata, result);
					this._log.info(NodeTranslationService.getMessage(COMMAND_FLASHBACK.SUBMISSION_EXAMPLE, command));
				}
			}
		}
		return result;
	}
};
