---
name: pixso-prototype-interactions
description: Read, intelligently add, update, or delete prototype interactions through Pixso MCP. Use for navigation, back actions, overlays, component-state changes, scrolling, links, and interaction triggers, transitions, or timing. Excludes purely visual design and frontend application code. For requests combining design and interactions, finish the design first.
metadata:
  version: "1.0.0"
---

# Pixso Prototype Interactions

Use the external MCP tools `get_prototype_context` and `apply_prototype_interactions`, which execute through the Plugin API inside Pixso. Resolve client-specific tool prefixes, supported parameters, and enums from the current tool list. If either tool is unavailable, report the missing capability. Do not bypass it through `eval_script`, direct `reactions` access, or internal `pixso.prototype` methods.

## Session Handshake (blocking, before the first call)

Before the first Pixso MCP tool call in a task, you MUST call `get_mcp_server_info` once and keep the returned version and schema for the session. Check once per session; do not repeat it before every tool call. Some MCP hosts enforce the handshake gate and others do not, but the mandatory-call requirement still applies. If the call is unavailable, state that the handshake information is unavailable, never fabricate a version, and continue with the prototype task.

## Execution Order

1. If the request also creates or edits a design, follow `pixso-design-editing` for that part and wait for its actual result before starting interactions. An interaction-only request does not create pages, change visual properties, or require design DSL references.
2. Establish the file and source-node scope, then read the interaction context. Stop here for inspection or discussion requests.
3. Plan the complete operation using real source controls, eligible destinations, and existing interactions. Resolve destination questions with the user, then refresh the source context.
4. Follow `write_contract`, complete all discovery before writing, and await each write. Never write in parallel.
5. Report the actual created, updated, deleted, skipped, and failed items. Sending a request successfully does not establish that its changes were applied.

## File and Source Scope

- **Local Desktop / VS Code MCP:** The tool captures the current file and selection. With a selection, use `RELATED_NODES` and optionally omit `node_ids`. Explicit sources must also stay within the selection; do not expand scope through `CURRENT_PAGE`.
- **Remote MCP:** There is no user selection. Pass the same verified `file_key` on every read and write. For specific sources, use `RELATED_NODES` with explicit `node_ids`. After verifying that all sources belong to one page, the tool activates that page before reading; the agent does not need a separate page-switch script. Obtain the file key from the user's link or verified tool context. Ask for it if missing; never guess.
- All sources in one read must belong to the same page. For a multi-page request, finish each page's reads and writes before moving to the next; never mix their `context_ids`. Remote activation does not relax same-page destination rules. Local Desktop / VS Code sources must still belong to the active page.
- Without a selection or resolved source, use `query_nodes` within the smallest relevant scope. Reuse verified source IDs. If a shallow query misses a source, inspect the returned hierarchy using a finite deeper search; a shallow miss does not establish absence. Finding a destination frame does not identify the source control.
- `node_ids` identifies authorized source roots. Do not append destination IDs to expand the writable source scope. Eligible destinations on the same page may be outside the local source selection.
- Use `CURRENT_PAGE` only for an explicitly authorized operation on the current whole page, with `operation_mode`: `AUTO_ADD` for broad intelligent additions, `BATCH_DELETE` for page-wide deletion, or `BOUNDED` for bounded whole-page inspection or updates. Remote CURRENT_PAGE uses the session's active page: verify the returned `current_page_id` matches the intended page rather than assuming a user link aligned it. A page is not the whole file, and this mode must not be used to search for a named source.
- Clarify unresolved sources or scope. For unsupported scope or `requires_selection`, follow the returned guidance: local users can select specific layers; remote callers need explicit source nodes. Do not expand scope or switch write channels to bypass the restriction.

## Read First

The following are MCP argument examples. Replace all example file, node, and context identifiers with verified values for this operation. Keep `file_key` for remote calls; include it locally only if the tool schema supports it.

`get_prototype_context`:

```json
{
  "file_key": "verified-file-key",
  "scope": "RELATED_NODES",
  "node_ids": ["verified-source-root-id"],
  "requested_destination_name": "Destination explicitly named by the user",
  "response_language": "en-US"
}
```

