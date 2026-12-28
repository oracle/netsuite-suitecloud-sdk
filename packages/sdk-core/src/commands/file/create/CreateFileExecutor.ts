/*
 ** Copyright (c) 2026 Oracle and/or its affiliates.  All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

import { lstat, mkdir, open, unlink } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

import {
	SDK_OPERATION_STATUS,
	type OperationResult,
} from '../../../api/OperationResult';
import { FILE_CREATE } from '../../../services/translation/TranslationKeys';
import { translationService } from '../../../services/translation/TranslationService';
import { generateSuiteScriptTemplate } from '../../../templates/SuiteScriptTemplateService';
import { readProjectManifest } from '../../../services/project/ProjectControlService';
import { FOLDERS, SDF_PROJECT_TYPES } from '../../../services/project/SuiteCloudProjectConstants';
import { ProjectManifest } from '../../../services/project/SuiteCloudControlFileTypes';
import { getSuiteScriptSchemaPath } from './CreateFileHandler';

/** Compatibility alias for existing command consumers. */
export const FILE_CREATE_STATUS = SDK_OPERATION_STATUS;

export type FileCreateResult = OperationResult<{
	createdFileAbsolutePath: string;
	schemaFileAbsolutePath?: string;
}>;

type ExecuteCreateFileInput = {
	projectFolder: string;
	path: string;
	type?: string;
	module?: string | string[];
};

export async function executeCreateFile(input: ExecuteCreateFileInput): Promise<FileCreateResult> {
	const createdPaths: string[] = [];
	try {
		const normalizedPath = normalizeSuiteScriptPath(input.path);
		const manifest = readProjectManifest(input.projectFolder);
		validateFileCabinetPath(normalizedPath, manifest);

		const fileCabinetRoot = resolve(input.projectFolder, FOLDERS.FILE_CABINET);
		const scriptPath = resolveFileCabinetPath(fileCabinetRoot, normalizedPath);
		const scriptExistsMessage = translationService.getMessage(FILE_CREATE.ERROR.FILE_ALREADY_EXISTS, dirname(scriptPath));
		await assertFileDoesNotExist(scriptPath, scriptExistsMessage);
		const { script, schema } = await generateSuiteScriptTemplate(input.type, input.module);

		let schemaPath: string | undefined;
		const files = [addFile(scriptPath, script, scriptExistsMessage)];
		if (schema !== undefined) {
			schemaPath = getSuiteScriptSchemaPath(scriptPath);
			const schemaExistsMessage = translationService.getMessage(FILE_CREATE.ERROR.SCHEMA_ALREADY_EXISTS, schemaPath);
			await assertFileDoesNotExist(schemaPath, schemaExistsMessage);
			files.push(addFile(schemaPath, schema, schemaExistsMessage));
		}

		await mkdir(dirname(scriptPath), { recursive: true });
		for (const file of files) {
			const handle = await open(file.path, 'wx').catch((error: NodeJS.ErrnoException) => {
				throw error.code === 'EEXIST' ? new Error(file.existsMessage) : error;
			});
			createdPaths.push(file.path);
			try {
				await handle.writeFile(file.content, 'utf8');
			} finally {
				await handle.close();
			}
		}

		return {
			status: FILE_CREATE_STATUS.SUCCESS,
			data: schemaPath
				? { createdFileAbsolutePath: scriptPath, schemaFileAbsolutePath: schemaPath }
				: { createdFileAbsolutePath: scriptPath },
		};
	} catch (error: unknown) {
		const errorMessages = Array.isArray(error) ? [...error] : [toErrorMessage(error)];
		for (const result of await Promise.allSettled(createdPaths.map((filePath) => unlink(filePath)))) {
			if (result.status === 'rejected' && result.reason?.code !== 'ENOENT') {
				errorMessages.push(toErrorMessage(result.reason));
			}
		}
		return { status: FILE_CREATE_STATUS.ERROR, errorMessages };
	}
}

function addFile(path: string, content: string, existsMessage: string) {
	return { path, content, existsMessage };
}

function normalizeSuiteScriptPath(filePath: string): string {
	const normalized = String(filePath || '').trim().replace(/^"|"$/g, '').replace(/\\/g, '/');
	return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

function validateFileCabinetPath(pathValue: string, manifest: ProjectManifest): void {
	if (pathValue.split('/').includes('..')) {
		throw pathOutsideFileCabinetError(pathValue);
	}

	const requiredFolder =
		manifest.projectType === SDF_PROJECT_TYPES.SUITEAPP
			? `/${FOLDERS.SUITE_APPS}/${manifest.getApplicationId() || ''}`
			: `/${FOLDERS.SUITE_SCRIPTS}`;
	const hasRequiredAppId = manifest.projectType !== SDF_PROJECT_TYPES.SUITEAPP || Boolean(manifest.getApplicationId());
	const isValidProjectPath = hasRequiredAppId && pathValue.startsWith(`${requiredFolder}/`);
	const isValidWebHostingPath = pathValue.startsWith(`/${FOLDERS.WEB_SITE_HOSTING_FILES}/`);

	if (pathValue.endsWith('/') || (!isValidProjectPath && !isValidWebHostingPath)) {
		throw invalidFileCabinetPathError(pathValue, requiredFolder);
	}
}

function invalidFileCabinetPathError(pathValue: string, requiredFolder: string): Error {
	return new Error(
		translationService.getMessage(
			FILE_CREATE.ERROR.INVALID_FILE_CABINET_PATH,
			pathValue,
			requiredFolder
		)
	);
}

function pathOutsideFileCabinetError(pathValue: string): Error {
	return new Error(
		translationService.getMessage(FILE_CREATE.ERROR.PATH_OUTSIDE_FILE_CABINET, pathValue)
	);
}

function resolveFileCabinetPath(fileCabinetRoot: string, pathValue: string): string {
	const resolvedPath = resolve(fileCabinetRoot, pathValue.replace(/^\/+/, ''));
	const relativePath = relative(fileCabinetRoot, resolvedPath);
	const escapesFileCabinet =
		relativePath === '' ||
		relativePath === '..' ||
		relativePath.startsWith(`..${sep}`) ||
		isAbsolute(relativePath);

	if (escapesFileCabinet) {
		throw pathOutsideFileCabinetError(pathValue);
	}
	return resolvedPath;
}

async function assertFileDoesNotExist(filePath: string, existsMessage: string): Promise<void> {
	try {
		await lstat(filePath);
	} catch (error: unknown) {
		if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
			return;
		}
		throw error;
	}
	throw new Error(existsMessage);
}

function toErrorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
