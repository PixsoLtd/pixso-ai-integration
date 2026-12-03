<!-- Static copy of the retired MCP tool load_guidelines topic "design-system".
Source: pixso-client-app packages/design/service/mcp/tools/ai_editor/guidelines-tool.ts. -->

# Design system composition guidelines
Helpful patterns for composing screens and dashboards using design system components in `.pixso` files. These are suggestions to get you started—feel free to adapt them to your needs.

---

## 1. Common Component Patterns

Component naming patterns you might encounter:
- `Button/*` — Button variants
- `Input/*` or `Input Group/*` — Form inputs
- `Card` — Card containers
- `Sidebar` — Navigation sidebar
- `Table` or `Data Table` — Table elements
- `Alert/*` — Feedback alerts
- `Modal/*` or `Dialog` — Modal dialogs

---

## 2. Prefer whole kit components (no equivalent redraw)

When `query_nodes` returns a reusable frame (`type: "frame", reusable: true`) for a widget that matches your task (e.g. `Modal/Delete`, `Modal/Basic`, `Modal/Info`, `Alert/*`), **place that component as one root instance** using its `guid` as `ref`. Customize copy and nested pieces through `descendants` / `props` with **exact keys** from that response — **do not** rebuild the same UI as a new `frame` + `text` + `icon_font` tree unless no suitable component exists or the user explicitly wants a custom layout.

```javascript
modal = I("document", {
  type: "instance",
  ref: "<component guid from query_nodes>",
  descendants: { /* paths from that row's descendants map */ }
})
```

You may add a **minimal** outer `frame` (e.g. full-screen dimmed scrim) around that instance; the **dialog or card body** should still be the library instance.

For component-set rows (`type: "frame", isStateGroup: true`, e.g. Button), resolve the correct variant with `query_nodes` + `variantName`, for example `{ nodeId: "<component set id>", variantName: "type=primary,size=small" }`. Build `variantName` from the variant child names listed by the `eval_script` variant-children recipe (R12). **Do not** imitate `primary`, `danger`, etc. by painting `fillPaints` on an instance when the set exposes that axis.

---

## 3. Nested instance replacement (inside an inserted component)

After you insert a component instance, **nested** layers that are already `type: "instance"` on the master (see `query_nodes` `descendants`) are swapped or overridden at those paths: `descendants` on the parent `I(...)`, `I(parent+"/childPath", {type: "instance", ref: "otherCompId", ...})`, or `U(...)`.

This does **not** allow `R(...)` on arbitrary non-instance regions or inventing new subtrees where the master only has frames/text. Plain text, vectors, static frames: **`U` / `descendants` field overrides only**.

A `slot` array on a frame is design-time guidance only; **bind to real child ids** from `query_nodes`.

### How to Identify Instance Layers You Can Replace

### How to Apply Instance Replacement

1. **Insert the parent** as an instance and capture its binding
2. **Only** at paths that are **existing instance layers**, use `I(parent+"/instanceChildId", {type: "instance", ref: "otherCompId", ...})`, merge **`descendants`** on the parent `I(...)`, or **`U(...)`** on that instance path
3. When choosing a ref, prefer ids listed on the parent frame's `slot` array when present

```javascript
sidebar=I(page, {type: "instance", ref: "sidebarComponentId", height: "fill_container"})
item1=I(sidebar+"/navItemInstanceId1", {type: "instance", ref: "sidebarItemId", descendants: {...}})
item2=I(sidebar+"/navItemInstanceId2", {type: "instance", ref: "sidebarItemId", descendants: {...}})
```

Hide an instance layer with **`U(parentBinding+"/instanceChildId", {visible: false})`**. For non-instance inner nodes, override fields with `U` (e.g. `nodeText`, `fill`)—do not treat them as swappable instance roots unless the schema makes them instances.

---

## 4. Icons

### Available Icon Sets

You can use `icon_font` type for icons with these font families:

