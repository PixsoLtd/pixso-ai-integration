# Pixso MCP resource guides

Static copy of the MCP resource guides published at `pixso://guides/intro`,
`pixso://guides/resource-handling`, and `pixso://guides/design-to-code-workflow`.
They are copied here so the content is available when a client does not expose MCP
resources. Prefer reading the live resource when the client lists it; this file is the
fallback copy.

Source: pixso-client-app `packages/design/service/mcp/tools/desktop/resources/guides/*`.

> **Historical copy note:** these resource guides were written for the pre-consolidation
> MCP tool surface. Tool names and tool tables inside are historical. The current external
> surface has fifteen discoverable tools: `get_mcp_server_info`, `get_design_context`,
> `get_metadata`, `fetch_context`, `query_nodes`, `apply_design`, `eval_script`,
> `get_node_dsl`, `get_export_image`, `get_screenshot`, `read_component_config_data`,
> `code_to_design`, `refine_generated_code`, `get_prototype_context`, and
> `apply_prototype_interactions`; `design_to_code` remains a hidden compatibility tool
> callable by name. Refinement tag guidance is preserved in
> [refine-tags.md](../../pixso-design-to-code/references/refine-tags.md); read that file before calling `refine_generated_code`.

---

# Pixso MCP Overview

## What is Pixso MCP

Pixso MCP is an MCP service provided by the Pixso desktop app. It lets AI agents interact with Pixso design files: read design data, generate code, export images, and manage variables and styles.

## Available tools

### Read

| Tool | Description |
|------|-------------|
| **design_to_code** | Turn design nodes into frontend code for a chosen framework |
| **get_screenshot** | Screenshot preview of design nodes |
| **get_export_image** | Export design nodes as images (configurable format) |
| **get_node_dsl** | DSL structure description of nodes, with optional instance detachment |
| **get_variants** | Component variant information |
| **get_variable_sets** | List variable sets |
| **get_variables** | Variable details for a set |
| **get_local_styles** | Local style library |
| **get_remote_styles** | Remote / team style library |
| **get_all_components** | All components in the file |

### Write

| Tool | Description |
|------|-------------|
| **create_instance** | Create a component instance |
| **set_bound_variables** | Bind variables to node attributes |
| **set_fill_style** | Set fill style |
| **set_stroke_style** | Set stroke style |
| **set_text_style** | Set text style |
| **set_grid_style** | Set grid style |

### Refine

| Tool | Description |
|------|-------------|
| **Refine tag guides** (see [refine-tags.md](../../pixso-design-to-code/references/refine-tags.md)) | Optional refinement of `design_to_code` output: **A** responsive layout, **B** CSS variables, **C** Tailwind, **D** duplicate-code extraction (DRY), and **E** project design-system alignment. |

## Supported frameworks (`design_to_code`)

| Framework | `clientFrameworks` value | Output file types |
|-----------|----------------------------|-------------------|
| Vue 3 | `vue` | `.vue`, `.css` |
| React | `react` | `.tsx`, `.css` |
| Flutter | `flutter` | `.dart` |
| ArkUI (HarmonyOS) | `arkui` | `.ets` |
| HTML | `html` | `.html`, `.css` |

## `design_to_code` workflow

1. Call `design_to_code` for `pageEntries` + `codeEntries` manifests (HTTP URLs). `guids` is required and must be an array of node GUID strings, even for one node; pass an empty array to use the current selection. If the user gives one or more Pixso URLs, extract each URL `item-id` first and pass the extracted values as the `guids` array. Optional `componentParsers` enables D2C+ for vue/react/flutter when eligible; if unsupported the tool fails with the reason.
2. Immediately download and save every code file URL in the manifests.
3. Download images and fonts using `http://localhost:PORT/assets/...` URLs from the saved code.
4. Replace `localhost` URLs with local relative paths.
5. Apply the mandatory default semantic markup, class naming, and syntax/code-quality refinement included in the `design_to_code` result; first call `get_screenshot` separately for every node id in the `guids` returned by `design_to_code`.

> **Design fidelity**: `design_to_code` output already reflects the design closely. **Do not change the rendered UI on your own** (layout, spacing, colors, type, radii, etc.) unless the user clearly asks. This preserves rendered appearance, not the generated DOM shape; semantic tag replacement is expected when styles, handlers, and behavior are preserved. If you substitute **project components**, **tell the user the on-screen result may differ** from the file. Mandatory default semantic/class/code-quality cleanup is part of the `design_to_code` result; optional refinements should use the tag guides in [refine-tags.md](../../pixso-design-to-code/references/refine-tags.md) with chosen tags. See `pixso://guides/design-to-code-workflow`.

