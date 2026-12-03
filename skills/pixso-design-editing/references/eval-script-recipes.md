# eval_script recipes for design editing

All read workflows that used the retired MCP tools now run through `eval_script`
(plus `query_nodes` where it can answer the question). Every recipe here executes through
the global `pixso` object, may use top-level `await`, and must return a JSON-compatible
value. `console.log` output is **not** returned as the tool result.

## How `eval_script` behaves in the consolidated external tool surface

- `eval_script` is registered with read side-effect level (`sideEffectLevel: "read"`).
  It is allowed in read-only files and preview state.
- Read Plugin APIs execute in read-only editors/previews. **Write APIs are rejected by
  the host** in preview/read-only state with a message like
  `This API cannot be used in Preview mode.` When that happens, stop writing and report
  the limitation; do not retry the same write through another tool.
- Canvas writes prefer `apply_design`. Use `eval_script` writes only for changes
  `apply_design` cannot express (shared-style create/bind, variable create/bind, grid
  style binding, prototype-adjacent property reset, batch ordinary-property edits that
  the DSL cannot address).
- Return bounded data only: never return raw node objects; truncate long `name` /
  `nodeText` values (for example `String(name).slice(0, 120)`) and cap arrays/samples.
  A file can contain text nodes with names of hundreds of thousands of characters, and
  one unbounded return can make the whole response unusable.
- A script call creates one undo checkpoint and commits successful mutations together.
  An unhandled exception or a top-level `{ "error": ... }` result returns
  `rollback: { status: "attempted" | "failed" }`. "attempted" means the undo command was
  accepted, not that the canvas was verified to be restored. Re-read affected nodes
  before retrying.
- A top-level `verified: false` result is a failure even when the script reports
  `status: "success"`; it triggers the same rollback attempt. Never claim success when
  read-back differs.
- If a node id is already in context, read it with `pixso.getNodeById(id)` /
  `pixso.getNodeByIdAsync(id)`; do not re-read `pixso.currentPage.selection`.
- Prefer one call for all targets. A second call is allowed only when the target or the
  new value is ambiguous after the first read.
- Return per-target status (`updated`, `unchanged`, `not_found`, `unsupported`,
  `failed`) instead of one generic success flag.

## Verification legend

| Mark | Meaning |
|---|---|
| Verified | Confirmed on a real Pixso client with external MCP. |
| Code-confirmed | Confirmed in the Pixso client source but not yet exercised on device. |
| Unverified | Not exercised; run it on an editable file and read the result before reporting success. |

---

## Reads

### R1. Pages (replaces `get_top_level_frames`)

**Verified.**

```js
const pages = (pixso.root.children || []).map((page) => ({
  id: page.id,
  name: page.name,
  type: page.type,
  childCount: (page.children || []).length,
}));
return { scope: "file", pageCount: pages.length, pages };
```

- `pixso.root` is the document node; its children are pages.
- `pixso.currentPage` is async: `const page = await pixso.currentPage;`.
- For hidden pages or frames, read `page.visible` / `frame.visible` on the objects you
  enumerate; do not assume hidden content is absent.

### R2. Local components and component sets (replaces the local part of `read_components`)

**Verified** (`pixso.getLocalComponents()` returns local components plus local
component sets).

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

- Component sets and components are both returned. Distinguish them by `type`
  (`COMPONENT_SET` vs `COMPONENT`) when present; otherwise inspect the node with
  `get_node_dsl` or `query_nodes`.
- `getLocalComponents()` returns `nodeId`, not `id`: use `nodeId` as the component node
  id/guid for follow-up reads. `item.id` is absent and must not be used.
- Then call `query_nodes` with the returned `nodeId` values to get the concrete component
  `guid`, `descendants`, `propDefMap`, and `editable` before using an instance in
  `apply_design`. A plain component-set query returns `isStateGroup: true` with only
  first-level children for editing local variants.

### R3. Variables (replaces `read_variables`)

**Verified**, with a required retry: immediately after opening/changing files the first
`getLocalVariablesAsync()` / `getLocalVariableCollectionsAsync()` call can fail with an
error shaped like `in getLocalVariablesAsync: <number>`. Retry once. Library variable
values are verified separately in R3b (design and preview).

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

