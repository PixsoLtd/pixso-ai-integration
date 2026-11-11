---
name: pixso-design-to-code
description: "Use Pixso MCP `design_to_code` to convert Pixso design nodes, screens, components, or Pixso URLs into target-framework code. D2C+ requires `componentParsers`; ask when none is available. Save generated files, localize assets, and run safe cleanup without changing visual output."
disable-model-invocation: false
references:
  - ./references/cleanup.md
  - ./references/html-framework-bridge.md
  - ./references/resource-handling.md
  - ./references/remote-resource-handling.md
  - ./references/refine-tags.md
  - ./references/eval-script-recipes.md
---

# Pixso Design to Code

Use this skill when converting Pixso designs, pages, components, selected nodes, or Pixso URLs into frontend / client code.

## Tool Surface

The external Pixso MCP surface is eleven tools: `get_mcp_server_info`, `fetch_context`, `query_nodes`, `apply_design`, `eval_script`, `design_to_code`, `code_to_design`, `get_node_dsl`, `get_export_image`, `get_screenshot`, and `read_component_config_data`. Remote MCP exposes the same set minus `get_mcp_server_info` (ten tools). This skill generates with `design_to_code` and reads supporting facts with `query_nodes`, `eval_script`, `get_node_dsl`, `get_screenshot`, and `get_export_image`; `read_component_config_data` belongs to the `pixso-component-config` generate-config step, not to this skill's reads. The tools `refine_generated_code` and `read_components` are **retired** together with the other retired helpers of the pre-consolidation surface: they do not exist, so never call them and never claim you called them. Refinement tag guidance and component-variant reads are served by the references below.

## Session Handshake (blocking, before the first call)

Before the first Pixso MCP tool call in a task, call `get_mcp_server_info()` once. Check once per session; do not repeat it before every tool call.

1. This skill requires `requires: { "pixso": ">=3.0.10", "mcpSchema": 3 }`. Read `editorVersion` (Pixso version) and `schemaVersion` (tool-contract version, may be absent) from the response.
2. If `editorVersion` is `v0.0.0`, empty, or unparsable (a development placeholder), skip the version gate, state that the current Pixso version cannot be confirmed, and continue the task.
3. If `editorVersion` is known and lower than `3.0.10`, tell the user clearly: "Current Pixso editorVersion is X; this skill requires Pixso >= 3.0.10. Upgrade Pixso or use a matching skill version." Do not perform write operations before the user confirms.
4. If the response contains `schemaVersion` and it is not `3`, tell the user that the skill or the client must be updated, and stop write operations.
5. If the response has no `schemaVersion`, report "the current client does not declare a tool-contract version", record a warning, and continue. Never block read-only flows for this reason.
6. The same response may report `deploymentType`, `seat`, `filePermission`, and `skills.recommendedTag`. Use `filePermission` when explaining why writes are rejected, and ignore missing optional fields.
7. Remote MCP deployments do not expose `get_mcp_server_info`. When that tool is absent, state that the handshake tool is unavailable for this deployment, never fabricate a version, and continue; Remote MCP does not enforce the handshake gate.
8. When a non-info tool call is rejected because the session has not completed the handshake, the client returns a message localized to the client language that consistently asks you to call `get_mcp_server_info()` first and then retry (there is no dedicated error code). Call `get_mcp_server_info()` in the same session, then retry the original call. Do not open a new session to bypass it.

## Required tools

- Use `design_to_code` for React, Vue, HTML, Flutter, and ArkUI.
- If the target framework is not supported above, generate HTML with `design_to_code`, then convert it to the target framework by following `references/html-framework-bridge.md`; the converted target-framework output must still continue through cleanup.
- After generation, use `references/resource-handling.md` to select the resource workflow from the actual response shape: keep the existing `resource-fetch.mjs` download workflow for Desktop URL responses; for Remote inline code + `resourceManifest` responses, follow `references/remote-resource-handling.md` to save code, process images, export layers on demand, and record font requirements without using the Desktop download script.
- Use `get_screenshot` after generation to understand visual context for safe cleanup.
- Follow `references/cleanup.md` for class semanticization, DOM / CSS paired replacement, unused `id` cleanup, and cleanup audit.
- Use the tag guides in `references/refine-tags.md` only when the user explicitly asks for responsive layout, CSS variables, Tailwind, DRY extraction, or project design-system alignment. Read the matching tag guide from that file and apply it yourself; never claim a refinement tool ran.
- When the user asks for states, interactions, or variants, resolve component-set variant axes with `references/eval-script-recipes.md` (recipes DT1-DT3), then pass the resolved concrete node guid to `design_to_code`.
- Keep `design_to_code` as the default entry point. Enter `pixso-read-dsl` directly for explicit DSL/reference/full-data requests. If `design_to_code` genuinely fails or returns output that cannot be used (except eligibility-gate failures), fall back to `pixso-read-dsl` and combine node DSL with `get_screenshot` visual context for code generation and verification.
- Compact DSL is not raw Kiwi, decoded JSON, or a complete design-file snapshot. Do not treat it as a full raw input to the code-generation pipeline.