Omit `requested_destination_name` when no destination was named; use the user's response language. A successful detailed read returns `context_id`, which writes must reference through `context_ids`. Inventory results, `requires_batch_discovery`, and `supported=false` do not authorize writes. Failed reads cannot be followed by a write.

Contexts belong to the same client, file, page, and source scope, and expire after at most 15 minutes. Read again when moving to another page, after sandbox replacement or page reload, or after expiry. For remote `prototype_page_activation_failed` or `context_node_out_of_scope`, stop the write flow and inspect the actual source/page error; do not bypass it with CURRENT_PAGE or a page-switch polling script. A single operation uses one context; batching uses every discovery batch's context. Never reuse identifiers from an earlier task or forge authorization through `selectedFrames` / `context` arguments.

## Destination Selection and Confirmation

- `NAVIGATE`, `OPEN_OVERLAY`, and `SWAP_OVERLAY` must target a frame in `destination_frame_discovery.eligible_frame_ids`: an eligible top-level frame on the same page. Nested containers shown in `nodes`, `frames`, or the hierarchy are not automatically eligible.
- `SWAP_STATE` requires a verified exact component state; `SCROLL_TO` requires a target inside the source frame. If selected and unselected frames share a name, use the selected frame for the selected flow. An unselected duplicate requires an explicit user choice.
- If `requires_clarification=true` or `destination_question_contract.requires_question=true`, ask before adding or changing a layer destination. Present every `question_options` label and description in its original order, including the create option, and preserve the mapping to actual frame IDs. Do not shorten, merge, or select options for the user.
- Use the client's available question mechanism. If it cannot display all options, show the complete numbered list and collect a text answer. Skipping, cancellation, timeout, or no answer is not confirmation; never continue with a preselected option.
- After the user explicitly chooses an existing destination, refresh the original source context, verify the chosen ID is still eligible, and pass `confirmed_destination_ids: ["frame-id-explicitly-chosen-by-user"]` in the write. Never populate this from inference. It does not expand source scope.
- If the user explicitly chooses to create a missing destination, create it through `pixso-design-editing`, wait for success, then reread the original source scope and resolve the new destination. Creation cannot replace destination clarification without authorization. If sources were replaced, verify their new scope rather than inventing a replacement mapping.
- Actions without a layer destination and edits preserving the existing destination can proceed on confirmed sources. Do not copy internal workflow `destination_resolution`, Question payloads, or handoff fields. External calls send only arguments accepted by the current schema.

## Add, Update, and Delete

Intelligent additions require both control semantics and real destination evidence; do not maximize connection count. A name, icon, position, visual similarity, or product convention alone does not identify a destination. Evaluate each navigation item independently. Skip missing matching screens or component states rather than substituting another frame, and do not navigate to the source's own top-level frame. Bind one semantic container per visible control, not its text, icon, and wrapper simultaneously.

Generic addition preserves every existing event and occupied trigger, including empty or unsupported actions. Do not repair or delete them incidentally. Use mutations only when the user requests changes.

`apply_prototype_interactions` addition example, with an unambiguous destination:

```json
{
  "file_key": "verified-file-key",
  "request_id": "unique-add-request-id",
  "context_ids": ["context-id-from-current-read"],
  "interactions": [{
    "source_node_id": "verified-button-id",
    "trigger": "ON_CLICK",
    "action": "NAVIGATE",
    "target_node_id": "verified-eligible-top-level-frame-id"
  }]
}
```

Other actions include `OPEN_OVERLAY`, `SWAP_OVERLAY`, `SWAP_STATE`, `SCROLL_TO`, `BACK`, `CLOSE_OVERLAY`, and `OPEN_URL`. Links use `url`; back and close-overlay actions have no target. Use only supported triggers, transitions, and easing. Do not represent unsupported timelines or custom logic as ordinary interactions.

`apply_prototype_interactions` update example: change a previously read back event to navigation, moving in from the right over 350 ms with linear easing while preserving its trigger. The destination must already be unambiguous and eligible. Preset easing omits curve parameters:

