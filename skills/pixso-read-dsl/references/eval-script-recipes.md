# eval_script recipes for reading DSL references

`get_node_dsl` stays the primary structural tool for this skill. The retired MCP read
tools (`read_variables`, `read_styles`, `read_components`, `get_top_level_frames`) are no
longer part of the current surface, so reference resolution and file-level inventories
run through `eval_script` and `query_nodes`. (`read_component_config_data` remains an
external tool for component parser config; it is owned by `pixso-component-config`.)

## How `eval_script` behaves in the consolidated external tool surface

- `eval_script` is registered as a read-level tool. It is allowed in read-only files and
  preview state; read Plugin APIs execute there.
- Write APIs are rejected by the host in preview/read-only editors with a message like
  `This API cannot be used in Preview mode.` This skill is read-only: never attempt a
  write, and if the user asks for one route them to `pixso-design-editing`.
- Every call runs against the current `pixso` global, may use top-level `await`, and must
  return a JSON-compatible value. `console.log` output is not returned.
- Keep responses scoped: return counts plus bounded samples first, then re-read with a
  name/id filter. Never dump a whole node tree or a whole library.
- A `verified: false` top-level result is a failure even if the script reports success.
  Here that mainly applies to read-back checks; treat a mismatch as a failed read.

## Verification legend

| Mark | Meaning |
|---|---|
| Verified | Confirmed on a real Pixso client with external MCP. |
| Code-confirmed | Confirmed in the Pixso client source but not yet exercised on device. |
| Unverified | Not exercised; report it as unconfirmed until run on a real file. |

---

## Pages and file scope (replaces `get_top_level_frames`)

**Verified.**

```js
const pages = (pixso.root.children || []).map((page) => ({
  id: page.id,
  name: page.name,
  type: page.type,
  childCount: (page.children || []).length,
  visible: page.visible,
}));
return { scope: "file", pageCount: pages.length, pages };
```

- Use this only after the user confirms a full-file or per-page scope.
- `pixso.currentPage` is async: `const page = await pixso.currentPage;`.
- Current selection, when a user asks to inspect "the selection":

```js
const page = await pixso.currentPage;
const selection = page.selection || [];
return {
  pageId: page.id,
  pageName: page.name,
  selected: selection.map((node) => ({ id: node.id, name: node.name, type: node.type })),
};
```

**Code-confirmed** for `page.selection`.

## Variables

### V1. Resolve a `variable:<id>` DSL reference

**Code-confirmed** for `getVariableByIdAsync` (the client exposes both
`getVariableByIdAsync` and the deprecated `getVariableById`).

```js
const id = "12:3"; // raw id from refsIndex.variables[].id
const variable = await pixso.variables.getVariableByIdAsync(id);
if (!variable) return { status: "unresolved", id };
const collection = await pixso.variables.getVariableCollectionByIdAsync(
  variable.variableCollectionId
);
return {
  id: variable.id,
  name: variable.name,
  resolvedType: variable.resolvedType,
  collectionId: variable.variableCollectionId,
  collectionName: collection && collection.name,
  modes: collection ? collection.modes : [],
  valuesByMode: variable.valuesByMode,
};
```

- Mode handling: for `variable:<id>$<modeId>`, read that mode's entry from
  `valuesByMode`. Without a mode id, use the collection's first declared mode and state
  that convention.
- Alias handling: a value that starts with `$` is an alias; resolve it through its own
  id with the same call until the alias set stops growing. Track visited ids to stop
  cycles.
- A library variable's DSL id has the form `<prefix>/<localId>`: pass that id directly to
  `pixso.variables.getVariableByIdAsync(dslId)`. Do not match it against `teamLibrary`
  keys; `teamLibrary` (V3) only supplies collection/mode names and `valuesByMode`.
- If the raw id cannot be resolved, fall back to a scoped listing and report the id as
  unresolved rather than inventing a value:

```js
async function readWithRetry(fn, attempts = 2) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }
  }
  throw lastError;
}

const variables = await readWithRetry(() => pixso.variables.getLocalVariablesAsync());
return {
  count: variables.length,
  variables: variables.map((variable) => ({
    id: variable.id,
    name: variable.name,
    resolvedType: variable.resolvedType,
    collectionId: variable.variableCollectionId,
  })),
};
```

