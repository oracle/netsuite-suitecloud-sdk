define(['./RecordInstance'], function(Record) {
  /**
   * SuiteScript record common module
   *
   * @module N/record
   * @suiteScriptVersion 2.x
   *
   */
  var record = function() {};
  /**
   * Create a new record object based on provided type
   *
   * @governance 10 units for transactions, 2 for custom records, 5 for all other records
   *
   * @param {Object} options
   * @param {string} options.type record type
   * @param {boolean} [options.isDynamic=false] record is dynamic
   * @param {Object} [options.defaultValues={}] record default values
   * @return {Record}
   *
   * @throws {SuiteScriptError} SSS_MISSING_REQD_ARGUMENT if options.type is missing
   *
   * @since 2015.2
   */
  record.prototype.create = function(options) {};
  record.prototype.create.promise = function(options) {};

  /**
   * Load an existing nlobjRecord from the database based on provided type, id
   *
   * @governance 10 units for transactions, 2 for custom records, 5 for all other records
   *
   * @param {Object} options
   * @param {string} options.type record type
   * @param {number|string} options.id record id
   * @param {boolean} [options.isDynamic=false] record is dynamic
   * @param {Object} [options.defaultValues={}] record default values
   * @return {Record}
   *
   * @throws {SuiteScriptError} SSS_MISSING_REQD_ARGUMENT if options.type or options.id is missing
   *
   * @since 2015.2
   */
  record.prototype.load = function(options) {
  };
  record.prototype.load.promise = function(options) {};

  /**
   * Copy a record object based on provided type, id
   *
   * @governance 10 units for transactions, 2 for custom records, 5 for all other records
   *
   * @param {Object} options
   * @param {string} options.type record type
   * @param {number|string} options.id record id
   * @param {boolean} [options.isDynamic=false] record is dynamic
   * @param {Object} [options.defaultValues={}] record default values
   * @return {Record}
   *
   * @throws {SuiteScriptError} SSS_MISSING_REQD_ARGUMENT if options.type or options.id is missing
   *
   * @since 2015.2
   */
  record.prototype.copy = function(options) {};
  record.prototype.copy.promise = function(options) {};

  /**
   * Transform a record into another type (i.e. salesOrder -> invoice -or- opportunity -> estimate)
   *
   * @governance 10 units for transactions, 2 for custom records, 5 for all other records
   *
   * @param {Object} options
   * @param {string} options.fromType record type to be transformed from
   * @param {number|string} options.fromId record id to be transformed from
   * @param {string} options.toType record type to be transformed to
   * @param {boolean} [options.isDynamic=false] record is dynamic
   * @param {Object} [options.defaultValues={}] transformed record's default values
   * @return {Record}
   *
   * @throws {SuiteScriptError} SSS_MISSING_REQD_ARGUMENT if options.type or options.id is missing
   *
   * @since 2015.2
   */
  record.prototype.transform = function(options) {};
  record.prototype.transform.promise = function(options) {};

  /**
   * Delete a record object based on provided type, id and return the id of deleted record
   *
   * @governance 20 units for transactions, 4 for custom records, 10 for all other records
   *
   * @param {Object} options
   * @param {string} options.type record type
   * @param {number|string} options.id record id
   * @return {number} recordId
   *
   * @throws {SuiteScriptError} SSS_MISSING_REQD_ARGUMENT if type or id is missing
   *
   * @since 2015.2
   */
  record.prototype["delete"] = function(options) {};
  record.prototype["delete"].promise = function(options) {};

  /**
   * commit record field updates to the system
   *
   * @governance 10 units for transactions, 2 for custom records, 5 for all other records
   * @restriction only supported for records and fields where DLE (Direct List Editing) is supported
   *
   * @param {Object} options
   * @param {string} options.type record type
   * @param {number|string} options.id record id
   * @param {Object} options.values field and value mapping to be submitted
   * @param {Object} [options.options] additional flags for submission
   * @param {boolean} [options.options.enablesourcing=true] enable sourcing during record update
   * @param {boolean} [options.options.ignoreMandatoryFields=false] ignore mandatory field during record submission
   *
   * @return {number} id of submitted record
   *
   * @throws {SuiteScriptError} SSS_MISSING_REQD_ARGUMENT if type or id is missing
   *
   * @since 2015.2
   */
  record.prototype.submitFields = function(options) {};
  record.prototype.submitFields.promise = function(options) {};

  /**
   * attach record to another record
   *
   * @governance 10 units
   *
   * @param {Object} options
   * @param {Object} options.record record to be attached
   * @param {Object} options.record.type the type of the record to be attached
   * @param {number|string} options.record.id the id of the record to be attached
   * @param {Object} options.to the destination record where options.record will be attached to
   * @param {string} options.to.type the type of the destination
   * @param {number|string} options.to.id the id of the destination
   * @param {Object} [options.attributes=null] name/value pairs containing attributes
   *
   * @throws {SuiteScriptError} SSS_MISSING_REQD_ARGUMENT if any of record or to (and their type and id) are missing
   *
   * @since 2015.2
   */
  record.prototype.attach = function(options) {};
  record.prototype.attach.promise = function(options) {};

  /**
   * detach record from another record
   *
   * @governance 10 units
   *
   * @param {Object} options
   * @param {Object} options.record record to be detached
   * @param {Object} options.record.type the type of the record to be detached
   * @param {number|string} options.record.id the id of the record to be detached
   * @param {Object} options.from the destination record where options.record will be detached from
   * @param {string} options.from.type the type of the destination
   * @param {number|string} options.from.id the id of the destination
   * @param {Object} [options.attributes=null] name/value pairs containing attributes
   *
   * @throws {SuiteScriptError} SSS_MISSING_REQD_ARGUMENT if any of record or from (and their type and id) are missing
   *
   * @since 2015.2
   */
  record.prototype.detach = function(options) {};
  record.prototype.detach.promise = function(options) {};

  function recordType() {
    this.ACCOUNT = "account";
    this.ACCOUNTING_BOOK = "accountingbook";
    this.ACCOUNTING_CONTEXT = "accountingcontext";
    this.ACCOUNTING_PERIOD = "accountingperiod";
    this.ADV_INTER_COMPANY_JOURNAL_ENTRY = "advintercompanyjournalentry";
    this.ALLCLOSE_TEMPLATE = "allclosetemplate";
    this.ALLOCATION_SCHEDULE = "allocationschedule";
    this.AMORTIZATION_SCHEDULE = "amortizationschedule";
    this.AMORTIZATION_TEMPLATE = "amortizationtemplate";
    this.ANALYTICAL_IMPACT = "analyticalimpact";
    this.ASSEMBLY_BUILD = "assemblybuild";
    this.ASSEMBLY_ITEM = "assemblyitem";
    this.ASSEMBLY_UNBUILD = "assemblyunbuild";
    this.AS_CHARGED_PROJECT_REVENUE_RULE = "aschargedprojectrevenuerule";
    this.AUTOMATED_CLEARING_HOUSE = "automatedclearinghouse";
    this.BALANCE_TRX_BY_SEGMENTS = "balancetrxbysegments";
    this.BANKING_STATEMENT = "bankingstatement";
    this.BANKING_TRANSACTION = "bankingtransaction";
    this.BANK_REC_SUGGESTION = "bankrecsuggestion";
    this.BILLING_ACCOUNT = "billingaccount";
    this.BILLING_CLASS = "billingclass";
    this.BILLING_RATE_CARD = "billingratecard";
    this.BILLING_REVENUE_EVENT = "billingrevenueevent";
    this.BILLING_SCHEDULE = "billingschedule";
    this.BIN = "bin";
    this.BIN_TRANSFER = "bintransfer";
    this.BIN_WORKSHEET = "binworksheet";
    this.BLANKET_PURCHASE_ORDER = "blanketpurchaseorder";
    this.BOM = "bom";
    this.BOM_REVISION = "bomrevision";
    this.BONUS = "bonus";
    this.BONUS_TYPE = "bonustype";
    this.BUDGET_CATEGORY = "budgetcategory";
    this.BUDGET_EXCHANGE_RATE = "budgetexchangerate";
    this.BUDGET_IMPORT = "budgetimport";
    this.BUNDLE_INSTALLATION_SCRIPT = "bundleinstallationscript";
    this.BULK_OWNERSHIP_TRANSFER = "bulkownershiptransfer";
    this.CALENDAR_EVENT = "calendarevent";
    this.CAMPAIGN = "campaign";
    this.CAMPAIGN_AUDIENCE = "campaignaudience";
    this.CAMPAIGN_CATEGORY = "campaigncategory";
    this.CAMPAIGN_CHANNEL = "campaignchannel";
    this.CAMPAIGN_FAMILY = "campaignfamily";
    this.CAMPAIGN_OFFER = "campaignoffer";
    this.CAMPAIGN_RESPONSE = "campaignresponse";
    this.CAMPAIGN_SEARCH_ENGINE = "campaignsearchengine";
    this.CAMPAIGN_SUBSCRIPTION = "campaignsubscription";
    this.CAMPAIGN_TEMPLATE = "campaigntemplate";
    this.CAMPAIGN_VERTICAL = "campaignvertical";
    this.CARDHOLDER_AUTHENTICATION = "cardholderauthentication";
    this.CASH_REFUND = "cashrefund";
    this.CASH_SALE = "cashsale";
    this.CHARGE = "charge";
    this.CHARGE_PERIOD_SEGMENT = "chargeperiodsegment";
    this.CHARGE_RULE = "chargerule";
    this.CHECK = "check";
    this.CLASSIFICATION = "classification";
    this.CLIENT_SCRIPT = "clientscript";
    this.CLOSE_TEMPLATE_TASK = "closetemplatetask";
    this.CMS_CONTENT = "cmscontent";
    this.CMS_CONTENT_TYPE = "cmscontenttype";
    this.CMS_PAGE = "cmspage";
    this.COMMERCE_CATEGORY = "commercecategory";
    this.COMPETITOR = "competitor";
    this.CONSOLIDATED_EXCHANGE_RATE = "consolidatedexchangerate";
    this.CONSTRUCTION_CHANGE_ORDER = "constructionchangeorder";
    this.CONSTRUCTION_CONTRACT = "constructioncontract";
    this.CONSTRUCTION_ESTIMATE = "constructionestimate";
    this.CONSTRUCTION_UOM = "constructionuom";
    this.CONSTRUCT_PAYMENT_APPLICATION = "constructpaymentapplication";
    this.CONTACT = "contact";
    this.CONTACT_CATEGORY = "contactcategory";
    this.CONTACT_ROLE = "contactrole";
    this.COST_CATEGORY = "costcategory";
    this.COUPON_CODE = "couponcode";
    this.CREDIT_CARD_CHARGE = "creditcardcharge";
    this.CREDIT_CARD_REFUND = "creditcardrefund";
    this.CREDIT_MEMO = "creditmemo";
    this.CURRENCY = "currency";
    this.CURRENCY_RATE = "currencyrate";
    this.CUSTOMER = "customer";
    this.CUSTOMER_CATEGORY = "customercategory";
    this.CUSTOMER_DEPOSIT = "customerdeposit";
    this.CUSTOMER_HEALTH_OVERVIEW = "customerhealthoverview";
    this.CUSTOMER_HEALTH_SCORE = "customerhealthscore";
    this.CUSTOMER_MESSAGE = "customermessage";
    this.CUSTOMER_PAYMENT = "customerpayment";
    this.CUSTOMER_PAYMENT_AUTHORIZATION = "customerpaymentauthorization";
    this.CUSTOMER_REFUND = "customerrefund";
    this.CUSTOMER_STATUS = "customerstatus";
    this.CUSTOMER_SUBSIDIARY_RELATIONSHIP = "customersubsidiaryrelationship";
    this.CUSTOM_PURCHASE = "custompurchase";
    this.CUSTOM_RECORD = "customrecord";
    this.CUSTOM_SALE = "customsale";
    this.CUSTOM_TRANSACTION = "customtransaction";
    this.DEPARTMENT = "department";
    this.DEPOSIT = "deposit";
    this.DEPOSIT_APPLICATION = "depositapplication";
    this.DESCRIPTION_ITEM = "descriptionitem";
    this.DIGITAL_WALLET_CONFIGURATION = "digitalwalletconfiguration";
    this.DISCOUNT_ITEM = "discountitem";
    this.DOWNLOAD_ITEM = "downloaditem";
    this.EMAIL_TEMPLATE = "emailtemplate";
    this.EMPLOYEE = "employee";
    this.EMPLOYEE_CHANGE_REQUEST = "employeechangerequest";
    this.EMPLOYEE_CHANGE_REQUEST_TYPE = "employeechangerequesttype";
    this.EMPLOYEE_EXPENSE_SOURCE_TYPE = "employeeexpensesourcetype";
    this.EMPLOYEE_STATUS = "employeestatus";
    this.EMPLOYEE_TYPE = "employeetype";
    this.ENTITY_ACCOUNT_MAPPING = "entityaccountmapping";
    this.ENTITY_GROUP = "entitygroup";
    this.ESTIMATE = "estimate";
    this.EXEMPTION_CERTIFICATE = "exemptioncertificate";
    this.EXPENSE = "expense";
    this.EXPENSE_AMORTIZATION_EVENT = "expenseamortizationevent";
    this.EXPENSE_CATEGORY = "expensecategory";
    this.EXPENSE_PLAN = "expenseplan";
    this.EXPENSE_REPORT = "expensereport";
    this.EXPENSE_REPORT_POLICY = "expensereportpolicy";
    this.FAIR_VALUE_FORMULA = "fairvalueformula";
    this.FAIR_VALUE_PRICE = "fairvalueprice";
    this.FINANCIAL_INSTITUTION = "financialinstitution";
    this.FIXED_AMOUNT_PROJECT_REVENUE_RULE = "fixedamountprojectrevenuerule";
    this.FOLDER = "folder";
    this.FORMAT_PROFILE = "formatprofile";
    this.FULFILLMENT_REQUEST = "fulfillmentrequest";
    this.GENERAL_TOKEN = "generaltoken";
    this.GENERIC_RESOURCE = "genericresource";
    this.GIFT_CERTIFICATE = "giftcertificate";
    this.GIFT_CERTIFICATE_ITEM = "giftcertificateitem";
    this.GLOBAL_ACCOUNT_MAPPING = "globalaccountmapping";
    this.GLOBAL_INVENTORY_RELATIONSHIP = "globalinventoryrelationship";
    this.GL_NUMBERING_SEQUENCE = "glnumberingsequence";
    this.GOAL = "goal";
    this.HCM_JOB = "hcmjob";
    this.IMPACT_SUBCATEGORY = "impactsubcategory";
    this.IMPORTED_EMPLOYEE_EXPENSE = "importedemployeeexpense";
    this.INBOUND_SHIPMENT = "inboundshipment";
    this.INTERCOMP_ALLOCATION_SCHEDULE = "intercompallocationschedule";
    this.INTER_COMPANY_JOURNAL_ENTRY = "intercompanyjournalentry";
    this.INTER_COMPANY_TRANSFER_ORDER = "intercompanytransferorder";
    this.INVENTORY_ADJUSTMENT = "inventoryadjustment";
    this.INVENTORY_COST_REVALUATION = "inventorycostrevaluation";
    this.INVENTORY_COUNT = "inventorycount";
    this.INVENTORY_DETAIL = "inventorydetail";
    this.INVENTORY_ITEM = "inventoryitem";
    this.INVENTORY_NUMBER = "inventorynumber";
    this.INVENTORY_STATUS = "inventorystatus";
    this.INVENTORY_STATUS_CHANGE = "inventorystatuschange";
    this.INVENTORY_TRANSFER = "inventorytransfer";
    this.INVENTORY_WORKSHEET = "inventoryworksheet";
    this.INVOICE = "invoice";
    this.INVOICE_GROUP = "invoicegroup";
    this.ISSUE = "issue";
    this.ISSUE_PRODUCT = "issueproduct";
    this.ISSUE_PRODUCT_VERSION = "issueproductversion";
    this.ITEM_ACCOUNT_MAPPING = "itemaccountmapping";
    this.ITEM_COLLECTION = "itemcollection";
    this.ITEM_COLLECTION_ITEM_MAP = "itemcollectionitemmap";
    this.ITEM_DEMAND_PLAN = "itemdemandplan";
    this.ITEM_FULFILLMENT = "itemfulfillment";
    this.ITEM_GROUP = "itemgroup";
    this.ITEM_LOCATION_CONFIGURATION = "itemlocationconfiguration";
    this.ITEM_PROCESS_FAMILY = "itemprocessfamily";
    this.ITEM_PROCESS_GROUP = "itemprocessgroup";
    this.ITEM_RECEIPT = "itemreceipt";
    this.ITEM_REVISION = "itemrevision";
    this.ITEM_SUPPLY_PLAN = "itemsupplyplan";
    this.JOB = "job";
    this.JOB_STATUS = "jobstatus";
    this.JOB_TYPE = "jobtype";
    this.JOURNAL_ENTRY = "journalentry";
    this.KIT_ITEM = "kititem";
    this.LABOR_BASED_PROJECT_REVENUE_RULE = "laborbasedprojectrevenuerule";
    this.LEAD = "lead";
    this.LEAD_SOURCE = "leadsource";
    this.LOCATION = "location";
    this.LOT_NUMBERED_ASSEMBLY_ITEM = "lotnumberedassemblyitem";
    this.LOT_NUMBERED_INVENTORY_ITEM = "lotnumberedinventoryitem";
    this.MANUFACTURING_COST_TEMPLATE = "manufacturingcosttemplate";
    this.MANUFACTURING_OPERATION_TASK = "manufacturingoperationtask";
    this.MANUFACTURING_ROUTING = "manufacturingrouting";
    this.MAP_REDUCE_SCRIPT = "mapreducescript";
    this.MARKUP_ITEM = "markupitem";
    this.MASSUPDATE_SCRIPT = "massupdatescript";
    this.MEM_DOC = "memdoc";
    this.MERCHANDISE_HIERARCHY_LEVEL = "merchandisehierarchylevel";
    this.MERCHANDISE_HIERARCHY_NODE = "merchandisehierarchynode";
    this.MERCHANDISE_HIERARCHY_VERSION = "merchandisehierarchyversion";
    this.MESSAGE = "message";
    this.MFG_PLANNED_TIME = "mfgplannedtime";
    this.NEXUS = "nexus";
    this.NON_INVENTORY_ITEM = "noninventoryitem";
    this.NOTE = "note";
    this.NOTE_TYPE = "notetype";
    this.OPPORTUNITY = "opportunity";
    this.ORDER_RESERVATION = "orderreservation";
    this.ORDER_SCHEDULE = "orderschedule";
    this.ORDER_TYPE = "ordertype";
    this.OTHER_CHARGE_ITEM = "otherchargeitem";
    this.OTHER_NAME = "othername";
    this.OTHER_NAME_CATEGORY = "othernamecategory";
    this.PARTNER = "partner";
    this.PARTNER_CATEGORY = "partnercategory";
    this.PAYCHECK = "paycheck";
    this.PAYCHECK_INSIGHT_STATEMENT = "paycheckinsightstatement";
    this.PAYCHECK_JOURNAL = "paycheckjournal";
    this.PAYMENT_ADJUSTMENT = "paymentadjustment";
    this.PAYMENT_CARD = "paymentcard";
    this.PAYMENT_CARD_TOKEN = "paymentcardtoken";
    this.PAYMENT_ITEM = "paymentitem";
    this.PAYMENT_METHOD = "paymentmethod";
    this.PAYMENT_RUN = "paymentrun";
    this.PAYMENT_TOKEN_TYPE = "paymenttokentype";
    this.PAYROLL_ITEM = "payrollitem";
    this.PERFORMANCE_METRIC = "performancemetric";
    this.PERFORMANCE_REVIEW = "performancereview";
    this.PERFORMANCE_REVIEW_SCHEDULE = "performancereviewschedule";
    this.PERIOD_END_JOURNAL = "periodendjournal";
    this.PCT_COMPLETE_PROJECT_REVENUE_RULE = "pctcompleteprojectrevenuerule";
    this.PHONE_CALL = "phonecall";
    this.PICK_DECOMPOSITION = "pickdecomposition";
    this.PICK_STRATEGY = "pickstrategy";
    this.PICK_TASK = "picktask";
    this.PLANNED_ORDER = "plannedorder";
    this.PLANNING_ITEM_CATEGORY = "planningitemcategory";
    this.PLANNING_ITEM_GROUP = "planningitemgroup";
    this.PLANNING_RULE_GROUP = "planningrulegroup";
    this.PLANNING_VIEW = "planningview";
    this.PORTLET = "portlet";
    this.PRICE_BOOK = "pricebook";
    this.PRICE_LEVEL = "pricelevel";
    this.PRICE_PLAN = "priceplan";
    this.PRICING_GROUP = "pricinggroup";
    this.PROJECT_EXPENSE_TYPE = "projectexpensetype";
    this.PROJECT_IC_CHARGE_REQUEST = "projecticchargerequest";
    this.PROJECT_TASK = "projecttask";
    this.PROJECT_TEMPLATE = "projecttemplate";
    this.PROMOTION_CODE = "promotioncode";
    this.PROSPECT = "prospect";
    this.PURCHASE_CONTRACT = "purchasecontract";
    this.PURCHASE_ORDER = "purchaseorder";
    this.PURCHASE_REQUISITION = "purchaserequisition";
    this.REALLOCATE_ITEM = "reallocateitem";
    this.RECEIVE_INBOUND_SHIPMENT = "receiveinboundshipment";
    this.RESOURCE_ALLOCATION = "resourceallocation";
    this.RESOURCE_GROUP = "resourcegroup";
    this.RESTLET = "restlet";
    this.RETURN_AUTHORIZATION = "returnauthorization";
    this.REVENUE_ARRANGEMENT = "revenuearrangement";
    this.REVENUE_COMMITMENT = "revenuecommitment";
    this.REVENUE_COMMITMENT_REVERSAL = "revenuecommitmentreversal";
    this.REVENUE_PLAN = "revenueplan";
    this.REV_REC_FIELD_MAPPING = "revrecfieldmapping";
    this.REV_REC_SCHEDULE = "revrecschedule";
    this.REV_REC_TEMPLATE = "revrectemplate";
    this.SAAS_METRIC = "saasmetric";
    this.SALES_CAMPAIGN = "salescampaign";
    this.SALES_CHANNEL = "saleschannel";
    this.SALES_ORDER = "salesorder";
    this.SALES_PRICE_RULE = "salespricerule";
    this.SALES_PRICE_RULE_ENTRY = "salespriceruleentry";
    this.SALES_ROLE = "salesrole";
    this.SALES_TAX_ITEM = "salestaxitem";
    this.SCHEDULED_SCRIPT = "scheduledscript";
    this.SCHEDULED_SCRIPT_INSTANCE = "scheduledscriptinstance";
    this.SCRIPT_DEPLOYMENT = "scriptdeployment";
    this.SERIALIZED_ASSEMBLY_ITEM = "serializedassemblyitem";
    this.SERIALIZED_INVENTORY_ITEM = "serializedinventoryitem";
    this.SERVICE_ITEM = "serviceitem";
    this.SHIP_ITEM = "shipitem";
    this.SITE_CATEGORY = "sitecategory";
    this.SOLUTION = "solution";
    this.STATISTICAL_JOURNAL_ENTRY = "statisticaljournalentry";
    this.STORE_PICKUP_FULFILLMENT = "storepickupfulfillment";
    this.SUBSCRIPTION = "subscription";
    this.SUBSCRIPTION_CHANGE_ORDER = "subscriptionchangeorder";
    this.SUBSCRIPTION_LINE = "subscriptionline";
    this.SUBSCRIPTION_PLAN = "subscriptionplan";
    this.SUBSCRIPTION_TERM = "subscriptionterm";
    this.SUBSIDIARY = "subsidiary";
    this.SUBSIDIARY_SETTINGS = "subsidiarysettings";
    this.SUBTOTAL_ITEM = "subtotalitem";
    this.SUITELET = "suitelet";
    this.SUPPLY_CHAIN_SNAPSHOT = "supplychainsnapshot";
    this.SUPPLY_CHAIN_SNAPSHOT_SIMULATION = "supplychainsnapshotsimulation";
    this.SUPPLY_CHANGE_ORDER = "supplychangeorder";
    this.SUPPLY_PLAN_DEFINITION = "supplyplandefinition";
    this.SUPPORT_CASE = "supportcase";
    this.SUPPORT_CASE_ORIGIN = "supportcaseorigin";
    this.SUPPORT_CASE_PRIORITY = "supportcasepriority";
    this.SUPPORT_CASE_STATUS = "supportcasestatus";
    this.SUPPORT_CASE_TYPE = "supportcasetype";
    this.TASK = "task";
    this.TAX_ACCT = "taxacct";
    this.TAX_ADJUSTMENT_JOURNAL_ENTRY = "taxadjustmentjournalentry";
    this.TAX_GROUP = "taxgroup";
    this.TAX_LIABILITY_PAYMENT = "taxliabilitypayment";
    this.TAX_PERIOD = "taxperiod";
    this.TAX_SCHEDULE = "taxschedule";
    this.TAX_TYPE = "taxtype";
    this.TERM = "term";
    this.TIME_BILL = "timebill";
    this.TIME_ENTRY = "timeentry";
    this.TIME_OFF_CHANGE = "timeoffchange";
    this.TIME_OFF_PLAN = "timeoffplan";
    this.TIME_OFF_REQUEST = "timeoffrequest";
    this.TIME_OFF_RULE = "timeoffrule";
    this.TIME_OFF_TYPE = "timeofftype";
    this.TIME_SHEET = "timesheet";
    this.TOPIC = "topic";
    this.TRANSACTION_MATCH = "transactionmatch";
    this.TRANSCRIPT = "transcript";
    this.TRANSFER_ORDER = "transferorder";
    this.UNITS_TYPE = "unitstype";
    this.UNLOCKED_TIME_PERIOD = "unlockedtimeperiod";
    this.USAGE = "usage";
    this.USEREVENT_SCRIPT = "usereventscript";
    this.VENDOR = "vendor";
    this.VENDOR_AUTOMATED_CLEARING_HOUSE = "vendorautomatedclearinghouse";
    this.VENDOR_BILL = "vendorbill";
    this.VENDOR_CATEGORY = "vendorcategory";
    this.VENDOR_CREDIT = "vendorcredit";
    this.VENDOR_PAYMENT = "vendorpayment";
    this.VENDOR_PREPAYMENT = "vendorprepayment";
    this.VENDOR_PREPAYMENT_APPLICATION = "vendorprepaymentapplication";
    this.VENDOR_RETURN_AUTHORIZATION = "vendorreturnauthorization";
    this.VENDOR_SUBSIDIARY_RELATIONSHIP = "vendorsubsidiaryrelationship";
    this.WAVE = "wave";
    this.WBS = "wbs";
    this.WEBSITE = "website";
    this.WIN_LOSS_REASON = "winlossreason";
    this.WORKFLOW_ACTION_SCRIPT = "workflowactionscript";
    this.WORK_ORDER = "workorder";
    this.WORK_ORDER_CLOSE = "workorderclose";
    this.WORK_ORDER_COMPLETION = "workordercompletion";
    this.WORK_ORDER_ISSUE = "workorderissue";
    this.WORKPLACE = "workplace";
    this.ZONE = "zone";
  }
  record.prototype.Type = new recordType();

  

  /**
   * @exports N/record
   * @namespace record
   */
  return new record();
});
