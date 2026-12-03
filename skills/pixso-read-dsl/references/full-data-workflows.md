# Complete Semantics and Full-Data Workflows

The examples below use local schemas. For Remote MCP, add the same `file_key` on every call and map reference-query parameters as described in [SKILL.md](../SKILL.md). Use only tools and modes offered by the current connection. Disclose unsupported complete-tree, detachment, component-inventory, or page-enumeration capabilities instead of copying unregistered calls. Without file-enumeration tools, query nodes supplied by the user or returned by tools and do not claim full-file coverage.

## Clarify what "full" means

Never interpret "complete" or "full" as permission to traverse the whole file by default.

| Scope | Calls |
|---|---|
| Compact semantics and queryable references for the current node | `get_node_dsl({ guid, simplify: true })` plus component closure and the `eval_script` variable/style recipes |
| Complete tree-shaped DSL for one node in one response | `get_node_dsl({ guid, simplify: false })` |
| Detach and expand instance children for one node | `get_node_dsl({ guid, isDetachInstance: true })`, only for explicit detachment/expansion requests |
| All variables in the current file | `eval_script` recipe V1 (`pixso.variables.getLocalVariablesAsync()`, retry once after a file switch) |
| All variables in one set | `eval_script` recipe V2 (filter V1 by `variableCollectionId`) |
| All current-file styles | `eval_script` recipe S2 (`getLocal{Paint,Text,Effect,Grid}Styles()`), or S1 to resolve a specific style id |
| All styles with values in a subscribed library | `eval_script` recipe S3 (`pixso.getStylesInLibraryAsync(libraryFileKey)`); pure read, verified in design and preview |
| All variable values in a subscribed library | `eval_script` recipe V3 (`pixso.teamLibrary.getAvailableLibraryVariableCollectionsAsync()` then `getVariablesInLibraryCollectionAsync(collectionKey)`); pure read, verified in design and preview |
| Current-file component inventory | `eval_script` recipe C1 (`pixso.getLocalComponents()`) |
| Complete structure of one component | `get_node_dsl({ guid: componentId })` |
| All variants in one component set | `eval_script` recipe C2 (variant child names) plus `query_nodes({ nodeIds: [{ nodeId, variantName }], searchDepth: 1 })`; use `get_node_dsl({ guid: componentSetId })` when set structure is needed |
| Complete component-set structure | `get_node_dsl({ guid: componentSetId })` |
| Pages and top-level frames | `eval_script` pages recipe (`pixso.root.children`) |
| Full-file node DSL | User confirmation, then batched page/top-level-frame queries |
| Raw Kiwi / decoded JSON | Not provided by the current DSL tool |

Unfiltered inventory recipes (`getLocalVariablesAsync`, the local style getters,
`getLocalComponents`, `getLibraryListAsync`) may return large outputs. Call them
unfiltered or traverse the file only after explicit scope confirmation, and return counts
plus a bounded sample first. The same applies to `getStylesInLibraryAsync` and
`getVariablesInLibraryCollectionAsync` for large libraries; both are pure reads that work
in preview.

## Complete semantics for one node

### Choose a mode

- Use `get_node_dsl({ guid, simplify: true })` by default. It provides dense `roots/refsIndex` data and resolves components, variables, styles, and assets on demand through the reference closure.
- When the user explicitly requests all node-tree data in one response, complete tree-shaped DSL, or no follow-up reference queries, use `get_node_dsl({ guid, simplify: false, isDetachInstance: false })`.
- A `simplify: false` response is the complete tree-shaped DSL for the requested node, not raw Kiwi, decoded JSON, or a snapshot of the whole design file.
- `simplify: false` only changes retrieval for the requested node tree. Full-file variables, styles, component inventory, and all-file node traversal still use their scoped workflows below.
- Only when the user explicitly asks to detach instances, expand instance children, or inspect their contents as ordinary nodes, use `get_node_dsl({ guid, isDetachInstance: true })`. Detachment takes precedence over `simplify`: read expanded instance children from `pixTreeNodes`, expect empty `pixComponentTreeDslNodes`, and retain instance `componentName` when available.
- `isDetachInstance: true` does not return every node property and does not use the compact `roots/refsIndex` parsing or reference-closure workflow. Do not enable detachment to obtain more properties.

### 1. Initial node

```text
get_node_dsl({ guid, simplify: true })
```

Recursively scan all objects and arrays in `roots`, including `children`, `override`, component children, and folded summaries. Collect:

- `componentRef`
- `componentSetRef`
- variable references
- style references
- `vectorRef`
- asset fills and `refsIndex.assets`

`refsIndex` is a fast skeleton index, not a complete resource inventory: instance-internal
nodes and folded vector subtrees may hold styles/variables that are absent from it. Run
recipe V4 when a definitive style/variable id set is required.

### 2. Component fixed point

Maintain `pendingComponents` and `visitedComponents`:

1. Add every `componentRef` actually used by the initial node to pending.
2. Call `get_node_dsl` for one unvisited ID.
3. Scan the new DSL and add new component, variable, style, vector, and asset references.
4. Mark the component visited.
5. Repeat until no new `componentRef` exists.