const collections = await readWithRetry(() =>
  pixso.variables.getLocalVariableCollectionsAsync()
);
const variables = await readWithRetry(() =>
  pixso.variables.getLocalVariablesAsync()
);
return {
  collections: collections.map((collection) => ({
    id: collection.id,
    name: collection.name,
    modes: (collection.modes || []).map((mode) => ({
      modeId: mode.modeId,
      name: mode.name,
    })),
    defaultModeId: collection.defaultModeId,
  })),
  variables: variables.map((variable) => ({
    id: variable.id,
    name: variable.name,
    resolvedType: variable.resolvedType,
    collectionId: variable.variableCollectionId,
    valuesByMode: variable.valuesByMode,
  })),
};
```

- Filter by type with `getLocalVariablesAsync("COLOR")`, `"FLOAT"`, `"STRING"`, or
  `"BOOLEAN"`.
- `valuesByMode` is keyed by mode id; a string value starting with `$` is an alias.
- Read one variable with `pixso.variables.getVariableByIdAsync(id)` and one collection
  with `getVariableCollectionByIdAsync(id)`.
- Reading values is safe in read-only files. Creating variables, setting values, and
  binding are writes: see W4/W1 and run them only on an editable file.

#### R3b. Variables in subscribed libraries (pure read)

**Verified on device in design and preview.** Library variable values are read through the
`pixso.teamLibrary` namespace; no import is required.

```js
const collections = await pixso.teamLibrary.getAvailableLibraryVariableCollectionsAsync();
const wanted = collections.filter(
  (collection) =>
    /color|brand|token/i.test(collection.name) ||
    /design system/i.test(collection.libraryName)
);
const result = [];
for (const collection of wanted) {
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
return {
  collectionCount: collections.length,
  selectedCount: result.length,
  collections: result,
};
```

- Only variable collections of libraries enabled/subscribed for the current file are
  returned (Figma "enabled libraries" semantics); collections from other libraries are
  absent. A file with no enabled library variable collections returns `[]`, which is a
  normal empty result, not an error.
- `valuesByMode` is keyed by mode **id**: colors are `{ r, g, b, a }` objects with 0-1
  components, aliases are `{ type: "VARIABLE_ALIAS", id }`, and other values are numbers,
  strings, or booleans. Map ids to mode names with the collection's `modes` array; do not
  assume a mode order.
- Works in preview/read-only files: when the variable service has no library data, the
  client loads the enabled libraries' published data as a fallback (verified on device).
- Pure read: no entity is added to the current file. Import (W5) is only for adding the
  variable **entity** to the file so it can be bound or edited; reading values never
  requires an import.
- `scopes` are plugin scope names; host scopes without a plugin mapping are dropped by the
  client, so a missing scope does not mean "unscoped". An unknown collection key returns
  `[]` rather than throwing.

### R4. Local shared styles (replaces `read_styles`)

**Verified** for the four local style getters.

```js
function summarize(style) {
  return { id: style.id, key: style.key, name: style.name, type: style.type };
}
const paint = pixso.getLocalPaintStyles().map(summarize);
const text = pixso.getLocalTextStyles().map(summarize);
const effect = pixso.getLocalEffectStyles().map(summarize);
const grid = pixso.getLocalGridStyles().map(summarize);
return { paint, text, effect, grid };
```

- Add type-specific fields only when needed: `.paints` on paint styles, `.effects` on
  effect styles, `.layoutGrids` on grid styles, and typography fields (`fontSize`,
  `fontName`, `lineHeight`, `letterSpacing`, ...) on text styles.
- A style id is the local style guid. Use it for style bindings (W2) and grid bindings
  (W6); use `$style/<name>` tokens only after the token store is refreshed (R8).

### R5. Subscribed libraries and their resources (replaces the library part of `read_components` / `read_styles`)

**Verified** on a file with 31 subscribed libraries; library style values are verified
separately in R5b (design and preview).

```js
const libraries = await pixso.getLibraryListAsync();
return {
  count: libraries.length,
  libraries: libraries.map((library) => ({
    key: library.key,
    name: library.name,
    subscribed: library.subscribed,
    componentCount: Array.isArray(library.componentList)
      ? library.componentList.length
      : undefined,
  })),
};
```

Then read one library:

```js
const key = "<library key from getLibraryListAsync>";
const library = await pixso.getLibraryByKeyAsync(key);
const byName = (a, b) => String(a.name).localeCompare(String(b.name));
return {
  name: library.name,
  key: library.key,
  subscribed: library.subscribed,
  components: (library.componentList || [])
    .map((item) => ({
      name: item.name,
      key: item.key,
      type: item.type,
      variants: item.variants,
    }))
    .sort(byName),
  styles: (library.styles || [])
    .map((item) => ({ name: item.name, key: item.key, type: item.type }))
    .sort(byName),
};
```

- `componentList` entries carry `name`, `key`, `type` (`COMPONENT` or
  `COMPONENT_SET`), and `variants` for sets.
- `styles` is an array with `name`, `key`, `type`; there is no version field. These are
  metadata only; read the actual style values with recipe R5b.
- Large libraries produce large responses. For first contact return counts plus the first
  20 entries, then re-read with a name filter.
- Import (W5) is a write that adds a remote **entity** (component/style/variable) to the
  current file, for example to bind or edit it. Reading library metadata or values never
  requires an import.

#### R5b. Full style values from a subscribed library (pure read)

**Verified on device in design and preview** (a preview file returned 220 styles).
`pixso.getStylesInLibraryAsync` is a pure read that needs no import and does not add any
entity to the current file.

```js
const libraryFileKey = "<library key from getLibraryListAsync>";
const styles = await pixso.getStylesInLibraryAsync(libraryFileKey);
if (styles === null) return { status: "library_not_found", libraryFileKey };
return {
  count: styles.length,
  styles: styles.map((style) => ({
    name: style.name,
    key: style.key,
    type: style.type, // "PAINT" | "TEXT" | "EFFECT" | "GRID" | "EXPORT" | "NONE"
    description: style.description,
    thumbnailUrl: style.thumbnailUrl,
    content: style.content, // normalized plugin-standard content, or null
  })),
};
```

- Return values: `null` when the library is not in the current file's library list or the
  service reports it as not found; `[]` when the library exists but has no styles.
  Passing the **current file's own key** rejects with
  `Please do not enter the current file key` — always pass a library key.
- `content` is already normalized to plugin-standard types (the client converts the library
  publish data before returning it): `fillPaints` is a plugin `Paint[]` (string
  `type`/`blendMode` such as `"SOLID"`/`"NORMAL"`, `color` with 0-1 components, standard
  `opacity`/`visible`/gradient structure), `effects` is a plugin `Effect[]` (string enums,
  color 0-1), `layoutGrids` is a plugin `LayoutGrid[]` (`pattern`/`alignment` strings,
  color 0-1, `boundVariables`), and `metrics` is the plugin text-style field set
  (`fontName: { family, style }`, `fontSize`, `lineHeight: { unit: "PIXELS" | "PERCENT" |
  "AUTO", value? }`, `letterSpacing: { unit, value }`, string `textCase`/`textDecoration`,
  `paragraphIndent`/`paragraphSpacing`). The field sets match the local style getters, and
  unsupported source fields are not returned. Consume `content` as plugin data; reading it
  does not make the style bindable — binding still needs an imported local style id (W5/W2).
- Reading style values works in DESIGN, PREVIEW, and DEV; preview is verified on device.
  This does not make any write API available in preview.
- Library style values do not require an import: they are readable through
  `pixso.getStylesInLibraryAsync` as described above. Import (W5) remains only for bringing
  the style entity into the file for binding/editing.
- Large libraries can be heavy: return counts plus bounded samples first, and filter by
  `type` client-side when the user asks for one family.

### R6. Node read-back

**Verified** for `getNodeById` / `getNodeByIdAsync`.

```js
const ids = ["12:3", "12:4"];
const results = [];
for (const id of ids) {
  const node = await pixso.getNodeByIdAsync(id);
  results.push(
    node
      ? {
          id: node.id,
          name: node.name,
          type: node.type,
          width: node.width,
          height: node.height,
        }
      : { id, status: "not_found" }
  );
}
return results;
```

Read only the properties you will change or report. Node handles can expose large child
trees: do not return raw node objects from a script.

### R7. Comments (replaces `read_comments`)

**Verified** for `file`, `page`, and `selected_frame` scopes. No comments returns
`threads: []`.

```js
const result = await pixso.comment.read({ scope: "file", limit: 30, includeReplies: true });
return result;
```

- `scope` is required and must be `file`, `page`, or `selected_frame`.
- A successful empty scope returns `success: true` with `threads: []`. A failed call
  returns `success: false` with an `error.code`; report the code instead of treating it
  as "no comments".
- Optional: `status` (`unresolved` default, `resolved`, `all`), `includeReplies`
  (default `true`), `offset` (non-negative integer), `limit` (1-100, default 50).
- The host injects the trusted file/page/selection scope; a script cannot pass
  `fileKey`, `pageId`, or node ids. For `selected_frame`, the current selection must be
  resolvable to a comment host container.
- Failure codes: `COMMENT_CONTEXT_REQUIRED` (no trusted context, or page/selection
  missing for that scope), `COMMENT_SCOPE_UNAVAILABLE` (file/page/container changed),
  `COMMENT_INVALID_ARGUMENTS`, `COMMENT_REQUEST_FAILED`. Do not reinterpret these as
  "no comments".
- The result includes `pagination` (`offset`, `limit`, `returned`, `hasMore`,
  `nextOffset`), `coverage`, `statistics`, `truncation`, and `warnings`. Comment images
  are counted but never read; do not claim full feedback coverage when
  `coverage.hasGaps` is true or `unreadImageCount > 0`.
- `page` scope requires the current editor page; when there is no trusted page, the call
  returns `COMMENT_CONTEXT_REQUIRED`. `selected_frame` resolves the selection up to its
  comment host container; an unresolvable selection is reported, not guessed.
- Pagination re-fetches live comments (not a snapshot): threads can repeat or be missed
  between calls. Report `pagination.nextOffset` and `pagination.hasMore` when you read
  multiple pages.

### R8. Token inventory for `apply_design`

**Code-confirmed; device verification pending.** `fetch_context` refreshes the client's
variable and style token stores (the client calls the same refresh used by the retired
`read_variables` / `read_styles`). After `fetch_context`, `apply_design` can still accept:

- variable tokens: `$<variable name>`
- style tokens: `$style/<style name>`

The client derives the token from the name after `fetch_context`/`apply_design`. Name
collisions follow the client token store rules: when several variables share a name they
get `name-1`, `name-2`, ... in store order; when several styles share a name the first
keeps the bare name and later ones get a `#2`, `#3`, ... suffix. Because those suffixes
are an implementation detail, never guess a token when a name collides: enumerate first,
and treat `apply_design` feedback as authoritative. Do not hand-write tokens for resources
that were not just refreshed.

```js
// Run after fetch_context in the same session.
// The candidate tokens below are the common case; when names collide, confirm the exact
// token in apply_design feedback instead of assuming the suffix.
const variables = await pixso.variables.getLocalVariablesAsync();
const paint = pixso.getLocalPaintStyles();
const text = pixso.getLocalTextStyles();
return {
  variableTokens: variables.map((v) => ({ name: v.name, token: "$" + v.name })),
  styleTokens: [...paint, ...text].map((s) => ({
    name: s.name,
    token: "$style/" + s.name,
  })),
};
```

If `apply_design` feedback reports an unresolved `$style/...` or variable token, do not
retry the same token: use a literal value, or bind through `eval_script` (W1/W2) and
report that token binding was unavailable.

### R9. Layout audit (replaces `check_layout`)

**Unverified as a whole; uses read APIs only.** Run it on an editable file before
trusting the numbers. The retired tool performed a read-only size/clipping check inside an
explicit `parentId` subtree (default depth 3, max 6, `problemsOnly` optional); this recipe
approximates that check with Plugin API bounds.

```js
const parentId = "12:3";
const MAX_DEPTH = 3; // the retired tool defaulted to 3 and capped at 6
const MAX_NODES = 400;
const parent = await pixso.getNodeByIdAsync(parentId);
if (!parent) return { status: "not_found", parentId };

function bounds(node) {
  return { x: node.x || 0, y: node.y || 0, w: node.width || 0, h: node.height || 0 };
}
const problems = [];
let inspected = 0;
function walk(node, depth) {
  if (depth > MAX_DEPTH || inspected >= MAX_NODES) return;
  const parentBounds = bounds(node);
  for (const child of node.children || []) {
    if (child.visible === false) continue;
    inspected += 1;
    const r = bounds(child);
    if (!r.w || !r.h) problems.push({ id: child.id, name: child.name, issue: "zero_size" });
    if (node.layoutMode === "NONE" && (r.x < -0.5 || r.y < -0.5)) {
      problems.push({ id: child.id, name: child.name, issue: "outside_parent_origin", bounds: r });
    }
    if (r.x + r.w > parentBounds.w + 0.5 || r.y + r.h > parentBounds.h + 0.5) {
      problems.push({
        id: child.id,
        name: child.name,
        issue: "overflows_parent",
        bounds: r,
        parent: parentBounds,
      });
    }
    walk(child, depth + 1);
  }
}
walk(parent, 0);
return {
  parentId,
  maxDepth: MAX_DEPTH,
  inspected,
  truncated: inspected >= MAX_NODES,
  layoutMode: parent.layoutMode,
  itemSpacing: parent.itemSpacing,
  padding: [parent.paddingTop, parent.paddingRight, parent.paddingBottom, parent.paddingLeft],
  problemCount: problems.length,
  problems: problems.slice(0, 20),
};
```

- This is a structural heuristic, not the retired tool's native size/clipping facts, and not
  a rendered visual check. `get_screenshot` remains the final visual verification.
- Overlap inside an auto-layout frame is expected; only flag overlap for frames without
  auto layout, and only when the user's review needs it.
- Keep the depth and node caps. Report `truncated: true` and the inspected count instead of
  implying the whole subtree passed.
- A clean result proves only the requested scope and depth; never claim the whole design
  passed.

### R10. Property audit (replaces `query_all_unique_props`)

**Unverified as a whole; uses read APIs only.**

```js
const MAX_NODES = 400;
const rootId = "12:3";
const root = await pixso.getNodeByIdAsync(rootId);
if (!root) return { status: "not_found", rootId };
const found = {
  fillPaints: new Set(),
  strokePaints: new Set(),
  effectTypes: new Set(),
  cornerRadius: new Set(),
  padding: new Set(),
  gap: new Set(),
  fontSize: new Set(),
  fontFamily: new Set(),
  fontWeight: new Set(),
  textStyleId: new Set(),
  fillStyleId: new Set(),
};
let visited = 0;
const stack = [root];
while (stack.length && visited < MAX_NODES) {
  const node = stack.pop();
  visited += 1;
  for (const fill of node.fills || []) {
    if (fill && fill.type === "SOLID" && fill.color) {
      const { r, g, b, a } = fill.color;
      found.fillPaints.add(`rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a ?? 1})`);
    } else if (fill && fill.type) {
      found.fillPaints.add(fill.type);
    }
  }
  for (const stroke of node.strokes || []) {
    if (stroke && stroke.type) found.strokePaints.add(stroke.type);
  }
  for (const effect of node.effects || []) {
    if (effect && effect.type) found.effectTypes.add(effect.type);
  }
  if (typeof node.cornerRadius === "number") found.cornerRadius.add(node.cornerRadius);
  if (typeof node.fontSize === "number") found.fontSize.add(node.fontSize);
  if (node.fontName && node.fontName.family) found.fontFamily.add(node.fontName.family);
  if (node.fontWeight !== undefined) found.fontWeight.add(node.fontWeight);
  if (node.textStyleId) found.textStyleId.add(node.textStyleId);
  if (node.fillStyleId) found.fillStyleId.add(node.fillStyleId);
  for (const child of node.children || []) stack.push(child);
}
const out = {};
for (const [key, value] of Object.entries(found)) out[key] = [...value].slice(0, 50);
return { rootId, visited, complete: stack.length === 0, values: out };
```

