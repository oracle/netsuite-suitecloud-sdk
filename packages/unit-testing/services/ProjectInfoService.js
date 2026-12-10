/*
 ** Copyright (c) 2024 Oracle and/or its affiliates.  All rights reserved.
 ** Licensed under the Universal Permissive License v 1.0 as shown at https://oss.oracle.com/licenses/upl.
 */
'use strict';

const { FILES, PROJECT_SUITEAPP } = require('../ApplicationConstants');
const FileUtils = require('../utils/FileUtils');
const UnitTestTranslationService = require('../services/UnitTestTranslationService');
const TranslationKeys = require('../services/TranslationKeys');
const TestFrameworkException = require('../TestFrameworkException');
const path = require('path');
const sax = require('sax');
const assert = require('assert');

const MANIFEST_TAG_REGEX = '[\\s\\n]*<manifest.*>[^]*</manifest>[\\s\\n]*$';

module.exports = class ProjectInfoService {
	constructor(projectFolder) {
		assert(projectFolder);
		this._projectFolder = projectFolder;
	}

	getApplicationId() {
		const manifestPath = path.join(this._projectFolder, FILES.MANIFEST_XML);

		if (!FileUtils.exists(manifestPath)) {
			const errorMessage =
				UnitTestTranslationService.getMessage(TranslationKeys.ERRORS.PROCESS_FAILED) +
				' ' +
				UnitTestTranslationService.getMessage(TranslationKeys.ERRORS.FILE_NOT_EXIST, manifestPath);
			throw new TestFrameworkException(-10, errorMessage);
		}

		const manifestString = FileUtils.readAsString(manifestPath);

		if (!manifestString.match(MANIFEST_TAG_REGEX)) {
			const errorMessage =
				UnitTestTranslationService.getMessage(TranslationKeys.ERRORS.PROCESS_FAILED) +
				' ' +
				UnitTestTranslationService.getMessage(TranslationKeys.ERRORS.XML_MANIFEST_TAG_MISSING);
			throw new TestFrameworkException(-10, errorMessage);
		}

		const ids = {};
		let projectType;
		let depth = 0;
		let idTag;
		const parser = sax.parser(true);
		parser.onopentag = ({ name, attributes }) => {
			if (depth === 0 && name === 'manifest') {
				projectType = attributes.projecttype;
			}
			if (depth === 1 && (name === 'publisherid' || name === 'projectid')) {
				idTag = name;
				(ids[idTag] ??= []).push('');
			}
			depth++;
		};
		parser.ontext = parser.oncdata = (text) => {
			if (depth === 2 && idTag) {
				const values = ids[idTag];
				values[values.length - 1] += text;
			}
		};
		parser.onclosetag = () => {
			depth--;
			if (depth === 1) {
				idTag = undefined;
			}
		};

		try {
			parser.write(manifestString).close();
		} catch (error) {
			const errorMessage =
				UnitTestTranslationService.getMessage(TranslationKeys.ERRORS.PROCESS_FAILED) +
				' ' +
				UnitTestTranslationService.getMessage(TranslationKeys.ERRORS.FILE, manifestPath);
			throw new TestFrameworkException(-10, errorMessage + ' ' + error);
		}

		if (projectType !== PROJECT_SUITEAPP) {
			throw new TestFrameworkException(-10, UnitTestTranslationService.getMessage(TranslationKeys.ERRORS.ONLY_SUITEAPP_HAVE_APP_ID));
		}

		return ids.publisherid + '.' + ids.projectid;
	}
};