## `get_node_dsl` instance-detachment workflow

- Keep `isDetachInstance` at its default `false` for normal compact DSL, reference lookup, and complete tree-shaped DSL queries.
- Set `isDetachInstance: true` only when the user asks to detach instances, expand instance children, or inspect instance contents as ordinary nodes.
- When enabled, detachment takes priority over `simplify`: instance children are expanded in `pixTreeNodes`, `pixComponentTreeDslNodes` remains empty, and `componentName` is retained on detached instance nodes when available.
- Do not enable detachment merely because the user asks for complete properties; use `simplify: false` when complete tree-shaped DSL is needed without detaching instances.

---

# Resource fetch and handling

## Overview

After `design_to_code`, you get **downloadable code file manifests** for the selected nodes plus linked **components, styles, images, and fonts**.

- **Main page files** — URLs in the `pageEntries` manifest; fetch over HTTP
- **Component / style / extra files** — URLs in the `codeEntries` manifest; fetch over HTTP
- **Images / fonts** — `http://localhost:PORT/assets/...` URLs inside code; fetch over HTTP

## HTTP endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/code/:batchTs` | GET | JSON list of all code files for the batch |
| `/code/:batchTs/:id` | GET | Single code file body |
| `/assets/:batchTs/:filename` | GET | Raw image or font bytes |

## Full workflow

> **Warning: server cache ~100MB; older batches may be evicted. Download immediately after `design_to_code`.**

```
1. design_to_code(guids, clientFrameworks, componentParsers?) → pageEntries + codeEntries manifests. guids is required and must be an array of node GUID strings, even for one node; pass an empty array to use the current selection. If the user gives one or more Pixso URLs, extract each URL item-id first and pass the extracted values as the guids array. Optional componentParsers enables D2C+ for vue/react/flutter when eligible; if unsupported the tool fails with the reason.
2. [Immediately] For every pageEntries/codeEntries URL → HTTP GET → save under the path in the manifest when present
3. [Immediately] Parse code for http://localhost:PORT/assets/BATCH_TS/... links
4. [Immediately] HTTP GET every image/font → save into the project and replace URLs with local relative paths
```

---

## Assets by framework

### Vue 3

**`design_to_code` assets (filtered to `.vue` and `.css` only):**

| Kind | Extension | Typical path |
|------|-----------|--------------|
| Main page | `.vue` | `src/views/{Name}.vue` |
| Child components | `.vue` | `src/components/{kebab-name}.vue` |
| Global CSS | `.css` | `src/assets/styles/common.css` |
| CSS variables | `.css` | `src/assets/styles/variables.css` |
| Shared styles | `.css` | `src/assets/styles/global.css` |
| Transitions | `.css` | `src/assets/styles/transition/*.css` |
| Images | `.png/.jpg/.svg` | via `/assets/{filename}` |
| Fonts | `.ttf/.woff2` | via `/assets/{filename}` |

**Images**: `url("http://localhost:PORT/assets/xxx.png")` → `url("../assets/images/xxx.png")`
**Fonts**: `url("http://localhost:PORT/assets/xxx.woff2")` → `url("../assets/fonts/xxx.woff2")`

---

### React

**`design_to_code` assets (filtered to `.tsx` and `.css`):**

| Kind | Extension | Typical path |
|------|-----------|--------------|
| Main page | `.tsx` | `src/pages/{Name}.tsx` |
| Child components | `.tsx` | `src/components/{kebab-name}.tsx` |
| Component CSS | `.css` | `src/styles/{kebab-name}.css` |
| Global CSS | `.css` | `src/assets/styles/common.css` |
| CSS variables | `.css` | `src/assets/styles/variables.css` |
| Images | `.png/.jpg/.svg` | via `/assets/{filename}` |
| Fonts | `.ttf/.woff2` | via `/assets/{filename}` |

**Images**: `src="http://localhost:PORT/assets/xxx.png"` → local path or `import`
**Fonts**: `url("http://localhost:PORT/assets/xxx.woff2")` → local path

---

### Flutter

**`design_to_code` assets (filtered to `.dart` only):**

