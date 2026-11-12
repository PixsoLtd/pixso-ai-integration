# Changelog

[中文](CHANGELOG.zh.md) | English

Each plugin release lists the corresponding Pixso version.

## v1.0.18

Pixso: 3.0.10 (2026-11-11)

### Improvements
- Skills target the consolidated fifteen-tool discoverable Pixso MCP surface: `get_mcp_server_info`, `get_design_context`, `get_metadata`, `fetch_context`, `query_nodes`, `apply_design`, `eval_script`, `get_node_dsl`, `get_export_image`, `get_screenshot`, `read_component_config_data`, `code_to_design`, `refine_generated_code`, `get_prototype_context`, and `apply_prototype_interactions`; `design_to_code` remains a hidden compatibility tool callable by name (16 runtime tools). Remote MCP runs in a sandboxed headless browser and exposes the same discoverable set, including the handshake tool. Design-to-code defaults to `get_design_context`, with the legacy `design_to_code` workflow preserved as a fallback when the new tool is unavailable. Design editing and read-DSL read variables, styles, components, pages, and comments through documented `eval_script` recipes instead of the retired read tools. `read_component_config_data` stays in the surface because its component-family data comes from the host DSL/D2C pipeline (`componentNormName`/`aliasName`/`propDefMap`/`attr`/`subLayers`) and cannot be rebuilt equivalently with `eval_script`.
- `eval_script` is documented as read-level: reads work in read-only and preview files, write APIs are rejected there by the host, and canvas writes stay on `apply_design`. The recipes cover the transient variable-read failure after a file switch and the comment-read scopes.
- The guidance previously served by `load_guidelines`, `list_style_tags`, and `get_style_guide` ships as skill references. Refinement tag guidance remains available as static reference text, and `refine_generated_code` is retained for explicit user-selected refinements.
- Subscribed-library style values and variable values can be read without importing them: `eval_script` exposes `pixso.getStylesInLibraryAsync` for full library styles and `pixso.teamLibrary.getAvailableLibraryVariableCollectionsAsync` / `getVariablesInLibraryCollectionAsync` for per-mode variable values. Both are pure reads verified in design and preview, so the earlier "import only" guidance is removed; import remains only for bringing a style or variable entity into the current file.
- Component-config and design-to-code complete the migration. Component-config generates parser JSON from `read_component_config_data` and uses an `eval_script` component inventory only when that interface is unavailable (its fallback CLI runs the same `eval_script` enumeration after the `get_mcp_server_info` handshake). Design-to-code resolves component-set variants with an `eval_script` recipe and reads the refinement tag guidance from `references/refine-tags.md`. All five skills now target the fifteen-tool discoverable surface.

### Chores
- All five skills and the compatibility table now require `mcpSchema 3`; Pixso 3.0.10 or later remains the minimum client.

## v1.0.17

Pixso: 3.0.10 (2026-11-10)

### Improvements
- Skills align with the consolidated Pixso MCP toolset: resource reads use `read_variables` / `read_styles` / `read_components`, screenshots use the single-node `get_screenshot` with a rewritten capture budget, and each skill starts with a `get_mcp_server_info` handshake that tolerates a missing `schemaVersion` instead of blocking reads.
- Component-config fallback tooling reads the new `read_components` inventory shape and reports component sets with their variant axes instead of the retired component fields.
- Design-editing writes prefer single-purpose tools and `apply_design`; `eval_script` is now a fallback only, with documented grid-style binding.

### Chores
- Declare `requires` (`pixso >= 3.0.10`, `mcpSchema 2`) in every plugin manifest and add `COMPATIBILITY.md` to the root and both distribution packages.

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
