/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Resolves the Java SDK filenames without creating directories or files. */
export class CredentialsFileProvider {
	constructor(private readonly userHome = homedir()) {}

	getCredentialsFileName(isBrowserBasedFile: boolean): string {
		return join(this.userHome, '.suitecloud-sdk',
			isBrowserBasedFile ? 'credentials_browser_based.p12' : 'credentials_ci.p12');
	}
}
