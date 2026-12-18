/*
 ** Copyright (c) 2026 Oracle and/or its affiliates.  All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/upl.
 */

export function toAccountObjectType(type: string): string {
	const normalized = type.trim().toLowerCase();
	switch (normalized) {
		case 'agent': return 'customagent';
		case 'knowledgebase': return 'customagentknowledgebase';
		case 'tool': return 'customagenttool';
		case 'toolset': return 'custtoolset';
		default: return normalized;
	}
}
