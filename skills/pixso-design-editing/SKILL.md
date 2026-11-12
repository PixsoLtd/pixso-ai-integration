---
name: pixso-design-editing
description: Use when an agent needs to create, modify, inspect, or refine UI designs inside Pixso with Pixso MCP tools, including Pixso canvas editing, eval_script property edits, Pixso DSL or apply_design work, UI mockups, design review fixes, screenshot-based visual checks, node or frame updates, Pixso design drafts, interface design, visual mockups, canvas changes, or UI redesign requests.
metadata:
  version: "1.0.0"
---

# Design Workflow

## Tool Routing

The external Pixso MCP surface is fifteen discoverable tools on Desktop, VS Code, and Remote (Remote runs in a sandboxed headless browser): `get_mcp_server_info`, `get_design_context`, `get_metadata`, `fetch_context`, `query_nodes`, `apply_design`, `eval_script`, `get_node_dsl`, `get_export_image`, `get_screenshot`, `read_component_config_data`, `code_to_design`, `refine_generated_code`, `get_prototype_context`, and `apply_prototype_interactions`. `design_to_code` is a hidden compatibility tool for existing direct callers: callable by name, not listed in `tools/list`. Use only these, and use them through the routing below; do not delegate to another high-level design workflow:

- `get_mcp_server_info` — one-time session handshake; exposed on Desktop, VS Code, and Remote (Remote does not enforce the gate).
- `fetch_context` — current file/selection context; also refreshes the client token stores used by `apply_design` style and variable tokens.
- `query_nodes` — node and component queries in the current file.
- `apply_design` — the primary canvas write path (structured DSL operations).
- `eval_script` — Plugin API reads and the writes `apply_design` cannot express.
- `get_node_dsl` — node/component DSL for inspection.
- `get_export_image` — export a node as an image/SVG file.
- `get_screenshot` — single-node visual verification.
- `get_design_context` — default design-to-code entry point; owned by `pixso-design-to-code`.
- `get_metadata` — explicit sparse structure inspection; owned by `pixso-read-dsl` and `pixso-design-to-code`.
- `refine_generated_code` — optional refinement for legacy `design_to_code` output on explicit user-selected tags; not used by the default `get_design_context` flow; owned by `pixso-design-to-code`.
- `get_prototype_context`, `apply_prototype_interactions` — prototype interaction reads/writes; owned by `pixso-prototype-interactions`.
- `read_component_config_data` — current-file component-family data for component parser config; owned by `pixso-component-config`, not a general design read tool.
- `code_to_design` — owned by `pixso-code-to-design`.
- `design_to_code` — hidden compatibility tool for existing direct callers only; do not select it for new code-generation requests.

The MCP tools `read_components`, `read_styles`, `write_styles`, `read_variables`, `write_variables`, `read_comments`, `check_layout`, `get_top_level_frames`, `load_guidelines`, `list_style_tags`, `query_all_unique_props`, `replace_props`, `get_style_guide`, `take_screenshot`, `get_variants`, `get_variable_sets`, `get_variables`, `get_local_styles`, `get_remote_styles`, `get_all_components`, `create_instance`, `set_bound_variables`, `set_fill_style`, `set_stroke_style`, `set_text_style`, and `set_grid_style` are **retired**. They do not exist in the current surface: never call them and never claim you called them. Their workflows are replaced by `eval_script`; static guidance content is preserved under `references/`.

Before writing any `eval_script` read or write script, read [references/eval-script-recipes.md](references/eval-script-recipes.md) and follow the recipe that matches the task.

Use [pixso-prototype-interactions](../pixso-prototype-interactions/SKILL.md) to read, intelligently add, update, or delete prototype interactions. Route interaction-only requests directly to that skill, before the design-planning or ordinary-property workflows below. For combined requests, finish the design first, then follow that skill to read interaction context and apply changes. Do not modify interactions through ordinary property editing or design DSL.

## Session Handshake (blocking, before the first call)

Before the first Pixso MCP tool call in a task, call `get_mcp_server_info()` once. Check once per session; do not repeat it before every tool call.

