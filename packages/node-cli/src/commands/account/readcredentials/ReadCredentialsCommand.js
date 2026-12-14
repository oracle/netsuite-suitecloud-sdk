/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const Command = require('../../Command');
const ReadCredentialsAction = require('./ReadCredentialsAction');
const ReadCredentialsOutputHandler = require('./ReadCredentialsOutputHandler');

module.exports = {
	create(options) {
		return Command.Builder.withOptions(options)
			.neverInteractive()
			.withAction(ReadCredentialsAction)
			.withOutput(ReadCredentialsOutputHandler)
			.build();
	},
};
