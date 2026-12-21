/*
 ** Copyright (c) 2026 Oracle and/or its affiliates.  All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/upl.
 */
'use strict';

jest.mock('../../../sdk-core/build/commands/object/ObjectCommandClient', () => ({
	...jest.requireActual('../../../sdk-core/build/commands/object/ObjectCommandClient'),
	sendFormRequest: jest.fn(),
}));
jest.mock('../../../sdk-core/build/commands/object/import/ReferencedFilesImporter', () => ({
	importReferencedFiles: jest.fn(),
}));

const { access, mkdtemp, readFile, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const AdmZip = require('adm-zip');
const { stringify } = require('yaml');
const { importReferencedFiles } = require('../../../sdk-core/build/commands/object/import/ReferencedFilesImporter');
const { sendFormRequest } = require('../../../sdk-core/build/commands/object/ObjectCommandClient');
const { executeImportObjects } = require('../../../sdk-core/build/commands/object/import/ImportObjectsExecutor');
const { executeListObjects } = require('../../../sdk-core/build/commands/object/list/ListObjectsExecutor');

describe('ImportObjectsExecutor manifest checks', () => {
	let projectFolder;
	let input;

	beforeEach(async () => {
		jest.clearAllMocks();
		importReferencedFiles.mockResolvedValue({ status: 'SUCCESS' });
		projectFolder = await mkdtemp(join(tmpdir(), 'suitecloud-import-manifest-'));
		input = {
			projectFolder,
			targetFolder: join(projectFolder, 'Objects'),
			scriptIds: ['customlist_example'],
			objectType: 'customlist',
			excludeFiles: false,
			hostName: 'mock.invalid',
			accessToken: 'mock-token',
		};
		const archive = new AdmZip();
		archive.addFile('status.xml', Buffer.from(
			'<Status><customObject id="customlist_example" type="customlist">' +
			'<result><code>SUCCESS</code></result></customObject></Status>'
		));
		archive.addFile('customlist_example.xml', Buffer.from('<customlist scriptid="customlist_example"/>'));
		sendFormRequest.mockResolvedValue({
			statusCode: 200,
			contentType: 'application/octet-stream',
			body: archive.toBuffer(),
		});
	});

	afterEach(async () => {
		await rm(projectFolder, { recursive: true, force: true });
	});

	it.each([
		['missing', [], 'Missing manifest control file'],
		['malformed', [['manifest.xml', '<manifest>']], 'Invalid manifest.xml'],
		['duplicate', [
			['manifest.xml', '<manifest projecttype="ACCOUNTCUSTOMIZATION"><frameworkversion>1.0</frameworkversion></manifest>'],
			['manifest.json', '{}'],
		], 'Multiple manifest control files'],
	])('rejects a %s manifest before requesting or writing objects', async (_name, files, errorMessage) => {
		await writeFile(join(projectFolder, 'deploy.xml'), '<deploy/>');
		await Promise.all(files.map(([filename, contents]) => writeFile(join(projectFolder, filename), contents)));
		const result = await executeImportObjects(input);
		expect(result.status).toBe('ERROR');
		expect(result.errorMessages[0]).toContain(errorMessage);
		expect(sendFormRequest).not.toHaveBeenCalled();
		await expect(access(input.targetFolder)).rejects.toMatchObject({ code: 'ENOENT' });
	});

	it.each([
		['xml', 'ACCOUNTCUSTOMIZATION'], ['xml', 'SUITEAPP'],
		['json', 'ACCOUNTCUSTOMIZATION'], ['json', 'SUITEAPP'],
		['yaml', 'ACCOUNTCUSTOMIZATION'], ['yaml', 'SUITEAPP'],
		['yml', 'ACCOUNTCUSTOMIZATION'], ['yml', 'SUITEAPP'],
	])('imports with manifest.%s for %s and only imports referenced files for ACP', async (format, projectType) => {
		const manifest = { manifest: { projecttype: projectType, frameworkversion: '2.0' } };
		await writeFile(join(projectFolder, `manifest.${format}`), format === 'xml'
			? `<manifest projecttype="${projectType}"><frameworkversion>1.0</frameworkversion></manifest>`
			: format === 'json' ? JSON.stringify(manifest) : stringify(manifest));
		await writeFile(join(projectFolder, format === 'xml' ? 'deploy.xml' : 'deploy.json'), '{');
		const result = await executeImportObjects(input);
		expect(result.status).toBe('SUCCESS');
		expect(result.data.successfulImports).toHaveLength(1);
		expect(sendFormRequest).toHaveBeenCalledTimes(1);
		expect(await readFile(join(input.targetFolder, 'customlist_example.xml'), 'utf8'))
			.toBe('<customlist scriptid="customlist_example"/>');
		if (projectType === 'ACCOUNTCUSTOMIZATION') {
			expect(importReferencedFiles).toHaveBeenCalledWith(expect.objectContaining({ targetFolder: input.targetFolder }), result.data.successfulImports);
		} else {
			expect(importReferencedFiles).not.toHaveBeenCalled();
		}
	});

	it('maps the object types sent in account searches', async () => {
		await executeListObjects({
			hostName: input.hostName,
			accessToken: input.accessToken,
			objectTypes: [' Agent ', 'knowledgebase', 'tool', 'toolset', 'custtoolset', 'agentskill'],
		});
		expect(sendFormRequest).toHaveBeenCalledWith(expect.objectContaining({
			params: expect.objectContaining({
				object_type: ['customagent', 'customagentknowledgebase', 'customagenttool', 'custtoolset', 'custtoolset', 'agentskill'],
			}),
		}));
	});

	it('excludes the unsupported discovery types from the pickers and unfiltered account results', async () => {
		const excludedTypes = [
			'reportdefinition', 'starterprompttheme', 'scheduledagenttrigger', 'tool', 'customagenttool',
			'knowledgebase', 'customagentknowledgebase',
			'skillbinding', 'promptaudience', 'promptcategory', 'promptindustry', 'financiallayout', 'workbookbuilderplugin',
		];
		const pickerTypes = require('../../src/metadata/ObjectTypesMetadata').map(({ value }) => value.type);
		expect(pickerTypes.filter((type) => excludedTypes.includes(type))).toEqual([]);
		expect(pickerTypes).toContain('toolset');
		expect(pickerTypes).toContain('knowledgesource');

		const records = [...excludedTypes, 'custtoolset', 'knowledgesource'].map((type) => `<customObject id="${type}_1" type="${type}"/>`);
		sendFormRequest.mockResolvedValueOnce({
			statusCode: 200,
			body: Buffer.from(`<ide><result><![CDATA[<customObjects>${records.join('')}</customObjects>]]></result></ide>`),
		});

		const result = await executeListObjects({ hostName: input.hostName, accessToken: input.accessToken });

		expect(result.status).toBe('SUCCESS');
		expect(result.data).toEqual([{ type: 'custtoolset', scriptId: 'custtoolset_1' }, { type: 'knowledgesource', scriptId: 'knowledgesource_1' }]);
	});


	it('maps the object type sent when importing by script ID', async () => {
		await writeFile(join(projectFolder, 'manifest.xml'), '<manifest projecttype="SUITEAPP"><frameworkversion>1.0</frameworkversion></manifest>');
		await writeFile(join(projectFolder, 'deploy.xml'), '<deploy/>');
		const result = await executeImportObjects({ ...input, objectType: 'agent', scriptIds: ['customagent_1'] });

		expect(result.status).toBe('SUCCESS');
		expect(sendFormRequest).toHaveBeenCalledWith(expect.objectContaining({
			params: expect.objectContaining({
				custom_objects: expect.stringContaining('id="customagent_1" type="customagent"'),
			}),
		}));
	});

	it('rejects missing deploy setup before requesting or writing objects', async () => {
		await writeFile(join(projectFolder, 'manifest.xml'), '<manifest projecttype="ACCOUNTCUSTOMIZATION"><frameworkversion>1.0</frameworkversion></manifest>');
		const result = await executeImportObjects(input);
		expect(result.status).toBe('ERROR');
		expect(result.errorMessages[0]).toContain('Missing deploy control file');
		expect(sendFormRequest).not.toHaveBeenCalled();
		await expect(access(input.targetFolder)).rejects.toMatchObject({ code: 'ENOENT' });
	});

	it('preserves skipping manifest reads when referenced files are excluded', async () => {
		const result = await executeImportObjects({ ...input, excludeFiles: true });
		expect(result.status).toBe('SUCCESS');
		expect(sendFormRequest).toHaveBeenCalledTimes(1);
		expect(importReferencedFiles).not.toHaveBeenCalled();
	});
});
