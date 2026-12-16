/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const { isFlashbackTimestamp } = require('@oracle/suitecloud-sdk-core').commands;

const MAX_HOURS = 48;
const MINUTES_PER_HOUR = 60;
const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = MINUTES_PER_HOUR * MS_PER_MINUTE;

function isValidHoursAgo(value) {
	const text = String(value).trim();
	return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) && Number(text) > 0 && Number(text) <= MAX_HOURS;
}

function isValidMinutesAgo(value) {
	const text = String(value).trim();
	return /^\d+$/.test(text) && Number(text) >= 1 && Number(text) <= MAX_HOURS * MINUTES_PER_HOUR;
}

function isRecentTimestamp(timestamp, now) {
	if (!isFlashbackTimestamp(timestamp)) {
		return false;
	}
	const age = now - Date.parse(timestamp);
	return age >= 0 && age <= MAX_HOURS * MS_PER_HOUR;
}

function controllerTimestamp(milliseconds) {
	return new Date(milliseconds).toISOString().replace(/\.\d{3}Z$/, '+0000');
}

function relativeTimestamp(millisecondsAgo, now) {
	// Round toward the present so precision does not push a 48-hour request out of the window.
	const second = Math.floor(now / 1000) - Math.floor(millisecondsAgo / 1000);
	return controllerTimestamp(second * 1000);
}

module.exports = { MAX_HOURS, MS_PER_HOUR, MS_PER_MINUTE, isValidHoursAgo, isValidMinutesAgo, isRecentTimestamp, controllerTimestamp, relativeTimestamp };
