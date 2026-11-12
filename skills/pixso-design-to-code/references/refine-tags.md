# Code refinement tags

Static tag guides for optional refinement of `design_to_code` output. `refine_generated_code`
belongs to the legacy `design_to_code` workflow: the tool remains callable in the current
compatibility surface, but the default `get_design_context` workflow does not use it, and
whether it will be retired together with `design_to_code` is pending a product decision.
Read the guide for the tags the user selected and apply it to the saved generated code
yourself; never claim a tool ran unless it actually ran.

Source: pixso-client-app `packages/design/service/mcp/tools/desktop/resources/refinement.ts`
and the refinement gate text in `.../tools/desktop/resources/descriptions.ts`. The tag guide
text is unchanged; only the call instruction is adapted to this static reference.

## Tool behavior

- `refine_generated_code` accepts one or more tags A-E and returns the official guide text for
  those tags. It never edits files by itself: the agent applies the returned guide to the
  saved generated code.
- The tool is optional and only used after the user explicitly selected tags. It is not part
  of the mandatory default `design_to_code` post-processing.

## User-interaction gate

Apply this gate only after completing resource handling and the mandatory default semantic /
class / code-quality refinement:

- Ask the user whether to apply optional refinement tags A-E before performing any optional
  optimization.
- If the user explicitly selects one or more tags (examples: `A`, `AB`, `A+B`, `A,B`,
  `execute A and B`), read the matching section under "Tag guides" below and apply it
  manually to the saved generated code.
- Do not apply any tag guide before the user explicitly selects tags.
- If the user does not select any tags, keep the current output as the baseline result and
  do not apply optional refinements on your own.

## Optional refinement options

**Optional refinement tags available for user selection:**
| Tag | Refinement Direction | Description |
| :--- | :--- | :--- |
| **A** | Responsive & Flexbox | Replace hard-coded pixels and float layouts |
| **B** | Extract CSS Variables | Convert colors and font sizes to reusable variables |
| **C** | Convert to Tailwind | Remove inline styles, use Tailwind utility classes |
| **D** | DRY / duplicate extraction | Extract repeated UI or logic; merge only equivalent copies; warn if visuals might drift |
| **E** | Project DS & components | Map to project tokens and shared components; **UI may diverge from the Pixso export** - warn the user |
*Reply with one or more optional tags to apply, e.g. `AB`, `A+B`, or `Execute A, D, and E`. If you do not want optional refinement, say so directly.*

## Tag guides

### Tag A

# Refinement A: Responsive & Flexbox Layout

## Goal
Replace hard-coded pixel values and float-based layouts with modern responsive layout techniques.

## Steps

### 1. Replace Fixed Widths
- Convert `width: 375px` etc. to `max-width: 100%` or percentages
- Center containers with `max-width` + `margin: 0 auto`

### 2. Float → Flexbox
- Remove all `float: left/right` and associated `clearfix` hacks
- Set parent containers to `display: flex`, use `gap`, `justify-content`, `align-items` for spacing and alignment
- Use `flex: 1` or `flex-basis` for equal-width multi-column layouts

### 3. Responsive Breakpoints
- Add key breakpoints: `@media (max-width: 768px)` and `@media (max-width: 480px)`
- Switch horizontal layouts to vertical on small screens: `flex-direction: column`

### 4. Spacing & Font Sizes
- Replace fixed px spacing with `rem` or `em`
- Use `clamp()` for fluid font scaling, e.g. `font-size: clamp(14px, 2vw, 18px)`

### 5. Responsive Images
- Add `max-width: 100%; height: auto;` to images

---

### Tag B

# Refinement B: Extract CSS Variables

## Goal
Extract hard-coded color values, font sizes, spacing, etc. into CSS custom properties (variables) for unified management and theming.

## Steps

### 1. Define Variables
Define all design tokens in `:root`:
```css
:root {
  /* Colors */
  --color-primary: #1677ff;
  --color-secondary: #666666;
  --color-bg: #ffffff;
  --color-bg-secondary: #f5f5f5;
  --color-text: #333333;
  --color-text-secondary: #999999;
  --color-border: #e8e8e8;

  /* Font Sizes */
  --font-size-xs: 12px;
  --font-size-sm: 14px;
  --font-size-base: 16px;
  --font-size-lg: 18px;
  --font-size-xl: 24px;

  /* Spacing */
  --spacing-xs: 4px;
  --spacing-sm: 8px;
  --spacing-md: 16px;
  --spacing-lg: 24px;
  --spacing-xl: 32px;

  /* Border Radius */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 16px;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(0,0,0,0.05);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.1);
}
```

### 2. Replacement Rules
- Scan all CSS; extract any color value appearing 2+ times into a variable
- Reference `--font-size-*` variables for all font sizes
- Apply the same approach to spacing and border-radius

### 3. Naming Convention
- Colors: `--color-{purpose}`, e.g. `--color-primary`, `--color-text`
- Font sizes: `--font-size-{level}`
- Spacing: `--spacing-{level}`
- Avoid naming by color value (e.g. `--color-blue`); name by purpose instead

---

### Tag C

# Refinement C: Convert to Tailwind CSS

