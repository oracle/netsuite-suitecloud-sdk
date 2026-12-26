define(['./Period', './QueryInstance', './ResultSet', './PagedData', './RelativeDate'], function (Period, Query, ResultSet, PagedData, RelativeDate) {
    /**
     * SuiteScript new-generation query common module
     * Load the N/query module to create and run queries using the SuiteAnalytics Workbook query engine.
     *
     * @module N/query
     * @suiteScriptVersion 2.x
     */
    var query = function() {};

    /**
     * Creates a query.Query object.
     * @governance none
     * @param {Object} options The options object.
     * @param {string} options.type The query type that you want to use for the initial query definition.
     * @param {Array<Object>} [options.columns] Array of objects to be used as query columns (createColumn method will be called on all of them).
     * @param {Array<Object>} [options.sort] Array of objects representing sort options (createColumn and createSort methods will be called on all of them).
     * @param {Object} [options.condition] Condition of query (createCondition method will be called on supplied object).
     * @return {Query}
     * @throws {SuiteScriptError} MISSING_REQD_ARGUMENT If options or type are undefined.
     * @throws {SuiteScriptError} WRONG_PARAMETER_TYPE If options isn't object or id isn't string.
     * @throws {SuiteScriptError} INVALID_RCRD_TYPE The specified query type is invalid.
     *
     * @since 2018.1
     */
    query.prototype.create = function (options) { };

    /**
     * Runs suiteQL query, parameter can be string, suiteQL object or object containing properties query and (optionally) params
     * @governance 10 units
     * @param {Object} options
     * @param {String} options.query String representation of SuiteQL query
     * @param {Array<string|number|boolean>=} options.params
     * @return {ResultSet}
     * @throws {SuiteScriptError} MISSING_REQD_ARGUMENT if options or query are undefined
     * @throws {SuiteScriptError} SSS_INVALID_TYPE_ARG if there's parameter of different type than string/number/boolean in params array
     *
     * @since 2018.2
     */
    query.prototype.runSuiteQL = function (options) { };
    query.prototype.runSuiteQL.promise = function (options) { };

    /**
     * Execute the suiteQL query and return paged results.
     * @governance 10 units
     * @param {Object} options
     * @param {String} options.query String representation of SuiteQL query
     * @param {Array<string|number|boolean>=} options.params
     * @return {PagedData}
     * @throws {SuiteScriptError} MISSING_REQD_ARGUMENT if options or query are undefined
     * @throws {SuiteScriptError} SSS_INVALID_TYPE_ARG if there's parameter of different type than string/number/boolean in params array
     *
     * @since 2020.1
     */
    query.prototype.runSuiteQLPaged = function (options) { };
    query.prototype.runSuiteQLPaged.promise = function (options) { };

    /**
     * Loads an existing query as a query.Query object.
     * @governance 5 units
     * @param {Object} options The options object.
     * @param {string} options.id The script ID of the query to load.
     * @return {Query}
     * @throws {SuiteScriptError} MISSING_REQD_ARGUMENT If options or id are undefined.
     * @throws {SuiteScriptError} WRONG_PARAMETER_TYPE If options isn't object or id isn't string.
     * @throws {SuiteScriptError} A query with the specified ID cannot be loaded because the query does not exist or you do not have permission to load it.
     *
     * @since 2018.1
     */
    query.prototype.load = function (options) { };
    query.prototype.load.promise = function (options) { };

    /**
     * Lists table views for specified workbook
     * @governance 5 units
     * @param {string} workbookId Script id of a workbook
     * @return {Array<TableViewHeader>} Array of table views present in workbook with given script id
     * @throws {SuiteScriptError} MISSING_REQD_ARGUMENT If workbookId parameter is missing
     * @throws {SuiteScriptError} WRONG_PARAMETER_TYPE If workbookId parameter isn't string
     *
     * @since 2020.1
     */
    query.prototype.listTables = function (options) { };
    query.prototype.listTables.promise = function (options) { };

    /**
     * Deletes query by id
     * @governance 5 units
     * @param {Object} options
     * @param {string} options.id Id of query to be delete
     * @return {void}
     * @throws {SuiteScriptError} MISSING_REQD_ARGUMENT If options or id are undefined.
     * @throws {SuiteScriptError} WRONG_PARAMETER_TYPE If options isn't object or id isn't string.
     * @throws {SuiteScriptError} UNABLE_TO_DELETE_QUERY A query with the specified ID cannot be deleted because the query does not exist or you do not have permission to delete it.
     *
     * @since 2018.2
     */
    query.prototype['delete'] = function (options) { };
    query.prototype['delete'].promise = function (options) { };

    /**
     * Creates a query.RelativeDate object that represents a date relative to the current date.
     * @governance none
     * @param {Object} options
     * @param {string} options.dateId The ID of the relative date to create.
     * @param {number} options.value The value to use to create the relative date.
     * @return {RelativeDate}
     * @throws {SuiteScriptError} MISSING_REQD_ARGUMENT If options or id are undefined.
     * @throws {SuiteScriptError} WRONG_PARAMETER_TYPE If options isn't object or id isn't string.
     *
     * @since 2019.2
     */
    query.prototype.createRelativeDate = function (options) { };

    /**
     * Creates a query.Period object, which can be used as a filter value
     * @governance none
     * @param {Object} options
     * @param {string} options.code code of the period
     * @param {string} [options.type] type of the period
     * @param {string} [options.adjustment] adjustment of the period
     * @return {Period}
     * @throws {SuiteScriptError} MISSING_REQD_ARGUMENT If options or code are undefined.
     * @throws {SuiteScriptError} WRONG_PARAMETER_TYPE If any of the parameters is not string
     * @throws {SuiteScriptError} INVALID_PERIOD_TYPE If type is a value outside of PeriodType enum
     * @throws {SuiteScriptError} INVALID_PERIOD_ADJUSTMENT If adjustment is a value outside of PeriodAdjustment enum
     * @throws {SuiteScriptError} INVALID_PERIOD_CODE If code is a value outside of PediodCode enum
     *
     * @since 2020.1
     */
    query.prototype.createPeriod = function (options) { };

    /**
     * Holds the string values for operators supported with the N/query Module. This enum is used to pass the operator argument to Query.createCondition(options) and Component.createCondition(options).
     * @enum {string}
     * @readonly
     */
    function queryOperator() {
        this.AFTER = 'AFTER';
        this.AFTER_NOT = 'AFTER_NOT';
        this.ANY_OF = 'ANY_OF';
        this.ANY_OF_NOT = 'ANY_OF_NOT';
        this.BEFORE = 'BEFORE';
        this.BEFORE_NOT = 'BEFORE_NOT';
        this.BETWEEN = 'BETWEEN';
        this.BETWEEN_NOT = 'BETWEEN_NOT';
        this.CONTAIN = 'CONTAIN';
        this.CONTAIN_NOT = 'CONTAIN_NOT';
        this.EMPTY = 'EMPTY';
        this.EMPTY_NOT = 'EMPTY_NOT';
        this.ENDWITH = 'ENDWITH';
        this.ENDWITH_NOT = 'ENDWITH_NOT';
        this.EQUAL = 'EQUAL';
        this.EQUAL_NOT = 'EQUAL_NOT';
        this.EXCLUDE_ALL = 'MN_EXCLUDE';
        this.EXCLUDE_ANY = 'MN_EXCLUDE_ALL';
        this.EXCLUDE_EXACTLY = 'MN_EXCLUDE_EXACTLY';
        this.GREATER = 'GREATER';
        this.GREATER_NOT = 'GREATER_NOT';
        this.GREATER_OR_EQUAL = 'GREATER_OR_EQUAL';
        this.GREATER_OR_EQUAL_NOT = 'GREATER_OR_EQUAL_NOT';
        this.INCLUDE_ALL = 'MN_INCLUDE_ALL';
        this.INCLUDE_ANY = 'MN_INCLUDE';
        this.INCLUDE_EXACTLY = 'MN_INCLUDE_EXACTLY';
        this.IS = 'IS';
        this.IS_NOT = 'IS_NOT';
        this.LESS = 'LESS';
        this.LESS_NOT = 'LESS_NOT';
        this.LESS_OR_EQUAL = 'LESS_OR_EQUAL';
        this.LESS_OR_EQUAL_NOT = 'LESS_OR_EQUAL_NOT';
        this.ON = 'ON';
        this.ON_NOT = 'ON_NOT';
        this.ON_OR_AFTER = 'ON_OR_AFTER';
        this.ON_OR_AFTER_NOT = 'ON_OR_AFTER_NOT';
        this.ON_OR_BEFORE = 'ON_OR_BEFORE';
        this.ON_OR_BEFORE_NOT = 'ON_OR_BEFORE_NOT';
        this.START_WITH = 'START_WITH';
        this.START_WITH_NOT = 'START_WITH_NOT';
        this.WITHIN = 'WITHIN';
        this.WITHIN_NOT = 'WITHIN_NOT';
    }

    query.prototype.Operator = new queryOperator();

    /**
     * Holds the string values for aggregate functions supported with the N/query Module. An aggregate function performs a calculation on the column or condition values and returns a single value.
     * @enum {string}
     * @readonly
     */
    function queryAggregate() {
        this.AVERAGE = 'AVERAGE';
        this.AVERAGE_DISTINCT = 'AVERAGE_DISTINCT';
        this.COUNT = 'COUNT';
        this.COUNT_DISTINCT = 'COUNT_DISTINCT';
        this.MEDIAN = 'MEDIAN';
        this.MAXIMUM = 'MAXIMUM';
        this.MAXIMUM_DISTINCT = 'MAXIMUM_DISTINCT';
        this.MINIMUM = 'MINIMUM';
        this.MINIMUM_DISTINCT = 'MINIMUM_DISTINCT';
        this.SUM = 'SUM';
        this.SUM_DISTINCT = 'SUM_DISTINCT';
    }

    query.prototype.Aggregate = new queryAggregate();

    /**
     * Holds the string values for the formula return types supported with the N/query Module.
     * @enum {string}
     * @readonly
     */
    function queryReturnType() {
        this.BOOLEAN = 'BOOLEAN';
        this.DATE = 'DATE';
        this.DATETIME = 'DATETIME';
        this.FLOAT = 'FLOAT';
        this.INTEGER = 'INTEGER';
        this.STRING = 'STRING';
        this.DURATION = 'DURATION';
        this.CURRENCY = 'CURRENCY';
        this.KEY = 'KEY';
        this.RELATIONSHIP = 'RELATIONSHIP';
        this.ANY = 'ANY';
        this.CLOBTEXT = 'CLOBTEXT';
        this.PERCENT = 'PERCENT';
        this.UNKNOWN = 'UNKNOWN';
    }

    query.prototype.ReturnType = new queryReturnType();

    /**
     * Holds query.RelativeDate object values for supported date ranges in relative dates.
     * @enum {string}
     * @readonly
     */
    query.prototype.RelativeDateRange = function () { };

    /**
     * Holds the string values for supported date codes in relative dates.
     * @enum {string}
     * @readonly
     */
    function queryDateId() {
        this.SECONDS_AGO = 'sago';
        this.MINUTES_AGO = 'nago';
        this.HOURS_AGO = 'hago';
        this.DAYS_AGO = 'dago';
        this.WEEKS_AGO = 'wago';
        this.MONTHS_AGO = 'mago';
        this.QUARTERS_AGO = 'qago';
        this.YEARS_AGO = 'yago';
        this.SECONDS_FROM_NOW = 'sfn';
        this.MINUTES_FROM_NOW = 'nfn';
        this.HOURS_FROM_NOW = 'hfn';
        this.DAYS_FROM_NOW = 'dfn';
        this.WEEKS_FROM_NOW = 'wfn';
        this.MONTHS_FROM_NOW = 'mfn';
        this.QUARTERS_FROM_NOW = 'qfn';
        this.YEARS_FROM_NOW = 'yfn';
    }

    query.prototype.DateId = new queryDateId();

    /**
     * Holds the string values for the field context to use when creating a column using Query.createColumn(options) or Component.createColumn(options).
     * @enum {string}
     * @readonly
     */
    function queryFieldContext() {
        this.RAW = 'RAW';
        this.DISPLAY = 'DISPLAY';
        this.HIERARCHY = 'HIERARCHY';
        this.HIERARCHY_IDENTIFIER = 'HIERARCHY_IDENTIFIER';
        this.SIGN_CONSOLIDATED = 'SIGN_CONSOLIDATED';
        this.CURRENCY_CONSOLIDATED = 'CURRENCY_CONSOLIDATED';
        this.CONVERTED = 'CONVERTED';
    }

    query.prototype.FieldContext = new queryFieldContext();

    /**
     * Holds the string values for possible period types (START, END)
     * @enum {string}
     * @readonly
     */
    function queryPeriodType() {
        this.START = 'START';
        this.END = 'END';
    }

    query.prototype.PeriodType = new queryPeriodType();

    /**
     * Holds the string values for possible period adjustments (NOT_LAST, ALL)
     * @enum {string}
     * @readonly
     */
    function queryPeriodAdjustment() {
        this.NOT_LAST = 'NOT_LAST';
        this.ALL = 'ALL';
    }

    query.prototype.PeriodAdjustment = new queryPeriodAdjustment();

    /**
     * Holds the string values for possible period codes
     * @enum {string}
     * @readonly
     */
    function queryPeriodCode() {
        this.FIRST_FISCAL_QUARTER_LAST_FY = 'Q1LFY';
        this.FIRST_FISCAL_QUARTER_THIS_FY = 'Q1TFY';
        this.FISCAL_QUARTER_BEFORE_LAST = 'QBL';
        this.FISCAL_YEAR_BEFORE_LAST = 'FYBL';
        this.FOURTH_FISCAL_QUARTER_LAST_FY = 'Q4LFY';
        this.FOURTH_FISCAL_QUARTER_THIS_FY = 'Q4TFY';
        this.LAST_FISCAL_QUARTER = 'LQ';
        this.LAST_FISCAL_QUARTER_ONE_FISCAL_YEAR_AGO = 'LQOLFY';
        this.LAST_FISCAL_QUARTER_TO_PERIOD = 'LFQTP';
        this.LAST_FISCAL_YEAR = 'LFY';
        this.LAST_FISCAL_YEAR_TO_PERIOD = 'LFYTP';
        this.LAST_PERIOD = 'LP';
        this.LAST_PERIOD_ONE_FISCAL_QUARTER_AGO = 'LPOLQ';
        this.LAST_PERIOD_ONE_FISCAL_YEAR_AGO = 'LPOLFY';
        this.LAST_ROLLING_18_PERIODS = 'LR18FP';
        this.LAST_ROLLING_6_FISCAL_QUARTERS = 'LR6FQ';
        this.PERIOD_BEFORE_LAST = 'PBL';
        this.SAME_FISCAL_QUARTER_LAST_FY = 'TQOLFY';
        this.SAME_FISCAL_QUARTER_LAST_FY_TO_PERIOD = 'TFQOLFYTP';
        this.SAME_PERIOD_LAST_FY = 'TPOLFY';
        this.SAME_PERIOD_LAST_FISCAL_QUARTER = 'TPOLQ';
        this.SECOND_FISCAL_QUARTER_LAST_FY = 'Q2LFY';
        this.SECOND_FISCAL_QUARTER_THIS_FY = 'Q2TFY';
        this.THIRD_FISCAL_QUARTER_LAST_FY = 'Q3LFY';
        this.THIRD_FISCAL_QUARTER_THIS_FY = 'Q3TFY';
        this.THIS_FISCAL_QUARTER = 'TQ';
        this.THIS_FISCAL_QUARTER_TO_PERIOD = 'TFQTP';
        this.THIS_FISCAL_YEAR = 'TFY';
        this.THIS_FISCAL_YEAR_TO_PERIOD = 'TFYTP';
        this.THIS_PERIOD = 'TP';
    }

    query.prototype.PeriodCode = new queryPeriodCode();

    /**
     * Holds the string values for sort locales supported with the N/query Module. This enum is used to pass the locale argument to Query.createSort(options) and Component.createSort(options).
     * @enum {string}
     * @readonly
     */
    function querySortLocale() {
        this.ARABIC = 'ARABIC';
        this.ARABIC_ABJ_MATCH = 'ARABIC_ABJ_MATCH';
        this.ARABIC_ABJ_MATCH_CI = 'ARABIC_ABJ_MATCH_CI';
        this.ARABIC_ABJ_SORT = 'ARABIC_ABJ_SORT';
        this.ARABIC_ABJ_SORT_CI = 'ARABIC_ABJ_SORT_CI';
        this.ARABIC_CI = 'ARABIC_CI';
        this.ARABIC_MATCH = 'ARABIC_MATCH';
        this.ARABIC_MATCH_CI = 'ARABIC_MATCH_CI';
        this.ASCII7 = 'ASCII7';
        this.ASCII7_CI = 'ASCII7_CI';
        this.AZERBAIJANI = 'AZERBAIJANI';
        this.AZERBAIJANI_CI = 'AZERBAIJANI_CI';
        this.BENGALI = 'BENGALI';
        this.BENGALI_CI = 'BENGALI_CI';
        this.BIG5 = 'BIG5';
        this.BIG5_CI = 'BIG5_CI';
        this.BINARY = 'BINARY';
        this.BINARY_CI = 'BINARY_CI';
        this.BULGARIAN = 'BULGARIAN';
        this.BULGARIAN_CI = 'BULGARIAN_CI';
        this.CANADIAN_M = 'CANADIAN_M';
        this.CATALAN = 'CATALAN';
        this.CATALAN_CI = 'CATALAN_CI';
        this.CROATIAN = 'CROATIAN';
        this.CROATIAN_CI = 'CROATIAN_CI';
        this.CS_CZ = 'CS_CZ';
        this.CZECH = 'CZECH';
        this.CZECH_CI = 'CZECH_CI';
        this.CZECH_PUNCTUATION = 'CZECH_PUNCTUATION';
        this.CZECH_PUNCTUATION_CI = 'CZECH_PUNCTUATION_CI';
        this.DANISH = 'DANISH';
        this.DANISH_CI = 'DANISH_CI';
        this.DANISH_M = 'DANISH_M';
        this.DA_DK = 'DA_DK';
        this.DE_DE = 'DE_DE';
        this.DUTCH = 'DUTCH';
        this.DUTCH_CI = 'DUTCH_CI';
        this.EBCDIC = 'EBCDIC';
        this.EBCDIC_CI = 'EBCDIC_CI';
        this.EEC_EURO = 'EEC_EURO';
        this.EEC_EUROPA3 = 'EEC_EUROPA3';
        this.EEC_EUROPA3_CI = 'EEC_EUROPA3_CI';
        this.EEC_EURO_CI = 'EEC_EURO_CI';
        this.EN = 'EN';
        this.EN_AU = 'EN_AU';
        this.EN_CA = 'EN_CA';
        this.EN_GB = 'EN_GB';
        this.EN_US = 'EN_US';
        this.ESTONIAN = 'ESTONIAN';
        this.ESTONIAN_CI = 'ESTONIAN_CI';
        this.ES_AR = 'ES_AR';
        this.ES_ES = 'ES_ES';
        this.FINNISH = 'FINNISH';
        this.FINNISH_CI = 'FINNISH_CI';
        this.FI_FI = 'FI_FI';
        this.FRENCH = 'FRENCH';
        this.FRENCH_AI = 'FRENCH_AI';
        this.FRENCH_CI = 'FRENCH_CI';
        this.FRENCH_M = 'FRENCH_M';
        this.FR_CA = 'FR_CA';
        this.FR_FR = 'FR_FR';
        this.GBK = 'GBK';
        this.GBK_AI = 'GBK_AI';
        this.GBK_CI = 'GBK_CI';
        this.GENERIC_M = 'GENERIC_M';
        this.GERMAN = 'GERMAN';
        this.GERMAN_AI = 'GERMAN_AI';
        this.GERMAN_CI = 'GERMAN_CI';
        this.GERMAN_DIN = 'GERMAN_DIN';
        this.GERMAN_DIN_AI = 'GERMAN_DIN_AI';
        this.GERMAN_DIN_CI = 'GERMAN_DIN_CI';
        this.GREEK = 'GREEK';
        this.GREEK_AI = 'GREEK_AI';
        this.GREEK_CI = 'GREEK_CI';
        this.HEBREW = 'HEBREW';
        this.HEBREW_AI = 'HEBREW_AI';
        this.HEBREW_CI = 'HEBREW_CI';
        this.HE_IL = 'HE_IL';
        this.HKSCS = 'HKSCS';
        this.HKSCS_AI = 'HKSCS_AI';
        this.HKSCS_CI = 'HKSCS_CI';
        this.HUNGARIAN = 'HUNGARIAN';
        this.HUNGARIAN_AI = 'HUNGARIAN_AI';
        this.HUNGARIAN_CI = 'HUNGARIAN_CI';
        this.ICELANDIC = 'ICELANDIC';
        this.ICELANDIC_AI = 'ICELANDIC_AI';
        this.ICELANDIC_CI = 'ICELANDIC_CI';
        this.ID_ID = 'ID_ID';
        this.INDONESIAN = 'INDONESIAN';
        this.INDONESIAN_AI = 'INDONESIAN_AI';
        this.INDONESIAN_CI = 'INDONESIAN_CI';
        this.ITALIAN = 'ITALIAN';
        this.ITALIAN_AI = 'ITALIAN_AI';
        this.ITALIAN_CI = 'ITALIAN_CI';
        this.IT_IT = 'IT_IT';
        this.JAPANESE_M = 'JAPANESE_M';
        this.JA_JP = 'JA_JP';
        this.KOREAN_M = 'KOREAN_M';
        this.KO_KR = 'KO_KR';
        this.LATIN = 'LATIN';
        this.LATIN_AI = 'LATIN_AI';
        this.LATIN_CI = 'LATIN_CI';
        this.LATVIAN = 'LATVIAN';
        this.LATVIAN_AI = 'LATVIAN_AI';
        this.LATVIAN_CI = 'LATVIAN_CI';
        this.LITHUANIAN = 'LITHUANIAN';
        this.LITHUANIAN_AI = 'LITHUANIAN_AI';
        this.LITHUANIAN_CI = 'LITHUANIAN_CI';
        this.MALAY = 'MALAY';
        this.MALAY_AI = 'MALAY_AI';
        this.MALAY_CI = 'MALAY_CI';
        this.NL_NL = 'NL_NL';
        this.NORWEGIAN = 'NORWEGIAN';
        this.NORWEGIAN_AI = 'NORWEGIAN_AI';
        this.NORWEGIAN_CI = 'NORWEGIAN_CI';
        this.NO_NO = 'NO_NO';
        this.POLISH = 'POLISH';
        this.POLISH_AI = 'POLISH_AI';
        this.POLISH_CI = 'POLISH_CI';
        this.PT_BR = 'PT_BR';
        this.PUNCTUATION = 'PUNCTUATION';
        this.PUNCTUATION_AI = 'PUNCTUATION_AI';
        this.PUNCTUATION_CI = 'PUNCTUATION_CI';
        this.ROMANIAN = 'ROMANIAN';
        this.ROMANIAN_AI = 'ROMANIAN_AI';
        this.ROMANIAN_CI = 'ROMANIAN_CI';
        this.RUSSIAN = 'RUSSIAN';
        this.RUSSIAN_AI = 'RUSSIAN_AI';
        this.RUSSIAN_CI = 'RUSSIAN_CI';
        this.RU_RU = 'RU_RU';
        this.SCHINESE_PINYIN_M = 'SCHINESE_PINYIN_M';
        this.SCHINESE_RADICAL_M = 'SCHINESE_RADICAL_M';
        this.SCHINESE_STROKE_M = 'SCHINESE_STROKE_M';
        this.SLOVAK = 'SLOVAK';
        this.SLOVAK_AI = 'SLOVAK_AI';
        this.SLOVAK_CI = 'SLOVAK_CI';
        this.SLOVENIAN = 'SLOVENIAN';
        this.SLOVENIAN_AI = 'SLOVENIAN_AI';
        this.SLOVENIAN_CI = 'SLOVENIAN_CI';
        this.SPANISH = 'SPANISH';
        this.SPANISH_AI = 'SPANISH_AI';
        this.SPANISH_CI = 'SPANISH_CI';
        this.SPANISH_M = 'SPANISH_M';
        this.SV_SE = 'SV_SE';
        this.SWEDISH = 'SWEDISH';
        this.SWEDISH_AI = 'SWEDISH_AI';
        this.SWEDISH_CI = 'SWEDISH_CI';
        this.SWISS = 'SWISS';
        this.SWISS_AI = 'SWISS_AI';
        this.SWISS_CI = 'SWISS_CI';
        this.TCHINESE_RADICAL_M = 'TCHINESE_RADICAL_M';
        this.TCHINESE_STROKE_M = 'TCHINESE_STROKE_M';
        this.THAI_M = 'THAI_M';
        this.TH_TH = 'TH_TH';
        this.TR_TR = 'TR_TR';
        this.TURKISH = 'TURKISH';
        this.TURKISH_AI = 'TURKISH_AI';
        this.TURKISH_CI = 'TURKISH_CI';
        this.UKRAINIAN = 'UKRAINIAN';
        this.UKRAINIAN_AI = 'UKRAINIAN_AI';
        this.UKRAINIAN_CI = 'UKRAINIAN_CI';
        this.UNICODE_BINARY = 'UNICODE_BINARY';
        this.UNICODE_BINARY_AI = 'UNICODE_BINARY_AI';
        this.UNICODE_BINARY_CI = 'UNICODE_BINARY_CI';
        this.VIETNAMESE = 'VIETNAMESE';
        this.VIETNAMESE_AI = 'VIETNAMESE_AI';
        this.VIETNAMESE_CI = 'VIETNAMESE_CI';
        this.VI_VN = 'VI_VN';
        this.WEST_EUROPEAN = 'WEST_EUROPEAN';
        this.WEST_EUROPEAN_AI = 'WEST_EUROPEAN_AI';
        this.WEST_EUROPEAN_CI = 'WEST_EUROPEAN_CI';
        this.ZH_CN = 'ZH_CN';
        this.ZH_TW = 'ZH_TW';
    }

    query.prototype.SortLocale = new querySortLocale();

    /**
     * Holds the string values for query types used in the query definition. This enum is used to pass the initial query type argument to query.create(options).
     * @enum {string}
     * @readonly
     */
    query.prototype.Type = function () { };

    /**
     * Holds the string values for possible metadata provider types
     * @enum {string}
     * @readonly
     */
    function queryMetadataProvider() {
        this.STATIC = 'STATIC';
        this.SUITE_QL = 'SUITE_QL';
    }

    query.prototype.MetadataProvider = new queryMetadataProvider();

    /**
     * @exports N/query
     * @namespace query
     */
    return new query();
});