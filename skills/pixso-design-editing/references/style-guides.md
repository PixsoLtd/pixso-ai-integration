# Style guides and tags

Static reference content for the retired MCP tools `list_style_tags` and `get_style_guide`.
The current Pixso MCP surface no longer serves these tools; this file and the
[style-guides/](style-guides/) directory preserve their content so they can still be used
as creative-direction references without calling a tool.

## Retired tool behavior (do not call)

- `list_style_tags` returned the sorted, de-duplicated tag list below.
- `get_style_guide({ tags })` fuzzy-matched the requested tags against each guide's tags
  (case-insensitive, either side containing the other), ranked guides by matched-tag count,
  kept candidates within one match of the top score, picked one at random, and returned the
  full guide record plus a matched font family. `get_style_guide({ name })` returned one
  guide by id or name.
- The MCP tool exposed seven guides (ids listed below). The desktop-only tool exposed more
  guides, but only these seven were available through MCP.

## How to use without the tools

1. Pick 5-10 tags for the task from the tag vocabulary below.
2. Match them against the guide index and read the closest guide file in
   [style-guides/](style-guides/). These guide files contain the full color system,
   typography scale, spacing, component and layout guidance.
3. Apply the direction through `apply_design` (or `eval_script` where required). The
   style guide is inspiration, not a tool result: never claim you called a retired tool.
4. When the user wants an exact reference page style, use the web style reference workflow
   in `SKILL.md` instead of a style guide record.

## Guide index

| Guide file | Name | Scene | Tags |
|---|---|---|---|
| [`mobile-01-brutalistluxury_light`](style-guides/mobile-01-brutalistluxury_light.md) | Brutalist Luxury Mobile Dashboard | mobile | mobile, dark-mode, brutalist, luxury, editorial, gold-accent, high-contrast, minimal, sophisticated, sharp |
| [`mobile-02-brutalistluxury_light`](style-guides/mobile-02-brutalistluxury_light.md) | Brutalist Luxury Mobile Dashboard | mobile | mobile, dark-mode, brutalist, luxury, gold, geometric, bold, uppercase, premium, high-end |
| [`mobile-03-bauhausdigital_light`](style-guides/mobile-03-bauhausdigital_light.md) | Bauhaus Digital Mobile | mobile | mobile, light-mode, bauhaus, bold, graphic, high-contrast, geometric, black-stroke, red-accent, minimal |
| [`web-01-brutalist_light`](style-guides/web-01-brutalist_light.md) | Brutalist Landing Page | web | light-mode, brutalist, editorial, monospace, earth-tones, sharp-edged, uppercase, institutional, fintech |
| [`webapp-01-elegantluxury_light`](style-guides/webapp-01-elegantluxury_light.md) | Elegant Luxury Dashboard | webapp | luxury, elegant, dark-mode, gold-accent, serif, editorial, premium, sophisticated, webapp, dashboard, champagne, executive |
| [`webapp-02-bauhausdigital_light`](style-guides/webapp-02-bauhausdigital_light.md) | Bauhaus Digital Dashboard | webapp | bauhaus, primary-colors, geometric, webapp, constructivist, bold, color-blocks, industrial, functional, shapes |
| [`webapp-03-darkclassy_light`](style-guides/webapp-03-darkclassy_light.md) | Dark Classy Dashboard | webapp | dark-mode, premium, noir, orange-accent, sophisticated, gradient, soft-corners, fintech, editorial, layered |

## Tag vocabulary

- constructivist
- confident
- lowercase
- pill-shaped
- code-native
- sophisticated
- semantic-color
- vibrant
- calm
- matrix
- numbered-nav
- brutalist
- publication
- command-center
- minimal
- pastel
- webapp
- noir
- soft-shadows
- industrial
- lime-accent
- stone
- warm
- icon-nav
- enterprise
- condensed-type
- rounded
- bright
- cli
- badges
- dashboard
- typography
- serif
- parchment
- analytical
- colorful
- cozy
- expressive
- sage-accent
- japanese
- layered
- whitespace
- green-gray
- neon
- high-end
- friendly
- snake_case
- stroke-based
- devtools
- serif-sans
- typographic
- geometric
- editorial
- icon-rail
- light-mode
- black-stroke
- quiet
- data-focused
- executive
- crisp
- refined
- engineered
- print
- scandinavian
- soft
- ruled-lines
- ivory
- icons-only-nav
- architectural
- shadowed
- gold-accent
- primary-colors
- slate
- electric
- fintech
- orange-accent
- poster
- organic
- bold-type
- bauhaus
- corporate
- nordic
- cream
- wellness
- earthy
- clean
- humanist
- cyan-accent
- command-line
- graphic
- condensed
- urban
- sharp-edged
- austere
- precise
- red-accent
- stone-palette
- champagne
- nature-inspired
- off-white
- mechanical
- dual-tone
- monochrome
- literary
- bento-grid
- numbered
- luxury
- earth-tones
- flat
- tactile
- monospace
- color-blocks
- navy-accent
- code-inspired
- timeless
- professional
- italic
- neon-green
- serif-display
- gradient
- bold
- shapes
- sage-green
- dark-mode
- high-impact
- gold
- functional
- high-contrast
- rational
- modern
- burgundy-accent
- icon-sidebar
- blue-accent
- tech
- dual-font
- data-dashboard
- developer
- masthead
- yellow-accent
- warm-tones
- floating-nav
- black-white
- informational
- typography-only
- purple
- swiss
- paper
- soft-corners
- technical
- elegant
- mobile
- classical
- premium
- terracotta
- terminal
- flush-layout
- subtle
- bold-typography
- green-accent
- single-font
- crimson-accent
- engineering
- dark-sidebar
- sharp-corners
- playful
- sharp
- approachable
- mesh-gradient
- sidebar
- institutional
- data-driven
- neutral
- zen
- dark-to-light
- display
- uppercase
- magazine
- financial
- airy