| Font Family | Style | Example Names |
|-------------|-------|---------------|
| `lucide` | Outline, rounded | `home`, `settings`, `user`, `search`, `plus`, `x` |
| `feather` | Outline, rounded | `home`, `settings`, `user`, `search`, `plus`, `x` |
| `Material Symbols Outlined` | Outline | `home`, `settings`, `person`, `search`, `add`, `close` |
| `Material Symbols Rounded` | Rounded | `home`, `settings`, `person`, `search`, `add`, `close` |
| `Material Symbols Sharp` | Sharp corners | `home`, `settings`, `person`, `search`, `add`, `close` |

### Icon Usage

Standalone icon with Lucide, and Material Symbols (set `filled` on filled-style icons):

```javascript
icon=I(container, {type: "icon_font", iconFontFamily: "lucide", iconFontName: "settings", width: 24, height: 24, fillPaints: "$--foreground"})
icon=I(container, {type: "icon_font", iconFontFamily: "Material Symbols Rounded", iconFontName: "dashboard", width: 24, height: 24, fillPaints: "$--foreground"})
```

### Overriding Icons in Components

When a component contains an icon, override it via descendants:
```javascript
descendants: {"10:36": { iconFontName: "settings" }}
```

### Common Icon Names

| Action | Lucide/Feather | Material Symbols |
|--------|----------------|------------------|
| Home | `home` | `home` |
| Settings | `settings` | `settings` |
| User | `user` | `person` |
| Search | `search` | `search` |
| Add | `plus` | `add` |
| Close | `x` | `close` |
| Edit | `edit`, `pencil` | `edit` |
| Delete | `trash`, `trash-2` | `delete` |
| Check | `check` | `check` |
| Arrow right | `arrow-right` | `arrow_forward` |
| Chevron down | `chevron-down` | `expand_more` |
| Menu | `menu` | `menu` |
| Dashboard | `layout-dashboard` | `dashboard` |
| Folder | `folder` | `folder` |
| File | `file` | `description` |
| Calendar | `calendar` | `calendar_today` |
| Mail | `mail` | `mail` |
| Bell | `bell` | `notifications` |

---

## 5. Sidebar Composition

### Structure

```
Sidebar Component
├── Header (logo, brand)
├── Nav region ← instance layers on the master per row (ids from query_nodes); swap each with I(sidebar+"/…", {type: "instance", ref: …})
└── Footer (user profile, settings)
```

### Populating Sidebar Navigation

Insert the sidebar, then **replace or override** each **existing nav instance child** (section title, items)—do not target a generic “slot” frame unless `query_nodes` shows it is an instance layer.

```javascript
sidebar=I(page, {type: "instance", ref: "sidebarId", height: "fill_container"})
newSectionTitle=I(sidebar+"/navSectionTitleInstanceId", {type: "instance", ref: "sidebarSectionTitleId", descendants: {"labelTextId": {nodeText: "Main Menu"}}})
itemDashboard=I(sidebar+"/navItemInstanceId1", {type: "instance", ref: "sidebarItemActiveId", descendants: {"iconId": {iconFontName: "dashboard"}, "labelId": {nodeText: "Dashboard"}}})
itemUsers=I(sidebar+"/navItemInstanceId2", {type: "instance", ref: "sidebarItemDefaultId", descendants: {"iconId": {iconFontName: "users"}, "labelId": {nodeText: "Users"}}})
itemSettings=I(sidebar+"/navItemInstanceId3", {type: "instance", ref: "sidebarItemDefaultId", descendants: {"iconId": {iconFontName: "settings"}, "labelId": {nodeText: "Settings"}}})
```

---

## 6. Card Composition

### Structure

Cards typically expose **three instance regions** on the master (header / body / actions)—confirm ids with `query_nodes`:

```
Card Component
├── Header instance ← title / description via descendants or inner `U`
├── Content instance ← form fields as nested instances
└── Actions instance ← button instances
```

### Populating Card Instance Regions

Insert the card; customize the **header instance** with `descendants` (no `R` of a raw frame in place of a non-instance layer). Tune layout on the **content/actions instance** roots, then nest input and buttons as **instance** children of those layers.

