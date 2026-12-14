/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const BaseOutputHandler = require('../../base/BaseOutputHandler');

module.exports = class ReadCredentialsOutputHandler extends BaseOutputHandler {
	parse(actionResult) {
		// This diagnostic command deliberately prints the passkey and the complete decrypted payload.
		this._log.plain(JSON.stringify(actionResult.data, null, 2));
		return actionResult;
	}
};