- Report `complete: false` when `MAX_NODES` or the depth cap stopped the walk.
- When the user asks for a specific property family, read only that field instead of all.
- If the audit also needs the style or variable ids used by the subtree, use the bounded
  node resource sweep (recipe V4) in
  `pixso-read-dsl/references/eval-script-recipes.md`; do not assume a compact-DSL
  `refsIndex` is the complete resource set (instance internals are not expanded).

### R11. Batch replacement preview (replaces `replace_props` read side)

**Unverified as a whole; uses read APIs only.** First find matches, then let the user
confirm before writing (see WR2).

```js
const rootId = "12:3";
const matchColor = { r: 1, g: 1, b: 1, a: 1 };
const root = await pixso.getNodeByIdAsync(rootId);
const matches = [];
function sameColor(color) {
  if (!color) return false;
  const close = (a, b) => Math.abs(a - b) < 0.01;
  return (
    close(color.r, matchColor.r) &&
    close(color.g, matchColor.g) &&
    close(color.b, matchColor.b) &&
    close(color.a ?? 1, matchColor.a ?? 1)
  );
}
const stack = root ? [root] : [];
while (stack.length && matches.length < 100) {
  const node = stack.pop();
  for (const fill of node.fills || []) {
    if (fill && fill.type === "SOLID" && sameColor(fill.color)) {
      matches.push({ id: node.id, name: node.name, type: node.type });
      break;
    }
  }
  for (const child of node.children || []) stack.push(child);
}
return { rootId, matchCount: matches.length, truncated: matches.length >= 100, matches };
```