**Verified** for the local variable getters, except that the first call after a file
switch can fail with `in getLocalVariablesAsync: <number>` and must be retried once.

### V2. All variables in one set

**Code-confirmed.**

```js
const collections = await pixso.variables.getLocalVariableCollectionsAsync();
const target = collections.find((collection) => collection.name === "<set name>");
if (!target) return { status: "not_found" };
const variables = await pixso.variables.getLocalVariablesAsync();
return {
  collection: { id: target.id, name: target.name, modes: target.modes },
  variables: variables
    .filter((variable) => variable.variableCollectionId === target.id)
    .map((variable) => ({
      id: variable.id,
      name: variable.name,
      resolvedType: variable.resolvedType,
      valuesByMode: variable.valuesByMode,
    })),
};
```

The old `read_variables({ variableSetId })` behavior maps to this filter. Report the
count first for large sets.

### V3. Variables in subscribed libraries (pure read)

**Verified on device in design and preview.** Library variable values are read through the
`pixso.teamLibrary` namespace; no import is required.

```js
const collections = await pixso.teamLibrary.getAvailableLibraryVariableCollectionsAsync();
const selected = collections.filter((collection) =>
  /color|brand|token/i.test(collection.name)
);
const result = [];
for (const collection of selected) {
  const variables = await pixso.teamLibrary.getVariablesInLibraryCollectionAsync(
    collection.key
  );
  result.push({
    name: collection.name,
    key: collection.key,
    libraryName: collection.libraryName,
    defaultModeId: collection.defaultModeId,
    modes: collection.modes, // [{ modeId, name }]
    variables: variables.map((variable) => ({
      name: variable.name,
      key: variable.key,
      resolvedType: variable.resolvedType,
      description: variable.description,
      scopes: variable.scopes,
      valuesByMode: variable.valuesByMode, // modeId -> value
    })),
  });
}
return { collectionCount: collections.length, selectedCount: result.length, collections: result };
```

- Only variable collections of libraries enabled/subscribed for the current file are
  returned (Figma "enabled libraries" semantics). `[]` means the file has no enabled
  library variable collections, which is a normal empty result, not an error.
- `valuesByMode` is keyed by mode **id**: colors are `{ r, g, b, a }` with 0-1 components,
  aliases are `{ type: "VARIABLE_ALIAS", id }`, and other values are numbers, strings, or
  booleans. Map mode ids to names with the collection's `modes` array; do not assume a mode
  order.
- Preview/read-only works because the client falls back to the enabled libraries' published
  data when the variable service has no library data (verified on device).
- This is a pure read. Import (`importVariableByKeyAsync`) is a design-editing write used
  only to add the variable entity to the current file; reading a value never needs it.
- When a DSL `variable:<id>` reference cannot be resolved locally, check whether it belongs
  to a subscribed library and map it through V3 by variable key/name before declaring it
  unresolved. An unknown collection key returns `[]` rather than throwing.
- A library variable's DSL id has the form `<prefix>/<localId>`. Pass that id **directly**
  to `pixso.variables.getVariableByIdAsync(dslId)`; the prefix is the variable asset key,
  not a `teamLibrary` collection/variable key. Do not try to match the DSL id against
  `teamLibrary` keys — use `teamLibrary` (V3) only to supply collection/mode names and
  `valuesByMode` for variables already identified by DSL/plugin ids.

### V4. Bounded node resource sweep (style and variable ids)

**Verified on device for resource coverage** (task-25 measured the same Plugin API fields
on node `79:65397`: `refsIndex` listed 1 style / 15 variables, while the tree held
3 styles / 16 variables — the extra ones were inside an instance). Use this when the user
needs a definitive style/variable id set instead of the compact skeleton index.