```json
{
  "file_key": "verified-file-key",
  "request_id": "unique-update-request-id",
  "context_ids": ["context-id-from-current-read"],
  "mutations": [{
    "operation": "UPDATE_INTERACTION",
    "source_node_id": "verified-source-id",
    "interaction_id": "interaction-id-from-current-read",
    "action": "NAVIGATE",
    "target_node_id": "verified-eligible-top-level-frame-id",
    "transition": "MOVE_FROM_RIGHT",
    "duration_ms": 350,
    "easing": "LINEAR"
  }]
}
```

- Supply only fields being changed. Omitted fields remain unchanged; an animation edit must not recreate the event. Obtain `interaction_id` and `action_index` from the current read, never guess an event ID from array order.
- Use schema-defined `APPEND_ACTION`, `REPLACE_ACTION`, or `DELETE_ACTION` for individual actions. `REORDER_ACTIONS` needs the complete `action_order`. Submit at most one mutation for the same event in a batch.
- When changing the type or destination of an existing action marked `requires_explicit_action=true`, explicitly provide a supported `action`; do not infer it from a missing value.
- Animation duration is `duration_ms`. Mouse enter/leave/down/up trigger timing and timeout delay use `delay_ms`. Directional transition wording does not imply a mouse trigger. Omit animation fields for actions without editable transitions.
- For preset easing, provide only `easing` among the easing parameters, such as `LINEAR` or `EASE_OUT_BACK`, and omit `easing_function`; the tool generates the preset curve. This also applies when changing BACK to NAVIGATE. Do not copy the old action's curve or pass `undefined`, `null`, or an empty array for omitted parameters.
- To add or explicitly switch to custom easing, provide the corresponding `easing` and four finite `easing_function` values: `[x1,y1,x2,y2]` for `CUSTOM_CUBIC`, or `[mass,stiffness,damping,0]` for `CUSTOM_SPRING`. Follow the current schema's range and duration constraints. When editing other fields while preserving existing custom easing, omit easing fields so the tool can inherit the read curve; never invent parameters.

For scope deletion, `delete_scope` must match the successful read's scope. Delete one specific event with a `DELETE_INTERACTION` mutation. Scope deletion cannot include `interactions` or `mutations`. The following example deletes events containing navigation actions within the read source scope; omit `delete_filter` only when the user requested all interactions in that scope.

`apply_prototype_interactions`:

```json
{
  "file_key": "verified-file-key",
  "request_id": "unique-delete-request-id",
  "context_ids": ["context-id-from-current-read"],
  "delete_scope": "RELATED_NODES",
  "delete_filter": { "actions": ["NAVIGATE"] }
}
```

## Batching, Failures, and Results

- For `write_contract.mode="single"`, submit the complete plan once within `max_items`, without batch metadata. Multiple selected frames do not require splitting. For an oversized plan or broad page task, read [references/batching.md](references/batching.md) and complete explicit batch discovery before any write.
- Use a unique `request_id` for each complete write or batch. Retry transport failures only when explicitly allowed by the tool, with bounded attempts and identical arguments, context IDs, and confirmations. Never replay a potentially applied write under a new ID.
- Stop the current execution on partial, rejected, failed, cancelled, or uncertain results, retaining completed changes. Do not move from a write result into clarification and automatic additional writes. A later operation requires establishing the remaining request, fresh reads, and new request IDs.
- Inspect the business result in actual MCP structured data or text JSON. For errors, also inspect attached details rather than relying on transport success. The tool performs readback and necessary compensation; do not add rollback scripts.
- Report actual created, updated, deleted, skipped, conflict, and failed items. If `uncertain_source_node_ids` is nonempty, state that the final interaction state is unverified; never claim the canvas was unchanged. For cumulative batch totals, use the last `run_summary` rather than summing cumulative values.
- Use page/control names and actual counts in user-facing results. Do not expose context tokens, request IDs, or internal handoff fields. Retain error information for diagnosis, avoid unsupported claims about cache, permissions, or environment, and do not promise undo capabilities absent from the tools.
