# Compatibility

The plugin version is independent from the Pixso client version. Use this table to pick a plugin version that works with the Pixso client in use. The manifest field `requires` mirrors this table: `{ "pixso": ">=3.0.10", "mcpSchema": 2 }`.

| Plugin version | Required Pixso client | MCP schema version | Notes |
|---|---|---|---|
| 1.0.17 | >= 3.0.10 | 2 | Consolidated MCP toolset: `read_variables` / `read_styles` / `read_components` replace the retired read tools, `get_screenshot` is single-node, and each skill starts with a `get_mcp_server_info` handshake. |
| 1.0.16 and earlier | Not declared | Not declared (effectively 1) | Pre-consolidation skills still call the retired tools and do not declare compatibility metadata. Use them only with Pixso clients that still expose those tools. |

## How the handshake works

- Every skill calls `get_mcp_server_info()` once per task before other Pixso MCP tools.
- When `editorVersion` is a real version and lower than the required Pixso version, the skill asks the user to upgrade Pixso or install a matching skill version before write operations.
- `editorVersion` values such as `v0.0.0`, empty, or unparsable are development placeholders: the skill skips the version gate, reports that the version cannot be confirmed, and continues.
- `schemaVersion` is compared with `mcpSchema` only when the client returns it. A client that does not return `schemaVersion` is reported as "does not declare a tool-contract version"; this is a warning and must not block read-only flows.
- When a non-info tool call is rejected because the session has not completed the handshake, the current client returns a message localized to the client language (in every language it asks the agent to call `get_mcp_server_info()` first and then retry); it does not return a dedicated handshake error code. Call `get_mcp_server_info()` in the same session, then retry the original call. Older clients returned the info payload together with a handshake marker instead.

## Release anchors

- The compatibility contract is `requires` plus the values returned by `get_mcp_server_info`. Git tags are release anchors only; agents cannot read tags.
- Update this file whenever the plugin version, the required Pixso version, or `mcpSchema` changes.
