---
name: pixso-read-dsl
description: Use Pixso desktop MCP get_node_dsl to inspect compact DSL, detach and expand instances when explicitly requested, recursively resolve variable, style, component, and asset references, retrieve complete node semantics or explicitly scoped full data, and fall back to DSL plus screenshots when design_to_code fails or returns unusable output.
disable-model-invocation: false
references:
  - ./references/compact-dsl.md
  - ./references/full-data-workflows.md
---

# Pixso Read DSL

Use this skill to retrieve or explain node DSL, inspect variables/styles/components/assets used by a node, trace instances to their definitions, retrieve a clearly scoped full dataset, export assets from DSL references, or fall back from failed code generation.

This skill targets the Pixso desktop MCP registered in the current runtime. The desktop client operates on the currently open file. Its MCP address and incremented port are injected at runtime. Use camelCase parameters; do not use service-MCP parameters such as `file_key`, `variable_ids`, or `style_ids`.

## Session Handshake (blocking, before the first call)

Before the first Pixso MCP tool call in a task, call `get_mcp_server_info()` once. Check once per session; do not repeat it before every tool call.

1. This skill requires `requires: { "pixso": ">=3.0.10", "mcpSchema": 2 }`. Read `editorVersion` (Pixso version) and `schemaVersion` (tool-contract version, may be absent) from the response.
2. If `editorVersion` is `v0.0.0`, empty, or unparsable (a development placeholder), skip the version gate, state that the current Pixso version cannot be confirmed, and continue the task.
3. If `editorVersion` is known and lower than `3.0.10`, tell the user clearly: "Current Pixso editorVersion is X; this skill requires Pixso >= 3.0.10. Upgrade Pixso or use a matching skill version." Do not perform write operations before the user confirms.
4. If the response contains `schemaVersion` and it is not `2`, tell the user that the skill or the client must be updated, and stop write operations.
5. If the response has no `schemaVersion`, report "the current client does not declare a tool-contract version", record a warning, and continue. Never block read-only flows for this reason.
6. When a non-info tool call is rejected because the session has not completed the handshake, the client returns a message localized to the client language that consistently asks you to call `get_mcp_server_info()` first and then retry (there is no dedicated error code). Call `get_mcp_server_info()` in the same session, then retry the original call. Do not open a new session to bypass it.

## Required references

- Read [references/compact-dsl.md](references/compact-dsl.md) whenever interpreting `get_node_dsl` output.
- Also read [references/full-data-workflows.md](references/full-data-workflows.md) for complete semantics, full-data requests, recursive component resolution, or asset export.

## Trigger boundary

Use this skill when the user:

- explicitly asks for `get_node_dsl`, node DSL, or compact DSL;
- explicitly asks to detach instances, expand instance children, or inspect instance contents as ordinary nodes;
- asks which variables, styles, components, variants, component sets, vectors, or images a node uses;
- wants to trace an instance to its component, variant, or component set, or understand instance overrides;
- asks for complete data, full data, or a complete component structure;
- asks to export SVG or images based on DSL;
- asks about differences between compact and legacy DSL; or
- needs a code-generation fallback because `design_to_code` failed or returned output that cannot be used.

Normal design-to-code work must try `design_to_code` first through `pixso-design-to-code`. Enter this skill directly only for explicit DSL, reference, or detachment/expansion requests, or after `design_to_code` genuinely fails or returns unusable output. A code-generation fallback must combine node DSL with `get_screenshot` visual context for generation and verification. Compact DSL is not raw Kiwi, decoded JSON, or a full-file snapshot.

## Related tools

- `get_node_dsl`: use `simplify: true, isDetachInstance: false` by default for compact DSL; use `simplify: false, isDetachInstance: false` only when the user explicitly wants the complete tree-shaped DSL for the requested node in one response. Use `isDetachInstance: true` only when the user asks to detach instances, expand their children, or inspect their contents as ordinary nodes.
- `read_variables`: read design variables and variable sets. Pass raw IDs in `variableIds` (at most 100 per call) or a variable set in `variableSetId`; without filters it returns local and currently selected-library variables. Returns `variableSets` (set name → `{ id, modes }`) and `variables` (variable name → `{ id, type, variableSet, values }`, where `values` maps each mode name to its value), plus `references` (requested ID → `$variableName`) and `unresolved` when applicable.
- `read_styles`: read shared styles. Pass raw IDs in `styleIds`; `types` selects `color`, `text`, `effect`, or `grid` (`fill`/`stroke` are aliases of `color`; default `color,text,effect`). Returns `styles` (keyed by `$style/...`, each with `type`, `styleKey`, and style fields) and `gridStyles` for grid types (styleKey → `{ styleKey, guid, name, layoutGrids }`), plus `references` (requested ID → `$style/...`) and `unresolved` when applicable.
- `read_components`: read reusable components and component sets. With no arguments it returns local and currently selected-library inventory; component-set items are `{ id, name, desc?, variantPropMap? }`, where `variantPropMap` maps each variant axis to its allowed values. Returns `components`, `componentSets`, plus `references` / `unresolved` / `dependencies.variants` when applicable.
- `query_nodes`: resolve concrete components from `read_components` ids; resolve component-set variants with `nodeIds: [{ nodeId, variantName }]` and use the returned real component `guid` for `apply_design`.
- `get_export_image`: export vectors or images by node GUID.
- `get_top_level_frames`: retrieve pages and top-level frames for a user-approved batched full-file query.

