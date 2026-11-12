# Fallback eval_script recipes for component-config

This file documents the **fallback** inventory for `pixso-component-config`. The main path
is the external tool `read_component_config_data({})`, which returns host DSL/D2C data
(`componentNormName`/`aliasName`/`propDefMap`/`attr`/`subLayers`) that `eval_script` cannot
rebuild equivalently. Use `eval_script`, `query_nodes`, and `get_node_dsl` only when that
interface is unavailable or its response is missing required fields. `read_components` and
the other pre-consolidation helpers remain retired.

## How `eval_script` behaves in the consolidated external tool surface

- `eval_script` is registered as a read-level tool. Read Plugin APIs run in read-only files
  and preview state; write APIs are rejected by the host there. This skill never needs a
  canvas write, so do not attempt one.
- Every call runs against the current `pixso` global of the active file, may use top-level
  `await`, and must return a JSON-compatible value. `console.log` output is not returned.
- The tool result text is the JSON encoding of the returned value. Parse it instead of
  assuming a fixed wrapper.
- Keep responses scoped: return counts plus bounded samples first, then re-read with a
  name or id filter. Never dump a whole node tree or a whole library.
- A top-level `verified: false` result is a failure even when the script reports success.
- A call that returns `{ "error": ... }` or an empty value is a failed read; report it and
  stop instead of inferring component facts.

## Verification legend

| Mark | Meaning |
|---|---|
| Verified | Confirmed on a real Pixso client with external MCP. |
| Code-confirmed | Confirmed in the Pixso client source but not yet exercised on device. |
| Unverified | Not exercised; report it as unconfirmed until run on a real file. |

---

## CC1. Local component inventory

**Verified** for `pixso.getLocalComponents()`; the returned entries include components and
component sets (state groups). `await` is harmless when the host returns the value
synchronously.

```js
const items = (await pixso.getLocalComponents()) || [];
const components = [];
const componentSets = [];
for (const item of items) {
  const id = item.nodeId;
  if (!id) continue;
  const node = await pixso.getNodeByIdAsync(id);
  const type = String((node && node.type) || item.type || "");
  const entry = {
    id,
    name: (item.name || (node && node.name) || "").trim(),
    type,
    key: item.key || "",
  };
  if (type === "COMPONENT_SET") {
    entry.variants = ((node && node.children) || []).map((child) => ({
      id: child.id,
      name: child.name,
      type: child.type,
    }));
    componentSets.push(entry);
  } else {
    components.push(entry);
  }
}
return {
  count: items.length,
  componentCount: components.length,
  componentSetCount: componentSets.length,
  components,
  componentSets,
};
```

- `getLocalComponents()` returns `nodeId`, not `id`; `item.id` is absent. The recipe maps
  `nodeId` into the local `id` variable used below.
- Use `id` only for follow-up `query_nodes` / `get_node_dsl`; never use it as a config key.
- Use a normalized `name` as the component-family key candidate. Do not use variant names.
- If `type` is missing on both the entry and the node, report the family as unclassified
  and confirm it with `query_nodes` before mapping it.

## CC2. Component-set variant axes

**Code-confirmed** child walk; the `query_nodes` variant resolution below is **Verified** in
the existing DSL workflow. Run this for a set whose variant names CC1 already returned.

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

- Variant child names encode axes, for example `Type=Primary,Size=Large`. Keep the original
  capitalization when building a `variantName` for `query_nodes`.
- When the child names do not carry `axis=value` names, do not invent axes; report that the
  axes could not be confirmed and list the family for manual completion.

## CC3. Component property definitions (design-side prop axes)

**Code-confirmed** `componentPropertyDefinitions` getter; **Unverified** on device. This is
the fallback approximation of the `propDefMap` that the retained
`read_component_config_data` interface returns.

```js
const id = "42:1";
const node = await pixso.getNodeByIdAsync(id);
if (!node) return { status: "unresolved", id };
let definitions = null;
try {
  definitions = node.componentPropertyDefinitions || null;
} catch (error) {
  return {
    status: "unsupported",
    id,
    reason: String(error && error.message ? error.message : error),
  };
}
return { id: node.id, name: node.name, type: node.type, definitions };
```

