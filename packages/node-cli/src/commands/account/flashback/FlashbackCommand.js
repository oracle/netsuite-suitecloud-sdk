/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const Command = require('../../Command');
const FlashbackInputHandler = require('./FlashbackInputHandler');
const { FLASHBACK_STATUS_COMMAND } = require('@oracle/suitecloud-sdk-core').commands;
const FlashbackAction = require('./FlashbackAction');
const FlashbackStatusAction = require('./FlashbackStatusAction');
const FlashbackOutputHandler = require('./FlashbackOutputHandler');

module.exports = {
	create(options) {
		const builder = Command.Builder.withOptions(options).withOutput(FlashbackOutputHandler);
		return options.commandMetadata.name === FLASHBACK_STATUS_COMMAND
			? builder.withAction(FlashbackStatusAction).neverInteractive().build()
			: builder.withAction(FlashbackAction).withInput(FlashbackInputHandler).build();
	},
};
