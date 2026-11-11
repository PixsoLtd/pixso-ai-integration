# DSL Editing Rules

> **CRITICAL: Always prefer component instances from the available component library over building from primitives. This ensures consistency with the user's design system and specifications.**

## Verification

- Region completeness is a blocking check. After each major region is generated, verify that it is complete before creating the next region or screen.
- No major region may be left as an empty frame, placeholder-only container, partial active-state sample, or "will fill later" shell.
- Standard repeated regions MUST be generated from a reusable template structure and kept consistent across screens. Prefer copying an existing completed region, component instances, or exact structural repetition over recreating it from memory.
- Standard regions must include all expected children for their role and product context, not just the active/current item or a styled shell.
- Use the `eval_script` layout-audit recipe (R9 in `eval-script-recipes.md`) for intermediate checks (~2K chars). Use `get_screenshot` only after ALL screens are complete. `get_screenshot` takes a single `guid` and an optional `maxDimension` (256-2048, default 1024); it has no `nodeIds` array. When multiple nodes/screens must be compared, call it once per representative node and compare the returned images. The whole task allows at most 2 `get_screenshot` calls (one node each); never call it once per node.
- For restore intent, do not read the creative-direction references (style guides and design guidelines) or create generic drafts before reconstruction. First `apply_design` must reconstruct the source; use resources only when close, and patch differences after comparison.
- Treat `get_screenshot` as terminal visual verification. After fixes, verify with the layout-audit recipe (R9), not another screenshot. A second screenshot call is allowed only if the first call failed, returned no usable image, or must capture a representative comparison node that was not available in the previous result. The 2-call `get_screenshot` budget is global for the whole task and does not reset after `apply_design`, `query_nodes`, or a layout audit; do not enter a screenshot → fix → screenshot → fix loop.
- Fix all layout issues — never leave problems for the user. No overlap, no mispositioned or clipped elements.
- Follow `gap` and `padding` layout properties exactly on each component (button, table, card, etc.).
- After generating, validate against the schema and fix as needed.

## apply_design Efficiency

- Organize each call around a complete screen or self-contained region, not an operation count. Finish the current region before starting the next.
— never cut a region mid-build or leave a half-built region for later.
— From the perspective of a top designer, it is essential to think deeply, pay attention to the richness of each area, and avoid underestimating
- Include `G()` inline in the same call that creates the container — never defer to a separate pass.
- When working on multiple screens, pre-create all top-level frames first, then fill each one sequentially. Finish and self-check one frame before moving to the next.
- Must use **`instance`** + `descendants` for standard controls when the file has matching components (full rules under **Components and instances**).

## Node Sizing

Every node must have its size determined via one of:

1. `fit_content` — sized by children (preferred for autoLayout containers)
2. `fill_container` — fills parent (requires parent to have autoLayout)
3. Explicit pixel value — when intentionally fixed

CRITICAL: Top-level screen frame MUST use `autoLayout: {direction: "vertical"}`:

```js
screen = I("document", { type: "frame", width: 390, height: 844, autoLayout: { direction: "vertical" }, fillPaints: "#FFF" });
```

CRITICAL: Mobile screens with bottom navigation — the scrollable content area MUST use `height:"fill_container"`. Fixed pixel height pushes bottom nav off-screen.

Min/Max sizing constraints only take effect when autoLayout is enabled.
Always enable autoLayout first if not already set.

## AutoLayout (= CSS Flexbox)

AutoLayout follows CSS Flexbox semantics. Key differences:

