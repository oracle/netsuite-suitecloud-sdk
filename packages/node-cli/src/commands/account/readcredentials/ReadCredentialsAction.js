/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const BaseAction = require('../../base/BaseAction');
const { readEncryptedFileContent } = require('@oracle/suitecloud-sdk-core').services;
const { ActionResult } = require('../../../services/actionresult/ActionResult');
const { toErrorMessages } = require('../../../utils/ErrorMessageUtils');

module.exports = class ReadCredentialsAction extends BaseAction {
	async execute({ rotatePasskey } = {}) {
		try {
			const data = await readEncryptedFileContent({ rotatePasskey });
			return ActionResult.Builder.withData(data).build();
		} catch (error) {
			return ActionResult.Builder.withErrors(toErrorMessages(error)).build();
		}
	}
};
