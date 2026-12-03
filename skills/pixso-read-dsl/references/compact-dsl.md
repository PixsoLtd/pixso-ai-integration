# Compact DSL Structure and Interpretation

## Top-level structure

The call examples below use local schemas. Follow the connection rules in [SKILL.md](../SKILL.md) for remote file identifiers, parameter mappings, optional modes, and tool availability. Do not copy calls to unavailable tools or options. This document interprets actual compact DSL output only.

This document describes the compact DSL returned by `get_node_dsl({ guid, simplify: true })`, with these core fields:

`simplify` defaults to `true`, and `isDetachInstance` defaults to `false`. When the user explicitly requests the complete tree-shaped DSL for a node in one response, use `get_node_dsl({ guid, simplify: false, isDetachInstance: false })`. Complete tree-shaped DSL is not raw Kiwi or decoded JSON; do not apply this document's `roots/refsIndex` shape assumptions to a `simplify: false` response.

When the user explicitly asks to detach instances, expand instance children, or inspect their contents as ordinary nodes, use `get_node_dsl({ guid, isDetachInstance: true })`. This is not compact DSL: detachment takes precedence over `simplify`, expanded instance children appear in `pixTreeNodes`, `pixComponentTreeDslNodes` is expected to be empty, and instance nodes retain `componentName` when available. Detachment does not return every node property. Do not apply this document's `roots/refsIndex` shape assumptions to detached output.

| Field | Purpose |
|---|---|
| `stats` | Output/source summary, byte count, or truncation signals; not a design-node property |
| `roots` | The real requested design-node tree and the starting point for structural analysis |
| `refsIndex` | Lightweight indexes for variables, styles, component sets, vectors, images, and other referenced definitions |

`refsIndex` provides IDs, names, and summaries for later queries, not complete definitions
and not a complete resource inventory. Complete semantics come from `roots` plus the
resolved reference closure; resources inside unexpanded instances or folded vectors are
covered by "Resources not listed in refsIndex" below.

## Node fields

Read nodes in this order:

1. `id/type/name`: establish real node identity.
2. `box/autoLayout/constraints`: understand dimensions, position, layout, and constraints.
3. `text/fills/strokes/effects/radius/layoutGrids/arc/shape`: understand visible content and appearance.
4. `componentRef/componentSetRef/componentNodeRef/override`: understand component origin and instance differences.
5. `children/childrenSummary/vectorRef`: understand child structure or folded assets.

Common fields:

| Field | Meaning |
|---|---|
| `box` | Width, height, and position when position is relevant |
| `autoLayout` | Auto-layout direction, sizing policies, gap, padding, and alignment |
| `constraints` | Constraint behavior outside auto layout |
| `text` | Text content and text properties not superseded by a text style |
| `fills/strokes/effects` | Layered paints, strokes, and effects |
| `radius` | Uniform radius or per-corner radius values |
| `layoutGrids` | Inline layout grids or grid-style references |
| `arc` | Ellipse start/end angles and inner radius |
| `shape` | Other geometry semantics |
| `visible/opacity` | Visibility and opacity; preserve when present |
| `frameMaskDisabled` | Whether frame clipping/masking is disabled |
| `componentRef` | Component or concrete variant used by an instance |
| `componentSetRef` | Containing component-set ID |
| `componentNodeRef` | Component-definition node corresponding to an instance child |
| `override` | Effective properties that differ from the direct definition layer |
| `vectorRef` | Exportable GUID for a folded vector subtree |
| `childrenSummary` | Summary of folded children |

`childrenSummary.reason: "vector-icon"` means the vector subtree was folded into one icon. Export `vectorRef` when SVG is needed; do not reconstruct every Vector child.

## Default omission and overrides

A missing compact-DSL field commonly means:

- the default value applies;
- an instance value matches its direct component/variant definition;
- the field does not apply to this node type; or
- vector children were folded into `vectorRef`.

Do not call a missing field data loss without checking node type, component definition, `componentNodeRef`, and `override`.

Compare an instance against its direct definition layer. Align instance children through `componentNodeRef`. Only differing properties appear in `override`; matching properties are inherited. For nested instances, compare first against the corresponding nested node in the outer component/variant, not directly against a deeper component definition across hierarchy levels.

## Resources not listed in refsIndex

Compact DSL is intentionally a **skeleton plus an index**, not a complete resource inventory.
It does not expand the inside of component instances (the instance node and its
`override`/relationship fields are summarized), and it folds vector subtrees into
`vectorRef`. Any style or variable that is used only by those unexpanded parts can be
missing from `refsIndex` and from a plain `roots` traversal.

Measured on a real client (node `79:65397`): `refsIndex` listed 1 style, but
instance-internal nodes carried 2 more styles (`34:1213 text-color-regular`,
`22:803 fill/fill-color-blank`); `refsIndex` listed 15 variables, while the node tree's
`boundVariables` held 16 (the extra `ee3a9993…/85:220` FLOAT was inside the instance).
Do not present `refsIndex` as the complete resource set.