| Kind | Extension | Typical path |
|------|-----------|--------------|
| Main page | `.dart` | `lib/pages/{name}.dart` |
| Child widgets | `.dart` | `lib/widgets/{id-or-name}.dart` when `path` is missing |
| Screen util | `.dart` | `lib/utils/pix_adapted_screen.dart` |
| Extensions | `.dart` | `lib/utils/pix_extensions.dart` |
| Variables | `.dart` | `lib/variables/variables_manager.dart` |
| Styles | `.dart` | `lib/styles/pix_style.dart` |
| Images | `.png/.jpg/.svg` | via `/assets/{filename}` |
| Fonts | `.ttf/.otf` | via `/assets/{filename}` |

**Note**: Some Flutter entries may have no `path`; when that happens, derive the filename from `id` or `name` and save under the conventional directory above.

---

### ArkUI (HarmonyOS)

**`design_to_code` assets (filtered to `.ets` only):**

| Kind | Extension | Typical path |
|------|-----------|--------------|
| Main page | `.ets` | `entry/src/main/ets/pages/{Name}.ets` |
| Child components | `.ets` | `entry/src/main/ets/components/{id-or-name}.ets` when `path` is missing |
| Routing | `.ets` | `entry/src/main/ets/router/route.ets` |
| Route transitions | `.ets` | `entry/src/main/ets/router/transition.ets` |
| Route state | `.ets` | `entry/src/main/ets/router/state.ets` |
| Utils | `.ets` | `entry/src/main/ets/utils/Index.ets` |
| Screen adapter | `.ets` | `entry/src/main/ets/utils/screenAdapter.ets` |
| Styles | `.ets` | `entry/src/main/ets/style/Index.ets` |
| Images | `.png/.jpg/.svg` | via `/assets/{filename}` |

**Note**: Some ArkUI entries may have no `path`; when that happens, derive the filename from `id` or `name` and save under the conventional directory above.

---

## Manifest shape

Example manifests returned by `design_to_code`:

```json
{
  "pageEntries": [
    {
      "id": "home.vue",
      "path": "src/views/home.vue",
      "name": "Home",
      "type": "page",
      "url": "http://localhost:PORT/code/BATCH_TS/home.vue"
    }
  ],
  "codeEntries": [
    {
      "id": "my-button.vue",
      "path": "src/components/my-button.vue",
      "name": "MyButton",
      "type": "component",
      "url": "http://localhost:PORT/code/BATCH_TS/my-button.vue"
    },
    {
      "id": "common.css",
      "path": "src/assets/styles/common.css",
      "name": "common.css",
      "type": "extra",
      "url": "http://localhost:PORT/code/BATCH_TS/common.css"
    }
  ]
}
```

## Important

- HTTP URLs are valid for the current session context only.
- You must call `design_to_code` first to obtain downloadable files.
- Each `design_to_code` call refreshes the file set for that batch.
- Manifest `path` is the suggested location in your project tree when present; otherwise derive a conventional path from `id` or `name`.

---

# Design-to-Code Workflow

## Overview

This guide describes the recommended workflow for turning Pixso designs into frontend code using the Pixso MCP server.

## Design fidelity and change boundaries

- **`design_to_code` output is already close to the design** for layout, style, and visual detail—treat it as a **baseline**, not a draft to rewrite freely.
- **Do not “improve” the UI without an explicit user request**: no re-layouts or visual tweaks for “optimization,” habit, or modern taste (spacing, colors, type weight, radii, shadows, component shape).
- **Preserve rendered output, not generated DOM shape**: semantic tag replacement is expected when existing classes, styles, handlers, behavior, and rendered appearance are preserved.
- **Non-destructive edits** (keeping visuals as much as possible): saving assets, replacing `http://localhost` with local paths; with user agreement, **path, module name, imports** and other non-visual engineering cleanup.
- **Replacing with project components** is allowed: map controls to your design system / shared components for maintenance, but **tell the user first** that **the UI may not match the file exactly** (spacing, theme, interaction). Get acknowledgment before acting; do not assume pixel parity.
- Default semantic markup, generated class naming, and syntax/code-quality cleanup are included in the `design_to_code` result and should run after screenshot capture.
- **Optional structured changes** only via the **refine tag guides** in [refine-tags.md](../../pixso-design-to-code/references/refine-tags.md) with explicit **`refinementTags`**, consistent with the table below.