```js
const rootId = "79:65397";
const MAX_NODES = 4000;
const MAX_DEPTH = 32;
const STYLE_FIELDS = [
  "fillStyleId",
  "strokeStyleId",
  "textStyleId",
  "effectStyleId",
  "gridStyleId",
];

const root = await pixso.getNodeByIdAsync(rootId);
if (!root) return { status: "not_found", rootId };

const styleIds = new Set();
const variableIds = new Set();
let visited = 0;
let depthLimitHit = false;
const stack = [{ node: root, depth: 0 }];

while (stack.length > 0 && visited < MAX_NODES) {
  const { node, depth } = stack.pop();
  if (depth > MAX_DEPTH) {
    depthLimitHit = true;
    continue;
  }
  visited += 1;
  for (const field of STYLE_FIELDS) {
    const value = node[field];
    if (typeof value === "string" && value) styleIds.add(value);
  }
  const bound = node.boundVariables;
  if (bound && typeof bound === "object") {
    for (const value of Object.values(bound)) {
      const aliases = Array.isArray(value) ? value : [value];
      for (const alias of aliases) {
        if (alias && alias.type === "VARIABLE_ALIAS" && alias.id) {
          variableIds.add(alias.id);
        }
      }
    }
  }
  for (const child of node.children || []) {
    stack.push({ node: child, depth: depth + 1 });
  }
}

return {
  rootId,
  visited,
  truncated: visited >= MAX_NODES || depthLimitHit,
  styleIds: [...styleIds],
  variableIds: [...variableIds],
};
```

- Resolve the collected ids with recipe S1 (`getStyleByIdAsync`) and V1
  (`getVariableByIdAsync`); library ids can be resolved the same way (see the V1 note on
  `<prefix>/<localId>`), and V3 only adds collection/mode names and values.
- Always return `visited` and `truncated`. When `truncated` is true, say the sweep is
  incomplete; never report the sets as the complete file resource inventory.
- Instance-internal nodes are reachable through the Plugin API tree even though compact DSL
  does not expand them. If a node type does not expose children in the current build,
  report the gap instead of inventing ids.