## Required workflow

1. **Resolve the node and scope.** Get the GUID from a Pixso URL `item-id`, a user-provided GUID, or current selection. If the user only says "full", clarify the scope using the full-data reference.
2. **Choose the DSL mode.** By default, call `get_node_dsl({ guid, simplify: true, isDetachInstance: false })`, inspect `roots` and `refsIndex`, and continue through the reference closure. When the user explicitly requests all tree-shaped data for the node in one response, call `get_node_dsl({ guid, simplify: false, isDetachInstance: false })`. Only for explicit detachment/expansion requests, call `get_node_dsl({ guid, isDetachInstance: true })`. Detachment takes precedence over `simplify`: read expanded instance children from `pixTreeNodes`, expect empty `pixComponentTreeDslNodes`, and retain instance `componentName` when available. Detachment does not return every node property. Never describe any mode as raw Kiwi or decoded JSON.
3. **Scan recursively.** In compact mode, traverse the complete object graph under `roots`, including `children` and `override`. In detached mode, traverse `pixTreeNodes` and all `childNode` entries. Never inspect only top-level node fields.
4. **Collect used references.** Only in compact mode, gather components, variables, styles, vectors, and images from property values and `refsIndex`, preserving the property location that gives each reference its meaning. Do not assume detached output has `refsIndex`.
5. **Resolve the component closure.** For compact reference analysis, call `get_node_dsl` for every unvisited `componentRef`, collect newly discovered references, and repeat with a visited set until no new component references appear. Detached output already expands instance children, so do not apply this closure by default.
6. **Resolve variables and styles in batches.** After the compact component closure stabilizes, batch calls to `read_variables` and `read_styles`. Add variable aliases to the pending set until no new aliases appear. In detached mode, handle only references actually present and resolvable in the returned tree.
7. **Export only when requested.** Keep references for structural analysis. Export real files only when the user needs them.
8. **Check completion.** Complete the requested scope only when all reference sets stop growing and every unresolved item is reported.

For code-generation fallback, use the same DSL workflow to recover structure and effective properties, call `get_screenshot(guid)` for visual context, generate code from both sources, and continue through the normal resource, cleanup, and verification workflow.

## Component closure

```text
pendingComponents = componentRef values actually used by roots
visitedComponents = empty set

while pendingComponents contains an unvisited ID:
  call get_node_dsl({ guid: componentRef })
  mark the ID visited
  recursively scan returned roots and override values
  add new componentRef, variable, style, vector, and asset references
```

- `componentRef` identifies the component or concrete variant used by the instance and is the primary structural lookup key.
- `componentSetRef` identifies the containing component set; it does not replace `componentRef`.
- `componentNodeRef` aligns an instance child with its component-definition node for inherited values and overrides.
- `refsIndex.componentSets[].variants` is a lightweight summary. When a complete variant list or variant axes are needed, call `read_components()` and read `componentSets[].variantPropMap`; resolve a concrete variant with `query_nodes({ nodeIds: [{ nodeId, variantName }], searchDepth: 1 })` and use the returned real component `guid`. `searchDepth` is required; use 1-3 for targeted lookups. Use `get_node_dsl(componentSetId)` for component-set structure.
- Use `read_components()` only for an explicitly requested inventory, variant axes, or candidate filtering, never as the default next call.

## Variables and styles

