# Design guidelines

Static reference content for the retired MCP tool `load_guidelines`.
The tool returned one guideline document per topic; the topics are preserved here as
standalone files and are no longer served by any MCP tool.

Source: pixso-client-app `packages/design/service/mcp/tools/ai_editor/guidelines-tool.ts`.

## Retired tool behavior (do not call)

- `load_guidelines({ topic })` accepted one topic and returned its full guideline text.
  The MCP tool exposed: `code`, `table`, `tailwind`, `landing-page`, `design-system`,
  `mobile-app`, `web-app`, `slides`.
- The desktop tool exposed a narrower set: `landing-page`, `mobile-app`, `web-app`.
- Never claim the tool was called. Read the file for the topic instead.

## Topic index

| Topic | File | Use for |
|---|---|---|
| `code` | [guidelines/code.md](guidelines/code.md) | Generating code from a Pixso design; component extraction and validation workflow. |
| `table` | [guidelines/table.md](guidelines/table.md) | Table structure, cells, and responsive table rules. |
| `tailwind` | [guidelines/tailwind.md](guidelines/tailwind.md) | Tailwind v4 implementation of a Pixso design. |
| `landing-page` | [guidelines/landing-page.md](guidelines/landing-page.md) | Marketing/landing page content, structure, and visual direction. |
| `design-system` | [guidelines/design-system.md](guidelines/design-system.md) | Composing screens and dashboards with design-system components; component patterns, tokens, spacing reference. |
| `mobile-app` | [guidelines/mobile-app.md](guidelines/mobile-app.md) | Mobile app screen composition: status bar, content wrapper, pill tab bar. |
| `web-app` | [guidelines/web-app.md](guidelines/web-app.md) | Functional product web UI principles (hierarchy, states, density, responsiveness). |
| `slides` | [guidelines/slides.md](guidelines/slides.md) | Slide deck design rules, layout contracts, and content density. |

## How to use

1. Pick only the topics the task needs; do not load all guideline files.
2. Combine the topic guidance with the current file's components, styles, and variables
   (read them through the `eval_script` recipes) and with the user's explicit requirements.
3. These are design references, not tool results: the user-facing answer must not imply
   that a retired guideline tool ran.