## Input rules

- Extract Pixso URL `item-id` values as node GUIDs; never pass full Pixso URLs to `design_to_code`.
- If multiple Pixso URLs are provided, extract every `item-id`, preserve input order, and include all GUIDs. Do not process only the first URL unless explicitly requested.
- `design_to_code.guids` must always be an array: `['node:id']` for one node, or multiple GUIDs for multiple nodes.
- Use `[]` only when the user explicitly asks for the current Pixso selection, or no concrete node is provided and the current selection is the intended target.
- For related pages / flows, pass multiple GUIDs together in one `design_to_code` call by default to preserve prototype links, navigation, and interaction context.
- Split GUIDs into separate `design_to_code` calls only when the user explicitly asks for independent pages / screens, standalone outputs, or no cross-page relationships.
- If the target framework is unclear, infer it from the project; if uncertain, ask or default to HTML and explain.
- Do not pass unsupported framework names to `clientFrameworks`; use the HTML bridge instead.

## D2C / D2C+ decision

Before calling `design_to_code`:

1. Explicit normal D2C: omit `componentParsers`.
2. Explicit D2C+ or unspecified: use the framework already inferred. If it is not vue/react/flutter, use normal D2C; if the user explicitly asked for D2C+, stop and say it only supports vue/react/flutter. For vue/react/flutter, look up parsers in this order: a user-attached json → `.pixso/config.json` `componentParsers` (relative to `.pixso/`) → `.pixso/component-parsers.json`. If found, pass it as `componentParsers`. If not, ask first: (1) normal D2C, default HTML; (2) generate config first (enter `pixso-component-config`, then immediately call `design_to_code` with the new parsers).
3. If the MCP error contains `enterprise`, `seat`, or `clientFrameworks`, show that reason as-is and do not hand-write the page. Other failures still fall back to `pixso-read-dsl`.

## Required workflow

1. **Confirm target and framework.** Determine GUIDs from URLs / selection and decide whether the target is `react`, `vue`, `html`, `flutter`, or `arkui`.
2. **Call `design_to_code`.** Finish the decision above first. For supported frameworks, set the matching `clientFrameworks`; for unsupported frameworks, set `html` first and convert by following the HTML bridge rules. Only when the user asks for states, interactions, or variants, first resolve the component-set variant axes with the `eval_script` recipe in `references/eval-script-recipes.md`, then resolve a concrete variant with `query_nodes({ nodeIds: [{ nodeId, variantName }], searchDepth: 1 })` and pass the returned real guid. Show eligibility-gate failures as-is per the previous section. For other failures or unusable output, record the reason, use `pixso-read-dsl` to retrieve node structure and referenced data, call `get_screenshot(guid)` for visual context, and generate code from both sources. Continue fallback output through the same resource, cleanup, and verification workflow.
3. **Identify the response shape and build a page manifest.** Select the Desktop or Remote branch using the resource-handling reference, then track `guid`, output file, and status for every generated page / code entry. Metadata-only fonts or deferred layers in a Remote response do not indicate code-generation failure and must not trigger a DSL fallback.
4. **Process every output file.** Each file must complete: save -> resource handling -> `get_screenshot(guid)` -> Phase A cleanup -> Phase B cleanup -> verification.
5. **Fix necessary integration issues.** Fix asset paths, invalid code, or project-entry issues without rewriting or redesigning.
6. **Refine only on request.** Do not apply optional refinement when the user did not ask for it. When the user explicitly selects optional tags A-E, read the matching guide in `references/refine-tags.md` and apply it manually; never treat the retired refinement tool as available.
7. **Report per file.** Include output location, framework, resource status, cleanup audit, retained-item reasons, and known differences.

## Multi-page / multi-node gate

When there are multiple GUIDs or multiple generated code entries:

- Each output file is an independent delivery unit.
- One file reaching `delivered` does not complete the whole task.
- Every file must complete resource handling, screenshot capture or reported failure, Phase A, Phase B, and verification.
- Final response must include a per-file cleanup audit table, not only a global summary.

## Hard gates - forbidden shortcuts