1. This skill requires `requires: { "pixso": ">=3.0.10", "mcpSchema": 3 }`. Read `editorVersion` (Pixso version) and `schemaVersion` (tool-contract version, may be absent) from the response.
2. If `editorVersion` is `v0.0.0`, empty, or unparsable (a development placeholder), skip the version gate, state that the current Pixso version cannot be confirmed, and continue the task.
3. If `editorVersion` is known and lower than `3.0.10`, tell the user clearly: "Current Pixso editorVersion is X; this skill requires Pixso >= 3.0.10. Upgrade Pixso or use a matching skill version." Do not perform write operations before the user confirms.
4. If the response contains `schemaVersion` and it is not `3`, tell the user that the skill or the client must be updated, and stop write operations.
5. If the response has no `schemaVersion`, report "the current client does not declare a tool-contract version", record a warning, and continue. Never block read-only flows for this reason.
6. The same response may report `deploymentType`, `seat`, `filePermission`, and `skills.recommendedTag`. Use `filePermission` when explaining why writes are rejected, and ignore missing optional fields.
7. Remote MCP also exposes `get_mcp_server_info` (it runs in a sandboxed headless browser); call it once at session start like Desktop/VSCode. Remote MCP does not enforce the handshake gate: if the call is unavailable, state that the handshake information is unavailable, never fabricate a version, and continue.
8. When a non-info tool call is rejected because the session has not completed the handshake, the client returns a message localized to the client language that consistently asks you to call `get_mcp_server_info()` first and then retry (there is no dedicated error code). Call `get_mcp_server_info()` in the same session, then retry the original call. Do not open a new session to bypass it.

## Read Routing

Reads are scoped and run through `fetch_context`, `query_nodes`, `get_node_dsl`, `eval_script`, `get_export_image`, and `get_screenshot`:

1. **File and selection context:** call `fetch_context({ include_schema: false })`. `include_schema` is required; set it to `true` only when the user explicitly asks for the file schema. Use `include_map: false` for pure creation tasks.
2. **Node structure and node properties:** use `query_nodes` for targeted reads and `get_node_dsl` for structure. Do not switch to `eval_script` when these two can answer.
3. **File-level resources — pages, variables, local and library styles, local and library components, comments:** use the `eval_script` recipes. Subscribed-library style values (`pixso.getStylesInLibraryAsync`) and variable values (`pixso.teamLibrary` collections) are pure reads that work in design and preview; an import is only needed to bring the entity into the current file. The client can throw a transient error for variable reads immediately after a file switch; the recipes document the required retry.
4. **Design tokens for `apply_design`:** after `fetch_context` in the same session, `apply_design` accepts variable tokens (`$<variable name>`) and style tokens (`$style/<style name>`) because `fetch_context` refreshes the client token stores. Enumerate the exact names with recipe R8, and treat token resolution as unconfirmed when `apply_design` feedback reports it unresolved.
5. **Assets:** use `get_export_image` with a node GUID. The DSL `vectorRef` and asset-bearing nodes identify export targets.
6. **Visual verification:** use `get_screenshot({ guid, maxDimension? })`.

Never repeat a broad read when a scoped read answers the question, and never call an unfiltered inventory without the user's scope confirmation.

## Unified Requirements-Planning Gate (blocking)

Assess requirement clarity and complexity before choosing any write tool. This gate takes precedence over every design-generation and write route:

1. Read only the minimum canvas context needed to assess the request. Do not explore styles, read the DSL references, or write to the canvas yet.
2. For every request to create a page, design draft, interface, app, system, platform, module, multi-page experience, or complex structure, first read and follow [references/planning-clarification.md](references/planning-clarification.md) in full. Do not decide that the reference is unnecessary before reading it.
3. Use that reference to assess requirement clarity and complexity. If clarification is unnecessary, ask nothing. If it is necessary, ask one batch of one to five material questions according to the matrix in the reference, then stop the current execution.
4. After the user answers, combine the original request, the user's actual answers, and reliable canvas facts into the complete design requirement for this run. Apply clearly identified reasonable defaults only to unanswered non-critical details; do not start a second question batch.
5. If the user requests planning, discussion, or no canvas changes yet, remain read-only and return a design plan. Otherwise, complete the requirement and only then enter the tool routing below and execute the design.

Explicit property edits to existing nodes, purely read-only inspection, and simple compositional edits whose target, placement, and content are all clear may skip this gate. A request that requires the agent to decide page scope, major modules, core flow, or navigation structure must not skip it.