Do not automatically expand a `componentSetRef` into the whole component set. Query the set only when variant axes/candidates or complete set structure are required.

Instance internals are not expanded by compact DSL and their styles/variables are not
guaranteed to appear in `refsIndex`. When the resource set matters, either continue the DSL
on `componentRef`/`componentSetRef` or run the bounded node resource sweep (recipe V4 in
`eval-script-recipes.md`), which caps nodes/depth and reports `truncated`.

Remote library components are not local nodes. Their definition tree cannot be read with
`get_node_dsl`; report that limitation unless the user lets design editing import the
component into the current file first.

### 3. Variable fixed point

After the component closure stabilizes:

```text
eval_script: resolve each collected variable id with pixso.variables.getVariableByIdAsync
```

Add variable aliases from the returned `valuesByMode` to pending, resolve unvisited
aliases in batches, and use `visitedVariables` to prevent cycles. Retry the first
variable read once when it fails right after a file switch (the error is shaped like
`in getLocalVariablesAsync: <number>`).

Mode handling:

- With `$modeId`, read that mode's entry from the returned variable's `valuesByMode`.
- Without a mode ID, use the first mode declared in the variable collection's `modes`
  order as the desktop-client default convention.
- The same variable may use different modes at different nodes, so resolve final values per reference location rather than caching one global resolved value.
- When the id is not a local variable, resolve it through the subscribed libraries
  (recipe V3): `getAvailableLibraryVariableCollectionsAsync()` returns the enabled library
  collections with their modes, and `getVariablesInLibraryCollectionAsync(collectionKey)`
  returns each variable's `valuesByMode` (mode id → value). This is a pure read that works
  in preview; an import is only needed to bring the variable entity into the file.
- A library variable's DSL id is `<prefix>/<localId>`: pass it directly to
  `getVariableByIdAsync`. Do not match it against `teamLibrary` keys; V3 only supplies
  collection/mode names and values for ids already identified through the DSL.

### 4. Style merge

```text
eval_script: resolve each collected style id with pixso.getStyleByIdAsync
```

Resolve the whole batch in one script (recipe S1), and fall back to the local style
inventory (S2) for local ids. When a style id cannot be resolved locally, read the
subscribed library's style **values** with `pixso.getStylesInLibraryAsync(libraryFileKey)`
(recipe S3) instead of assuming the value is unavailable: it returns every style's raw
published `content` and works in design and preview without an import. Deduplicate by raw
style id; report every unresolved id and do not infer local/remote origin from the id
shape.

### 5. Asset sets

Component DSL may introduce assets absent from the initial node. On every component scan, update:

- `pendingVectors`
- `pendingAssets`
- mappings from asset IDs to containing node IDs

