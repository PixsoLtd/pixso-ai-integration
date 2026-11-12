---
name: pixso-component-config
description: "Generate or update Pixso Design-to-Code component parser JSON (`componentParsers` / component config) from the current Pixso desktop file, its local and subscribed-library component inventory, or an open source component library. Also used as the generate-config step inside the code-generation flow. Use when the user asks to create, extract, draft, validate, or update component parser config JSON. Always confirm the target code resource first, fetch current-file component facts through the Pixso MCP surface (`read_component_config_data`, `eval_script`, `query_nodes`, `get_node_dsl`), inspect representative node DSL before complex mappings, and never generate mappings from cached data, stale output, or guesses."
disable-model-invocation: false
references:
  - ./references/component-parser-json.md
  - ./references/component-parsers.md
  - ./references/component-config-tutorial.md
  - ./references/eval-script-recipes.md
---

# Pixso Component Config

Use this skill to generate Pixso Design-to-Code component parser config JSON. The goal is to map stable Pixso component families to target code components, imports, props, text, icons, child traversal, object data, and table data rules.

## Tool Surface

The external Pixso MCP surface has fifteen discoverable tools: `get_mcp_server_info`, `get_design_context`, `get_metadata`, `fetch_context`, `query_nodes`, `apply_design`, `eval_script`, `get_node_dsl`, `get_export_image`, `get_screenshot`, `read_component_config_data`, `code_to_design`, `refine_generated_code`, `get_prototype_context`, and `apply_prototype_interactions`; `design_to_code` remains as a hidden compatibility tool callable by name. Remote MCP exposes the same discoverable set.

This skill generates component parser config from `read_component_config_data`, the current-file component-family interface, and reads supporting node structure with `get_node_dsl` and `query_nodes`. The tool `read_components` is **retired** together with the other retired read/write helpers of the pre-consolidation surface: it does not exist, so never call it and never claim you called it. `read_component_config_data` is retained because its families come from the host DSL/D2C pipeline (`componentNormName`/`aliasName`/`propDefMap`/`attr`/`subLayers`); `eval_script` can only approximate that data, so the eval-script component inventory is the fallback path described in [references/eval-script-recipes.md](references/eval-script-recipes.md).

## Session Handshake (blocking, before the first call)

Before the first Pixso MCP tool call in a task, call `get_mcp_server_info()` once. Check once per session; do not repeat it before every tool call.

1. This skill requires `requires: { "pixso": ">=3.0.10", "mcpSchema": 3 }`. Read `editorVersion` (Pixso version) and `schemaVersion` (tool-contract version, may be absent) from the response.
2. If `editorVersion` is `v0.0.0`, empty, or unparsable (a development placeholder), skip the version gate, state that the current Pixso version cannot be confirmed, and continue the task.
3. If `editorVersion` is known and lower than `3.0.10`, tell the user clearly: "Current Pixso editorVersion is X; this skill requires Pixso >= 3.0.10. Upgrade Pixso or use a matching skill version." Do not perform write operations before the user confirms.
4. If the response contains `schemaVersion` and it is not `3`, tell the user that the skill or the client must be updated, and stop write operations.
5. If the response has no `schemaVersion`, report "the current client does not declare a tool-contract version", record a warning, and continue. Never block read-only flows for this reason.
6. The same response may report `deploymentType`, `seat`, `filePermission`, and `skills.recommendedTag`. Use `filePermission` when explaining why writes are rejected, and ignore missing optional fields.
7. Remote MCP also exposes `get_mcp_server_info` (it runs in a sandboxed headless browser); call it once at session start like Desktop/VSCode. Remote MCP does not enforce the handshake gate: if the call is unavailable, state that the handshake information is unavailable, never fabricate a version, and continue.
8. When a non-info tool call is rejected because the session has not completed the handshake, the client returns a message localized to the client language that consistently asks you to call `get_mcp_server_info()` first and then retry (there is no dedicated error code). Call `get_mcp_server_info()` in the same session, then retry the original call. Do not open a new session to bypass it.

## First-Action Gate

Before generating JSON, resolve which code resource the current Pixso file should map to:

- If the user already specified a target library, package, repo, resource path, or documentation link, use it and do not ask again.
- Otherwise ask:
  `Which code resource should this Pixso file map to for component config generation? 1. A local component library, in which case provide the resource path; 2. An open source component library, in which case provide the library name, documentation link, or local docs path.`
- If the user chooses `1` without a path, ask for the local resource path before continuing.
- If the user chooses `2` without enough information, ask for the library/package name and official documentation link or local docs path before continuing.