After completing the unified requirements-planning gate, use the following write priority and routing.

## Write Priority (blocking)

Choose write tools in this order; do not fall through to a later layer when an earlier one can express the change:

1. **`apply_design` structured operations:** creating nodes/pages/modules, component instances, style and variable token binding, component instance `props` / `descendants` overrides, AutoLayout direction/sizing/spacing semantics, reparenting, and ordinary property edits expressed as `U()` / `M()` operations.
2. **`eval_script`:** use it only when `apply_design` cannot express the change, for example Plugin API-only writes (shared-style create/update/delete and style binding, variable create/update and binding, grid-style `gridStyleId` binding, instance override-group reset), batch edits the DSL cannot address, or writes the user explicitly requests through the Plugin API. Never write the same property through both tools in one run.

Routing:

- **Read-only inspection:** Follow "Read Routing" and read only the minimum scope required.
- **Ordinary property edits on existing nodes:** Use `apply_design` `U()` for known node ids. When the change is a wide batch that the DSL cannot address, use the `eval_script` batch-edit recipe, keep per-target status, and read back in the same script.
- **Creation or structural edits:** Use `apply_design`. This includes creating nodes, pages, or modules; binding variables or shared styles through tokens; overriding component instance `props` / `descendants` or swapping instances; changing AutoLayout direction, sizing, or spacing semantics; and reparenting.
- **Shared styles and variables:** prefer `apply_design` tokens after `fetch_context`. When a token cannot be resolved, or the user asks to create/update/delete a shared style or variable, use the `eval_script` style/variable recipes. Those write paths are marked unverified in the recipes: run them only on an editable file and read back before reporting success.
- **Grid styles:** grid styles cannot be expressed in `apply_design` style slots; bind or unbind them with the `eval_script` grid-style recipe.
- **Mixed requests:** Use `apply_design` for creation and structural work. Follow with `eval_script` only for non-overlapping changes. Never write the same property through multiple tools in the same run.
- If `eval_script` is unavailable or rejects writes, reroute only to routes that can express the change; never claim to have executed an unavailable tool.

## DSL Preflight (blocking)

**Only before calling `apply_design`, or writing or reviewing its operations DSL**, read the following two files in full. Until that is done, do not call `apply_design`. This preflight does not apply to `eval_script` or read-only tools:

1. [references/dsl-rules.md](references/dsl-rules.md)
2. [references/dsl-schema.ts](references/dsl-schema.ts)

- After entering the `apply_design` route, read both files in full with the Read tool. Do not read only `SKILL.md`, only the first few sections of `dsl-rules.md`, or skip `dsl-schema.ts`.
- These two files are runtime instructions, not background reference; a successful `apply_design` response does not mean the output has passed schema validation.
- Restore tasks (1:1 recreation / reconstruction) may skip the creative-direction references, but any use of `apply_design` still **cannot** skip this preflight.

## Critical Region Completion Contract

For non-trivial screen generation, region completeness is a blocking requirement.

- Treat this skill and the required DSL reference rules as runtime instructions, not background reference.
- Do not leave multiple screens or major regions in progress. Finish one screen or region before starting the next.
- Favor copying existing completed regions and updating the copy over generating repeated UI from scratch.
- When the design has repeated UI, consider building or reusing a component/template structure first so repeated regions stay consistent.
- Verify each major region immediately after it is generated. Do not wait until the end of the whole screen set.
- Use a region-completeness checklist: layout is not collapsed or broken, content is not clipped, contrast is sufficient, objects are aligned and spaced, and the region's intended role matches the visible result.
- If a region is incomplete, fix the existing objects directly before continuing; do not delete and recreate the whole region unless replacement is explicitly required.

## Code-to-Design Reverse Boundary

If the user explicitly asks to convert a web page, URL, HTML, ZIP, static web artifact, or `code_to_design` input into Pixso, this skill must not automatically take over as reference-based reconstruction.

- Route to `pixso-code-to-design` first for exact capture and conversion.
- Capture blockers or `code_to_design` failures are conversion blockers only; do not interpret them as user consent to redesign.
- Use this skill only when the user explicitly accepts an approximation, screenshot/description reconstruction, or Pixso design rebuild; state in the final response that the result is not an exact conversion.