```javascript
card=I(container, {type: "instance", ref: "cardId", width: 480, descendants: {
  "headerInstanceId": {"titleId": {nodeText: "Card Title", fontSize: 18, fontWeight: 600}, "descId": {nodeText: "Card description goes here", fontSize: 14}}
}})
U(card+"/contentInstanceId", {autoLayout: {direction: "vertical", gap: 16, padding: 24}})
input=I(card+"/contentInstanceId", {type: "instance", ref: "inputGroupId", width: "fill_container", descendants: {"labelId": {nodeText: "Email"}}})
U(card+"/actionsInstanceId", {autoLayout: {gap: 12, justifyContent: "end", padding: 24}})
cancelBtn=I(card+"/actionsInstanceId", {type: "instance", ref: "buttonOutlineId", descendants: {"iconId": {visible: false}, "labelId": {nodeText: "Cancel"}}})
saveBtn=I(card+"/actionsInstanceId", {type: "instance", ref: "buttonPrimaryId", descendants: {"iconId": {visible: false}, "labelId": {nodeText: "Save"}}})
```

---

## 7. Tab Composition

### Structure

```
Tabs Container
└── Direct children: Tab Items (active/inactive)
```

### Building Tabs

Insert tabs container, then add tab items directly (first one active):

```javascript
tabs=I(container, {type: "instance", ref: "tabsId", width: "fit_content"})
tab1=I(tabs, {type: "instance", ref: "tabItemActiveId", descendants: {"labelId": {nodeText: "General"}}})
tab2=I(tabs, {type: "instance", ref: "tabItemInactiveId", descendants: {"labelId": {nodeText: "Security"}}})
tab3=I(tabs, {type: "instance", ref: "tabItemInactiveId", descendants: {"labelId": {nodeText: "Billing"}}})
```

---

## 8. Dropdown Composition

### Structure

```
Dropdown Container
└── Direct children: Search, Dividers, Titles, List Items
```

### Building Dropdowns

Optional search, divider, section title, and items:

```javascript
dropdown=I(container, {type: "instance", ref: "dropdownId", height: "fit_content"})
search=I(dropdown, {type: "instance", ref: "searchBoxId"})
divider=I(dropdown, {type: "instance", ref: "listDividerId"})
title=I(dropdown, {type: "instance", ref: "listTitleId", descendants: {"labelId": {nodeText: "Actions"}}})
optionA=I(dropdown, {type: "instance", ref: "listItemCheckedId", descendants: {"labelId": {nodeText: "Option A"}}})
optionB=I(dropdown, {type: "instance", ref: "listItemUncheckedId", descendants: {"labelId": {nodeText: "Option B"}}})
```

---

## 9. Table Composition

### Table Structure

```
Table (frame)
├── Table Header — Search/filter + action buttons
├── Table Wrapper — Contains all rows
│   ├── Header Row (frame)
│   │   └── Cell (frame)
│   │       └── Content (text, label, button, etc.)
│   ├── Data Row 1 (frame)
│   │   └── Cell (frame)
│   │       └── Content (text, label, button, etc.)
│   ├── Data Row 2 (frame)
│   │   └── Cell (frame)
│   │       └── Content (text, label, button, etc.)
│   └── ...
└── Table Footer — Row count + pagination
```

### Building Tables Step by Step

### Table Hierarchy

**Important:** Tables follow this strict nesting structure:
Table → Row → Cell (frame) → Cell Content (text, label, button, etc.)

- **Table**: Container with vertical layout holding all rows
- **Row**: Horizontal container holding cells
- **Cell**: Frame wrapper that controls column width
- **Cell Content**: The actual content inside the cell (text, badges, buttons, etc.)

**Add data rows with cells**

Note: For tables with many rows, split into multiple `apply_design` calls (e.g., 2-3 rows per call).