### R12. Component-set variant children (replaces the local `variantPropMap` source)

**Code-confirmed** child walk; the following `query_nodes` shape is verified in the
existing DSL workflow. Run this only when the component-set variant axes are not already
known.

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
- Resolve the concrete variant with
  `query_nodes({ nodeIds: [{ nodeId: "<set id>", variantName: "type=primary,size=small" }], searchDepth: 1 })`
  and use the returned real component `guid` as the instance `ref`.
- If the set is empty, hidden, or its children do not carry `axis=value` names, report
  that the variant axes cannot be confirmed instead of inventing them.

---

## Writes

Canvas writes go through `apply_design` first. The recipes below cover changes the DSL
cannot express, and every one of them is a write: run it only on an editable file, and
report `This API cannot be used in Preview mode.` as a hard stop if the host rejects it.

### W1. Bind a variable to a node

**Unverified.** Prefer `apply_design` `$<variable name>` tokens (R8) when they resolve.

```js
const node = await pixso.getNodeByIdAsync("12:3");
const variable = await pixso.variables.getVariableByIdAsync("<variable id>");
if (!node || !variable) return { status: "not_found" };
const before = node.boundVariables;
node.setBoundVariable("fontSize", variable);
const after = node.boundVariables;
return {
  nodeId: node.id,
  variable: variable.name,
  before: before ? Object.keys(before) : [],
  after: after ? Object.keys(after) : [],
};
```

