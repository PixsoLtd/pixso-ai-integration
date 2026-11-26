# Changelog

[中文](CHANGELOG.zh.md) | English

Each plugin release lists the corresponding Pixso version.

## v1.0.18

Pixso: 3.0.10

### Improvements
- The Read DSL skill now shows how to save exported assets with the correct filename extension when a temporary download URL has none.

## v1.0.17

Pixso: 3.0.10 (2026-11-12)

### Improvements
- Skills target the consolidated fourteen-tool discoverable Pixso MCP surface: `get_mcp_server_info`, `get_design_context`, `get_metadata`, `fetch_context`, `query_nodes`, `apply_design`, `eval_script`, `get_node_dsl`, `get_export_image`, `get_screenshot`, `read_component_config_data`, `code_to_design`, `get_prototype_context`, and `apply_prototype_interactions`. The legacy `design_to_code` and `refine_generated_code` tools are retired; no skill or bundled reference points to them or to their legacy files. Design-to-code uses `get_design_context` as its only entry point and falls back to `pixso-read-dsl` node DSL plus `get_screenshot` only when that tool is genuinely unavailable (absent, unregistered, `Method not found`, not implemented) or returns an unusable result; node conversion failures, permission errors, and asset download failures do not trigger the fallback. Remote MCP runs in a sandboxed headless browser and exposes the same discoverable set, including the handshake tool. Design editing and read-DSL read variables, styles, components, pages, and comments through documented `eval_script` recipes instead of the retired read tools. `read_component_config_data` stays in the surface because its component-family data comes from the host DSL/D2C pipeline (`componentNormName`/`aliasName`/`propDefMap`/`attr`/`subLayers`) and cannot be rebuilt equivalently with `eval_script`.
- `eval_script` can read and write through the Plugin API: reads work in read-only and preview files, write APIs are rejected there by the host, and canvas edits prefer `apply_design`; use `eval_script` only when the DSL cannot express the requested change. The recipes cover the transient variable-read failure after a file switch and the comment-read scopes.
- The guidance previously served by `load_guidelines`, `list_style_tags`, and `get_style_guide` ships as skill references. The refinement tag guides and the pure-legacy code-generation references (legacy workflow, resource handling, cleanup, HTML framework bridge, and the DSL fallback recipes) are removed together with the retired `design_to_code` and `refine_generated_code` tools.
- Subscribed-library style values and variable values can be read without importing them: `eval_script` exposes `pixso.getStylesInLibraryAsync` for full library styles and `pixso.teamLibrary.getAvailableLibraryVariableCollectionsAsync` / `getVariablesInLibraryCollectionAsync` for per-mode variable values. Both are pure reads verified in design and preview, so the earlier "import only" guidance is removed; import remains only for bringing a style or variable entity into the current file.
- Component-config and design-to-code complete the migration. Component-config generates parser JSON from `read_component_config_data` and uses an `eval_script` component inventory only when that interface is unavailable (its fallback CLI runs the same `eval_script` enumeration after the `get_mcp_server_info` handshake). All five skills now target the fourteen-tool discoverable surface, and design-to-code carries no legacy code-generation workflow.

### Chores
- All five skills and the compatibility table now require `mcpSchema 3`; Pixso 3.0.10 or later remains the minimum client.

## v1.0.16

Pixso: 3.0.9

### New Features
- Add a prototype interaction skill for local and remote MCP clients, covering intelligent additions, updates, deletion, destination confirmation, and ordered batching. Remote reads follow the source page, and preset easing uses tool-generated curves.

## v1.0.15

Pixso: 3.0.7

### Improvements
- Remote design-to-code now handles inline code and images, fetches referenced SVG/PNG layers on demand, and records font requirements without requiring font downloads.
- Resource handling selects the appropriate workflow from the returned data while preserving the existing Desktop download workflow.

## v1.0.14

Pixso: 3.0.6

### New Features
- D2C+ code generation now prefers component parser configuration from the project's `.pixso` workspace

## v1.0.13

### Improvements
- Design follow-up answers now keep result links so you can jump back to the generated design

## v1.0.12

### Improvements
- Confirm the local MCP intent before editing a design, so the agent does not ask or write on the wrong path

## v1.0.11

### New Features
- Read node DSL plus variable, style, and component references; fall back to this path when design-to-code fails

## v1.0.10

### New Features
- Component config supports prop aliases and reads current-file component data through a dedicated API

## v1.0.9

### Chores
- Add install and usage docs for Codex, Claude Code, Cursor, and Gemini CLI

## v1.0.8

### New Features
- Generate Design-to-Code component parser config from the current Pixso file, including `/pixso-d2c-plus-config`
- Create and edit designs through one workflow: clarify complex requests first, then write the canvas with `apply_design`

## v1.0.2

### Improvements
- Webpage import must capture the page locally first; a failed capture will not silently rebuild an approximate design

## v1.0.1

### New Features
- Convert Pixso designs to code, import a webpage or HTML into Pixso, and create or edit designs on the canvas

### Improvements
- General design creation uses design editing; webpage, HTML, or ZIP import uses the import path