- Compare with `refsIndex` and report the delta when it matters (for example "refsIndex
  missed 2 styles and 1 variable that are used inside instances").
- The sweep is read-only and works in read-only/preview files; it does not change nodes or
  make styles bindable.

## Styles

### S1. Resolve a `style:<id>` DSL reference

**Code-confirmed** for `getStyleByIdAsync`; not device-verified for remote style ids.

```js
const id = "3:4"; // raw id from refsIndex.styles[].id
const style = await pixso.getStyleByIdAsync(id);
if (!style) return { status: "unresolved", id };
return {
  id: style.id,
  key: style.key,
  name: style.name,
  remote: await style.remote,
  type: style.type,
};
```

- Add the type-specific payload when needed: `.paints` for paint styles, `.effects` for
  effect styles, `.layoutGrids` for grid styles, typography fields (`fontSize`,
  `fontName`, `lineHeight`, `letterSpacing`, ...) for text styles.
- A text style controls the properties it defines; text properties outside the style
  still come from the node.
- If the id does not resolve, check whether the style belongs to a subscribed library and
  read the library's style values with S3 before declaring it unresolved. Do not infer
  origin from the id shape.

### S2. Local style inventory

**Verified** for the four local style getters (this was the local half of
`read_styles`).

```js
function summarize(style) {
  return { id: style.id, key: style.key, name: style.name, type: style.type };
}
const paint = pixso.getLocalPaintStyles().map(summarize);
const text = pixso.getLocalTextStyles().map(summarize);
const effect = pixso.getLocalEffectStyles().map(summarize);
const grid = pixso.getLocalGridStyles().map(summarize);
return {
  counts: {
    paint: paint.length,
    text: text.length,
    effect: effect.length,
    grid: grid.length,
  },
  paint,
  text,
  effect,
  grid,
};
```

- Grid styles have no `apply_design` style slot; they can only be applied by a write
  through `node.gridStyleId` in an editable file (see `pixso-design-editing`).
- Deduplicate a requested batch with the DSL `refsIndex.styles[].id` values; report every
  id that remains unresolved.
- For a large file, return counts plus the first 20 entries per type and ask before
  returning the full inventory.

### S3. Subscribed library styles: metadata and values

**Verified** (`getLibraryListAsync` / `getLibraryByKeyAsync` for metadata,
`getStylesInLibraryAsync` for values; the latter verified on device in design and preview).

```js
const libraries = await pixso.getLibraryListAsync();
return {
  count: libraries.length,
  libraries: libraries.map((library) => ({
    key: library.key,
    name: library.name,
    subscribed: library.subscribed,
  })),
};
```

```js
const library = await pixso.getLibraryByKeyAsync("<library key>");
return {
  name: library.name,
  key: library.key,
  subscribed: library.subscribed,
  styles: (library.styles || []).map((style) => ({
    name: style.name,
    key: style.key,
    type: style.type,
  })),
};
```

`getLibraryByKeyAsync` returns style metadata only. For the actual values of every style in
a library, read the library by key; this is a pure read that needs no import:

```js
const styles = await pixso.getStylesInLibraryAsync("<library key>");
if (styles === null) return { status: "library_not_found" };
return {
  count: styles.length,
  styles: styles.map((style) => ({
    name: style.name,
    key: style.key,
    type: style.type, // "PAINT" | "TEXT" | "EFFECT" | "GRID" | "EXPORT" | "NONE"
    description: style.description,
    content: style.content, // normalized plugin-standard content, or null
  })),
};
```

- Return values: `null` for a library that is not in the current file's library list or was
  reported as not found; `[]` for a library with no styles; the current file's own key
  rejects with `Please do not enter the current file key`.
- `content` is already normalized to plugin-standard types: `fillPaints` is a plugin
  `Paint[]` (string `type`/`blendMode`, color 0-1, standard opacity/visibility/gradient
  structure), `effects` is a plugin `Effect[]` (string enums, color 0-1), `layoutGrids` is a
  plugin `LayoutGrid[]` (`pattern`/`alignment` strings, color 0-1, `boundVariables`), and
  `metrics` uses the plugin text-style fields (`fontName: { family, style }`, `fontSize`,
  `lineHeight: { unit: "PIXELS" | "PERCENT" | "AUTO", value? }`,
  `letterSpacing: { unit, value }`, string `textCase`/`textDecoration`,
  `paragraphIndent`/`paragraphSpacing`). The field sets match the local style getters, and
  unsupported source fields are not returned. Read and report `content` as plugin data; no
  further normalization step is needed.
- Library style entries from metadata have `name`, `key`, and `type` (no version field).
- Importing a library style into the file is a **write** owned by design editing; it is
  needed only to bring the style entity into the file (for binding or editing), never to
  read its values. This skill only reads.
- Large libraries can be heavy: return counts plus bounded samples first, and filter by
  `type` client-side.

## Components

### C1. Local component inventory (replaces the local half of `read_components`)

**Verified** for `pixso.getLocalComponents()`.

```js
const items = pixso.getLocalComponents();
return {
  count: items.length,
  components: items.map((item) => ({
    nodeId: item.nodeId,
    name: String(item.name || "").slice(0, 120),
    type: item.type,
    key: item.key,
  })),
};
```

- Distinguish components from component sets by `type` when present; otherwise follow up
  with `query_nodes` / `get_node_dsl` and report the resolved node type.
- `getLocalComponents()` returns `nodeId`, not `id`; `item.id` is absent. Use the returned
  `nodeId` values only for `query_nodes` or `get_node_dsl`; never hand-write raw
  component keys.
- This is an inventory. To resolve the actual component key of a specific node, use C5
  (`getNodeById(id).key` / `getMainComponentAsync()`), not a scan of this list.

### C2. Component-set variant axes (replaces `read_components().componentSets[].variantPropMap`)

**Code-confirmed** node walk; **Verified** for the following `query_nodes` call shape
(from the existing DSL workflow). Run this only after `refsIndex.componentSets[].variants`
is insufficient.

```js
const setId = "42:1";
const set = await pixso.getNodeByIdAsync(setId);
if (!set) return { status: "unresolved", setId };
return {
  id: set.id,
  name: set.name,
  type: set.type,
  variants: (set.children || []).map((child) => ({
    id: child.id,
    name: child.name,
    type: child.type,
  })),
};
```

- Variant children names encode axes, for example `type=primary,size=small`. Build an
  exact `variantName` from those names with their original capitalization.
- Resolve the concrete variant with:

```text
query_nodes({ nodeIds: [{ nodeId: "<component set id>", variantName: "type=primary,size=small" }], searchDepth: 1 })
```

  and use the returned real component `guid` as the instance `ref` in design editing.
- If the set is empty, hidden, or the children do not carry `axis=value` names, report
  that variant axes cannot be confirmed instead of inventing them.

### C3. Remote component definitions (replaces the library half of `read_components`)

**Verified** for the library inventory; **Unverified** for reading the remote component
definition tree.

```js
const library = await pixso.getLibraryByKeyAsync("<library key>");
const components = (library.componentList || []).map((item) => ({
  name: item.name,
  key: item.key,
  type: item.type,
  variants: item.variants,
}));
return { name: library.name, count: components.length, components };
```

- `componentList` entries are `{ name, key, type: "COMPONENT" | "COMPONENT_SET",
  variants? }`.
- `componentList` is inventory only: in the verification set it matched 1/152 DSL
  component keys. Resolve a specific node's actual component key with C5, not by searching
  this list.
- `get_node_dsl` on a remote component key is not a supported substitute: the component
  is not a local node. Report the remote definition as unavailable unless the user lets
  design editing import the component into the current file first.
- Never present the library inventory as the component definition structure.

### C4. Component definition closure

`get_node_dsl({ guid: componentRef, simplify: true })` remains the way to read a local
component definition, exactly as described in `SKILL.md`. Do not replace the closure with
plugin-API tree dumps: Plugin API child walks do not expose the compact DSL
`override`/`componentNodeRef` semantics and are **Unverified** for property fidelity.

Use C1 only to discover candidate ids for the closure; keep `get_node_dsl` for
definition semantics.

### C5. Actual component key of a node (authoritative lookup)

**Verified on device** (task-25: a DSL component key resolved for 152/152 nodes with this
path; `getLibraryByKeyAsync().componentList` matched only 1/152 and
`getLocalComponents()` covered 8/152). Treat the list APIs as inventories, not key lookups.

```js
const nodeId = "79:65397";
const node = await pixso.getNodeByIdAsync(nodeId);
if (!node) return { status: "not_found", nodeId };

let componentNode = node;
if (node.type === "INSTANCE") {
  componentNode = await node.getMainComponentAsync();
  if (!componentNode) return { status: "no_main_component", nodeId };
}

return {
  nodeId,
  nodeType: node.type,
  componentId: componentNode.id,
  componentKey: componentNode.key,
  remote: componentNode.remote,
};
```

- For a component, variant, or component set, `pixso.getNodeById(id).key` returns the
  component key directly.
- For an INSTANCE, read the main component first with
  `await node.getMainComponentAsync()` (the async form; a `mainComponent` property also
  exists), then read `.key` and `.remote` from the returned component.
- `key` may be empty for non-component nodes. Report it as unavailable instead of falling
  back to guessing from a list entry.
- `getLocalComponents()` / `getLibraryByKeyAsync().componentList` remain useful for
  discovery and variant axes (C1/C2/C3), but they are not complete key lookups; never treat
  a list match or non-match as proof of the node's actual component.

## Nodes and assets

### N1. Node existence and basic identity

**Verified** for `getNodeById` / `getNodeByIdAsync`.

```js
const ids = ["12:3", "12:4"];
const results = [];
for (const id of ids) {
  const node = await pixso.getNodeByIdAsync(id);
  results.push(
    node
      ? { id: node.id, name: node.name, type: node.type, visible: node.visible }
      : { id, status: "not_found" }
  );
}
return results;
```

Use this to confirm that a referenced node still exists before exporting or analyzing it.
Do not return raw node handles.

### N2. Asset-bearing nodes for export

The DSL already contains the answer: find the node in `roots` whose `fills[]` has
`type === "asset"` with the matching asset id, then export that node's `id` with
`get_export_image`. `refsIndex.assets` stores image hashes, not node GUIDs: never pass an
asset hash to `get_export_image`.

If the containing node was only discovered through a component closure, run the same
search on the closure result rather than scanning the file.

```text
get_export_image({
  guid: "<node id that owns the asset fill>",
  exportSettings: { constraint: { type: 1, value: 1 }, imageType: 1 }
})
```

- `imageType`: 1 = PNG, 2 = JPEG, 3 = SVG (use 3 for a `vectorRef`).
- Download temporary URLs immediately.

### N3. Bounded subtree summary (only when DSL output is insufficient)

**Unverified.** Use only when the user explicitly needs a plugin-API view (for example a
hidden subtree `get_node_dsl` folded away) and keep it depth-limited.

```js
const root = await pixso.getNodeByIdAsync("12:3");
if (!root) return { status: "unresolved" };
const MAX_DEPTH = 3;
function summarize(node, depth) {
  return {
    id: node.id,
    name: node.name,
    type: node.type,
    visible: node.visible,
    children: depth < MAX_DEPTH
      ? (node.children || []).map((child) => summarize(child, depth + 1))
      : undefined,
  };
}
return summarize(root, 0);
```

- This does not replace compact DSL semantics: no `override`, `componentNodeRef`, or
  reference indexes.
- Keep the depth cap and node cap; report truncation.

---

## Failure handling for these recipes

| Situation | Required behavior |
|---|---|
| Variable read throws right after a file switch (`in getLocalVariablesAsync: <number>`) | Retry once, then report the error. |
| An id from `refsIndex` does not resolve | Check the subscribed-library paths (V3 for variables, S3 for styles) before reporting it in the unresolved set. Do not invent a value or origin. |
| `getStylesInLibraryAsync` returns `null` | The library is not in the current file's library list or was reported as not found; report that. `[]` is the empty-styles result, not an error. |
| Library read rejects with `Please do not enter the current file key` | Pass a subscribed library key; the current file's own key is not a library. |
| `getAvailableLibraryVariableCollectionsAsync` returns `[]` | The current file has no enabled library variable collections; report the empty scope. |
| `getVariablesInLibraryCollectionAsync` returns `[]` | The collection key is unknown or the collection has no variables; re-check the key against the collection list. |
| A requested style/variable set is only from `refsIndex` | The index is not a complete inventory (instance internals/folded vectors are not expanded). Run the bounded sweep (V4) or report the coverage gap. |
| The V4 sweep returns `truncated: true` | Report the sweep as incomplete and state the node/depth cap; never present the sets as the full inventory. |
| A node has no resolvable component key (`key` empty, or INSTANCE without a main component) | Report it as unavailable; do not infer the key from a library/local component list (they are inventory only). |
| A remote component cannot be read as a local node | Report the limitation; offer the import path only with the user's consent (writes belong to design editing). Library style **values** and variable **values** no longer fall in this category. |
| `COMMENT_*` errors are not relevant to this skill | Comments are read by design editing; do not call `pixso.comment.read` here unless the user explicitly asks for comment content. |
| The user asks for a canvas write | Route to `pixso-design-editing`; this skill never writes. |
| A retired tool name appears in older notes | It is not part of the current surface. Use the matching recipe here and never claim you called it. |

## Risk notes for the next batch

- `getStyleByIdAsync` on remote style ids is code-confirmed only. Verify on device before
  promising remote style resolution. Reading a library's styles by library key through
  `getStylesInLibraryAsync` (S3) is verified and does not depend on this.
- Library style `content` is already normalized to plugin-standard Paint/Effect/LayoutGrid
  and text-style fields (same shapes as the local style getters), and variable
  `valuesByMode` uses plugin values: colors 0-1 and `{ type: "VARIABLE_ALIAS", id }`
  aliases. No extra normalization step is needed; report them as plugin data and do not
  round-trip them into write APIs from this skill.
- Component-set variant child names assumed to be `axis=value`; confirm for sets whose
  axes contain spaces or localized names.
- Component key coverage was measured as `getNodeById(id).key` 152/152 vs
  `getLocalComponents()` 8/152 vs `getLibraryByKeyAsync().componentList` 1/152. Keep C5 as
  the authoritative key path; revisit only if the client changes the publishable key
  lookup.
- `refsIndex` resource coverage is skeleton-level only: the measured node had 1 vs 3 styles
  and 15 vs 16 variables once instance internals were included. Run V4 when completeness
  matters, and always surface `truncated`.
- Library component definitions remain unavailable without importing them; the
  design-to-code batch must not describe library inventories as definitions. This does not
  apply to library style or variable **values**, which are pure reads.