Paint bindings use the paint helper instead of `setBoundVariable`:

```js
const node = await pixso.getNodeByIdAsync("12:3");
const variable = await pixso.variables.getVariableByIdAsync("<color variable id>");
const original = (node.fills || [])[0];
if (!original) return { status: "unsupported", reason: "no_fill" };
const boundPaint = pixso.variables.setBoundVariableForPaint(original, "color", variable);
node.fills = [boundPaint];
const readback = (node.fills || [])[0];
return {
  nodeId: node.id,
  boundVariable: readback && readback.boundVariables && readback.boundVariables.color,
};
```

- Unbinding a variable: read the current effective value first, then write that value
  back as a literal; never use `0` or a guessed default.
- Text field names accepted by `setBoundVariable` include `fontSize`, `fontWeight`,
  `lineHeight`, `letterSpacing`, `characters`; paint color binding uses
  `setBoundVariableForPaint(paint, "color", variable)`. Confirm the exact field name on
  the target node type before writing.

### W2. Bind, unbind, or re-bind a shared style

**Unverified.**

```js
const node = await pixso.getNodeByIdAsync("12:3");
if (!node) return { status: "not_found" };
const before = node.fillStyleId;
node.fillStyleId = "<local paint style id>";
const after = node.fillStyleId;
return { nodeId: node.id, before, after, bound: after === "<local paint style id>" };
```

