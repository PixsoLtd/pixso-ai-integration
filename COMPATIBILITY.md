# Compatibility

The plugin version is independent from the Pixso client version. Use this table to pick a plugin version that works with the Pixso client in use. The manifest field `requires` mirrors this table: `{ "pixso": ">=3.0.10", "mcpSchema": 3 }`.

| Plugin version | Required Pixso client | MCP schema version | Notes |
|---|---|---|---|
| 1.0.18 | >= 3.0.10 | 3 | Eleven-tool MCP surface: `get_mcp_server_info`, `fetch_context`, `query_nodes`, `apply_design`, `eval_script`, `design_to_code`, `code_to_design`, `get_node_dsl`, `get_export_image`, `get_screenshot`, and `read_component_config_data` (Remote exposes ten without `get_mcp_server_info`). All five skills target this surface. The retired read/write helpers are replaced by documented `eval_script` recipes, guidance content for retired tools ships as skill references, and `eval_script` is read-level (writes rejected in read-only/preview files). `read_component_config_data` is retained because its data depends on the host DSL/D2C pipeline (`componentNormName`/`aliasName`/`propDefMap`/`attr`/`subLayers`) and has no equivalent Plugin API replacement. Subscribed-library style values and variable values are pure reads through `pixso.getStylesInLibraryAsync` and `pixso.teamLibrary.getAvailableLibraryVariableCollectionsAsync` / `getVariablesInLibraryCollectionAsync` (Pixso >= 3.0.10; verified in design and preview); an import is only needed to bring the style or variable entity into the current file. |
| 1.0.17 | >= 3.0.10 | 2 | Consolidated read tools `read_variables` / `read_styles` / `read_components`, single-node `get_screenshot`, and a `get_mcp_server_info` handshake in every skill. |
| 1.0.16 and earlier | Not declared | Not declared (effectively 1) | Pre-consolidation skills still call the retired tools and do not declare compatibility metadata. Use them only with Pixso clients that still expose those tools. |

## How the handshake works

- Every skill calls `get_mcp_server_info()` once per task before other Pixso MCP tools.
- When `editorVersion` is a real version and lower than the required Pixso version, the skill asks the user to upgrade Pixso or install a matching skill version before write operations.
- `editorVersion` values such as `v0.0.0`, empty, or unparsable are development placeholders: the skill skips the version gate, reports that the version cannot be confirmed, and continues.
- `schemaVersion` is compared with `mcpSchema` only when the client returns it. A client that does not return `schemaVersion` is reported as "does not declare a tool-contract version"; this is a warning and must not block read-only flows.
- `Pixso 3.0.10` with the consolidated tool surface reports `schemaVersion: 3`. Skills that require `mcpSchema 3` must not write when the client declares a different schema version.
- When a non-info tool call is rejected because the session has not completed the handshake, the current client returns a message localized to the client language (in every language it asks the agent to call `get_mcp_server_info()` first and then retry); it does not return a dedicated handshake error code. Call `get_mcp_server_info()` in the same session, then retry the original call. Older clients returned the info payload together with a handshake marker instead.

## Read and write paths in the eleven-tool surface

- Reads of variables, styles, components, pages, and comments use `eval_script` recipes documented in the skills; the retired read tools are not part of the surface. Subscribed-library style values (`pixso.getStylesInLibraryAsync`) and variable values (`pixso.teamLibrary` collections/variables) are pure reads that do not require an import and work in read-only/preview files; importing remains available only as a write that brings the entity into the current file.
- `eval_script` is registered as a read-level tool. Read Plugin APIs run in read-only and preview files; write APIs are rejected by the host there with a preview/read-only error, and canvas writes stay on `apply_design`.
- All five skills (design-editing, read-DSL, component-config, design-to-code, code-to-design) are migrated to the eleven-tool surface; no skill instructs calling a retired tool. Component-config generates parser JSON from `read_component_config_data` and falls back to an `eval_script` inventory plus the fallback CLI only when that interface is unavailable; design-to-code resolves component-set variants with an `eval_script` recipe and serves refinement tags as static reference text.

## Release anchors

- The compatibility contract is `requires` plus the values returned by `get_mcp_server_info`. Git tags are release anchors only; agents cannot read tags.
- Update this file whenever the plugin version, the required Pixso version, or `mcpSchema` changes.
