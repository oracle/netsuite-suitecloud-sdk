/*
 ** Copyright (c) 2026 Oracle and/or its affiliates.  All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/upl.
 */
'use strict';

jest.mock('node:fs/promises', () => ({
	...jest.requireActual('node:fs/promises'),
	readFile: jest.fn(),
}));
jest.mock('../../../sdk-core/build/commands/file/import/ImportFilesExecutor', () => ({
	executeImportFiles: jest.fn(),
}));
jest.mock('../../../sdk-core/build/commands/object/ObjectFiles', () => ({
	findObjectFileByScriptId: jest.fn(),
}));

const { readFile } = require('node:fs/promises');
const {
	executeImportFiles,
} = require('../../../sdk-core/build/commands/file/import/ImportFilesExecutor');
const {
	findObjectFileByScriptId,
} = require('../../../sdk-core/build/commands/object/ObjectFiles');
const {
	importReferencedFiles,
} = require('../../../sdk-core/build/commands/object/import/ReferencedFilesImporter');

describe('ReferencedFilesImporter', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		findObjectFileByScriptId.mockResolvedValue('/tmp/customscript.xml');
	});

	it.each([
		['eventsubscriber', '<scriptfilepath>[/SuiteScripts/event.js]</scriptfilepath>', ['/SuiteScripts/event.js']],
		['toolset', '<scriptfile>[/SuiteScripts/tool.js]</scriptfile><rpcschema>[/SuiteScripts/tool.json]</rpcschema>',
			['/SuiteScripts/tool.js', '/SuiteScripts/tool.json']],
	])('requests the referenced files for %s', async (type, fields, filePaths) => {
		readFile.mockResolvedValue('<' + type + '>' + fields + '</' + type + '>');
		executeImportFiles.mockResolvedValue({ status: 'SUCCESS', data: { results: [] } });
		const objectImport = {
			customObject: { id: 'example', type },
			referencedFileImportResult: { successfulImports: [], failedImports: [] },
		};

		await importReferencedFiles({ projectFolder: '/tmp/project' }, [objectImport]);

		expect(executeImportFiles).toHaveBeenCalledTimes(1);
		expect(executeImportFiles).toHaveBeenCalledWith(expect.objectContaining({ filePaths }));
	});

	it('records successful and failed referenced-file imports', async () => {
		readFile.mockResolvedValue(
			'<plugintype><scriptfile>[/SuiteScripts/imported.js]</scriptfile>' +
			'<documentationfile>[/SuiteScripts/plugin.pdf]</documentationfile>' +
			'<libraries><library><scriptFile>[/SuiteScripts/missing.js]</scriptFile></library></libraries></plugintype>'
		);
		executeImportFiles.mockResolvedValue({
			status: 'SUCCESS',
			data: {
				results: [
					{ path: '/SuiteScripts/imported.js', loaded: true, message: '' },
					{ path: '/SuiteScripts/missing.js', loaded: false, message: 'File was not found.' },
				],
			},
		});
		const objectImport = {
			customObject: { id: 'customscript_example', type: 'customscript' },
			referencedFileImportResult: { successfulImports: [], failedImports: [] },
		};

		const result = await importReferencedFiles(
			{
				hostName: 'system.netsuite.com',
				accessToken: 'token',
				projectFolder: '/tmp/project',
				targetFolder: '/tmp/project/Objects',
				scriptIds: ['customscript_example'],
				objectType: 'customscript',
				excludeFiles: false,
			},
			[objectImport]
		);

		expect(result).toEqual({ status: 'SUCCESS' });
		expect(executeImportFiles).toHaveBeenCalledWith(expect.objectContaining({
			filePaths: ['/SuiteScripts/imported.js', '/SuiteScripts/missing.js'],
		}));
		expect(objectImport.referencedFileImportResult).toEqual({
			successfulImports: [{ path: '/SuiteScripts/imported.js' }],
			failedImports: [{ path: '/SuiteScripts/missing.js', message: 'File was not found.' }],
		});
	});
});
