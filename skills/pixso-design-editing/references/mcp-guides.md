# Pixso MCP resource guides

Static copy of the MCP resource guides published at `pixso://guides/intro`.
They are copied here so the content is available when a client does not expose MCP
resources. Prefer reading the live resource when the client lists it; this file is the
fallback copy.

Source: pixso-client-app `packages/design/service/mcp/tools/desktop/resources/guides/*`.

> **Historical copy note:** these resource guides were written for the pre-consolidation
> MCP tool surface. Tool names and tool tables inside are historical. The current external
> surface has fourteen discoverable tools: `get_mcp_server_info`, `get_design_context`,
> `get_metadata`, `fetch_context`, `query_nodes`, `apply_design`, `eval_script`,
> `get_node_dsl`, `get_export_image`, `get_screenshot`, `read_component_config_data`,
> `code_to_design`, `get_prototype_context`, and `apply_prototype_interactions`.
> Design-to-code is owned by `pixso-design-to-code` and uses `get_design_context` only;
> DSL inspection and the code-generation fallback are owned by `pixso-read-dsl`.

---

# Pixso MCP Overview

## What is Pixso MCP

Pixso MCP is an MCP service provided by the Pixso desktop app. It lets AI agents interact with Pixso design files: read design data, generate code, export images, and manage variables and styles.

## Available tools

### Read

| Tool | Description |
|------|-------------|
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

## `get_node_dsl` instance-detachment workflow

- Keep `isDetachInstance` at its default `false` for normal compact DSL, reference lookup, and complete tree-shaped DSL queries.
- Set `isDetachInstance: true` only when the user asks to detach instances, expand instance children, or inspect instance contents as ordinary nodes.
- When enabled, detachment takes priority over `simplify`: instance children are expanded in `pixTreeNodes`, `pixComponentTreeDslNodes` remains empty, and `componentName` is retained on detached instance nodes when available.
- Do not enable detachment merely because the user asks for complete properties; use `simplify: false` when complete tree-shaped DSL is needed without detaching instances.
