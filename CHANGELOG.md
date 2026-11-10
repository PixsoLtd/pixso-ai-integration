# Changelog

[中文](CHANGELOG.zh.md) | English

Each plugin release lists the corresponding Pixso version.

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