## Tool choice

Pixso MCP offers two paths from design to code:

| Tool | Role | When to use |
|------|------|-------------|
| **design_to_code** | Emits runnable code for the target framework | **Prefer** when the framework is in the supported list |
| **get_node_dsl** | Returns a DSL description; the AI writes code | When the target language/framework is **not** supported by `design_to_code`, or the user explicitly requests DSL or instance detachment |

### Frameworks supported by `design_to_code`

| Framework | `clientFrameworks` | Output file types |
|-----------|----------------------|-------------------|
| Vue 3 | `vue` | `.vue`, `.css` |
| React | `react` | `.tsx`, `.css` |
| HTML | `html` | `.html`, `.css` |
| Flutter | `flutter` | `.dart` |
| ArkUI (HarmonyOS) | `arkui` | `.ets` |

> **Rule**: If the user asks to implement a design and the framework is in this table, **you must use `design_to_code`**. Use `get_node_dsl` for stacks outside the list (e.g. SwiftUI, Compose, Angular, Svelte), or when the user explicitly requests DSL output or instance detachment.

---

## Main workflows

### Path A: `design_to_code` (preferred)

For Vue 3 / React / HTML / Flutter / ArkUI.

```
1. Call design_to_code(guids, clientFrameworks, componentParsers?) → pageEntries + codeEntries manifests. guids is required and must be an array of node GUID strings, even for one node; pass an empty array to use the current selection. If the user gives one or more Pixso URLs, extract each URL item-id first and pass the extracted values as the guids array. Optional componentParsers enables D2C+ for vue/react/flutter when eligible; if unsupported the tool fails with the reason.
2. [Immediately] Download and save every code file URL in pageEntries and codeEntries
3. [Immediately] Download all image and font assets referenced in the saved code
4. [Immediately] Replace http://localhost URLs in code with local relative paths
5. Apply mandatory default semantic markup, generated class naming, and syntax/code-quality cleanup from the design_to_code result; first call get_screenshot separately for every node id in the guids returned by design_to_code
6. Engineering cleanup (optional, agree with user): paths, imports, module names only—**do not change UI visuals** without user request (see “Design fidelity” above)
7. (Optional) apply the selected tag guide from [refine-tags.md](../../pixso-design-to-code/references/refine-tags.md) → only after the user selects tags
```

### Refinement tag options (see [refine-tags.md](../../pixso-design-to-code/references/refine-tags.md))

| Tag | Direction | Notes |
|-----|-------------|--------|
| **A** | Responsive & Flexbox | Replace hard-coded pixels and floats with responsive layout |
| **B** | Extract CSS Variables | Colors, sizes, etc. as custom properties |
| **C** | Convert to Tailwind | Utility classes instead of inline/custom CSS |
| **D** | DRY / duplicate extraction | Extract repeated UI/logic; merge only equivalent pieces; warn if drift vs file |
| **E** | Project design-system alignment | Project tokens / global styles / shared components—**tell user UI may diverge from file** |

### Path B: `get_node_dsl` (fallback)

When `design_to_code` does not support the framework or language, or when the user explicitly requests DSL output or instance detachment.

```
1. Choose the DSL structure intentionally:
   - Normal compact DSL and reference lookup: get_node_dsl(guid) with isDetachInstance=false
   - Complete tree-shaped DSL without detachment: get_node_dsl(guid, simplify=false, isDetachInstance=false)
   - Detached instance tree: get_node_dsl(guid, isDetachInstance=true) only when the user asks to detach instances, expand instance children, or inspect instance contents as ordinary nodes
2. For isDetachInstance=true, treat detachment as higher priority than simplify: read expanded instance children from pixTreeNodes, expect pixComponentTreeDslNodes to remain empty, and use componentName on detached instance nodes when available. Do not enable detachment merely to request more properties.
3. Call get_screenshot(guid) → visual reference
4. From DSL + screenshot, translate to the target framework
5. After user agreement, engineering cleanup only—**do not change UI vs file without user request**
```

---

## Notes

- **Fidelity**: see “Design fidelity and change boundaries”—keep `design_to_code` visuals unless the user asks or optional refine tags apply.
- **Prefer `design_to_code`** when supported—better output and a full asset manifest.
- **Large files**: chunk by module to avoid huge single responses.
- **Cache**: server cache ~100MB; download all resources **immediately** after `design_to_code`.