- Prefer `refsIndex.variables[].id` and `refsIndex.styles[].id`; do not re-parse IDs from display strings when indexed IDs exist.
- For `variable:<id>$<modeId>`, pass only `<id>` in `variableIds`. When a mode ID exists, select the value by mode name from the returned variable's `values`. Without a mode ID, use the first mode declared in the variable set's `modes` order and state that convention.
- When a variable value is an alias, query the alias ID and repeat until no new aliases appear.
- For `style:<id>`, pass only `<id>` in `styleIds`.
- Call `read_styles({ styleIds })` once for the whole batch; it returns local and currently selected-library results together. Deduplicate with the returned `references` mapping and the `$style/...` keys. The current response has no `isLocal` field, so do not use it to infer origin; state the limitation when origin cannot be confirmed.
- A text style controls the properties defined by the style; text properties not covered by the style still come from the node.

## Asset export

- `vectorRef` is an exportable node GUID. Export SVG with:

```text
get_export_image({
  guid: vectorRef,
  exportSettings: {
    constraint: { type: 1, value: 1 },
    imageType: 3
  }
})
```
- `refsIndex.assets` contains image hashes, not node GUIDs. Never pass an asset hash directly to `get_export_image`.
- To export an image, find the node in `roots` whose `fills[]` contains `type === "asset"` with the matching asset ID, then export that node's `id`.
- Download temporary URLs immediately with a raw HTTP client; do not use a webpage reader that summarizes response content.

## Analysis output format

When the user asks for DSL analysis, report query context, node overview, layout and sizing, content and visual properties, component relationships, resolved references, and conclusions or exceptions in that order. Query context must state the GUID, `simplify` mode, `isDetachInstance` mode, data source, and whether the IDE/MCP Host reported truncation. Conclusions must list default omissions or inheritance, unresolved IDs, failures, and tools still needed.

When the user asks only for raw DSL, return or save it without forcing an analysis report. When the user asks about one property, return only the relevant parts.

## Hard gates

- Do not describe compact DSL as a raw file or complete Kiwi data.
- Do not default to `simplify: false` for compact DSL, reference analysis, or code-generation fallback. Use complete tree-shaped DSL only when the user explicitly requests all node data in one response.
- Do not enable `isDetachInstance` to obtain more properties. It requires explicit detachment/expansion intent, and its result must not be interpreted through compact `roots/refsIndex` fields.
- Do not traverse a full file or call unfiltered `read_components`, `read_variables`, or `read_styles` without explicit scope confirmation.
- Do not omit `children`, `override`, or references discovered in component DSL.
- Do not pass `variable:` / `style:` prefixes or `$modeId` suffixes to lookup tools.
- Do not pass asset hashes as export GUIDs.
- Do not call a missing field data loss before checking default omission, definition inheritance, node applicability, and override rules.
- Do not infer response origin from a tool name; inspect response structure, IDs, `references`, and `unresolved`.
- Do not bypass an available `design_to_code` call for ordinary code generation. Use this skill as fallback only after a genuine failure or unusable result, unless the user explicitly requested DSL/reference inspection or instance detachment/expansion.

## Failure handling

- If MCP is unavailable, ask the user to open the target file in Pixso desktop, enable desktop MCP, and retry.
- If no usable `item-id`, GUID, or selection exists, request a node-level URL/GUID or confirmation to use current selection.
- If a component/reference lookup fails, preserve its ID, continue independent lookups, and report it as unresolved instead of inventing a definition.
- Do not infer truncation from byte size. Only when the IDE/MCP Host explicitly reports truncation, or the user explicitly reports incomplete data, ask the user to choose between querying again with `simplify: true` or calling `simplify: false` through curl/an equivalent raw HTTP client and saving the complete response for file-based analysis. Never choose for the user.
- If the user requests raw Kiwi or decoded JSON, state that desktop MCP does not provide it; do not disguise compact DSL as a substitute.
- If screenshot capture fails during code-generation fallback, continue only with checks that are safe from structure alone and clearly report that visual verification was unavailable.

## Completion checklist

- Compact mode traversed initial `roots`, all `children`, and all `override` values; detached mode traversed `pixTreeNodes` and all `childNode` entries.
- Every used `componentRef` in compact reference analysis was queried until the set stabilized; detached mode did not incorrectly apply that closure.
- Variables, styles, vectors, and assets discovered in component DSL were collected.
- Every variable ID and alias was queried and the alias set stopped growing.
- Style results were deduplicated with the `references` mapping and `$style/...` keys.
- Requested real assets were exported and saved, or failures were reported.
- Every unresolved reference was listed without guessed values.
- For a code-generation fallback, the `design_to_code` failure/unusable result was recorded, DSL and screenshot context were used, and the fallback output continued through normal cleanup and verification.