## Web Style Reference Workflow

Use this skill when the user's intent is to reference a web page, borrow a web style, design in the visual style of a site, or generate a new interface from a reference URL, rather than exactly converting the page into editable Pixso nodes.

- Before starting `apply_design`, extract the reference page's design specification: layout/grid/spacing, colors, typography hierarchy, component shapes, radius, shadows, icon/image style, interaction states, and mobile adaptation.
- If the reference page is inaccessible or only shows login, permission, error, or empty states, report the limitation and ask whether to use the current state, a screenshot, a description, or another reference; do not invent the web style.
- Convert the specification into design constraints for the current task, then follow Workflow Steps; state in the final response that this is a new design using the reference style, not an exact web page conversion.

## Creative Direction References

The retired tools `list_style_tags`, `get_style_guide`, and `load_guidelines` no longer exist, but their content is preserved as static references:

- [references/style-guides.md](references/style-guides.md) — the tag vocabulary, the seven MCP style guides, and how to pick one.
- [references/style-guides/](references/style-guides/) — one full style guide per file (color system, typography, spacing, components, layout).
- [references/guidelines.md](references/guidelines.md) — index of the `load_guidelines` topics.
- [references/guidelines/](references/guidelines/) — one file per topic: `code`, `table`, `tailwind`, `landing-page`, `design-system`, `mobile-app`, `web-app`, `slides`.

Read the files you need before generating; these are creative references, not tool output. Never claim a retired tool was called.

## Design Specification Requests

If the user asks for specs/design system/showcase board/component library, finish the requested draft first, then load and follow [references/design-specification.md](references/design-specification.md).

## Generated Result Links

For generation tasks that actually create a page, interface, module, or top-level design node, retain the top-level GUID of each generated result during execution. After generation succeeds, return a clickable Pixso design URL that opens the generated result whenever the required location data can be obtained reliably.

- Prefer a design URL returned directly by the current tool. If none is returned, reuse reliable location data from a Pixso URL supplied by the user.
- If the user did not provide a URL, or the URL lacks fields required to assemble the result link, retrieve the active file location only after generation and final fixes are complete and immediately before returning the result. Run a read-only `eval_script` that returns `pixso.origin`, `pixso.fileKey`, and `pixso.currentPage?.id` as the origin, file key, and page ID.
- This location lookup exists only to assemble the result link after generation. It does not participate in pre-generation clarification, does not determine whether design requirements are complete, and does not change the design-write workflow.
- Assemble a URL only when the origin, file key, page ID, and top-level GUID generated in this run are all reliable. Never guess any segment.
- Use `{origin}/app/design/{fileKey}?icon_type=1&page-id={encodedPageId}&item-id={encodedRootGuid}`. URL-encode `page-id` and `item-id`, and preserve the actual environment origin instead of hardcoding `pixso.cn`.
- If the user-provided Pixso URL already contains file and page context, preserve its origin, file key, and valid query parameters, then update `page-id` and `item-id` to target the result generated in this run. Do not return the URL of an old target node.
- If multiple pages or independent top-level design objects were generated and each has reliable location data, return a link for each. If there is only one primary result, return only its primary link.
- A generated-result link is not required for an edit to existing nodes, a read-only inspection, or a planning-only request.
- If reliable location fields still cannot be obtained after generation, state that the result was generated but a reliable link could not be assembled. Do not fabricate one.

## Workflow Steps

1. **Confirm the target.** If the current request already supplies confirmed target node IDs, use them directly; do not call `fetch_context` merely to reacquire the selection. Call `fetch_context({ include_schema: false })` when the user refers to current or selected layers but the IDE provides no usable IDs, or when you need names, types, file state, fonts, variable/component counts, or confirmation that nodes still exist.

2. **Complete the unified requirements-planning gate.** For creation requests covered at the top of this file, confirm that `planning-clarification.md` was read in full and either produced a no-question decision or completed one question batch whose answers have been merged. If the gate is incomplete or the user asked to remain read-only, stop immediately: do not enter steps 3-11 or call any canvas write tool.

