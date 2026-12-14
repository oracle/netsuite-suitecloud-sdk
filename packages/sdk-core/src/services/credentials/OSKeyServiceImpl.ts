/*
 ** Copyright (c) 2026 Oracle and/or its affiliates. All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
import { SecureStorageServiceImpl } from './SecureStorageServiceImpl';

/** Read-only counterpart of Java's OSKeyServiceImpl. */
export class OSKeyServiceImpl {
	constructor(private readonly secureStorageService = new SecureStorageServiceImpl()) {}

	isAvailable(): Promise<boolean> {
		return this.secureStorageService.isAvailable();
	}

	getDecryptCredentialsBootstrapMaterial(): Promise<string | null> {
		return this.secureStorageService.getCredentialsPasskey();
	}
}