For structural analysis, stop with references. When the user requests files and the connection supports export, follow [Asset export](../SKILL.md#asset-export) to export and download them; otherwise report assets that cannot be delivered.

## Component lookup choices

| Goal | Preferred tool | Notes |
|---|---|---|
| Actual definition used by an instance | `get_node_dsl(componentRef)` | May be a component or concrete variant |
| Containing component set | Current DSL `componentSetRef` | Read the reference first; do not expand by default |
| Variant summary | `refsIndex.componentSets[].variants` | Efficient for variant axes |
| Complete variant inventory | `eval_script` recipe C2 (variant child names) plus `query_nodes({ nodeIds: [{ nodeId, variantName }], searchDepth: 1 })` | Lightweight axes/values, not a full node tree |
| Component-set structure | `get_node_dsl(componentSetId)` | Potentially large |
| Full-file component inventory | `eval_script` recipe C1 (`getLocalComponents`) | Only for inventory/candidate filtering |
| Subscribed library components | `eval_script` recipe C3 (`getLibraryListAsync` / `getLibraryByKeyAsync`) | Inventory only; component definitions require an import (design editing, write) |
| Actual component key of a node | `pixso.getNodeById(id).key`; for an INSTANCE `await node.getMainComponentAsync()` then `.key` (recipe C5) | Authoritative key lookup; list APIs are inventory only (measured 1/152 and 8/152 coverage) |
| Definitive style/variable ids of a subtree | `eval_script` recipe V4 (bounded node resource sweep) | Caps nodes/depth, reports `truncated`; use when `refsIndex` may miss instance-internal resources |
| Subscribed library style values | `eval_script` recipe S3 (`getStylesInLibraryAsync`) | Pure read; `content` is normalized to plugin-standard Paint/Effect/LayoutGrid and text-style fields; works in design and preview, no import |
| Subscribed library variable values | `eval_script` recipe V3 (`teamLibrary` collections/variables) | Pure read with `valuesByMode`; works in design and preview, no import |

Interpret instance properties as direct definition plus `override`: omitted values are inherited, while values in `override` replace definition values. Use `componentNodeRef` to align instance children with definition nodes.

## Full-file batching

When the user explicitly requests full-file node DSL:

1. Enumerate pages with the `eval_script` pages recipe (`pixso.root.children`).
2. Confirm which pages, hidden pages, and component pages are in scope.
3. Query by page or top-level frame.
4. Maintain roots/component/variable/style/asset sets for each batch.
5. Merge global references by ID while retaining first-use and usage locations.
6. Report unqueried pages, failed batches, and possible truncation.

Do not use a component or style inventory as a substitute for the full node tree, and do not label variable/style inventories as full design-node data.

## Host truncation and file-based analysis

Never infer truncation from response byte size. Enter the fallback flow only when either condition applies:

- The IDE/MCP Host explicitly reports that tool output was truncated, clipped, incomplete, or exceeded context limits.
- The user explicitly reports that returned data is incomplete.

Ask the user to choose a fallback; never decide automatically:

1. **Narrow the query.** Query known child nodes in batches, or use `simplify: true` with reference lookups when supported by the schema.
2. **Save the response.** Use the current connection's actual endpoint and authentication with a raw HTTP client to make the protocol calls and save the supported raw response directly to a file. Pass `simplify: false` only when declared by the schema; do not call remote compact output complete tree-shaped DSL.

When saving complete DSL:

- Never hardcode the MCP address or port. Preserve the file identifier and required authentication for remote calls without writing credentials into the deliverable.
- For an SSE response, extract the JSON-RPC payload from `data:`.
- Never inject the complete saved file back into the conversation context.
- Analyze it with file search, structured JSON queries, and bounded reads.
- Return the absolute path of the saved file.

Suggested prompt:

> The IDE/MCP Host truncated the DSL, or you reported incomplete data. Choose either a narrower query supported by the current tool or a response saved through a raw HTTP client for file-based analysis.

## Standard analysis result

When the user asks for DSL analysis, organize the result as follows:

1. **Query context:** GUID, `simplify` mode, `isDetachInstance` mode, MCP tool or saved-file source, which `eval_script` recipes resolved references, and whether the host reported truncation.
2. **Node overview:** `id/type/name`, hierarchy, and major children.
3. **Layout and sizing:** `box/autoLayout/constraints`, positioning, arrangement, spacing, and sizing behavior.
4. **Content and visual properties:** text, typography, fills, strokes, effects, radius, opacity, visibility, images, and vectors.
5. **Component relationships:** `componentRef/componentSetRef/componentNodeRef`, inheritance, variants, and `override`.
6. **Reference resolution:** variables and modes, styles, components, vectors/assets, and queried or unqueried references.
7. **Conclusions and exceptions:** default omissions, inherited fields, unresolved IDs, failures, truncation notes, and suggested follow-up tools.

When the user asks only for raw DSL, return or save it without forcing an analysis report. For a question about one node or property, include only relevant sections. Never claim truncation without an explicit IDE/MCP Host signal or user report.

## Current read-tool boundaries

The consolidated read path (`get_node_dsl` plus the `eval_script` recipes) behaves as follows:

- `eval_script` is a read-level tool: read Plugin APIs work in read-only files and previews; write APIs are rejected by the host there with `This API cannot be used in Preview mode.` This skill never writes.
- `pixso.getLocalPaintStyles()` / `getLocalTextStyles()` / `getLocalEffectStyles()` / `getLocalGridStyles()` return local styles with `id`, `key`, and `name`. Library style **metadata** comes from `getLibraryByKeyAsync` (S3), and library style **values** come from `pixso.getStylesInLibraryAsync(libraryFileKey)` (S3) — a pure read that works in design and preview and needs no import.
- `pixso.getLocalVariablesAsync()` / `getLocalVariableCollectionsAsync()` return local variables/collections. The first call after a file switch can fail transiently; retry once. Library variable values come from `pixso.teamLibrary.getAvailableLibraryVariableCollectionsAsync()` / `getVariablesInLibraryCollectionAsync(collectionKey)` (V3), which returns `valuesByMode` and works in design and preview without an import.
- `pixso.getLocalComponents()` returns local components and local component sets. Subscribed-library inventories come from `getLibraryListAsync` / `getLibraryByKeyAsync`. Component definitions still require an import (a design-editing write); style/variable values do not.
- `pixso.comment.read` is not used by this skill; comments belong to design editing.
- `pixso.getStyleByIdAsync` on a remote style id is code-confirmed but not device-verified; when it fails, read the library's style values with S3 instead of reporting the value as unavailable.
- Unknown or unmatched ids must be reported as unresolved; do not invent definitions for them.

Compatibility rules:

- Inspect actual response structure rather than assuming it from a tool name.
- Query in batches and map results by id.
- Report uncertain data instead of rewriting or fabricating App responses.

These are desktop-client boundaries. This skill does not change App tools; fix them only in a separate `pixso-client-app` task and plan.

## Completion conditions

Complete current-node semantics only when:

- initial roots, all `children`, and all `override` values were scanned;
- `pendingComponents` is empty and component closure reached a fixed point;
- `pendingVariables` is empty and alias closure reached a fixed point;
- if the requested scope includes instance internals or folded vectors, the bounded resource
  sweep (V4) ran or the coverage gap was reported;
- style ids were resolved, or their subscribed-library values were read through S3, or they were reported as unresolved;
- every vector/asset introduced by component DSL entered the asset sets;
- requested files were exported or failures were recorded; and
- every unresolved ID was reported without guessed values.