## Pixso MCP Hard Gate

Before generating any component config, verify Pixso MCP connectivity and fetch current-file component facts with the injected Pixso MCP tools:

```text
get_mcp_server_info({})                                     # session handshake, once per task
read_component_config_data({})                              # MAIN PATH: current-file component families (no arguments)
fetch_context({ "include_schema": false })                  # current file context; also refreshes client token stores
query_nodes({ "nodeIds": ["<node id>"], "searchDepth": 1 }) # id resolution and targeted reads
get_node_dsl({ "guid": "<node_id>" })                       # representative node sampling
```

`read_component_config_data({})` is the main path: read its families first (see "Current-File Component Facts"). The eval-script recipes are only the fallback for when that interface is unavailable; read [references/eval-script-recipes.md](references/eval-script-recipes.md) before writing any fallback inventory script. Keep every script scoped and return counts plus bounded samples; never dump the whole file or a whole library.

If injected tools are unavailable, use the fallback script bundled with this skill. Resolve the script path from this `SKILL.md` directory, not from an old external toolbox path. From the repository root, the command is:

```powershell
node --experimental-strip-types .\skills\pixso-component-config\scripts\fetch-pixso-components.ts --summary-only --max-families 80
```

The fallback script calls `eval_script` over the local MCP HTTP endpoint after the `get_mcp_server_info` handshake; it is a fallback inventory path, not a substitute for `read_component_config_data`. Fetch representative node DSL through the same script:

```powershell
node --experimental-strip-types .\skills\pixso-component-config\scripts\fetch-pixso-components.ts --node-dsl "59194:149"
```

Default MCP endpoint: `http://127.0.0.1:3667/mcp`. If Pixso uses another port, pass `--mcp-url`.

If Pixso MCP cannot connect, or a required MCP call for the current workflow (`read_component_config_data`, or `get_node_dsl` / `query_nodes` sampling; `eval_script` inventory in the fallback path) fails in both the injected-tool and the fallback-script paths, stop. Do not continue from cached data, stale output, inferred component names, or manual guesses. Ask the user to open the current Pixso desktop file, enable MCP, confirm endpoint/port, and retry.

## Current-File Component Facts (read_component_config_data)

Call `read_component_config_data({})` to fetch design-side component data required for config generation from the current file. This interface is the dedicated entry point for component config and the main path of this skill. It takes no arguments and returns one item per local component family:

```text
{ id, name, key, propDefMap?, attr?, children?, subLayers? }
```

- Component sets use `children` (variant children); standalone components use `subLayers` (child-layer candidates) and may carry `attr`.
- `key` comes from the host DSL/D2C pipeline (`componentNormName || aliasName || name`); prefer it as the component config key.
- `id` is the local node id; use it only for follow-up `query_nodes` / `get_node_dsl`, never as the config key.

Usage rules:

- Treat each returned array item as a component family that can receive one config rule; variants in a `componentSet` live under the item's `children`, so do not use variant names as component-family keys.
- Prefer the item's `key` as the component parser config key; use `name` only as the original design-side name and manual review aid.
- Use `propDefMap` to identify design-side variant / props axes, then combine those facts with target component-library props documentation to generate `props.mappings`.
- Use `attr` as visual-attribute candidates; generate `attr` config only when the visual attribute clearly maps to target component prop semantics.
- Use `subLayers` as a child-layer candidate summary. First-level `subLayers` define the valid scope for `traverse.filter`; deeper `children` can help identify `text.nodeName`, icon candidates, `object`, and `tableData` structure.
- `subLayers.type` is the raw DSL `node.type`; do not infer slots or icons from `type` alone. Slot / icon rules must be confirmed from layer names, the target code component API, and representative node DSL when needed.
- For large component sets, use this interface result first for candidate filtering and summary judgment; do not call `get_node_dsl` for every variant. Only sample representative node DSL when the interface data is insufficient to confirm complex fields.

### Fallback: eval_script component inventory

Use the fallback only when `read_component_config_data` is unavailable in the current environment (for example the client rejects the call or does not expose it) or its response is missing required fields. The fallback cannot fully rebuild the host-pipeline `key` / `attr` / `subLayers` data, so report in the final response that the request used the fallback path.