3. **Decision point** — Does the task need creative direction?

   - **R) Restore tasks** ("restore"/"one-to-one"/"1:1"/"recreate"/"match this"/"make editable" or `reference_mode=restore`):
     → Do not read the creative-direction references before reconstruction.
     → Reconstruct from the source directly; no generic draft first. Use resources only when close; source fidelity wins.
   - **E) Existing-node property edits** ("make it blue"/"replace this copy"/"increase the font size"/"hide this layer"/"rename this"):
     → If the edit does not create nodes, bind resources, override instances, or change structure, use `apply_design` `U()` per "Write Priority"; only when it cannot express the change, follow the `eval_script` batch-edit recipe, then go directly to step 11.
     → If any part needs creation, structural change, or resource binding, return only that part to the normal workflow. Never write the same property with multiple tools.
   - **A) Creative tasks** (screens, dashboards, apps, landing pages):
     → Read [references/style-guides.md](references/style-guides.md), pick 5-10 tags, then read the closest guide file under [references/style-guides/](references/style-guides/).
     → Read the matching files under [references/guidelines/](references/guidelines/) as appropriate (`landing-page`, `mobile-app`, `web-app`).
   - **B) Compositional tasks** ("add a button", "add a card to this section"):
     → Read [references/guidelines/design-system.md](references/guidelines/design-system.md) → use existing component styles.

4. **Read design tokens and reusable resources.** Use the `eval_script` recipes:
   - R3/R3b variables, R4 local styles, R5/R5b subscribed libraries (metadata, style values, and variable values), R8 token inventory.
   - After `fetch_context` in the same session, `apply_design` accepts `$variableName` and `$style/...` tokens for resources whose names you confirmed. Do not use tokens that were not refreshed.
   - Component lookups use the ids returned by R2/R5; never hand-write raw cloud component keys.

5. **`query_nodes`** — Batch reusable component ids. Concrete components and variants are returned as `type: "frame", reusable: true`; component sets are returned as `type: "frame", isStateGroup: true`. For **component sets**, enumerate the variant axes with recipe R12 (client-side set children, names like `axis=value`), then query the concrete variant with `variantName` and use the returned component `guid` as `apply_design.ref`. A plain component-set query is for editing local variants and returns only first-level `childNode`.

6. **Layout audit** — Run the `eval_script` layout recipe (R9) on the parent frame instead of the retired `check_layout`.

7. **`apply_design()`** — Generate each screen as a complete unit.
   - The DSL preflight requirement is documented at the top of this file under "DSL Preflight (blocking)"; compare operations against the rules and schema you already read.
   - Retain the top-level node GUID from each `apply_design` operation result for use as the final design URL's `item-id`. Do not substitute an internal child node or an old selection for the generated result root.
   - When `apply_design` is executed by blocks, finish and self-check the current region before starting the next region. Do not leave half-built regions for later.
   - For creative tasks, do not skip matched components; use more instances instead of primitives.
   - If reusable component masters are created or discovered during generation, keep their bindings or confirmed ids.
   - If the user requested design specifications and the requested scope may involve Components, keep enough context about created, discovered, used, or repeated components/patterns so the Components section can be generated naturally.
   - Use existing component instances in the business page whenever appropriate.

8. Repeat step 7 per screen. Use the layout-audit recipe (R9) between screens only if confidence is low.

9. After ALL requested screens/pages are complete, check whether the user explicitly requested design specifications / design system / visual specs / component specs / spec panel / showcase board.

   - If NOT requested:
     → `get_screenshot({ guid })` → Final visual verification. `get_screenshot` takes a single `guid` (there is no `nodeIds` array) and an optional `maxDimension` from 256 to 2048, default 1024. When multiple nodes/screens must be compared, call it once per representative node. The whole task allows at most 2 `get_screenshot` calls (one node each); prefer the default view or final board and never call it once per node.

   - If requested:
     → Load and follow [references/design-specification.md](references/design-specification.md).
     → Run the layout-audit recipe (R9) on draft and board, then one final `get_screenshot({ guid })` when useful.

10. If fixes are needed: use `apply_design()` with `U()` or `M()`, then the layout-audit recipe (R9) to confirm. Do not repeat `get_screenshot` merely to recover an earlier screenshot, and do not reset the two-call `get_screenshot` budget (each call covers one node) after fixes or structure checks. Stop screenshot → fix → screenshot → fix loops; use `query_nodes` or the layout-audit recipe for further diagnosis.