```javascript
row1=I(table, {type: "instance", ref: "dataTableRowId", width: "fill_container"})
nameCell=I(row1, {type: "instance", ref: "dataTableCellId", width: "fill_container"})
nameText=I(nameCell, {type: "text", nodeText: "John Doe"})
emailCell=I(row1, {type: "instance", ref: "dataTableCellId", width: "fill_container"})
emailText=I(emailCell, {type: "text", nodeText: "john@example.com"})
statusCell=I(row1, {type: "instance", ref: "dataTableCellId", width: 120})
statusBadge=I(statusCell, {type: "instance", ref: "labelSuccessId", descendants: {"textId": {nodeText: "Active"}}})
actionsCell=I(row1, {type: "instance", ref: "dataTableCellId", width: 100})
actionBtn=I(actionsCell, {type: "instance", ref: "iconButtonId"})
```

### Column Width Strategy

Suggested starting points (adjust as needed):

| Column Type | Typical Width |
|-------------|-------|
| Primary identifier (name) | 200-250px |
| Email, URL | `fill_container` |
| Status, badge | 100-120px |
| Date | 120-150px |
| Actions | 80-100px |
| Numbers | 80-100px |

---

## 10. Pagination Composition

### Structure

```
Pagination Component
├── Previous Button
├── Page item instance layers ← Each placeholder is an existing instance child on the master (ids from query_nodes)
└── Next Button
```

### Building Pagination

Swap or override **those** instance layers (`instaneId1`, …) with `I(pagination+"/...", {type: "instance", ref: ...})`:

```javascript
pagination=I(container, {type: "instance", ref: "paginationId"})
page1=I(pagination+"/instaneId1", { ref: "paginationItemActiveId", descendants: {"labelId": {nodeText: "1"}}})
page2=I(pagination+"/instaneId2", { ref: "paginationItemDefaultId", descendants: {"labelId": {nodeText: "2"}}})
page3=I(pagination+"/instaneId3", { ref: "paginationItemDefaultId", descendants: {"labelId": {nodeText: "3"}}})
ellipsis=I(pagination+"/instaneId4", { ref: "paginationItemEllipsisId"})
page10=I(pagination+"/instaneI5", { ref: "paginationItemDefaultId", descendants: {"labelId": {nodeText: "10"}}})
```

---

## 11. Screen Layout Patterns

These patterns show the structure for common layouts. Each pattern is typically one apply_design call (3-5 ops). Combine with content from other sections to reach maximum 25 ops per call, or use as a first call then populate sections in subsequent calls.

### Pattern A: Sidebar + Content (Dashboard)

```
┌──────────┬────────────────────────────────┐
│          │                                │
│ Sidebar  │     Main Content Area          │
│  280px   │      fill_container            │
│          │                                │
└──────────┴────────────────────────────────┘
```

```javascript
screen=I(document, {type: "frame", name: "Dashboard", width: 1440, height: "fit_content", fillPaints: "$--background", autoLayout: {direction: "horizontal"}})
sidebar=I(screen, {type: "instance", ref: "sidebarId", height: "fill_container"})
main=I(screen, {type: "frame", width: "fill_container", height: "fill_container", autoLayout: {direction: "vertical", padding: 32, gap: 24}})
```

### Pattern B: Header + Content

```
┌────────────────────────────────────────────┐
│              Header Bar (64px)             │
├────────────────────────────────────────────┤
│                                            │
│            Content Area                    │
│                                            │
└────────────────────────────────────────────┘
```

Fixed header and scrollable content:

```javascript
screen=I(document, {type: "frame", width: 1200, height: "fit_content", fillPaints: "$--background", autoLayout: {direction: "vertical"}})
header=I(screen, {type: "frame", width: "fill_container", height: 64, autoLayout: {direction: "horizontal", padding: [0, 24], alignItems: "center", justifyContent: "space_between"}, stroke: {align: "INSIDE", borderWeight: [0, 0, 1, 0], strokePaints: "$--border"}})
content=I(screen, {type: "frame", width: "fill_container", height: "fit_content", autoLayout: {direction: "vertical", padding: 32, gap: 24}})
```

### Pattern C: Two-Column Layout

```
┌─────────────────────┬─────────────┐
│                     │             │
│    Main (2/3)       │  Side (1/3) │
│   fill_container    │   360px     │
│                     │             │
└─────────────────────┴─────────────┘
```