1. **Enumerate component families with `eval_script`.** Run recipe CC1 (`pixso.getLocalComponents()`, verified on a real client) to get local components and component sets with `nodeId`, names, types, and variant children. Use recipe CC4 when the file also places instances of subscribed-library components.
2. **Read design-side prop axes.** Run recipe CC3 to read `componentPropertyDefinitions` from a component node (code-confirmed; unverified on device) and identify variant / boolean / text / instance-swap axes. When the property API is unavailable, derive axes from the variant child names returned by CC2, for example `Type=Primary,Size=Large`, and state that the axes came from child names.
3. **Sample representative DSL with `get_node_dsl`.** Use the sampled compact DSL child tree for the direct child-layer, text, icon, object, and table structure that the interface returns as `subLayers`.

Fallback rules:

- Treat each local component set or standalone component as one component family that can receive one config rule. Variants of a component set live under the set, so never use variant names as component-family keys.
- Use a normalized component family name as the config key candidate; the fallback script already applies the normalization rules below. Use `id` only for follow-up `query_nodes` / `get_node_dsl`, never as the config key.
- Derive visual attributes only from sampled DSL or `query_nodes` fields, and emit `attr` only when a visual attribute clearly maps to target component prop semantics.
- First-level children in the sampled DSL define the valid scope for `traverse.filter`; deeper children help identify `text.nodeName`, icon candidates, `object`, and `tableData` structure.
- The raw layer type comes from the DSL `node.type`. Do not infer slots or icons from `type` alone; confirm slot / icon rules from layer names, the target code component API, and representative node DSL when needed.
- For large files, use the CC1 / CC4 inventory first for candidate filtering and family counting; do not call `get_node_dsl` for every variant. For variant-sensitive components, sample the default variant and one non-default variant.
- If an inventory script fails, retry once after a file switch, then stop. Never invent component families, variant axes, or keys.

## Required References

Read the bundled references as needed:

- Read [references/component-parser-json.md](references/component-parser-json.md) for every config generation task to confirm schema and safe defaults.
- Read [references/component-parsers.md](references/component-parsers.md) when generating or validating complex fields such as `props.mappings`, `icon.childComponent`, `attr`, `traverse`, `object`, `tableData`, `@icons`, or `@text`.
- Read [references/eval-script-recipes.md](references/eval-script-recipes.md) only when entering the fallback inventory path or when a fallback script fails.
- Read [references/component-config-tutorial.md](references/component-config-tutorial.md) only when examples are useful for explaining, debugging, or authoring a complex parser rule.

## Required Workflow

1. **Resolve the target code resource.** Choose local component library mode or open source component library mode.
2. **Gather code facts.** Read the user's plan, docs, `package.json`, exports, component directories, props definitions, and style entry. Do not guess imports when a repo is available.
3. **Fetch current-file component facts.** Call `read_component_config_data({})` to get component families, design-side props, attr, and child-layer candidates. Only when that interface is unavailable or its response is missing required fields, use the `eval_script` fallback recipes (CC1, CC2, CC3 for prop axes, optionally CC4) or the fallback script to get raw components, variant axes, and library facts. Do not use retired tools.
4. **Sample node DSL as needed.** For `text`, `icon`, `attr`, `traverse`, `object`, or `tableData` fields that the inventory still cannot confirm, inspect representative `nodeIds` with `get_node_dsl`; do not make DSL sampling the default full workflow.
5. **Normalize component families.** Use stable family names as config keys, not variant sample names.
6. **Generate JSON.** Output the component parser object directly. Do not wrap it in `codeOptions` unless the user explicitly asks.
7. **Report manual completion items.** Put private, helper, legacy, unknown, and unverified families into a "Manual Completion List".
8. **Validate output.** Confirm the JSON parses with `JSON.parse` and state whether `codeOptions` is absent.

## Code-generation handoff

When entered from the code-generation flow, still generate JSON with this skill; skip the first-action gate if the user already named a target library. If the user gave a path, write there; if the code-generation flow needs a file on disk, write `.pixso/component-parsers.json` (create the directory if needed). If `.pixso/config.json` already sets `componentParsers`, write to that path. If code still needs to be generated, hand the JSON to `pixso-design-to-code`, continue its selected default or legacy workflow, and pass the JSON as the `componentParsers` object to the corresponding code-generation tool.

## Component Family Normalization