- No margin or relative positioning — wrap child in a padded frame instead.
- `fit_content` ↔ `fill_container` circular dependency is not allowed (parent can't be `fit_content` if all children are `fill_container`).
- For masonry/waterfall layouts where items have unequal heights, manually create separate row frames instead of using wrap.
- In autoLayout frames, `left` and `top` on children are ignored — the layout engine controls positioning.
- **Exception**: `layoutPositioning: true` makes a child escape the autoLayout flow and use absolute positioning. MUST pair with explicit `left` and `top`, otherwise defaults to (0,0).
- In frames WITHOUT autoLayout (absolute positioning), every child MUST have `left` and `top`.

## Text

- Text MUST have `fillPaints` with at least one solid fill to be visible (no default color).
- Do NOT put emoji or symbol characters in `nodeText` — use `icon_font` nodes instead.
- `textGrowth` controls text wrapping and bounding box sizing — see `dsl-schema.ts` TextNode definition.
- `textAlign` / `textAlignVertical` only take effect when `textGrowth` is `fixed-width` or `fixed-width-height`.
- `lineHeight` is a ratio relative to font size (1.0 = 100%). If unspecified, font default applies.
- `icon_font` nodes MUST have explicit `width` and `height`.
- Changing `filled` on an `icon_font` is **not** a style toggle — it selects a different icon. Always provide `iconFontFamily` + `iconFontName` together with `filled` so the correct variant is resolved.

## Visible UI Copy Language

- Every visible text value generated or modified in the design canvas MUST follow the Generated design content language policy.
- This includes `nodeText`, text props, text overrides in `descendants`, placeholders, labels, button text, table headers, menu items, card titles, chart labels, form labels, navigation items, and empty-state copy.
- User explicit target language for design text, selected layer text, UI copy, or translation has highest priority, even when the chat reply language is different.
- Exact copy provided by the user must be preserved exactly.
- Localize naturally. Do not translate numbers, numeric formats, units, currencies, percentages, dates, versions, brand names, product names, library names, component names, acronyms, technical identifiers, API names, file names, or common industry terms when keeping them is more natural.
- Do not use filler copy from examples when the required design copy language differs. DSL examples are schema examples only; they do not determine generated UI text language.

## Numeric values: user-supplied vs. agent-chosen

Unit convention is decided by **where the number comes from**, not by whether the task is generation or editing.

**User-supplied** — when the user writes a numeric value in their request, treat it as a literal absolute value and normalize it to the schema's unit. Never reinterpret it under CSS/design conventions.

- `lineHeight`: user-stated numbers are pixels — emit as a string with `"px"` suffix. User says "line height 8" → `lineHeight: "8px"`. NEVER `lineHeight: 8` (the schema would read that as 8× font size).
- `fontSize`, `width`, `height`, `gap`, `padding`, `cornerRadius`, `borderWeight`, `letterSpacing`: user-stated bare numbers are pixels — emit as bare numbers (schema already treats these as px).
- `opacity`: user-stated `0`–`1` kept as-is; user-stated percentage (e.g. "80%") → `0.8`.
- `rotation`: user-stated bare numbers are degrees — emit as bare numbers.

**Agent-chosen** — when you pick a numeric value during generation (the user did not specify a number for that property), follow standard design conventions.

- `lineHeight`: pick a ratio in `1.3`–`1.6` as a bare number (e.g. `lineHeight: 1.5`) — schema reads this as `1.5 ×` font size.
- All other numeric properties: use px in their natural DSL form.

Mixed requests follow both rules simultaneously. For "generate a card with title line height 20", the user-specified `20` becomes `"20px"` while every other number you choose follows agent conventions.

## Images

There is NO "image" node type. Images are fills on frame/rectangle nodes — insert a frame first, then `G()` to apply.

- `G()` creates the image `fillPaints` itself. Do NOT use `U()` to set `fillPaints` to image type — `G()` handles it.
- All user avatar nodes must use `G()` with portrait/people keywords — never represent avatars as solid-colored circles.

## Components and Instances (Higher Priority Than Style Guides and Guidelines)

- If the local component inventory (recipe R2) or a subscribed library (recipe R5) returned a matching component `id` for a standard UI region, inspect it with `query_nodes()` and implement that region in `apply_design()` with a component instance and its overrides.
- When `query_nodes` returns a reusable frame (`type: "frame", reusable: true`) with real `guid` and `descendants` for a control you are placing, **every** `apply_design` that implements that control must use `type: "instance"`, `ref` = the real component `guid`, and overrides via those `descendants` keys — not a parallel tree of `frame` / `text` / `icon_font` / `rectangle` for the same role.
- Request a component `id` with `query_nodes` only if you will instantiate it or edit its component body in this task; if `descendants` is already in context, follow through with `instance`, except when the user asked for a one-off custom layout.
- **Primitives only if** no suitable component exists in the file/kit, or the user asked for a custom pattern.
- **`query_nodes`:** Batch component ids in as few calls as practical (`fields` / `readDepth` conservative). Local component ids are real guids from recipe R2; remote library components must be imported first (recipe W5, unverified) before they have a real guid. Do not hand-write raw cloud component keys.
- **`ref`:** Real component guid only. Use the ids from recipes R2/R5 for `query_nodes`; then use the returned component `guid` in `apply_design.ref`.
- **Resource mutability:** component editability is returned by `query_nodes`, not by the lightweight inventory. Omitted means editable. `editable:false` means the resource can be instantiated/applied but must not be updated, renamed, deleted, or extended with new variants. Create a new editable local resource first if the user wants to modify it. Style/variable rows follow the same omitted-means-editable rule.

- **Creating components:** use `reusable: true` for a component. To create a component set, create the parent with `isStateGroup: true`, then create reusable variant children whose `name` encodes the variant axes, e.g. `name: "type=primary"` and `name: "type=secondary"`.
- **Creating a component set from existing layers:** component-set `childNode` items are variant descriptors. Include `guid` on a variant child to convert that existing/selected layer into the variant; omit `guid` to create a new variant. Each variant child must use `type:"frame"`, `reusable:true`, and `name:"axis=value"` (for example `type=primary`).
- **Creation-time variant identity:** component-set variant identity comes from each variant child `name` only.
- **Variant selection:** enumerate the component set's variant children with recipe R12 to learn the available axes and values, then call `query_nodes({ nodeIds: [{ nodeId: "<real set id>", variantName: "type=primary,size=small" }] })` and use the returned component `guid` as `apply_design.ref`. A plain component-set query returns `type: "frame", isStateGroup: true` with only first-level `childNode` for editing local variants; it does not return `variants` or `variantOptionsMap`.
- **Same-batch reuse:** a component created earlier in the same `apply_design` call is immediately available via its binding and returned guid id for later `I()`/`C()`/`U()` operations in that same call.
- **Sub-instance swap:** if a row is `type: "instance"` in `query_nodes`, set `ref` on that descendant entry to another real component guid from a prior `query_nodes` result.
- **`propDefMap` → `props`:** Use the exact keys from the `component` row (e.g. `text#…`, `visible#…`, `instance#…`). Value type matches `propDefMap[key].type`. For `instance_swap`, use a real component guid to swap nested component, or `false` when the design uses that prop to hide the nested instance.
- **`propRefs`:** Some `descendants` entries list `propRefs` — the layer is exposed as a component prop. You may set the same logical override either with **`props`** (preferred for exposed props) or with **`descendants`** using that entry’s path key (`nodeText`, `visible`, `ref`, etc.).
- **Slash paths:** Nested layers inside nested instances use `query_nodes` keys exactly as returned — a single id or a chain `a/b/c`. Use the full chain in `instance.descendants` to reach deep text or nested `instance` rows (e.g. dialog → button → label).

## Shared Styles

- Enumerate shared styles with the `eval_script` recipe R4 (local) or R5/R5b (subscribed library) before applying them. Library style values are a pure read (`pixso.getStylesInLibraryAsync`, works in preview); importing a library style is only needed to bind or edit that style inside the current file. Use `$style/...` only for names that were refreshed in this session by `fetch_context` (recipe R8). Do not hand-write raw style guid/key values or tokens for unrefreshed resources.
- Apply styles through the same property fields used for concrete values: `textStyle` for text styles, `fillPaints` / `strokePaints` for color styles, and `effects` for effect styles.
- For `fillPaints` / `strokePaints` / `effects`, a `$style/...` string means shared-style binding; an array/object value means direct node property value.
- To create, update, rename, or delete a shared style, use the `eval_script` style-write recipe W3. That path is unverified: run it only on an editable file, read the style back, and report actual values. It is a write and is rejected in preview/read-only files.
- A create/update uses the Plugin API style fields: `paints` for color styles, `effects` for effect styles, `.layoutGrids` for grid styles, and typography fields (`fontSize`, `fontName`, `lineHeight`, `letterSpacing`, ...) for text styles. Rename by setting `.name`; delete with `.remove()`.
- A style definition may reference variables; `$style/...` is a reserved style resource namespace and must not be treated as a variable.
- Unbinding a color fill style with an empty string restores the original color and has been verified on device; text/effect style unbinding has not been verified per type, so do not promise it. When unbinding is needed, write back the current effective literal value first and report what was done.

## Grid styles

Read local grid styles with the `eval_script` recipe R4 (`pixso.getLocalGridStyles()`); each entry carries `id`, `key`, `name`, and `.layoutGrids`. Grid styles cannot be expressed in `apply_design` style slots; bind or unbind them through the recipe W6 in `eval-script-recipes.md` (unverified):

```js
// Bind a grid style to a frame. Use the local grid style id, not the style key.
const node = await pixso.getNodeByIdAsync("12:3");
const before = node.gridStyleId;
node.gridStyleId = "3:4";
const after = node.gridStyleId;
return { nodeId: node.id, before, after };

// Unbind by assigning an empty string; read back to verify.
node.gridStyleId = "";
```

- Use the local style id (`pixso.getLocalGridStyles()[].id`); never pass the `$style/...` key to `gridStyleId`.
- `layoutGrids` describes the grid read-only; editing individual grid fields is not exposed by this skill.
- The recipe is unverified: run it only on an editable file and report the read-back.

## Variable Binding

When variables exist and their names were confirmed in this session, use `$variableName`; do not hardcode equivalent values:

```js
// variables: {"body_w": {type: "number", value: 390}}
width: "$body_w"; // ✅ not 390
fontSize: "$font_16"; // ✅ not 16
fillPaints: "$bg_white"; // ✅ not "#FFFFFF"
```

`fetch_context` refreshes the client variable token store, so `$variableName` tokens work in `apply_design` after it. Enumerate exact names with recipe R8; if `apply_design` feedback reports a token as unresolved, use a literal value or the `eval_script` binding recipe W1.

To create, update, rename, or delete variables or variable collections, use the `eval_script` recipes W4 (create/update) and R3 (read first). Those writes are unverified: run them only on an editable file and read back `valuesByMode`. The retired `write_variables` tool does not exist.

IMPORTANT: If the user asks to unbind a variable from a property, first read that property's current effective value, then write that value back as a literal. Never use `0` or any guessed default value unless the user explicitly asks for it.

## Processing apply_design Feedback

After each `apply_design` call, read ALL feedback sections:

- **DSL compatibility corrections applied**: These corrections are already effective. Do not repeat them in the next call; use the corrected schema form in all subsequent operations.
- **Required next step**: Resolve every DSL issue listed here before continuing with unrelated changes. Issues may include missing required `width`/`height` values or unsupported positioning fields such as `bottom`, `right`, `inset`, `insetX`, or `insetY`.
- **Auto-bound variables**: Use the `$variableName` shown in feedback for all subsequent operations.
- **Validation failures**: Fix immediately in the next `apply_design` call.
- **Potential issues**: Address proactively (unresolved variables, missing icons).

## General

- Undefined properties default to 0 — do NOT hallucinate random values.
- Exclude default property values unless overriding a non-default inside an instance.
- Frames can be nested and serve as shapes or containers.
- Variant choice: enumerate the component set's variant children with recipe R12, preserve exact capitalization of variant axes and values when building `variantName`, re-query that concrete variant, then use the returned component `guid`.
- Fill can be set on containers via `fillPaints` for background color, gradient, or image.
