/*
 ** Copyright (c) 2026 Oracle and/or its affiliates.  All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const fs = require('node:fs/promises');
const { mkdir, mkdtemp, readFile, readdir, rm, writeFile } = fs;
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { stringify } = require('yaml');
const {
	executeCreateFile,
	FILE_CREATE_STATUS,
	getCreateFileSchemaPath,
} = require('@oracle/suitecloud-sdk-core').commands;

const SCRIPT_TYPES = [
	['BundleInstallationScript', 'const beforeInstall'],
	['ClientScript', 'function pageInit'],
	['CustomModule', 'const foo'],
	['plugintypeimpl', '@NScriptType plugintypeimpl'],
	['customRecordAction', 'const executeAction'],
	['EventSubscriber', 'const handle = async (options)'],
	['MapReduceScript', 'const summarize'],
	['MassUpdateScript', 'const each'],
	['Portlet', 'const render'],
	['Restlet', 'const get'],
	['ScheduledScript', 'const execute'],
	['SDFInstallationScript', 'const run'],
	['Suitelet', 'const onRequest'],
	['UserEventScript', 'const beforeLoad'],
	['WorkflowActionScript', 'const onAction'],
];

describe('CreateFileExecutor', () => {
	let projectFolder;

	beforeEach(async () => {
		projectFolder = await mkdtemp(join(tmpdir(), 'suitecloud-createfile-'));
		await writeFile(
			join(projectFolder, 'manifest.xml'),
			'<manifest projecttype="SUITEAPP"><publisherid>com.netsuite</publisherid><projectid>311</projectid><frameworkversion>1.0</frameworkversion></manifest>',
			'utf8'
		);
		await writeFile(join(projectFolder, 'deploy.xml'), '<deploy/>', 'utf8');
	});

	afterEach(async () => {
		await rm(projectFolder, { recursive: true, force: true });
	});

	it.each(SCRIPT_TYPES)('should create the Java-equivalent %s template', async (type, expectedEntryPoint) => {
		const result = await executeCreateFile({
			projectFolder,
			path: `/SuiteApps/com.netsuite.311/${type}.js`,
			type,
		});

		expect(result.status).toBe(FILE_CREATE_STATUS.SUCCESS);
		const content = await readFile(result.data.createdFileAbsolutePath, 'utf8');
		expect(content).toContain(expectedEntryPoint);
		expect(await readdir(join(projectFolder, 'FileCabinet', 'SuiteApps', 'com.netsuite.311'))).toEqual([`${type}.js`]);
	});

	it('should use the custom module template when no type is provided', async () => {
		const result = await executeCreateFile({
			projectFolder,
			path: '/SuiteApps/com.netsuite.311/default.js',
		});

		expect(result.status).toBe(FILE_CREATE_STATUS.SUCCESS);
		const content = await readFile(result.data.createdFileAbsolutePath, 'utf8');
		expect(content).toContain('@NApiVersion 2.1');
		expect(content).toContain('const foo');
	});

	it.each([
		['xml', 'ACCOUNTCUSTOMIZATION', '/SuiteScripts/example.js'],
		['json', 'SUITEAPP', '/SuiteApps/com.example.app/example.js'],
		['json', 'ACCOUNTCUSTOMIZATION', '/SuiteScripts/example.js'],
		['yaml', 'SUITEAPP', '/SuiteApps/com.example.app/example.js'],
		['yml', 'ACCOUNTCUSTOMIZATION', '/SuiteScripts/example.js'],
	])('creates scripts using manifest.%s for %s', async (format, projectType, filePath) => {
		await rm(join(projectFolder, 'manifest.xml'));
		await rm(join(projectFolder, 'deploy.xml'));
		const manifest = { manifest: {
			projecttype: projectType, frameworkversion: '2.0', publisherid: 'com.example', projectid: 'app',
		} };
		await writeFile(join(projectFolder, `manifest.${format}`), format === 'xml'
			? '<manifest projecttype="ACCOUNTCUSTOMIZATION"><frameworkversion>1.0</frameworkversion></manifest>'
			: format === 'json' ? JSON.stringify(manifest) : stringify(manifest));
		// File creation reads identity without parsing deploy contents.
		await writeFile(join(projectFolder, format === 'xml' ? 'deploy.xml' : 'deploy.json'), '{');

		const result = await executeCreateFile({ projectFolder, path: filePath });

		expect(result.status).toBe(FILE_CREATE_STATUS.SUCCESS);
		expect(result.data.createdFileAbsolutePath).toBe(join(projectFolder, 'FileCabinet', filePath));
		expect(await readFile(result.data.createdFileAbsolutePath, 'utf8')).toContain('@NApiVersion 2.1');
	});

	it('should normalize modules and render their define, JSDoc, and function parameters', async () => {
		const result = await executeCreateFile({
			projectFolder,
			path: '/SuiteApps/com.netsuite.311/client.js',
			type: 'ClientScript',
			module: '"n/record" "N/search" "N/llm"',
		});

		expect(result.status).toBe(FILE_CREATE_STATUS.SUCCESS);
		const content = await readFile(result.data.createdFileAbsolutePath, 'utf8');
		expect(content).toContain("define(['N/record', 'N/search', 'N/llm']");
		expect(content).toContain('@param{record} record');
		expect(content).toContain('@param{search} search');
		expect(content).toContain('@param{llm} llm');
		expect(content).toContain('function(record, search, llm)');
	});

	it('should create an Event Subscriber with selected modules and an async handler', async () => {
		const result = await executeCreateFile({
			projectFolder,
			path: '/SuiteApps/com.netsuite.311/EventSubscriber.js',
			type: 'EventSubscriber',
			module: ['N/record', 'N/search'],
		});

		expect(result.status).toBe(FILE_CREATE_STATUS.SUCCESS);
		const content = await readFile(result.data.createdFileAbsolutePath, 'utf8');
		expect(content).toContain('@NApiVersion 2.1');
		expect(content).toContain('@NScriptType EventSubscriber');
		expect(content).toContain("define(['N/record', 'N/search']");
		expect(content).toContain('@param{record} record');
		expect(content).toContain('@param{search} search');
		expect(content).toContain('(record, search) =>');
		expect(content).toContain('const handle = async (options)');
		expect(content).toContain('return {handle}');
	});

	it.each(['custom.echo', 'custom.echo.js'])('resolves a Custom Tool schema for the prompt name %s', (filename) => {
		const folder = join(projectFolder, 'FileCabinet', 'SuiteApps', 'com.netsuite.311');
		const requestedPath = join(folder, filename);
		expect(getCreateFileSchemaPath(requestedPath, 'CustomTool')).toBe(join(folder, 'custom.echo_schema.json'));
		expect(getCreateFileSchemaPath(requestedPath, 'EventSubscriber')).toBeUndefined();
	});

	it('creates exactly the Custom Tool script and its matching schema', async () => {
		const result = await executeCreateFile({
			projectFolder,
			path: '/SuiteApps/com.netsuite.311/tools/custom.echo.js',
			type: 'customtool',
			module: ['N/record', 'N/search'],
		});

		const folder = join(projectFolder, 'FileCabinet', 'SuiteApps', 'com.netsuite.311', 'tools');
		expect(result.status).toBe(FILE_CREATE_STATUS.SUCCESS);
		expect(result.data).toEqual({
			createdFileAbsolutePath: join(folder, 'custom.echo.js'),
			schemaFileAbsolutePath: join(folder, 'custom.echo_schema.json'),
		});
		expect((await readdir(folder)).sort()).toEqual(['custom.echo.js', 'custom.echo_schema.json']);

		const script = await readFile(result.data.createdFileAbsolutePath, 'utf8');
		expect(script).toContain('@NApiVersion 2.1');
		expect(script).toContain('@NScriptType CustomTool');
		expect(script).toContain("define(['N/record', 'N/search']");
		expect(script).toContain('@param{record} record');
		expect(script).toContain('@param{search} search');
		expect(script).toContain('(record, search) =>');
		expect(script).toContain('return { result: params.text };');
		expect(script).toContain('return {echoText}');
		const schema = JSON.parse(await readFile(result.data.schemaFileAbsolutePath, 'utf8'));
		expect(schema).toEqual({
			tools: [{
				name: 'echoText',
				description: 'Return the supplied text.',
				inputSchema: {
					type: 'object',
					properties: { text: { type: 'string' } },
					required: ['text'],
				},
			}],
		});
	});

	it.each(['echo.js', 'echo_schema.json'])('preserves %s and leaves no new files on a collision', async (existingName) => {
		const folder = join(projectFolder, 'FileCabinet', 'SuiteApps', 'com.netsuite.311');
		await mkdir(folder, { recursive: true });
		const existingPath = join(folder, existingName);
		await writeFile(existingPath, 'existing content', 'utf8');

		const open = jest.spyOn(fs, 'open');
		try {
			const result = await executeCreateFile({
				projectFolder,
				path: '/SuiteApps/com.netsuite.311/echo.js',
				type: 'CustomTool',
			});

			expect(result.status).toBe(FILE_CREATE_STATUS.ERROR);
			expect(result.errorMessages[0]).toContain('already exists');
			expect(open).not.toHaveBeenCalled();
		} finally {
			open.mockRestore();
		}
		expect(await readdir(folder)).toEqual([existingName]);
		expect(await readFile(existingPath, 'utf8')).toBe('existing content');
	});

	it.each(['open', 'write'])('removes the Custom Tool script when the schema %s fails', async (failure) => {
		const folder = join(projectFolder, 'FileCabinet', 'SuiteApps', 'com.netsuite.311');
		const scriptPath = join(folder, 'echo.js');
		const schemaPath = join(folder, 'echo_schema.json');
		const realOpen = fs.open;
		const open = jest.spyOn(fs, 'open').mockImplementation(async (filePath, ...args) => {
			if (filePath !== schemaPath) {
				return realOpen(filePath, ...args);
			}
			expect(await readFile(scriptPath, 'utf8')).toContain('@NScriptType CustomTool');
			const error = new Error('Simulated schema failure');
			if (failure === 'open') {
				throw error;
			}
			const handle = await realOpen(filePath, ...args);
			jest.spyOn(handle, 'writeFile').mockRejectedValue(error);
			return handle;
		});

		try {
			const result = await executeCreateFile({
				projectFolder,
				path: '/SuiteApps/com.netsuite.311/echo.js',
				type: 'CustomTool',
			});

			expect(result.status).toBe(FILE_CREATE_STATUS.ERROR);
			expect(result.errorMessages).toEqual(['Simulated schema failure']);
			expect(await readdir(folder)).toEqual([]);
		} finally {
			open.mockRestore();
		}
	});

	it('reports an existing script before validating the template type', async () => {
		const folder = join(projectFolder, 'FileCabinet', 'SuiteApps', 'com.netsuite.311');
		await mkdir(folder, { recursive: true });
		await writeFile(join(folder, 'echo.js'), 'existing content', 'utf8');

		const result = await executeCreateFile({
			projectFolder,
			path: '/SuiteApps/com.netsuite.311/echo.js',
			type: 'InvalidScriptType',
		});

		expect(result.status).toBe(FILE_CREATE_STATUS.ERROR);
		expect(result.errorMessages[0]).toContain('already exists');
	});

	it('should reject unsupported script types', async () => {
		const result = await executeCreateFile({
			projectFolder,
			path: '/SuiteApps/com.netsuite.311/invalid.js',
			type: 'InvalidScriptType',
		});

		expect(result.status).toBe(FILE_CREATE_STATUS.ERROR);
		expect(result.errorMessages[0]).toContain('not a valid SuiteScript type');
	});

	it('should reject unsupported SuiteScript modules', async () => {
		const result = await executeCreateFile({
			projectFolder,
			path: '/SuiteApps/com.netsuite.311/invalid-module.js',
			type: 'Suitelet',
			module: '"N/record" "N/not-a-module"',
		});

		expect(result.status).toBe(FILE_CREATE_STATUS.ERROR);
		expect(result.errorMessages[0]).toContain('Invalid SuiteScript module specified: "N/not-a-module"');
	});

	it('should fail when SuiteApp path does not start with app id', async () => {
		const result = await executeCreateFile({
			projectFolder,
			path: '/SuiteApps/other.app/hello.js',
			type: 'ClientScript',
		});

		expect(result.status).toBe(FILE_CREATE_STATUS.ERROR);
		expect(result.errorMessages[0]).toBe(
			'The file cabinet path "/SuiteApps/other.app/hello.js" is invalid. It must refer to a file in a ' +
				'"/SuiteApps/com.netsuite.311" folder or in any "/Web Site Hosting Files" subfolder. ' +
				'For example, "/SuiteApps/com.netsuite.311/file.js".'
		);
	});

	it('should reject paths that escape the FileCabinet folder', async () => {
		const result = await executeCreateFile({
			projectFolder,
			path: '/SuiteApps/com.netsuite.311/../../../escaped.js',
			type: 'ClientScript',
		});

		expect(result.status).toBe(FILE_CREATE_STATUS.ERROR);
		expect(result.errorMessages[0]).toContain("Path must remain inside the project's FileCabinet folder");
	});
});