- When using `read_component_config_data` (main path), use the returned item's `key` as the component config key candidate.
- When using the fallback script with `--summary-only`, use `families[].name` as the processed component config key; `families[].kind` distinguishes `component-set` from `component`, and `families[].variantPropMap` lists variant axes with their values derived from the component-set children (or the component property definitions when the client exposes them).
- When using the fallback `eval_script` inventory (CC1), use the returned component or component-set `name` as the config key candidate; `type === "COMPONENT_SET"` marks a component set. Use `id` only for follow-up reads.
- When using `query_nodes` as a fallback enumeration, use `name` of each returned component or component set as the config key candidate; use `id` only for follow-up reads.
- Library entries from CC4 are inventory facts only: use their `name` for recognition and their `key` only as a library asset reference. Never treat a library `key` as a local node id or a config key.
- The fallback inventory and fallback script return component-set and standalone-component entries without `rawNames` / `keySources` / page information; do not use raw variant names or variant samples as keys.
- Treat variant `name` values such as `Size=small, State=disabled` as variant samples, not component family names.
- The fallback script applies generic component-name normalization: strip angle brackets, remove invalid component-name characters, and remove leading digits.

## Target Resource Modes

### Local Component Library

When the user provides a local path, treat it as a candidate code resource. First locate the real component-library boundary, then map components. Do not assume the path itself is the package root, and do not assume the library is Vue, React, or any fixed directory layout.

Use this general discovery order:

1. **Locate the library root.** From the user-provided path, search inward or upward for package/workspace signals such as `package.json`, `pnpm-workspace.yaml`, lockfiles, `rush.json`, `turbo.json`, `nx.json`, `lerna.json`, `tsconfig.json`, `vite.config.*`, `rollup.config.*`, and `unbuild.config.*`. In a monorepo, identify the package that actually exposes components instead of using the repo root directly.
2. **Confirm package identity.** Read the candidate package manifest for package name, version, `main` / `module` / `types` / `exports`, files, peer dependencies, dependencies, and style side effects. Do not infer package name from the directory name.
3. **Confirm public exports.** Follow manifest entry points, `src/index.*`, `components/index.*`, barrel exports, plugin installers, auto-import resolvers, or documentation examples to identify public component names and import paths.
4. **Identify framework and component shape.** Determine from source whether the package uses Vue SFC, Vue TSX, React, Web Components, Svelte, headless hooks, or mixed implementations. Read only the component rules relevant to the current target framework.
5. **Read component APIs.** Prefer type definitions, props schemas, variant / size / status constants, emits/events, slots, compound subcomponents, and icon handling. Common files include `props.*`, `types.*`, `interface.*`, `constants.*`, component entries, component implementations, and generated `.d.ts`.
6. **Confirm styles and dependencies.** Read style entry points, on-demand style paths, CSS variables, theme tokens, icon packages, peer dependencies, and whether a global import is required. Emit `__mainImports__` / `__package__` only when the config should be installable and runnable.
7. **Sample real usage.** Search demos, stories, docs, tests, or examples to confirm real tags/component names, prop values, slot syntax, icon syntax, and compound component usage.
8. **Limit read scope.** Start with manifests, entry points, and a few representative components; inspect implementations only when mapping fields are unclear. Do not traverse the entire repo before making initial decisions.

If the path points to an application rather than a component library, first find the actual component package that the app depends on or references locally. If that cannot be determined, ask the user which local package to map.

If source, types, examples, or docs conflict, prefer public exports and official examples. Put unresolved conflicts into the manual completion list.

### Open Source Component Library

When the user provides an open source library name, docs link, or local docs path, read official docs or local docs before generating imports, tag names, prop mappings, style entries, or package entries. Element Plus and Ant Design Vue are examples, not defaults.

If local source or documentation does not establish package, import, tag, or prop conventions, ask for those facts instead of guessing.

## JSON Generation Rules

- Output the component parser object directly; do not wrap it in `codeOptions` by default.
- Add `__imports__` for every emitted `name` tag.
- Add `__mainImports__` and `__package__` only when the target project needs them or the user asks for a complete installable config.
- Add `@icons` only if icon-prefixed layers or icon components are present.
- For each stable component family, emit only verified `name`, `props`, `text`, `icon`, `attr`, `traverse`, `object`, or `tableData` fields.
- When Pixso variant prop names or enum values differ from the target component library API, use `props.mappings` for key/value mapping. Mapping facts must come from `propDefMap` (main path) or the fallback prop axes (CC3) / variant children (CC2), the sampled DSL, and target library prop docs; never guess.
- Do not fabricate `nodeName`, visual `attr.mappings`, `props.mappings`, or imports.

## props.mappings Rules

Use when design variant **prop names** or **enum values** differ from the target UI library API. The engine reads `aliasName || name` and `aliasValue || value`. **Outer mapping keys must match the source prop name exactly (case-sensitive)**, unlike component-family key normalization.