## Goal
Remove all inline styles and custom CSS, replacing them entirely with Tailwind CSS utility classes.

## Steps

### 1. Layout Classes
| CSS | Tailwind |
|-----|----------|
| `display: flex` | `flex` |
| `flex-direction: column` | `flex-col` |
| `justify-content: center` | `justify-center` |
| `align-items: center` | `items-center` |
| `gap: 16px` | `gap-4` |
| `display: grid` | `grid` |
| `grid-template-columns` | `grid-cols-{n}` |

### 2. Spacing Classes
| CSS | Tailwind |
|-----|----------|
| `padding: 16px` | `p-4` |
| `margin-top: 8px` | `mt-2` |
| `margin: 0 auto` | `mx-auto` |

### 3. Typography Classes
| CSS | Tailwind |
|-----|----------|
| `font-size: 14px` | `text-sm` |
| `font-weight: 600` | `font-semibold` |
| `color: #333` | `text-gray-700` |
| `text-align: center` | `text-center` |
| `line-height: 1.5` | `leading-normal` |

### 4. Decoration Classes
| CSS | Tailwind |
|-----|----------|
| `background: #fff` | `bg-white` |
| `border: 1px solid #e5e7eb` | `border border-gray-200` |
| `border-radius: 8px` | `rounded-lg` |
| `box-shadow: ...` | `shadow-md` |
| `opacity: 0.5` | `opacity-50` |

### 5. Sizing Classes
| CSS | Tailwind |
|-----|----------|
| `width: 100%` | `w-full` |
| `max-width: 1200px` | `max-w-7xl` |
| `height: 100vh` | `h-screen` |

### 6. Cleanup Steps
1. Remove all `<style>` blocks and external CSS files
2. Remove all `style="..."` inline styles
3. Convert each style property to its corresponding Tailwind class
4. Use arbitrary value syntax for non-standard values: `w-[342px]`, `text-[#1a2b3c]`
5. Add responsive prefixes: `md:flex-row`, `lg:grid-cols-3`

---

### Tag D

# Refinement D: Duplicate code extraction (DRY)

## Goal
Identify **substantially repeated** structure or logic and extract shared abstractions. Preserve **observable behavior and visuals**; if visuals might drift, warn the user.

## Steps

### 1. Detect duplication
- Copy-pasted UI blocks, repeated CSS, repeated functions with minor variations; prioritize **2+** occurrences that change together.

### 2. Choose extraction shape
- **UI**: reusable component, partial, slot; parameterize differences.
- **Logic**: pure functions or hooks/composables.
- **Styles**: shared classes/mixins; prefer **B** (variables) when duplication is only token values.

### 3. Parameterize differences
- Thread labels, icons, URLs, counts, variants through a single API; avoid mega-props.

### 4. Placement and naming
- Follow project conventions (`components/`, `lib/`, …); names describe **role**.

### 5. Verify
- Typecheck/build; merge only **truly equivalent** duplicates.

## Boundaries
- No nano-abstractions for one-off duplication.
- **E** pairs with **D** when duplicated generated UI should map to project primitives.

---

### Tag E

# Refinement E: Align with project design system and components

## Goal
Replace generated markup and ad-hoc styles with the **target repository’s** tokens, global styles, and reusable components (design system / app shell) so the page matches team conventions and is easier to maintain.

## User communication (required)
**Before or when summarizing changes**, clearly tell the user that mapping to project primitives may change the on-screen result versus the raw Pixso export (spacing, colors, radii, typography, motion, or behavior). Do **not** claim pixel-perfect parity with the design file after this refinement.

## Prerequisites — discover project conventions
1. Scan the codebase for: CSS variables / design tokens (`:root`, `theme`, `tokens`), global stylesheets, utility layers, and shared component entry points (e.g. `components/ui`, `@/components`, library wrappers).
2. If conventions are unclear, state reasonable assumptions and ask the user for the canonical paths or package names.
3. Prefer **existing** primitives over inventing new abstractions.

## Mapping principles
### Styles and tokens
- Replace repeated hex/rgb/`px` values with **project variables** or theme APIs where they exist.
- Map font sizes, line heights, and spacing scales to **project scales** (do not keep one-off magic numbers when a token exists).

### Components
- Replace raw `<button>`, inputs, cards, lists, dialogs, etc. with **project components** when there is a clear equivalent.
- Keep **semantic structure and accessibility**: preserve labels, roles, focus order, and meaningful text; do not strip ARIA or headings just to use a wrapper.

### Layout
- Preserve the **intended layout and information hierarchy** from the design where possible. If a design-system component forces a different structure, explain the trade-off in comments or in your message to the user.

### Framework-agnostic
- Apply the same ideas for Vue, React, SFC, Flutter, ArkUI, etc.: use **that stack’s** idiomatic imports and composition patterns.

## Execution checklist
1. List which files you changed and what project primitives you adopted.
2. Run build / typecheck if available; fix import paths and prop types.
3. Optionally compare structure against the existing visual reference for **coarse** visual sanity — do not promise pixel match after this refinement.

## When to stop
- Stop short of a full redesign: E is **alignment**, not a new creative direction. If the user wants larger visual changes, they should say so explicitly or combine other refinement tags.