Discovery paths, in order:

1. **Continue the DSL on the definition.** For references reachable through a component or
   variant, call `get_node_dsl({ guid: componentRef })` (and continue the component
   closure). Detach instances with `isDetachInstance: true` only when the user explicitly
   asks to expand them.
2. **Run the bounded node resource sweep.** When the user needs a definitive set of style
   and variable ids for a subtree, use recipe V4 in
   [eval-script-recipes.md](eval-script-recipes.md): it walks the Plugin API node tree with
   a node/depth cap, collects `fillStyleId` / `strokeStyleId` / `textStyleId` /
   `effectStyleId` / `gridStyleId` and `VARIABLE_ALIAS` ids from `boundVariables`, and
   reports `truncated`.
3. **Report the gap.** If neither path was run, say that the resource set is limited to
   `refsIndex` and may miss instance-internal or folded-vector resources.

Instance-internal nodes are reachable through the Plugin API tree even though compact DSL
does not expand them; if a specific node type does not expose children, report that gap
instead of claiming completeness.

## Reference location defines semantics

The property containing a variable or style reference defines what it controls:

```text
fills/strokes                  -> color or image
box.w/box.h                    -> width or height
autoLayout.gap/padding         -> layout spacing
radius/strokeWeight            -> corner radius or stroke width
text.content/fontSize/...      -> text properties
effects/layoutGrids            -> effect or layout grid
override.<property>            -> effective instance override
```

Traverse arbitrary objects and arrays so references inside normal properties and `override` are found. Do not rely on a fixed list of top-level fields.

## Variable references

Display forms:

```text
variable:<variableId>
variable:<variableId>$<modeId>
```

Rules:

1. Prefer `refsIndex.variables[].id`; pass only variable IDs to the resolution recipe.
2. Resolve the whole batch with the `eval_script` variable recipe (V1: `pixso.variables.getVariableByIdAsync`), retrying once if the first call fails right after a file switch.
3. With `$modeId`, read the matching mode entry from the returned variable's `valuesByMode`.
4. Without a mode ID, use the first mode declared in the variable collection's `modes` order as the desktop-client default convention and state that convention.
5. If a variable value aliases another variable, add that alias ID to the pending set until no new alias appears.

Variable IDs may be local `session:local` IDs or compound IDs with a file prefix. Do not infer local/remote origin from string shape alone; use actual tool resolution and returned data. A subscribed library's variable id has the form `<prefix>/<localId>`: pass that DSL id directly to `pixso.variables.getVariableByIdAsync`; do not match it against `teamLibrary` keys (V3 only supplies collection/mode names and `valuesByMode`).

## Style references

Display form:

```text
style:<styleId>
```

Rules:

1. Prefer `refsIndex.styles[].id`; pass only style IDs to the resolution recipe.
2. Resolve the batch with the `eval_script` style recipe (S1: `pixso.getStyleByIdAsync`); fall back to the local style inventory (S2) for local ids, and read a subscribed library's style values with `getStylesInLibraryAsync` (S3) when the id belongs to a library. Pure read, no import required.
3. Deduplicate by raw style id and report every unresolved id rather than inventing a definition.
4. Text styles bind multiple properties: use style-defined properties from the style and preserve node text properties the style does not define.

## Component references

- `componentRef`: primary key for retrieving concrete component/variant structure.
- `componentSetRef`: containing component set for variant axes and candidate variants.
- `refsIndex.componentSets[].variants`: lightweight variant ID/name/property summary.
- `eval_script` variant-children recipe (C2): when a complete variant list or variant axes are needed, enumerate the component-set children to read the `axis=value` names, then resolve a concrete variant with `query_nodes({ nodeIds: [{ nodeId, variantName }], searchDepth: 1 })` and use the returned real component `guid`.
- `get_node_dsl({ guid: componentSetId })`: component-set and variant node structure; potentially large.
- Actual component key of a node: `pixso.getNodeById(id).key`; for an INSTANCE, read
  `await node.getMainComponentAsync()` first (recipe C5). Library/local component lists are
  inventories only and are not reliable key lookups.

When a component, variant, or component set is the requested root, `roots` must describe that real node. Lightweight relations belong in reference fields and `refsIndex`; they must not replace the requested root.

## Vectors and images

### Vectors

`vectorRef` is an exportable node GUID:

```text
get_export_image({
  guid: vectorRef,
  exportSettings: {
    constraint: { type: 1, value: 1 },
    imageType: 3
  }
})
```

### Images

`refsIndex.assets` stores image hashes, not node GUIDs. To export an image:

1. Find `fills[].type === "asset"` in `roots`.
2. Match the fill asset ID/hash.
3. Read the containing node's `id`.
4. Pass that node ID and the `exportSettings` shape above to `get_export_image`.

Add vectors/assets discovered through component closure to the same pending sets. Export files only when needed; keep references for structural analysis.

Follow [Asset export](../SKILL.md#asset-export) for text-URL downloads, extensionless signed URLs, and expiry renewal. Do not infer file types from asset hashes or URL basenames.