Main column (flexible) and side column (fixed):

```javascript
columns=I(content, {type: "frame", width: "fill_container", height: "fill_container", autoLayout: {direction: "horizontal", gap: 24}})
mainCol=I(columns, {type: "frame", width: "fill_container", height: "fit_content", autoLayout: {direction: "vertical", gap: 24}})
sideCol=I(columns, {type: "frame", width: 360, height: "fit_content", autoLayout: {direction: "vertical", gap: 24}})
```

### Pattern D: Card Grid

```
┌──────────┐ ┌──────────┐ ┌──────────┐
│  Card 1  │ │  Card 2  │ │  Card 3  │
└──────────┘ └──────────┘ └──────────┘
```

```javascript
cardGrid=I(container, {type: "frame", width: "fill_container", autoLayout: {direction: "horizontal", gap: 16}})
card1=I(cardGrid, {type: "instance", ref: "cardId", width: "fill_container"})
card2=I(cardGrid, {type: "instance", ref: "cardId", width: "fill_container"})
card3=I(cardGrid, {type: "instance", ref: "cardId", width: "fill_container"})
```

---

## 12. Common Compositions

These snippets show maximum 25 ops each. Combine with screen layout patterns, or use as standalone apply_design calls after the initial structure is created.

### Page Header with Breadcrumbs + Actions

Breadcrumbs on the left, action buttons on the right:

```javascript
pageHeader=I(main, {type: "frame", width: "fill_container", autoLayout: {direction: "horizontal", justifyContent: "space_between", alignItems: "center"}})
breadcrumbs=I(pageHeader, {type: "frame", autoLayout: {direction: "horizontal", gap: 0, alignItems: "center"}})
crumb1=I(breadcrumbs, {type: "instance", ref: "breadcrumbItemId", descendants: {"labelId": {nodeText: "Dashboard"}}})
sep=I(breadcrumbs, {type: "instance", ref: "breadcrumbSeparatorId"})
crumb2=I(breadcrumbs, {type: "instance", ref: "breadcrumbItemActiveId", descendants: {"labelId": {nodeText: "Users"}}})
actions=I(pageHeader, {type: "frame", autoLayout: {direction: "horizontal", gap: 12}})
exportBtn=I(actions, {type: "instance", ref: "buttonOutlineId", descendants: {"iconId": {visible: false}, "labelId": {nodeText: "Export"}}})
addBtn=I(actions, {type: "instance", ref: "buttonPrimaryId", descendants: {"iconId": {visible: false}, "labelId": {nodeText: "Add User"}}})
```

### Form Layout

Two fields in a row, then full-width fields. `contentInstanceId` must be an **instance layer** already defined on the card (from `query_nodes`); nest further instances only under valid instance paths.

```javascript
card=I(container, {type: "instance", ref: "cardId", width: "fill_container"})
form=I(card+"/contentInstanceId", { ref: "verticalStackCompId", width: "fill_container"})
row=I(form+"/fieldRowInstanceId", { ref: "horizontalRowCompId", width: "fill_container"})
firstName=I(row+"/fieldSlotInstanceId1", { ref: "inputGroupId", width: "fill_container", descendants: {"labelId": {nodeText: "First Name"}}})
lastName=I(row+"/fieldSlotInstanceId2", { ref: "inputGroupId", width: "fill_container", descendants: {"labelId": {nodeText: "Last Name"}}})
email=I(form+"/emailFieldInstanceId", { ref: "inputGroupId", width: "fill_container", descendants: {"labelId": {nodeText: "Email"}}})
message=I(form+"/messageFieldInstanceId", { ref: "textareaGroupId", width: "fill_container", descendants: {"labelId": {nodeText: "Message"}}})
```

### Metric Cards

Override **existing instance layers** (and primitive text inside them via `descendants` / `U`); disable unused instance children—do not `R` a non-instance frame as if it were a free slot:

