---
name: pixso-design-to-code
description: "Default to Pixso get_design_context to turn design nodes, pages, components, or URLs into runnable code in the requested language or project stack, fully converting components, instances, variables, local styles, and assets, and performing visual verification. Use the preserved legacy workflow only when this tool is unavailable."
references:
  - ./references/refine-tags.md
---

# Pixso Design to Code

## Workflow selection

Use the `get_design_context` workflow below by default. Check the current connection's tool definitions first. Only if this tool is absent, or a call explicitly reports that the tool is unregistered, returns `Method not found`, or says the tool is not implemented, read the [legacy workflow](legacy-design-to-code.md) and follow only that workflow and its referenced files. Node conversion failures, permission errors, and asset download failures do not trigger this switch. Do not preload legacy files for the default workflow.

Before the first Pixso MCP tool call in a task, call `get_mcp_server_info()` once and keep the returned version and schema for the session. Remote MCP runs in a sandboxed headless browser and exposes the same handshake tool, but does not enforce the handshake gate.

## Context

- You MUST obtain context for the nodes or pages the user specifies. Otherwise, use the current selection first, and fetch frames on the current page only after confirming the selection is empty. "All" does not authorize conversion across pages. Pass an explicit `nodeId` to every `get_design_context` call and reuse its complete result; do not repeat conversion or request additional metadata or DSL.
- You MUST consume all reference source, component definitions and call arguments, shared variables/styles, prototype facts, and screenshots. For file delivery, read the complete `readRanges` (1-based, inclusive), using `modules/dependencies` to locate source. For decomposition, fetch only returned candidates, inherit `designDefinitionScope` and configuration unchanged, and collect the final shared definitions before implementation. Do not interpret a reading plan as a layout.
- You MUST use the supplied screenshot as the visual reference. Capture that exact node once more only if the image is explicitly missing or invalid. Screenshots are for comparison and must not become implementation assets.
- Ordinary generation needs no component configuration. For D2C+, you MUST pass the user- or project-specified `componentParsers` object and implement its imports, components, props, slots, and icon rules exactly.

## Implementation

- Before editing, you MUST inspect the relevant project paths, stack, and conventions. Treat the reference as a high-fidelity, non-interactive prototype. Implement in the user's requested language; otherwise use the project stack, or HTML/CSS if no project exists and state that choice. Convert ALL React-like + Tailwind syntax and styles, including arbitrary properties, into the target's native implementation without an HTML intermediate. Prefer the project's native layout over the original absolute positioning, retaining absolute positioning only for necessary layering or precise placement. Use fixed positioning only for nodes explicitly fixed to the viewport in the design. Identify and implement interactions from prototype facts and user requirements; do not invent states or navigation.
- Before editing, you MUST inspect project code and installed design-library dependencies for matching components, assets, and tokens. Reuse or compose exact matches instead of recreating them with raw markup, inline styles, or hardcoded values. Modify or supplement existing implementations only when they cannot accurately express the design, preserving reference component interfaces and variable/local-style reuse relationships.
- You MUST convert every exported component and its usages, preserving reuse keys, defaults, variants, nesting, and each instance's props, replacements, and slots. Implement dependencies before composing the entry. Do not flatten component copies or collapse distinct instances into defaults.
- You MUST convert every delivered variable collection, variable, and ALL modes, preserving types, default modes, mode values, aliases, and node bindings. Create reusable variable/theme definitions in the target stack and actually reference them. Do not expand bindings into hardcoded values or omit inactive modes.
- You MUST convert every delivered local named style, preserving reuse keys, complete declarations, node references, and instance overrides. Create reusable style definitions in the target stack and actually reference them. Do not copy values while discarding reuse relationships.
- Layout conversion MUST preserve geometry at the design dimensions, size constraints, positioning reference frames, and stacking. Preserve exact text, corner-radius, stroke, gradient, filter, and other property values on their owning nodes, including text alignment, wrapping, and clipping. Do not omit related properties or replace exact values with visual approximations.
- You MUST use every static image/SVG shown in the design at its exact position, preferring exactly matching assets already present in the codebase or design library. Do not omit, edit, redraw, extract paths from, inline, substitute, or misbind assets. Images supplied dynamically by an API, prop, or data MUST remain dynamic. Preserve asset canvas offsets, cropping, masks, and layering. Container adjustments must not override SVG root width/height; avoid blanket `100% × 100%` sizing.
- You MUST download static assets from the complete URLs in the response manifest and reference them locally. For `readyAssets`, concatenate `baseUrl + files[i]`, preserving all directories and encoding; use the basename only when saving locally. Do not guess download URLs from reference `./assets/...` paths. Use bounded download concurrency, verify HTTP success and non-empty files, and never treat an error page as an asset. Do not leave temporary URLs, switch sources, or re-export supplied assets. Inspect metadata or root dimensions only when necessary; do not read asset byte sequences unless the user explicitly requests it. Report missing assets and fonts accurately, do not fabricate placeholders, and do not compensate for font fallback by changing layout.

## Verification and delivery

- You MUST verify the requested pages or components at the design dimensions against the supplied design image. Record existing out-of-scope differences without modifying them.
- After all implementation batches, you MUST use available target runtime/preview and screenshot capabilities to open and capture the actual requested output at the design dimensions. Visually compare layout, text alignment, spacing, overflow, and assets with the supplied design image. Fix differences from the reference and recheck affected views after edits.
- You MUST verify that EVERY visible static asset has a non-empty local file and the correct design slot/layers, callsite, and effective rendered geometry. Fix EVERY in-scope mismatch before delivery. Any unauthorized substitution, misbinding, or distortion is a verification failure.
- Missing fonts and differences caused by their fallbacks are exempt, but you MUST disclose missing fonts and the actual fallbacks. If preview/screenshot capabilities are unavailable, report "visual verification not performed"; do not treat a successful build as visual verification.
- Optional refinement: only when the user explicitly selects one or more refinement tags (A-E), call `refine_generated_code({ refinementTags })` and follow [references/refine-tags.md](references/refine-tags.md). Do not refine by default.

Run checks/builds appropriate to the target and inspect output source for temporary asset URLs. Deliver entry paths, run commands, actual check results, target completion, and unfinished items. Stop temporary processes started for this task and confirm they have exited; preserve existing user services.