- **Forbidden:** calling `design_to_code` for vue/react/flutter when the user asked for D2C+ or did not specify, if there is no `componentParsers` and the user has not been asked to choose.
- **Forbidden:** using `get_node_dsl` for ordinary code generation before actually calling `design_to_code` or confirming that its result is unusable. Explicit DSL/reference requests are exempt; a post-failure code-generation fallback must enter `pixso-read-dsl` (except eligibility-gate failures).
- **Forbidden:** passing unsupported framework names to `clientFrameworks`.
- **Forbidden:** skipping `references/html-framework-bridge.md` during HTML bridge work, or using the bridge as an excuse to redesign, refactor, or abstract components.
- **Forbidden:** delivering target-framework code immediately after HTML bridge conversion without continuing through resource handling, screenshot context, Phase A cleanup, and Phase B cleanup.
- **Forbidden:** passing full Pixso URLs or a string `guids` value to `design_to_code`.
- **Forbidden:** calling a retired tool such as `refine_generated_code`, `read_components`, `read_styles`, or `take_screenshot`, or claiming that one of them ran. Use the `eval_script` recipes and the static references instead.
- **Forbidden:** applying optional refinement tags without an explicit user selection, or claiming a refinement tool produced the guide text that was applied.
- **Forbidden:** processing only the first GUID when multiple URLs / `item-id` values were provided.
- **Forbidden:** splitting related pages by default when it may lose prototype links, navigation, or interaction context.
- **Forbidden:** stopping after `design_to_code` or after resource handling without screenshot context and cleanup.
- **Forbidden:** treating multi-page work as complete when only one output file passed cleanup and verification.
- **Forbidden:** leaving unexplained temporary localhost / Pixso export URLs in final code.
- **Forbidden:** deleting `id` values still referenced by CSS, JavaScript, tests, anchors, ARIA, or `label for`.
- **Forbidden:** changing visual appearance, layout hierarchy, interaction semantics, CSS declarations, selector priority, state styles, or responsive behavior during cleanup.
- **Forbidden:** changing class token counts during cleanup. Each existing class token may only be renamed to one replacement token; do not turn one class into base + modifier tokens.
- **Forbidden:** adding inferred state / modifier classes such as `active`, `selected`, `current`, `disabled`, `open`, or `is-*` unless already present in the generated code or explicitly requested by the user.
- **Forbidden:** introducing unrequested dependencies, CSS frameworks, component libraries, design systems, naming systems, broad refactors, or refinement tags.
- **Forbidden:** reporting only one global cleanup audit when multiple output files were generated.

## Fallbacks

- If a Pixso URL lacks `item-id`, request a node-specific URL or confirm current selection.
- If `design_to_code` fails because a GUID is invalid, re-check the URL `item-id` or current selection.
- If the component-set variant axes or variant names cannot be confirmed with the `eval_script` recipe, ask the user for the intended state or pass the component set node itself; do not invent a variant name.
- If parameters and GUIDs are correct but `design_to_code` still fails or returns unusable output (except eligibility-gate failures), use `pixso-read-dsl` to retrieve node DSL and required references, then call `get_screenshot(guid)`. Use DSL for structural/layout constraints and the screenshot for visual verification, and explicitly report that fallback was used.
- If `get_screenshot` fails, continue static cleanup where safe and report that visual context was unavailable.
- If asset downloads fail, keep reproducible details and list missing assets explicitly.
- If the generated structure does not fit the project, make the smallest necessary adaptation and report it.

## Completion

Before final response, confirm:

- target GUIDs / current selection and target framework were identified;
- `design_to_code` was called with array `guids`; eligibility-gate failures were shown as-is; for other failures or unusable output, the reason was recorded and `pixso-read-dsl` node DSL, referenced data, and screenshot context were used for fallback generation and verification;
- if the target framework is unsupported by `design_to_code`, HTML bridge conversion was completed 1:1 by following `references/html-framework-bridge.md`, and the converted target-framework output continued through cleanup;
- all generated files were saved or returned as requested;
- resources were handled according to the response shape: available assets were localized and failures reported; for metadata-only Remote fonts, requirements were recorded and undelivered font files disclosed, without requiring downloads or claiming localization;
- each output file got screenshot context or a stated screenshot failure;
- each output file completed Phase A and Phase B cleanup following `references/cleanup.md`;
- cleanup audit reports found / removed or replaced / retained counts for temporary URLs, Pixso node-style `id` values, and Pixso node-style classes;
- no inferred state / modifier classes were introduced;
- optional refinement, if any, was applied only after an explicit tag selection by reading the matching guide in `references/refine-tags.md`;
- no unintended redesign, broad refactor, or new dependency was introduced.