```javascript
metrics=I(content, {type: "frame", width: "fill_container", autoLayout: {direction: "horizontal", gap: 16}})
metric1=I(metrics, {type: "instance", ref: "cardId", width: "fill_container", descendants: {"headerInstanceId": {"titleId": {nodeText: "Total Users"}, "valueId": {nodeText: "12,543", fontWeight: 600, fontSize: 32}}}})
U(metric1+"/contentInstanceId", {visible: false})
U(metric1+"/actionsInstanceId", {visible: false})
```

---

## 13. Spacing Reference

Common spacing values as a starting point:

| Context | Gap | Padding |
|---------|-----|---------|
| Screen sections | 24-32 | — |
| Card grid | 16-24 | — |
| Form fields (vertical) | 16 | — |
| Form row (horizontal) | 16 | — |
| Button groups | 12 | — |
| Inside cards | — | 24 |
| Inside buttons | — | [10, 16] |
| Inside inputs | — | [8, 16] |
| Page content area | — | 32 |
| Sidebar items | 0 | [12, 16] |

---

## 14. Button Hierarchy

A good rule of thumb: one primary action per section helps users focus. Rough priority order:

| Priority | Variant | Often used for |
|----------|---------|---------|
| 1 | Primary/Default | Main action (Save, Submit, Create) |
| 2 | Secondary | Alternative actions |
| 3 | Outline | Tertiary, Cancel, Back |
| 4 | Ghost | Inline actions, navigation |
| 5 | Destructive | Delete, Remove |

### Button Actions Alignment

Common conventions:
- **Cards/Modals:** Right-align actions (`justifyContent: "end"`)
- **Forms:** Right-align submit buttons
- **Toolbars:** Left-align primary, right-align secondary
- **Destructive + Cancel:** Cancel on left, Destructive on right

---

## 15. Design Tokens

Using design token variables helps keep things consistent:

### Colors
| Token | Usage |
|-------|-------|
| `$--background` | Page background |
| `$--foreground` | Primary text |
| `$--muted-foreground` | Secondary text, placeholders |
| `$--card` | Card backgrounds |
| `$--border` | Borders, dividers |
| `$--primary` | Primary actions, brand |
| `$--secondary` | Secondary elements |
| `$--destructive` | Danger actions |

### Semantic Colors
| State | Background | Foreground |
|-------|------------|------------|
| Success | `$--color-success` | `$--color-success-foreground` |
| Warning | `$--color-warning` | `$--color-warning-foreground` |
| Error | `$--color-error` | `$--color-error-foreground` |
| Info | `$--color-info` | `$--color-info-foreground` |

### Typography
| Token | Usage |
|-------|-------|
| `$--font-primary` | Headings, labels, navigation |
| `$--font-secondary` | Body text, descriptions, inputs |

### Border Radius
| Token | Usage |
|-------|-------|
| `$--radius-none` | Tables, sharp containers |
| `$--radius-m` | Cards, modals |
| `$--radius-pill` | Buttons, inputs, badges |

---

## 16. Design Principles

These principles help ensure designs are grounded, consistent, and maintainable.

### Visual Hierarchy
- One clear focal point per section
- Use size, weight, and color to establish importance
- Primary actions should be visually dominant

### Alignment & Grid
- Align elements to an implicit grid
- Use consistent edge alignment within containers
- Avoid orphaned or floating elements

### Spacing Consistency
- Always use existing gap/padding values from the design system
- Don't mix arbitrary spacing values - pick from the established scale
- Maintain consistent vertical rhythm between sections

### Color Usage
- Always use `$--variable` tokens, never hardcode hex/rgb values
- Ensure sufficient contrast for text readability
- Use semantic colors for their intended purpose (error for errors, etc.)

### Content Density
- Don't overcrowd - leave breathing room
- Cards should contain one primary idea
- Tables should have reasonable column counts (typically 4-7)

### Grounding Rules
- Get component list via `fetch_context` and then only get specific components you need via `query_nodes`
- When `query_nodes` returns a matching reusable frame row, prefer one `I(..., { type: "instance", ref: "<guid>", descendants: {...} })` for that whole widget (see §2 above), not a redrawn primitive tree
- Verify with `get_screenshot` after major design operations
- Use existing components before creating custom frames