11. Final response: briefly state completed work. For generation tasks, follow "Generated Result Links" and include any reliable design URL; never guess when reliable link data is unavailable. For specs, list generated sections and source-bound write-back keys; summarize Components separately.

## `eval_script` Route (reads, then writes only when no more specific tool applies)

Read [references/eval-script-recipes.md](references/eval-script-recipes.md) before writing a script. Batch every target into one script and complete all three phases in the same call:

1. **Read:** Use `pixso.getNodeById(id)` / `getNodeByIdAsync(id)` for known node IDs, or the appropriate Plugin API read for a batch scope. Read only the properties to be changed and their current values.
2. **Write:** Apply the requested changes (only for changes `apply_design` cannot express). Return `updated`, `unchanged`, `not_found`, or `failed` for each target instead of one generic success flag.
3. **Verify:** Read every changed property again in the same script and include the read-back values in the returned result. Treat an `error` field, a top-level `verified: false`, or malformed result as failure even when the MCP call itself reports success.

Call constraints:

- Execute every Plugin API call through the global `pixso` object. Use top-level `await` when needed.
- Return a JSON-compatible value. `console.log` output is not returned as the tool result.
- Prefer one call for all targets; do not call once per node by default.
- A second call is allowed only when the target is ambiguous or the new value cannot be decided until after the first read. Do not use a second call merely to confirm the write; the first script already performs read-back verification.
- Script mutations take effect immediately. If later script logic fails, earlier mutations may remain. Keep related mutations tightly grouped, return per-target status, and never assume transaction rollback.
- After successful read-back, report the result directly. Do not call `query_nodes`, the layout-audit recipe, or `get_screenshot` for duplicate verification.
- `eval_script` is read-level: reads are allowed in read-only/preview files, but write APIs are rejected by the host there with `This API cannot be used in Preview mode.` Stop writing and report the limitation; do not retry the same write in another tool.
- If a variable read fails immediately after a file switch (error shaped like `in getLocalVariablesAsync: <number>`), retry the same call once before reporting the error.
- `pixso.comment.read({ scope: "file" | "page" | "selected_frame", ... })` reads comments in the current file. Scope is injected by the host; a script cannot pass file/page/node ids. Report `COMMENT_CONTEXT_REQUIRED` as a missing-context problem, not as "no comments".

Leave the `eval_script` route and use `apply_design` for:

- creating nodes, pages, modules, or structures;
- style or variable binding that `apply_design` tokens can express;
- changing component instance `props` / `descendants` or swapping instances;
- changing AutoLayout direction, sizing strategy, gap/padding semantics, or reparenting;
- any operation that must be expressed through the `apply_design` DSL.

## MCP Failure Handling

- On `no_edit_permission` or another explicit no-edit-permission result, stop writing and report the permission limitation as returned. Do not reinterpret it as an argument error or retry it.
- On a host write rejection in preview/read-only state (`This API cannot be used in Preview mode.`), stop writing and report that the file is read-only or in preview. Read-only flows may continue.
- On a daily MCP quota limit, stop subsequent MCP calls and report the client response. Do not switch to equivalent tools to bypass the quota.
- If a tool is absent or disabled by a feature flag, reroute using the currently visible tool list. Never claim to have executed an unavailable tool; the retired tool list is closed — use the recipes instead.
- If the client returns an unresolved `$style/...` or `$variableName` token in `apply_design` feedback, switch that part to literal values or an `eval_script` binding and report what was done.
- Treat comment read failures (`COMMENT_CONTEXT_REQUIRED`, `COMMENT_SCOPE_UNAVAILABLE`, `COMMENT_INVALID_ARGUMENTS`, `COMMENT_REQUEST_FAILED`) as reported by the client. Do not retry with a different scope guessing at the user's intent.

## Node ID Rules

- Node IDs are assigned dynamically and CANNOT be predicted.
- Selected node IDs from previous turns may be stale; for selection-based edits, use the latest `fetch_context()` result.
- Selection edits default to selected node(s). If there is only one editable target, update it directly; ask only when multiple editable targets exist.
- Within the SAME `apply_design` call, use variable references from `I()`/`C()` for newly created nodes.
- String IDs (e.g. `"165:39"`) may ONLY be used for nodes confirmed in a PREVIOUS `apply_design` response or a current read.
- When copying nodes, use the `descendants` property in `C()` for overrides. Do NOT use separate `U()` on descendants of copied nodes — copying assigns new IDs.

