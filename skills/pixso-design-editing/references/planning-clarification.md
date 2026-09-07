# Requirement Clarity, Complexity, and Pre-Generation Clarification

For every creation request covered by `SKILL.md`, read this file in full before selecting a design tool. First assess requirement clarity and complexity. Ask questions only when a missing decision would materially change the design result. This process does not create a separate approval workflow.

## Read the Minimum Relevant Design Context

- When the request targets the current selection, inspect only the relevant selected root nodes.
- For an existing design, read only the minimum scope needed to identify page boundaries, reusable layouts, components, variables, styles, content, and affected states.
- For a new design with no relevant canvas context, assess the user's request using reasonable UI defaults without reading unrelated regions.
- Treat reference images as visible design evidence only; do not infer behavior or content that is not shown.
- Preserve any component library, theme, brand, language, platform, page scope, and reuse constraints explicitly specified by the user.
- Normally complete context collection within five focused read-only calls. Do not reread the same scope without a specific reason.

## Normalize the Design Requirement

Before deciding whether to ask questions, internally form one normalized requirement from, in order: the user's original goal and latest valid feedback, explicit user constraints, existing clarification answers, relevant canvas evidence, and the small number of defaults needed to proceed.

- Only a non-empty answer actually supplied by the user counts as user-confirmed.
- An empty, missing, or skipped answer is not a user decision. Reasonable defaults may be used only for non-critical choices.
- Canvas evidence may confirm existing structure and visual language, but it must not invent product requirements.
- Normalize the requirement even when no questions are needed so initial and clarified requests follow one consistent design direction.

## Decide Whether Clarification Is Needed

Ask only when a missing choice would materially change page scope, information architecture, the core flow, content organization, data presentation, or visual direction.

Before asking, internally classify both the request's **clarity** and **complexity**. Do not expose this classification to the user.

Clarity:

- **Vague:** The request provides only a broad goal and omits most of the page type, page scope, core goal, target users, visual direction, and key functionality.
- **Partial:** A product direction or some functionality is known, but material choices affecting UI structure, scope, flow, content organization, data presentation, or visual direction are still missing.
- **Clear:** The request establishes the page type, scope, core modules, target user or scenario, visual style, and primary interaction or data-presentation approach. Missing preferences can be safely defaulted.

Check these dimensions first: P0 includes the design object, platform form, page scope, core goal, and primary flow; P1 includes target users, visual direction, content organization, core interactions, data presentation, responsive behavior, and state coverage.

Complexity:

- **Simple:** One or two pages, or a single component, with a short flow and few modules.
- **Medium:** Three to five pages, or a request with explicit navigation, a core flow, and multiple modules.
- **Complex:** More than five pages, or a request involving multiple roles, multiple modules, complex data, an admin console, a dashboard, a transaction flow, permissions and states, complex forms, or a multi-step flow.

Use the `clarity × complexity` matrix to choose the question count:

- Vague + simple: ask 3–5 questions.
- Vague + medium: ask 3–5 questions.
- Vague + complex: ask 3–5 questions.
- Partial + simple: ask 0–1 question; ask nothing when a safe default is sufficient.
- Partial + medium: ask 1–2 questions.
- Partial + complex: ask 2–4 questions.
- Clear + simple or medium: ask nothing.
- Clear + complex: normally ask nothing and decompose the work by page and module; ask only when there is a conflict, infeasibility, or critical gap.

A clear business domain does not imply a clear page scope or core flow. Terms such as `design draft`, `mockup`, or `app interface` do not imply a single page when the user has not provided a page count or page/module list. An explicit home page, login page, detail page, or specific component does define one design object.

For the following open-ended creation requests, clarification is mandatory whenever P0 is incomplete. Do not bypass it with a common industry template or safe defaults:

- creating or designing a system, platform, admin console, complete interface set, multiple pages, complete app, or end-to-end flow;
- requests that provide only a product type without defining the page/module scope or core flow;
- requests where the agent must choose business metrics, navigation structure, primary modules, or a key user journey before generation can begin.

Business domain, page/module scope, and core flow are critical decisions and must not be filled in by the agent. Reuse a visual direction only when it can be reliably established from the current canvas, an existing design system, or a user-provided reference. Otherwise, ask when the choice would materially change the result.