- Fields per slot: `fillStyleId`, `strokeStyleId`, `textStyleId`, `effectStyleId`,
  `gridStyleId` (frame nodes).
- Unbind by assigning an empty string, then read back. Assigning the current literal
  value first keeps the visual result stable; do not unbind without recording the
  rendered value.
- Async variants (`setFillStyleIdAsync`, `setTextStyleIdAsync`, ...) exist for the same
  fields; use the sync assignment unless the API reports an error.
- A style id from a subscribed library must be imported into the current file first (W5)
  before it can be bound to a node; a remote style key is not a local style id. Reading
  that style's values does not require the import: use recipe R5b.

### W3. Create or update a local shared style

**Unverified.**

```js
const style = pixso.createPaintStyle();
style.name = "Color/CardSurface";
style.paints = [{ type: "SOLID", color: { r: 1, g: 1, b: 1, a: 1 } }];
return { id: style.id, name: style.name, paints: style.paints };
```

- Create with `pixso.createPaintStyle()`, `createTextStyle()`,
  `createEffectStyle()`, or `createGridStyle()`, then set the writable fields:
  `.paints`, typography fields, `.effects`, `.layoutGrids`, `.name`, `.description`.
- Rename an existing style by setting `.name` on `pixso.getStyleByIdAsync(id)`.
- Delete with `style.remove()` (a write).
- After creating a style, re-read the local style list (R4) before using the id; if you
  plan to use a `$style/...` token, call `fetch_context` again so the token store
  refreshes.

