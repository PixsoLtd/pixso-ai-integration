<!-- Static copy of one get_style_guide record (retired MCP tool).
Source: pixso-client-app packages/design/service/mcp/tools/ai_editor/style-guide-data.ts. -->

**Style guide id:** `web-01-brutalist_light`  
**Name:** Brutalist Landing Page  
**Scene:** web  
**Tags:** `light-mode`, `brutalist`, `editorial`, `monospace`, `earth-tones`, `sharp-edged`, `uppercase`, `institutional`, `fintech`

# Use the following style guide in the current design task

## Name of the styleguide: `web-01-brutalist_light`

Use the above name in `spawn_agent` if you want to pass it to subagents.

# Brutalist Landing Page — Style Guide

---

## Style Summary

### Description

A light-mode landing page with institutional authority. Oversized Geist Mono Extra Light headlines sit on a warm light gray background, paired with Geist Regular body text. Muted earth-tone accents—caramel, rose taupe, burnt sienna—are confined to the feature cards, keeping the hero monochromatic. Structure comes from uppercase micro-labels with generous letter-spacing and thin horizontal rules rather than decorative elements. Suited for fintech, wealth management, and enterprise SaaS.

### Key Aesthetics

- **Editorial Brutalism:** Raw and bold typography takes the center stage. No shadows, gradients, border radius, or illustrations.
- **Typography:** Extreme scale contrast pairs tiny uppercase micro-labels (10px, wide tracking) with massive headlines (80–100px).
- **Structure:** Thin horizontal rules as the primary divider. Edge-to-edge tiling with zero gap between cards, panels, and sections, forming a continuous brutalist surface. 
- **Color:** Near-monochrome core—dark text on light gray—with muted earth-tone accents (caramel, taupe, sienna) reserved for feature cards only.
- **Interactive elements:** Diagonal arrow (↗) as the universal action indicator. Text-based CTAs with underline treatment.

### Tags

`light-mode` · `brutalist` · `editorial` · `monospace` · `earth-tones` · `sharp-edged` · `uppercase` · `institutional` · `fintech`

---

## Color System

The design maintains near-total monochrome in the hero/above-the-fold area, reserving color exclusively for the feature cards that appear at the bottom of the viewport. This creates a dramatic visual shift—austerity above, warmth below—guiding the eye downward.

### Core Backgrounds

- #E8E9EB — Page Background
- #C2956A — Card Caramel
- #A38979 — Card Taupe
- #8F5A3C — Card Sienna
- #E0E0E0 — Divider

### Text Colors

- #1A1A1A — Text Primary
- #666666 — Text Secondary
- #999999 — Text Tertiary
- #FFFFFF — Text On Card, Text On Card Label

### Accent Colors

- #1A1A1A — Active Nav Underline, Link Arrow
- #FFFFFF — Step Badge

---

## Typography

The dual-font system pairs a monospaced display face with a clean sans-serif to create technical brutalism:

- **Mono vs. Sans** — Geist Mono Extra Light headlines against Geist Regular body text creates an architectural tension between code-like precision and human readability
- **Size extremes** — 10px labels coexist with 120px currency figures
- **Weight inversion** — Headlines are ultra-light (200) while body text uses regular-to-bold weights—the opposite of conventional hierarchy, creating the design's most distinctive visual device
- **Case differentiation** — Uppercase for structural labels, sentence case for readable content

### Font Families

- **Geist Mono Extra Light** - Headlines, Big Numbers
- **Geist Regular** - Body text, Descriptions, Navigation, Labels, CTAs,


### Type Scale

- **120-150px** — Currency Figure. Geist Mono Extra Light, #999999 or lighter gray
- **80-100px** — Hero Headline. Geist Mono Extra Light, uppercase, tight leading
- **40-50px** — Currency Decimal. Geist Mono Extra Light, baseline-aligned with main figure
- **20-24px** — Card Headline. Geist Mono Extra Light, normal case
- **20-22px** — Top Bar Date Large. Geist Mono Extra Light, right-aligned
- **14-16px** — Body. Geist Regular, normal case, lineHeight: 1.6
- **14px** — Top Bar Brand. Geist Mono Extra Light, uppercase, letterSpacing: 1-2px
- **13-14px** — CTA Text. Geist Regular, bold, uppercase, underlined, letterSpacing: 1
- **12-13px** — Navigation, Top Bar Date. Geist Regular, uppercase, letterSpacing: 1
- **10-11px** — Micro Label, Card Category, Step Number. Geist Regular, uppercase, letterSpacing: 1-3px

### Font Weights

- **700** — Bold. Active nav, CTA text (Geist Regular bold)
- **500** — Medium. Inactive nav, step labels (Geist Regular medium)
- **400** — Regular. Body text, micro labels, descriptions (Geist Regular)
- **200** — Hero headline, currency figure, brand name, card headlines, date. Large size carries impact without heavy weights.

### Line Height

- **1.6** — Body. Comfortable reading
- **1.0** — Micro Labels. Single line
- **0.95-1.0** — Hero Headline. Extremely tight, headlines nearly touching

---

## Spacing System

Zero-Gap Tiling Principle. When multiple content blocks sit side by side or stack vertically as a group (e.g., feature cards, data panels, grid tiles), they must have **0px gap** between them. This edge-to-edge tiling creates a single unified surface rather than isolated floating objects. The color or content differences between blocks provide all the visual separation needed—no gap, no border, no divider. This is a core brutalist principle: materials meet at the seam, not across empty space.

### Gap Scale (between elements)

- **80px** — XXL. Section separations
- **64px** — XL. Hero section top/bottom breathing room
- **48px** — Major. Between major content sections
- **32px** — Large. Hero headline to currency figure
- **24px** — Section. Between sub-sections within a content block
- **16px** — Medium. Body text to CTA, card content padding
- **12px** — Standard. Within card content stacks
- **8px** — Small. Nav item spacing, icon to text
- **4px** — Tight. Step number to category label
- **0px** — Flush. Adjacent content blocks: cards, tiles, panels — the brutalist zero-gap principle


### Padding Scale

- **[64, 80]** — Main content area (top/bottom, left/right)
- **[24, 40]** — Top bar vertical, horizontal
- **[20, 32]** — Feature card content area
- **[16, 24]** — Feature cards internal padding
- **[12, 16]** — Navigation items
- **[0, 0]** — Hero section (content defines its own space)

### Layout Pattern

- **1440px** — Screen Width (standard desktop)
- **1200px** — Content Max Width (centered)
- **64px / 80px** — Content Padding (vertical / horizontal)
- **~48px** — Top Bar Height, Nav Bar Height
- **3 columns** — Feature Card Grid, equal width, 0px gap (edge-to-edge tiling)
- **Full-width** — Horizontal Rule within content area

---

## Corner Radius

This design system uses **zero corner radius** throughout, reinforcing the brutalist architectural precision.

- **0px** — ALL elements (no rounded corners whatsoever)

---

## Icons

### Icon Style

- **Custom or system arrows** — Minimal, geometric

### Icons Used

- **↗** — Diagonal arrow, primary action indicator
- **None** — Navigation (text-only)

### Icon Sizes

- **14-16px** — CTA Arrow (next to CTA text)
- **12-14px** — Login Arrow (next to login text)

### Icon Color States

-  #1A1A1A — Primary (on light gray backgrounds)
-  #FFFFFF — On Color (on colored card backgrounds)