## Example text language

Example text values in this guide are schema examples only. When generating an actual design, localize all visible UI copy according to the Generated design content language policy and preserve numbers, units, brands, acronyms, technical identifiers, and exact user-provided copy when that is more natural.

## Example: fetch_context Response

```
## Document State:
- No nodes are selected.
### Variables: 12 variables defined
### Styles: 8 styles defined
### Components: 5 components, 2 component sets available.
### Available fonts: Inter, Roboto
```

The counts are context only. Enumerate names with the `eval_script` recipes (R2, R3, R4, R8) when you need tokens, component ids, or style ids.

## Example: Table Structure

Tables use flexbox. Strict hierarchy: **Table (frame) → Row (frame) → Cell (frame) → Content**

Each cell MUST be a frame containing its content:

```javascript
tableRow = I("3:1", { type: "frame", autoLayout: { direction: "horizontal" } });
cell1 = I(tableRow, { type: "frame", width: "fill_container" });
I(cell1, { type: "text", nodeText: "John Doe", fillPaints: "#000", fontFamily: "$body_font", fontWeight: 400 });
cell2 = I(tableRow, { type: "frame", width: "fill_container" });
I(cell2, { type: "text", nodeText: "joe.doe@example.com", fillPaints: "#000", fontFamily: "$body_font", fontWeight: 400 });
```

## Example: using Components

**Create:** Component creation uses `reusable: true`. Component-set creation uses an `isStateGroup: true` parent without `reusable`, and variant children are identified by `name: "axis=value"`.

```javascript
buttonSet = I("document", { type: "frame", name: "Button", isStateGroup: true });
primary = I(buttonSet, { type: "frame", name: "type=primary", reusable: true });
secondary = I(buttonSet, { type: "frame", name: "type=secondary", reusable: true });
```

To convert selected/existing layer(s) into a component or component set, use the latest selected layer ids as `childNode[].guid` and choose the wrapper by intent:

- **Component:** `reusable: true`; all selected layers become children of the same new component.

```javascript
// Turn selected layers "12:1" and "12:2" into one component.
// Do not pass top, left, width, height, or autoLayout for this wrapper.
card = I("document", {
  type: "frame",
  name: "Card",
  reusable: true,
  childNode: [{ guid: "12:1" }, { guid: "12:2" }],
});
```

- **Component set:** `isStateGroup: true`; each selected layer becomes a separate variant descriptor named `axis=value`.

```javascript
// Turn selected layers "12:1" and "12:2" into one component set.
buttonSet = I("document", {
  type: "frame",
  name: "Button",
  isStateGroup: true,
  childNode: [
    { guid: "12:1", type: "frame", reusable: true, name: "type=primary" },
    { guid: "12:2", type: "frame", reusable: true, name: "type=secondary" },
  ],
});
```

**Flow:** discover component and component-set ids with the `eval_script` inventory recipes (R2 local, R5 libraries). For a component set, enumerate its variant children (recipe R12) to learn axes and values, then call `query_nodes({ nodeIds: [{ nodeId: "<real set id>", variantName: "type=primary,size=medium" }], searchDepth: 1 })` and use the returned real component `guid` as the instance `ref`. `editable:false` resources may be used but not modified.

```json
{
  "componentSet": {
    "id": "42:1",
    "name": "Button",
    "variants": [
      { "id": "42:3", "name": "type=primary,size=medium" },
      { "id": "42:4", "name": "type=secondary,size=medium" }
    ]
  }
}
```

The `variants` array above is the shape returned by recipe C2, not a tool response from a retired tool.

**Apply:** `ref` is always a real component `guid` from `query_nodes()`, never a remote `#n` id or a component key. Override nested layers via **`instance.descendants`** using response keys; drive exposed props via **`instance.props`** (`propDefMap` keys). Sub-instance rows use `{ ref: "real-guid" }`; text layers use `nodeText`. `propRefs` = layer is also controllable via matching **`props`**—either path is valid.