### W4. Create or update a variable

**Unverified.**

```js
const collection = await pixso.variables.createVariableCollection("Theme");
const color = await pixso.variables.createVariable("Brand/Primary", collection, "COLOR");
const modeId = collection.modes[0].modeId;
color.setValueForMode(modeId, { r: 0.09, g: 0.47, b: 1, a: 1 });
const readback = await pixso.variables.getVariableByIdAsync(color.id);
return {
  collectionId: collection.id,
  variableId: color.id,
  valuesByMode: readback && readback.valuesByMode,
};
```

- `createVariable(name, collection, resolvedType)` takes the collection object, not an
  id.
- `resolvedType` is one of `BOOLEAN`, `COLOR`, `FLOAT`, `STRING`; a COLOR value is an
  `{ r, g, b, a }` object with 0-1 components.
- Alias another variable with `pixso.variables.createVariableAlias(variable)` or
  `createVariableAliasByIdAsync(id)`, then set it as the mode value.
- Rename/delete: read `getVariableByIdAsync(id)`, then rename through the returned
  object or `remove()`; there is no dedicated rename method.
- Write only what the user asked for (name, value, mode); do not restructure collections.

### W5. Import a remote resource into the current file

**Unverified.** Requires an editable file and a resource key from R5.

```js
const imported = await pixso.importComponentByKeyAsync("<component key>");
const instance = imported.createInstance();
const page = await pixso.currentPage;
page.appendChild(instance);
return {
  importedComponentId: imported.id,
  instanceId: instance.id,
  position: { x: instance.x, y: instance.y },
};
```

- Counterparts: `pixso.importComponentSetByKeyAsync(key)`,
  `pixso.importStyleByKeyAsync(key)`, `pixso.variables.importVariableByKeyAsync(key)`.
- Importing is **not** required to read library metadata or values: use R5/R5b for styles
  and R3b for variables. Import only exists to bring the entity into the current file so it
  can be bound, edited, or instantiated.
- Variants: import the component-set key and pick the variant child by name, or import
  the concrete variant component key from `componentList[].variants`.
- After import, use the returned local `id` for style bindings or `apply_design.ref`.
- Before importing, check whether the resource is already published/subscribed in the
  file (R5 `subscribed`) and whether the user wants a local copy at all.
- Component metadata write-back (descriptions, exposed instance props) has no dedicated
  tool in the consolidated external tool surface; it must be done through `eval_script` Plugin APIs and is
  **Unverified**.

### W6. Bind or unbind a grid style

**Unverified.**

```js
const node = await pixso.getNodeByIdAsync("12:3");
const before = node.gridStyleId;
node.gridStyleId = "<local grid style id>";
const readback = node.gridStyleId;
return { nodeId: node.id, before, after: readback, bound: readback === "<local grid style id>" };
```

- Grid styles are local only: get the id from `pixso.getLocalGridStyles()` (R4). Use
  the style **id**, never a `$style/...` token.
