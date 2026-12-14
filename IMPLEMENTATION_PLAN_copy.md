# Implementation plan: SDF V2 control files in the Node CLI

## Task description

[PDPDEVTOOL-6590](https://corpjira.netsuitecorp.com/browse/PDPDEVTOOL-6590) requires the existing Node CLI validate and deploy commands to recognize SDF V2 projects, validate them locally, and package the physical files selected by their deploy document before contacting NetSuite. A V2 project uses JSON or YAML control files; `.yaml` and `.yml` are both valid, and the manifest and deploy file may use different V2 formats. XML manifest and deploy files remain the V1 format. The public-package workflow must use the same discovery, validation, and packaging behavior where it shares the archive logic.

The ticket's acceptance criteria require the CLI to:

- Discover exactly one manifest and one deploy control file, identify their SDF generation, and require a matching `frameworkversion`: `1.0` for XML or `2.0` for JSON/YAML. An XML manifest without an explicit `1.0` must fail, as agreed for this plan.
- Reject missing, duplicate, ambiguous, or mixed-generation SDF control files and duplicate representations of logical SDF documents. Unrelated XML, including XLIFF, must not create a generation conflict.
- Validate YAML/JSON syntax and the published schemas, then check deployment selections, referenced-path existence, exact capitalization, and project-root containment. Report independent local errors together, with relevant file and property locations.
- Return readable errors in normal output and structured errors under `--json`, with at least a code, message, file, and property path where applicable. Failed local validation must prevent archive upload and remote validation or deployment.
- Build archives from the actual control files and physical files selected by the deploy document while preserving valid V1 selection behavior and the existing command meanings and remote-output contracts.

The implementation must also restore local checks on **manifest and deploy contents** that the original Java CLI performed but the Node path largely omits. This includes the applicable V1 field, dependency, deploy-group, installation-script, and path rules. General validation of object, feature, and installation-preference files is outside this plan; selected files may still need to be read to determine whether required manifest dependencies are missing.

The repository currently has several independent XML-only readers in `node-cli` and `sdk-core`. Consolidating discovery, parsing, and metadata extraction into one `sdk-core` service is necessary to avoid adding a second set of V2 rules beside the existing V1 readers. Two external inputs remain: Distribution's authoritative V2 manifest/deploy schemas, which are not present in this repository, and server-side V2 support tracked by [PDP-3432](https://corpjira.netsuitecorp.com/browse/PDP-3432). Local implementation can be phased independently of server readiness.

## Technical assessment

The original Java CLI's local validation flow invokes dedicated manifest and deploy validators. The Node validate command currently selects remote validation, and its archive planner checks XML syntax and roots while silently skipping some invalid selected paths.

| Area | Java CLI | Current Node CLI / `sdk-core` |
| --- | --- | --- |
| Manifest | `../suitecloud-sdk/core/src/main/java/com/netsuite/ide/core/sdf/validation/ManifestValidator.java` checks required fields, allowed and duplicate fields, formats and lengths, dependency declarations, and missing required dependencies. | `ProjectInfoService` checks project type. Other readers extract metadata without applying those rules. |
| Deploy | `../suitecloud-sdk/core/src/main/java/com/netsuite/ide/core/sdf/validation/DeployFileValidator.java` checks groups, ordering, project-type restrictions, installation-script references, path forms, and existence. | `ProjectArchivePlan` extracts selections but silently skips some invalid paths. |
| Command flow | Java validate used local validation by default; Java deploy invoked it when its validate option was enabled. | Node validate uses the remote workflow, and Node deploy does not run the Java control-file validator. |

The work below restores **manifest/deploy control-file validation**. It does not port Java's general object, feature-file, or installation-preference validators. Reading references from selected files may still be necessary to reproduce the Java manifest dependency check.

### Target architecture

`Sdk-core` owns one control-file pipeline:

```text
discover physical files
  → select one SDF generation
  → parse by extension
  → normalize manifest and ordered deploy groups
  → validate control-file rules and selected paths
  → produce diagnostics and an archive plan
```

XML, JSON, and YAML have small format adapters feeding the same project description. There should be no separate project service or archive-selection implementation per format. The Node CLI retains only a compatibility facade for its many synchronous project-info callers.

## Phased work

### Phase 1 — Consolidate project discovery and metadata

**Goal:** Establish one authoritative answer to “which project is this, and which control files does it use?”

**Changes**

- Add a `sdk-core` project-control service that discovers `manifest`, `deploy`, and optional `application` files with recognized extensions. Reject missing, duplicate, ambiguous, and mixed-generation control files before selecting a parser; allow YAML and JSON to form a V2 pair. Only recognized SDF control filenames participate, so unrelated XML such as XLIFF does not create a conflict.
- Define a normalized project description containing generation, physical filenames, project type and identity, manifest version, and ordered deploy groups. Keep source file and property locations for diagnostics.
- Move manifest parsing and metadata extraction into that service. Provide a synchronous metadata entry point for existing CLI constructors and an async full-preflight entry point; both use the same discovery and parser functions.
- Replace private manifest readers and XML filename checks with calls to the shared service. Preserve existing method signatures where unrelated commands rely on them.

**Impacted or added classes/modules:** New `ProjectControlService` and normalized project types in `sdk-core`; `ProjectManifestService`, `CreateFileExecutor`, `ProjectInfoService`, and `CLIConfigurationService`. Remove their private manifest-parsing logic, while retaining the CLI facade.

**Phase outcome:** All these callers report the same project identity and control-file selection. This phase can be checked independently of archive creation.

### Phase 2 — Restore V1 manifest and deploy content checks

**Goal:** Ensure the new shared reader does not treat a parseable XML pair as necessarily valid.

**Changes**

- Implement focused V1 manifest rules from Java: required fields by project type; allowed and duplicate fields; project type, IDs, name, version and framework version; feature, bundle, application and dependency declaration rules.
- Implement focused V1 deploy rules: required and allowed groups; ACP configuration restrictions and order; SuiteApp-only `run` entries; required script path and deployment fields; path syntax and permitted section roots.
- Reproduce the Java check for **missing required manifest dependencies** using references found in selected local project files. Do not introduce general validation of those files' contents.
- Report independent control-file errors together. Keep Java rules as a reference for behavior, without copying its class hierarchy into TypeScript.

**Impacted or added classes/modules:** New focused manifest and deploy validator modules in `sdk-core`, plus the shared project-control service. `ProjectArchivePlan` will stop treating a successful XML parse as sufficient validation.

**Phase outcome:** A V1 XML pair receives substantive local manifest/deploy validation before it can be packaged. The explicit `1.0` requirement is intentional, per the earlier decision.

### Phase 3 — Add V2 parsing and schema validation

**Goal:** Accept valid V2 control files without translating them into XML.

**Changes**

- Add JSON and YAML parsers to the shared service; support `.yaml` and `.yml`. Preserve the declared order of V2 deploy groups, including repeated groups permitted by the published format.
- Validate `frameworkversion: "2.0"` and the published V2 manifest/deploy schemas.
- Bundle versioned copies of the authoritative schemas with `sdk-core` so local validation works offline. Do not infer schema rules solely from example projects.

**Impacted or added classes/modules:** Shared project-control service and format adapters, V2 schema-validation module, bundled schema resources, and `sdk-core` dependencies.

**Phase outcome:** The shared service returns either one normalized V2 project or grouped file-specific diagnostics. **Dependency:** the repository has no V2 manifest/deploy schemas today; Distribution must provide the published contract. Its [status document](https://confluence.nsgbu.netsuitecorp.com/pages/viewpage.action?pageId=1467488646) describes examples but reports no equivalent schema layer.

Phases 2 and 3 can be developed largely in parallel once Phase 1's normalized model and diagnostic shape are fixed.

### Phase 4 — Validate selections and build the physical archive

**Goal:** Make the validated deploy document the sole source for archive contents.

**Changes**

- Resolve each deploy selection through `ProjectPathResolver`. Check existence, expected file or directory type, exact capitalization, wildcard rules, lexical containment, and containment after symlink resolution.
- Detect duplicate representations of the same logical SDF document among project files and selected paths. Restrict this check to SDF document locations; XLIFF and unrelated XML remain valid.
- Convert the normalized ordered selections into archive entries, including the *actual* manifest/deploy filenames. Retain V1's established selection behavior where valid, and retain SuiteApp installation-script and preference inclusion where applicable.
- Replace silent skips for invalid paths with diagnostics. Make ZIP creation fail if a selected file disappears after validation, rather than producing an incomplete archive.
- Use this same plan for remote validate/deploy and `project:package`.

**Impacted or added classes/modules:** `ProjectPathResolver`, `ProjectArchivePlan`, `ProjectArchive`, `ZipArchive`, and `PackageProjectExecutor`.

**Phase outcome:** Local validation and packaging agree on the selected physical files. This phase can begin against Phase 1's normalized model while Phases 2 and 3 add rules.

### Phase 5 — Wire preflight and structured errors into commands

**Goal:** Invalid projects fail before authorization refresh, archive upload, or a NetSuite request.

**Changes**

- Invoke shared preflight for validate, deploy, preview, and package in the CLI execution path before its current authorization refresh and XML-assuming action constructors. Also enforce it within `sdk-core` archive creation for direct SDK callers.
- Pass the parsed project metadata into command actions and interactive prompts, avoiding another XML-only lookup.
- Add a structured local diagnostic with `code`, `message`, `file`, and `propertyPath` where applicable. Keep readable grouped output; under `--json`, emit diagnostic objects rather than JSON strings embedded in `errorMessages`.
- Preserve the existing remote result and command-output contracts for valid projects.

**Impacted or added classes/modules:** `CommandActionExecutor`, `ValidateAction`, `DeployAction`, their input and output handlers, `ProjectCommandOutputFormatter`, `ActionResult`/`DeployActionResult`, `ProjectCommandExecutor`, and the SDK operation-result types.

**Phase outcome:** The same local error is actionable in normal output and machine-readable in JSON output, with no remote work started.
