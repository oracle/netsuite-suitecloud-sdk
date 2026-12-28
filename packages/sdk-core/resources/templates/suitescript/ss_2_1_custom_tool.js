/**
 * @NApiVersion 2.1
 * @NScriptType CustomTool
 */
define([${modulesDefine}],
    ${modulesJsDoc}
    (${moduleParameters}) => {

        /**
         * Defines the custom tool method.
         * @param {Object} params
         * @param {string} params.text - Text to return
         */
        const echoText = (params) => {
            return { result: params.text };
        }

        return {echoText}

    });
