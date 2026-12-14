/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { homedir } from 'node:os';
import { join } from 'node:path';
import { CREDENTIALS_FILES } from './SuiteCloudAuthTypes';

/** Resolves the Java SDK filenames without creating directories or files. */
export function getBrowserBasedCredentialsFilePath(userHome = homedir()): string {
	return join(userHome, CREDENTIALS_FILES.DIRECTORY, CREDENTIALS_FILES.BROWSER_BASED_P12_FILE);
}

export function getCiCredentialsFilePath(userHome = homedir()): string {
	return join(userHome, CREDENTIALS_FILES.DIRECTORY, CREDENTIALS_FILES.CI_P12_FILE);
}
