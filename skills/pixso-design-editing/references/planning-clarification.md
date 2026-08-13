# Requirement Completeness and Pre-Generation Clarification

For every creation request covered by `SKILL.md`, read this file in full before selecting a design tool. First assess requirement completeness. Ask questions only when missing information would materially change the design result. This process does not create a separate approval workflow.

## Completeness Assessment

Check the user's request together with the minimum necessary canvas context:

- **P0 core information**: the design object and platform form, page or module scope, and core goal or primary flow.
- **P1 design information**: target users or scenarios, content organization, data presentation, visual direction, key interactions, responsive behavior, and state coverage.

Classification rules:

- **Complete**: P0 is explicit, and any P1 choices that would change the overall structure or visual direction are also explicit or can be reliably confirmed from the current canvas or user-provided references. Do not ask questions.
- **Partial**: The product direction is clear, but one or two choices that would change scope, flow, content organization, or visual direction are missing. Ask one to three questions according to task complexity.
- **Vague**: Only a product type or broad goal is given, so the agent would have to choose the page scope, primary modules, navigation structure, or primary flow. Ask two or three questions.

A clear business domain does not imply a clear page scope or core flow. Terms such as `design draft`, `mockup`, or `app interface` do not imply a single page when the user has not provided a page count or a page/module list. An explicit request for a home page, login page, detail page, or specific component does define one design object.

## When to Ask

Ask when the following cannot be determined from the user's description or the current canvas and different choices would materially change the result:

- page or module scope;
- information architecture and the core user flow;
- content organization and data presentation;
- platform, key dimensions, interface language, or visual direction.

Also use the clarification or read-only planning path when the user explicitly asks to plan, discuss, clarify first, or avoid canvas changes for now.

For the following open-ended creation requests, clarification is mandatory whenever P0 is incomplete. Do not bypass it with a common industry template or safe defaults:

- creating or designing a system, platform, admin console, complete interface set, multiple pages, complete app, or end-to-end flow;
- requests that provide only a product type without defining the page/module scope or core flow;
- requests where the agent must choose business metrics, navigation structure, primary modules, or a key user journey before generation can begin.

Business domain, page/module scope, and core flow are critical decisions and must not be filled in by the agent. Reuse a visual direction only when it can be reliably established from the current canvas, an existing design system, or a user-provided reference. Otherwise, ask when the choice would materially change the result.

Do not ask questions in these cases:

- an explicit property edit to an existing node;
- the user has already answered, or the current canvas reliably establishes the answer;
- only non-critical details that do not change the user's core intent are missing and safe defaults are available;
- questions about the technology stack, backend, database, deployment, authentication, or APIs that are outside the current UI decision.

## Question Intensity

- Complete: no questions.
- Partial and simple: at most one question.
- Partial and medium or complex: one to three questions.
- Vague: two or three questions.

Cover the entire task in one question batch. Do not start a second clarification round.

## Question Format

- Each question must resolve one decision that would materially change the UI result.
- For single-choice questions, provide two to four mutually exclusive options. Use multiple choice only when the scope can legitimately combine options.
- Mark a recommended option only when there is a broadly accepted or safe default. Keep subjective visual choices neutral.
- Prefer structured questioning when the current host supports it; otherwise ask the questions together in one concise natural-language message.
- Stop after asking. Do not call `eval_script`, `apply_design`, or any other canvas-write tool.

## After the User Answers

- Merge the original request, the user's actual answers, and reliable canvas evidence into the complete design requirements for this turn. Do not replace or expand the user's intent.
- The complete requirements must at least establish the design object, platform or dimensions, page/module scope, core goal or primary flow, and any confirmed visual constraints. Omit items that have no material impact.
- Apply reasonable defaults to options the user skipped and briefly state them in the later plan or result.
- Do not conduct a second clarification round. Use reasonable defaults for any remaining non-critical details.
- If the user requested planning only, remain read-only and provide the plan.
- If the user did not restrict the task to read-only planning, return to the tool routing in `SKILL.md` after merging the requirements and execute the design.
- Generic replies such as "continue," "okay," or "confirmed" do not answer an unresolved mutually exclusive choice. If a recommended option or safe default exists, use it and explicitly record the assumption. Otherwise remain read-only and state which critical decision is still missing without starting a second grouped question round.

## Boundary

Do not introduce workflow-orchestration state fields, depend on a specific host's questioning or approval tool, or copy approval, review, skip-state machinery, or a fixed plan template.
