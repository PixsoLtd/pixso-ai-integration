# eval_script recipes for design-to-code

`design_to_code` remains the generation entry point. These recipes only resolve the target
node or component-set variant before generation, and they document the replacement for the
retired `read_components` variant read. The current surface has no `read_components` tool
(`read_component_config_data` is a component-config interface, not a variant resolver).

## How `eval_script` behaves in the consolidated external tool surface

- `eval_script` is registered as a read-level tool. Read Plugin APIs run in read-only files
  and preview state; write APIs are rejected by the host there. This skill never needs a
  canvas write for variant resolution.
- Every call runs against the current `pixso` global of the active file, may use top-level
  `await`, and must return a JSON-compatible value. `console.log` output is not returned.
- The tool result text is the JSON encoding of the returned value.
- Keep responses scoped: return counts plus bounded samples, not a whole node tree.
- A top-level `verified: false` result or `{ "error": ... }` result is a failed read.

## Verification legend

| Mark | Meaning |
|---|---|
| Verified | Confirmed on a real Pixso client with external MCP. |
| Code-confirmed | Confirmed in the Pixso client source but not yet exercised on device. |
| Unverified | Not exercised; report it as unconfirmed until run on a real file. |

---

## DT1. Local component inventory

**Verified** for `pixso.getLocalComponents()`. Use this to find the component set or
component that owns the node the user wants to generate, for example when only a component
name is known.

```js
const items = (await pixso.getLocalComponents()) || [];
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

- `getLocalComponents()` returns local components and component sets (state groups) and
  exposes `nodeId`, not `id`; `item.id` is absent.
- Use the returned `nodeId` values only for `query_nodes` / `get_node_dsl`; never
  hand-write ids.
- This is inventory only. It does not return the component definition structure; use
  `pixso-read-dsl` when the generation task really needs the definition tree.

## DT2. Component-set variant axes

**Code-confirmed** child walk; **Verified** for the `query_nodes` variant resolution in DT3.
Run this when the user asks for states, interactions, or variants and the set id is known.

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

- Variant child names encode axes, for example `type=primary,size=small`. Build the exact
  `variantName` with the original capitalization.
- If the set is empty, hidden, or the children do not carry `axis=value` names, report that
  the variant axes cannot be confirmed. Ask the user for the intended state or pass the
  component set node itself; do not invent a variant name.

## DT3. Resolve a concrete variant with `query_nodes`

Not an `eval_script` call, but the second half of the retired `variantPropMap` workflow.
This shape is **Verified** in the existing DSL workflow:

```text
query_nodes({ nodeIds: [{ nodeId: "<component set id>", variantName: "type=primary,size=small" }], searchDepth: 1 })
```

- The returned row is the real component `guid` for that variant. Pass it as a `guids`
  entry to `design_to_code`, or use it as the visual reference for the requested state.
- Do not pass the variant `name` as a guid and do not pass a raw component key.
- If the variant name is ambiguous or missing, resolve the axes with DT2 first.

## Failure handling

- From `pixso-design-to-code`, `get_node_dsl` is reserved for explicit DSL/reference
  requests or for the documented post-failure fallback. Do not run a broad DSL read before
  `design_to_code` just to guess a variant.
- When an `eval_script` call fails or the host rejects the plugin scope, record the reason
  and continue with the user-specified node; report that variant resolution was unavailable.
- Never claim you read component data through a retired tool.