When the user explicitly asks to plan, discuss, clarify first, or avoid canvas changes for now, still use this document to decide whether clarification is needed. After deciding that no clarification is needed or receiving the answers to this batch, remain read-only and return a design plan.

Do not ask questions in these cases:

- an explicit property edit to an existing node;
- the user has already answered, or the relevant canvas or reference image reliably establishes the answer;
- only low-priority details that do not change the user's core intent are missing and safe defaults are available;
- questions about the technology stack, backend, database, deployment, authentication, or APIs that are outside the current UI decision.

## Question Format

- Each question must resolve one decision that would materially change the UI result.
- When using structured questions, each question includes a short label of no more than 30 characters, one concrete UI decision, whether multiple selection is allowed, whether free-form input is allowed, and candidate options.
- Ask 1–5 questions in the batch according to the matrix above. Give each question 3–5 concrete options and briefly explain how each option affects the UI result.
- Options for a single-choice question must be mutually exclusive. Allow multiple selection only when page, module, or feature scope can legitimately combine options.
- Allow free-form input when fixed options cannot cover reasonable answers.
- Put a recommended option first and mark it in the same language as the user's request. Keep subjective visual choices neutral when there is no safe default.
- Prefer structured questioning when the current host supports it; otherwise ask the entire batch in one concise natural-language message.
- If the host's structured-question limit is lower than the matrix requires, use one concise natural-language message containing every question in the batch. Do not omit a question already judged critical or split it into a second batch.
- Stop after asking. Do not call `eval_script`, `apply_design`, or any other canvas-write tool.
- Ask only this one batch during the entire clarification cycle. Do not start a second batch.

Do not ask about details the user already established, that relevant canvas content or reference images reliably confirm, or that can be safely defaulted. Do not ask an open-ended filler question such as “Do you have any other requirements?” For a broad idea that supplies only a business object or product type, make “Which page, interface, or flow should be designed?” the first question in the batch, then select the remaining questions from the clarity and complexity matrix.

Prioritize questions about: design object, platform form, and page scope; core goal, target users, and primary flow; information architecture, page modules, and content organization; visual direction, brand constraints, and how references should be used; data presentation, state coverage, and responsive strategy.

The following dimensions are candidates only. Select the smallest set that is most important to the current scenario instead of asking about all of them: planning object, platform form, page scope and priority, users and scenarios, core goal, information architecture, navigation structure, core interactions, data presentation, visual constraints, layout density, state coverage, and responsive behavior.

Prioritize by scenario:

- Redesign or iteration: what to preserve, what to change, the affected scope, and whether to retain existing components and layouts.
- Landing page, official site, or campaign page: conversion goal, above-the-fold priority, trust modules, CTA, and content rhythm.
- Admin console or dashboard: information density, core data forms, filtering and search, batch actions, and permission differences.
- Mobile or consumer product: primary path, navigation pattern, content-consumption pattern, and immersion versus efficiency.
- Form, creation, editing, or multi-step flow: single page versus steps, critical inputs, validation feedback, drafts, and successful submission.
- Component task: usage location, variants, states, dimensions, and relationship to surrounding modules.

## After the User Answers

- Merge the original request, the user's actual answers, and reliable canvas evidence into the complete design requirement for this turn.
- The complete requirement must at least establish the design object, platform or dimensions, page/module scope, core goal or primary flow, and confirmed visual constraints. Omit items with no material impact.
- Apply reasonable defaults to skipped non-critical options and briefly state them in the later plan or result.
- Do not conduct a second clarification round. Use reasonable defaults for remaining non-critical details.
- If page/module scope, the core flow, or another P0 critical decision still has no valid answer, remain read-only and state what is missing. Do not generate a design or start a second question batch.
- If the user requested planning only, remain read-only and provide the plan.
- If the user did not restrict the task to read-only planning, return to the tool routing in `SKILL.md` after merging the requirements and execute the design.
- Map structured answers to the previous batch in question order. A host may combine multiple selections or free-form input into one value; do not split or reinterpret it unnecessarily, and do not expose internal transport fields to the user.

## Boundary

Do not introduce workflow-orchestration state fields, depend on a specific host's questioning or approval tool, or copy approval, review, skip-state machinery, or a fixed plan template.