| Form | Meaning |
|------|---------|
| `"modelValue": "value"` | Rename prop key only |
| `"type": { "Primary": "primary" }` | Map values only (like `attr.mappings`) |
| `"Type": { "name": "type", "values": { "Primary": "primary" } }` | Rename key and map values |
| `"DocTag": ""` or `{ "name": "" }` | Suppress entire variant axis (no output for any value) |
| `"values": { "secondary": "" }` | Suppress only that mapped value |

Example (design prop `Type`, value `Primary` to output `type="primary"`; `secondary` suppressed):

```json
{
  "button": {
    "name": "el-button",
    "props": {
      "mappings": {
        "Type": {
          "name": "type",
          "values": {
            "Primary": "primary",
            "Success": "success",
            "secondary": ""
          }
        }
      }
    }
  }
}
```

When generating:

- If the variant already has `aliasName: "type"`, use outer key `"type"`, not `"Type"`.
- Value mapping keys must match **`aliasValue || value`** as read from DSL; if alias already yields `primary`, do not use `"Primary"`.
- Use **`props.filter` only for cross-prop generic values** (`md`, `default`, `false`). Do not put prop-specific defaults (for example, `secondary`, `medium`, `normal`) in filter.
- To suppress a **specific value**, map it to `""` in `values`. To suppress an **entire variant axis**, use `"PropName": ""` or `{ "name": "" }`.
- `props.filter` runs **before** mappings; empty-string suppress runs **after** mappings.
- Emit mappings only when variant names/values and target prop semantics are confirmed from the inventory, node DSL, or docs; otherwise list the family for manual completion.

## Node DSL Inspection

- After calling `read_component_config_data`, first use the returned `subLayers` to judge direct child-layer names, text layers, and nested structure; call `get_node_dsl` only when required details are missing or complex structures need review. When the fallback inventory is used instead, derive the same judgment from the sampled DSL child tree.
- Choose representative node IDs from the `read_component_config_data` `id` values, the fallback inventory `id` values, or the fallback script `families[].id` (component-set or component id); for a remote library key, resolve it to a local node first with `query_nodes` if the component is imported, otherwise report the remote definition as unavailable. Start with one representative node per component family; for variant-sensitive components, inspect at least the default variant and one non-default variant.
- Pass the value exactly as `guid` even though it comes from a node id:

```text
get_node_dsl({ "guid": "59194:149" })
```

- Parse JSON from `result.content[0].text` for `read_component_config_data` and `get_node_dsl` when using injected MCP tools. The fallback script already parses this text and prints JSON.
- Expect compact DSL. Treat `roots` as the requested node tree and recursively inspect `children`; `refsIndex` contains lightweight variable, style, component-set, vector, and image references rather than complete definitions.
- For component instances, follow `componentRef` to the component or concrete variant, use `componentSetRef` for the containing set, align instance children with definition nodes through `componentNodeRef`, and read instance differences from `override`. Query required `componentRef` values recursively instead of inferring structure from legacy DSL fields.
- Use real layer names under `roots` / `children`, together with `componentNodeRef` and `override` when needed, to decide stable `text.nodeName`, `icon.nodeName`, slot/traverse rules, `object` mappings, and `tableData` structure.
- Resolve variable, style, and asset definitions through `eval_script` recipes using IDs from `refsIndex`. Do not treat compact DSL as a complete raw file or call default/inherited field omission data loss.
- Use visual properties from node DSL for `attr` only when they map cleanly to documented target component prop semantics.
- Do not call `get_node_dsl` for every raw component unless needed; sample enough variants to confirm layer names and state-dependent structure.
- If one node id fails, try another `nodeIds` entry from the same family. If all fail, put that family in the manual completion list instead of fabricating rules.

## Output Contract

Return, in order:

1. A valid JSON code block containing only the generated component parser config.
2. A short "Manual Completion List".
3. A verification note stating whether `JSON.parse` passed and whether `codeOptions` is absent.

Do not write a config file unless the user explicitly provides a file path, or the code-generation flow needs it on disk (write `.pixso/component-parsers.json`, or the path already set in `config.json`).

## Completion Checklist

Before the final response, verify:

- the target local or open source component library is resolved;
- required references were read, including [references/eval-script-recipes.md](references/eval-script-recipes.md) when the fallback inventory path was used;
- current-file component facts were fetched through Pixso MCP (`read_component_config_data`, or the `eval_script` inventory recipes plus `get_node_dsl` sampling / the fallback script when the interface was unavailable);
- component families needing complex fields had representative node DSL inspected, or were listed for manual completion;
- imports, tag names, props, style entries, and package entries come from source or documentation facts;
- output JSON parses;
- `codeOptions` was not added by default;
- counts were reported for raw components, component families, generated rules, and skipped/manual families.