- Variant properties carry a `VARIANT` type with the available values; boolean, text, and
  instance-swap properties describe other overrides.
- Use the variant property names and values together with target library prop docs to
  generate `props.mappings`.
- If the getter is unsupported, fall back to CC2 child names and say so in the final report.

## CC4. Subscribed-library component and style inventory

**Verified** for `getLibraryListAsync` / `getLibraryByKeyAsync` inventories. The returned
`componentList` entries have `{ name, key, type: "COMPONENT" | "COMPONENT_SET", variants? }`
and the `styles` array has `{ name, key, type }`; there is no variables field.

```js
const libraries = (await pixso.getLibraryListAsync()) || [];
const result = [];
for (const library of libraries) {
  const detail = library.key ? await pixso.getLibraryByKeyAsync(library.key) : library;
  result.push({
    name: (detail && detail.name) || library.name || "",
    key: library.key || (detail && detail.key) || "",
    components: ((detail && detail.componentList) || []).map((item) => ({
      name: item.name,
      key: item.key,
      type: item.type,
      variants: item.variants,
    })),
    styles: ((detail && detail.styles) || []).map((item) => ({
      name: item.name,
      key: item.key,
      type: item.type,
    })),
  });
}
return { libraryCount: result.length, libraries: result };
```

- This is inventory only. Do not present a library `key` as a local node id, and do not
  claim you read a remote component definition: importing remote components is a write that
  belongs to `pixso-design-editing`.
- The `styles` entries above are metadata only. When the actual style values are needed,
  call `pixso.getStylesInLibraryAsync(libraryFileKey)` — a pure read that works in design
  and preview, returns `null` for a library that is not in the current file's list and `[]`
  for a library with no styles, and exposes each style's `content` already normalized to
  plugin-standard types (`fillPaints` = plugin `Paint[]`, `effects` = plugin `Effect[]`,
  `layoutGrids` = plugin `LayoutGrid[]`, `metrics` = plugin text-style fields; the same
  shapes as the local style getters, and source-only fields are not returned). No import is
  required to read style values; import only brings the style entity into the file (a write).
- For large libraries, return names, keys, and counts first; fetch one library by key when
  the user names it.
- Only use library component names as family keys when the target config really maps them;
  they are not local component families by themselves.

## Failure handling

- A missing `pixso.getLocalComponents` or `getNodeByIdAsync` means the current host cannot
  serve the plugin API. Stop and route the user to the fallback script; if that also fails,
  report the blocker instead of fabricating families.
- Retry once when a read fails immediately after a file switch or a document reload, then
  report the failure.
- Report unresolved sets and unsupported property definitions in the manual completion
  list, with the reason, instead of estimating their structure.

## Tool mapping (fallback only)

| Tool | Status and fallback replacement |
|---|---|
| `read_component_config_data` | **Retained external tool; main path.** Do not re-implement it with these recipes unless it is unavailable; CC1 inventory + CC3 prop axes + `get_node_dsl` sampling approximate it |
| `read_components` | Retired. Fallback: CC1 local inventory, CC2 variant axes, CC4 subscribed-library inventory |
| `read_styles` | Retired. Fallback: CC4 styles inventory (same library payload); for library style values use `pixso.getStylesInLibraryAsync(libraryFileKey)` (pure read) |
| `get_top_level_frames` | Retired. Fallback: `query_nodes` / `eval_script` page recipe in `pixso-design-editing/references/eval-script-recipes.md` |

## Next-batch risks

1. CC3 `componentPropertyDefinitions` values are source-confirmed but not exercised on a
   real client; verify the definition shape before relying on it for `props.mappings`.
2. `getLocalComponents()` return entries may not carry `type` on every client build; CC1
   reads the node type as a fallback, but a null node must be reported as unresolved.
3. Remote MCP exposes `get_mcp_server_info` too (sandboxed headless browser); use the handshake note in `SKILL.md`
   applies, and Remote sessions may not serve the local plugin read APIs this skill needs.