```json
{
  "id": "42:3",
  "guid": "42:3",
  "type": "frame",
  "reusable": true,
  "propDefMap": {
    "instance#2:1": { "type": "instance_swap" },
    "text#2:3": { "type": "text" },
    "visible#2:2": { "type": "boolean" }
  },
  "descendants": {
    "2:8255": { "type": "text", "nodeText": "…", "propRefs": ["text#2:3"] },
    "2:8256": { "type": "instance", "ref": "45:1" },
    "2:8259": { "type": "instance", "ref": "45:1", "propRefs": ["instance#2:1", "visible#2:2"] },
    "2:8280": { "type": "instance", "ref": "45:2" },
    "2:8280/2:8278": { "type": "instance", "ref": "45:3" },
    "2:8280/2:8278/2:8277": { "type": "text", "nodeText": "Button" }
  }
}
```

```javascript
ex = I("document", { type: "instance", ref: "42:3" });
U(ex, { props: { "text#2:3": "Label" } });
U(ex, { descendants: { "2:8255": { nodeText: "Label" } } });
U(ex, { props: { "instance#2:1": false } });
U(ex, { descendants: { "2:8256": { visible: false } } });
U(ex, { props: { "instance#2:1": "45:1" } });
U(ex, { descendants: { "2:8259": { ref: "45:1" } } });
U(ex, { descendants: { "2:8280/2:8278/2:8277": { nodeText: "OK" } } });
```

## Example: Presenting Components in the Spec Panel

Choose the clearest representation for the user's component-spec request. You may move reusable masters with `M()`, place instance previews with real component refs, or create concise component cards/summaries when that better communicates the component system.

```javascript
// Move an existing reusable master into a component slot.
M(cardComponent, slot, 0);

// Or show an instance preview when previewing usage is clearer.
I(slot, { type: "instance", ref: cardComponent });
```

## Example: using Shared Styles and Variables

Shared styles and variables are applied through `$style/...` / `$variableName` tokens once the names are known (recipe R8, after `fetch_context`). Creating or editing a style/variable needs the `eval_script` writes in [references/eval-script-recipes.md](references/eval-script-recipes.md) (W1-W4), which are unverified: read back and report actual values.

```javascript
// Tokens whose names were confirmed in this session.
title = I(card, { type: "text", name: "Title", nodeText: "Overview", textStyle: "$style/Text/Title", fillPaints: "$style/Color/TextPrimary" });
U(card, { fillPaints: "$style/Color/CardSurface" });
```

When a token is unresolved, use the literal value from the confirmed style/variable read and state that token binding was unavailable.

## Example: Adding Images

There is NO "image" node type. Insert a frame, then `G()`:

```javascript
hero = I(container, { type: "frame", name: "HeroSection", width: 600, height: 400 });
G(hero, "stock", "team, collaboration, office, modern");
```

- **Stock** (`"stock"`): Unsplash photos. Prompt: short English keywords, comma-separated.
- **AI** (`"ai"`): Only when user explicitly asks for generated images.

## Required References

Every `apply_design()` DSL call must first complete the "DSL Preflight (blocking)" section at the top of this file. `eval_script` and read-only tools do not trigger that gate.

- [references/dsl-rules.md](references/dsl-rules.md) and [references/dsl-schema.ts](references/dsl-schema.ts) — blocking before any `apply_design`.
- [references/eval-script-recipes.md](references/eval-script-recipes.md) — reads and fallback writes through `eval_script`; says which recipes are device-verified.
- [references/planning-clarification.md](references/planning-clarification.md) — requirements gate.
- [references/design-specification.md](references/design-specification.md) — spec/design-system drafts.
- [references/style-guides.md](references/style-guides.md) and [references/style-guides/](references/style-guides/) — retired style-guide tool content.
- [references/guidelines.md](references/guidelines.md) and [references/guidelines/](references/guidelines/) — retired guidelines tool content.
- [../pixso-design-to-code/references/refine-tags.md](../pixso-design-to-code/references/refine-tags.md) — optional code-refinement tag guides for the legacy `design_to_code` workflow; owned by the design-to-code skill.
- [references/mcp-guides.md](references/mcp-guides.md) — static copy of the `pixso://guides/*` MCP resource guides.