- Grid styles cannot be expressed in `apply_design` style slots.
- Unbind with an empty string and read back.
- After unbinding, the frame's own `layoutGrids` remains the effective grid; report what
  remains rather than assuming the grid disappeared.

### WR2. Batch ordinary property edits

**Unverified.** Use `apply_design` `U()` whenever the DSL can address the nodes. If a
batch cannot be expressed, use one script with per-target status and in-script read-back:

```js
const targets = [{ id: "12:3" }, { id: "12:4" }];
const results = [];
for (const target of targets) {
  const node = await pixso.getNodeByIdAsync(target.id);
  if (!node) {
    results.push({ id: target.id, status: "not_found" });
    continue;
  }
  const before = { width: node.width };
  node.width = 320;
  const after = { width: node.width };
  results.push({
    id: target.id,
    status: after.width === 320 ? (before.width === 320 ? "unchanged" : "updated") : "failed",
    before,
    after,
  });
}
return { results };
```

- Never write the same property through `apply_design` and `eval_script` in one run.
- Read back every changed property in the same script; a missing read-back is not proof
  of success.
- If a later statement fails, earlier mutations may remain. Group related mutations,
  return per-target status, and never assume transaction rollback.

---

## Failure semantics

| Situation | Required behavior |
|---|---|
| Preview/read-only write rejection (`This API cannot be used in Preview mode.`) | Stop writing. Report that the file is read-only/preview. Read recipes may continue. |
| `no_edit_permission` or another explicit no-permission result | Stop writing and report the limitation as returned; do not reinterpret it as an argument error. |
| Daily MCP quota limit | Stop subsequent MCP calls and report the client response; do not switch tools to bypass the quota. |
| Variable read fails immediately after a file switch (`in getLocalVariablesAsync: <number>`) | Retry the same call once, then report the error if it persists. |
| `getStylesInLibraryAsync` returns `null` | The library is not in the current file's library list or was reported as not found. Report that; do not claim the library has no styles (`[]` is the empty-styles result). |
| `getStylesInLibraryAsync` rejects with `Please do not enter the current file key` | Pass a subscribed library key. The current file's own key is not a library. |
| `getAvailableLibraryVariableCollectionsAsync` returns `[]` | The current file has no enabled library variable collections. Report the scope as empty; this is not an error. |
| `getVariablesInLibraryCollectionAsync` returns `[]` | The collection key is unknown or the collection has no variables; re-check the key against the collection list before reporting. |
| Comment read returns `success: false` with `COMMENT_*` | Report the real code/message. `COMMENT_CONTEXT_REQUIRED` is not "no comments". |
| `verified: false` in the script result | Treat as failure, report rollback status, and re-read the affected nodes before any retry. |
| Rollback status `attempted` | The undo command was accepted but restoration was not semantically verified; re-read nodes before retrying. |
| A retired tool name appears in an older instruction or memory | It does not exist in the current surface. Use the matching recipe here; never claim you called it. |

## Risk notes for the next batch

- Shared-style token binding (`$style/...`) and variable token binding (`$var`) after
  `fetch_context` are code-confirmed only. Verify on device with an editable file before
  recommending them as a guaranteed path.
- Library value reads (`getStylesInLibraryAsync`, `teamLibrary` collections/variables) are
  verified on device in design and preview. `content` is already normalized to plugin
  Paint/Effect/LayoutGrid/text-style fields (same shape as the local style getters), and
  variable `valuesByMode` uses plugin values: colors 0-1 and aliases
  `{ type: "VARIABLE_ALIAS", id }`. No extra normalization step is needed before reporting;
  this does not make a library style bindable without an import.
- Component instantiation from a subscribed library (W5) and variable binding (W1) are the
  least-verified write paths. Reading a library component's definition still needs an
  import; reading library style/variable **values** does not. The component-config and
  design-to-code batch should reuse R2/R5/R5b/R3b/R8 and re-check W5 before relying on it.
- `pixso.comment.read` scope behavior is verified; comment image content is never read.
- The recipes assume Plugin API field names (`fills`, `strokes`, `effects`,
  `boundVariables`, `children`, `x`, `y`, `width`, `height`). Confirm on a real editable
  file before writing any of them into a permanent workflow.
