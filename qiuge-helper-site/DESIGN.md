# Qiuge Helper Site Design Guidelines

This document is the source of truth for the official website under
`qiuge-helper-site/`.

The main desktop app has its own repository-level `DESIGN.md`. This file
governs only the Docusaurus marketing site, docs site, download pages, product
pages, FAQ, release posts, and website admin console.

## Design Direction

## Rox - Style Reference

Analytical Blueprint on Pure White. The website should feel like a
meticulously charted course on a pristine, well-lit canvas.

Theme: light first.

Rox presents complex desktop automation with clear, data-driven confidence. The
visual system uses a near-monochrome page, a single vibrant brand blue for
interactive emphasis, and small vivid status colors only for secondary data
points. Typography carries most of the hierarchy: a classic serif display face
for hero-level statements, paired with a modern sans-serif for readable product
content.

The site should feel spacious, flat, precise, and editorial. Avoid heavy
decoration, dense SaaS dashboard chrome, strong shadows, dark hero gradients,
and generic stock imagery.

## Scope

Use this guide for:

- Homepage and product landing pages.
- Download, FAQ, solutions, product, and docs pages.
- Blog and release article layouts.
- Website-only admin surfaces when they need to remain visually consistent with
  the public site.
- Website static assets and product screenshots.

Do not use this guide to override the desktop app's product UI rules in the
root `DESIGN.md` or `docs/theme-system.md`.

## Admin Console Exception

The `/admin` console may use a dedicated operations-dashboard baseline when a
task explicitly asks it to follow an external prototype or a control-plane
reference more strictly than the public site language.

In that case:

- Preserve the public site rules for marketing, docs, download, blog, and
  release pages.
- Allow `/admin` to switch to a neutral analytical shell with a left rail,
  sticky top bar, data panels, compact mono metadata, and a restrained status
  accent.
- Keep the admin console flat, precise, and information-dense; do not mix the
  admin shell back into public-facing pages.

## Color Tokens

| Name           | Value     | Token                    | Role                                                            |
| -------------- | --------- | ------------------------ | --------------------------------------------------------------- |
| Page Canvas    | `#f5f5f4` | `--color-page-canvas`    | Primary background for pages and major sections.                |
| Surface White  | `#ffffff` | `--color-surface-white`  | Cards, panels, screenshots, and framed content.                 |
| Blueprint Blue | `#0b64e9` | `--color-blueprint-blue` | Primary CTA, links, active states, and key navigation emphasis. |
| Text Primary   | `#0c0a09` | `--color-text-primary`   | Main body text, strong labels, and critical content.            |
| Text Secondary | `#1c1917` | `--color-text-secondary` | Headlines, subheadings, and supporting emphasis.                |
| Text Muted     | `#a6a09b` | `--color-text-muted`     | Placeholder text, minor labels, metadata.                       |
| Text Subtle    | `#57534d` | `--color-text-subtle`    | Captions, descriptions, and secondary body copy.                |
| Subtle Gray    | `#ececea` | `--color-subtle-gray`    | Badges, low-emphasis fills, and quiet UI containers.            |
| Border Light   | `#f0efef` | `--color-border-light`   | Field outlines, dividers, card boundaries.                      |
| Disabled Gray  | `#d4d2d1` | `--color-disabled-gray`  | Disabled states and muted display text.                         |
| Status Red     | `#f24149` | `--color-status-red`     | Errors, critical alerts, urgent tags.                           |
| Status Orange  | `#f97006` | `--color-status-orange`  | Warnings and moderate priority signals.                         |
| Status Yellow  | `#f9b703` | `--color-status-yellow`  | Informational highlights and low-criticality signals.           |
| Status Violet  | `#6b4aff` | `--color-status-violet`  | Category tags and secondary data points.                        |

### Color Rules

- Use `#f5f5f4` as the default page canvas.
- Use `#ffffff` for surfaces that need slight separation from the canvas.
- Use `#0b64e9` only for primary CTAs, active states, links, and focused
  interaction.
- Do not introduce competing saturated CTA colors.
- Do not use color as the main text hierarchy. Prefer size, weight, line height,
  spacing, and neutral contrast.
- Status colors are allowed only for tags, charts, small markers, and alert
  semantics.

## Typography Tokens

### Display Font

Token: `--font-fh-total-display-regular`

- Preferred: `FH Total Display Regular`
- Substitute: `Playfair Display`
- Weight: `400`
- Sizes: `106px`, `183px`
- Line height: `0.8`
- Role: hero-level display headlines only.

### Primary Sans

Token: `--font-geist`

- Preferred: `Geist`
- Substitute: `Inter`
- Weights: `400`, `500`
- Sizes: `14px`, `16px`, `18px`, `20px`, `24px`, `28px`
- Line height: `1.2`, `1.3`, `1.4`
- Letter spacing: `-0.02px`
- OpenType features: `"blwf" on, "cv03" on, "cv04" on, "cv09" on, "cv11" on`
- Role: body text, navigation, buttons, subheadings, product copy.

### Utility Text

Token: `--font-system-ui`

- Family: `system-ui`
- Weights: `400`, `500`
- Sizes: `10px`, `12px`, `14px`
- Line height: `1.3`
- Letter spacing: `-0.03px`
- Role: captions, metadata, status tags, compact controls.

### Type Scale

| Role            | Size    | Line Height | Letter Spacing | Token                    |
| --------------- | ------- | ----------- | -------------- | ------------------------ |
| Caption         | `10px`  | `1.3`       | `-0.03px`      | `--text-caption`         |
| Body            | `14px`  | `1.3`       | `-0.02px`      | `--text-body`            |
| Heading         | `18px`  | `1.3`       | `-0.02px`      | `--text-heading`         |
| Heading Large   | `20px`  | `1.2`       | `-0.02px`      | `--text-heading-lg`      |
| Display Small   | `24px`  | `1.2`       | `-0.02px`      | `--text-display-sm`      |
| Display         | `28px`  | `1.2`       | `-0.02px`      | `--text-display`         |
| Hero Headline 1 | `106px` | `0.8`       | `0`            | `--text-hero-headline-1` |
| Hero Headline 2 | `183px` | `0.8`       | `0`            | `--text-hero-headline-2` |

### Typography Rules

- Reserve the display serif for the first-viewport hero and rare campaign
  headlines.
- Use Geist or Inter for all website body copy and product explanation.
- Keep body copy concise and high contrast.
- Do not use generic system fonts for prominent hero headlines unless the
  display font fails to load.
- For Chinese text, use the same hierarchy with a readable Chinese fallback
  after Geist or Inter. Do not force a decorative Chinese display font.

## Spacing, Radius, and Shape

Base unit: `4px`.

Density: compact, with generous page-level whitespace.

### Spacing Scale

| Name | Value   | Token           |
| ---- | ------- | --------------- |
| 4    | `4px`   | `--spacing-4`   |
| 8    | `8px`   | `--spacing-8`   |
| 12   | `12px`  | `--spacing-12`  |
| 16   | `16px`  | `--spacing-16`  |
| 20   | `20px`  | `--spacing-20`  |
| 24   | `24px`  | `--spacing-24`  |
| 32   | `32px`  | `--spacing-32`  |
| 36   | `36px`  | `--spacing-36`  |
| 40   | `40px`  | `--spacing-40`  |
| 44   | `44px`  | `--spacing-44`  |
| 80   | `80px`  | `--spacing-80`  |
| 120  | `120px` | `--spacing-120` |
| 140  | `140px` | `--spacing-140` |

### Radius

| Element          | Value   |
| ---------------- | ------- |
| Default elements | `6px`   |
| Buttons          | `8px`   |
| Large surfaces   | `12px`  |
| Pills            | `100px` |

Allowed radii: `1px`, `6px`, `8px`, `12px`, `16px`, `20px`, `30px`, `36px`,
`100px`.

Do not introduce unrelated radius values.

### Shadows

| Name     | Value                                   | Token               |
| -------- | --------------------------------------- | ------------------- |
| Small    | `rgba(0, 0, 0, 0.06) 0px 2px 4px 0px`   | `--shadow-sm`       |
| Subtle   | `rgba(0, 0, 0, 0.1) 0px 1px 2px 0px`    | `--shadow-subtle`   |
| Subtle 2 | `rgba(0, 0, 0, 0.04) 0px 1px 2px 0px`   | `--shadow-subtle-2` |
| Subtle 3 | `rgba(0, 0, 0, 0.08) 0px 2px 3px 0px`   | `--shadow-subtle-3` |
| XL       | `rgba(0, 0, 0, 0.25) 0px 14px 32px 0px` | `--shadow-xl`       |

Use shadows sparingly. Website surfaces should read as flat and precise, with
elevation used only where it clarifies interaction or screenshot framing.

## Layout

- Use a centered max-width layout. Default content max width should be around
  `1200px`.
- The hero should be a clean centered statement over Page Canvas.
- Keep a hint of the next section visible in the first viewport where practical.
- Prefer vertical section stacking with clear rhythm.
- Use simple two-column layouts for feature explanations, screenshots, and
  comparison blocks.
- Use cards only for repeated items, screenshots, status panels, or tightly
  framed product explanations.
- Do not place cards inside cards.
- Do not use decorative section backgrounds, gradient bands, or large glow
  surfaces.

## Components

### Primary Filled Button

Role: primary action.

- Background: `--color-blueprint-blue`
- Text: `#ffffff`
- Radius: `8px`
- Padding: `12px` vertical, `12px` to `16px` horizontal
- Font: Geist, `16px`, weight `500`
- Shadow: optional button elevation using `--shadow-subtle-2` and
  `--shadow-subtle-3`

Use for Windows download, primary docs start, and high-value conversion actions.

### Secondary Outlined Button

Role: secondary action.

- Background: `--color-border-light` or `--color-subtle-gray`
- Text: `--color-blueprint-blue`
- Border: `1px solid --color-blueprint-blue`
- Radius: `8px`
- Padding: `8px` vertical, `12px` horizontal
- Font: Geist, `14px`, weight `400`

### Text Link

Role: inline navigation and low-friction discovery.

- Color: `--color-blueprint-blue`
- Font: Geist
- Hover: underline or subtle opacity change
- Do not use link cards when a normal text link is enough.

### Header Navigation Item

Role: global navigation.

- Font: Geist, `14px`, weight `400`
- Default color: `--color-text-muted`
- Hover and active color: `--color-text-primary`
- Background: transparent
- Avoid pill backgrounds for ordinary nav links.

### Display Headline

Role: hero brand statement.

Example hierarchy:

- Main line: `183px`, display serif, weight `400`, line height `0.8`, color
  `--color-text-secondary`
- Supporting line: `106px`, display serif, weight `400`, line height `0.8`,
  color `--color-disabled-gray`

Use responsive clamps for real implementation so text never overflows mobile
screens.

### Card Container

Role: content grouping.

- Background: `--color-surface-white`
- Radius: `6px`
- Padding: `16px`
- Border: optional `1px solid --color-border-light`
- Shadow: `--shadow-sm` or `--shadow-subtle`

Cards must remain quiet. Do not use colorful borders or strong shadows for
ordinary feature cards.

### Status Tag

Role: categorization, release status, priority, and data markers.

- Font: system-ui, `12px`, weight `400`
- Radius: `6px`
- Padding: `4px` vertical, `8px` horizontal
- Background: one status token
- Text: white for red, orange, and violet; `--color-text-primary` is acceptable
  on yellow when contrast is better.

## Imagery

- Use crisp product screenshots, product UI crops, simple geometric charts, and
  schematic workflow graphics.
- Avoid traditional stock photography.
- Avoid purely atmospheric, blurred, dark, or decorative hero imagery.
- Product screenshots should be readable and shown in simple rectangular frames
  or device-like mockups.
- Icons should be minimalist, monochrome or Blueprint Blue, and functional.
- Use bright red, orange, yellow, and violet only as small status/data accents.

## Motion and Interaction

- Motion should clarify state changes and affordances.
- Use simple `150ms` to `250ms` transitions for hover, focus, active, and
  disclosure states.
- Avoid bounce, parallax-heavy sections, cursor-following effects, and decorative
  motion.
- Respect `prefers-reduced-motion`.
- Hover states must not shift layout.
- All clickable elements must have clear hover and focus states.

## Content Rules

- Default language is Chinese. English mirror content must remain complete when
  public content changes.
- Homepage and download CTAs should keep Windows as the primary target.
- Website copy must reflect shipped product capabilities. Do not present
  planned or unimplemented features as available.
- Prefer concise product claims backed by UI screenshots, release notes, or docs.
- Do not expose implementation details in marketing copy unless the page is a
  technical doc or admin guide.

## Do

- Use Page Canvas for all primary website backgrounds.
- Use Blueprint Blue sparingly and consistently for actions and active states.
- Use display serif only for hero-level impact.
- Use Geist or Inter for body, nav, buttons, and product copy.
- Standardize ordinary surfaces on `6px` radius and buttons on `8px` radius.
- Use Text Primary and Text Secondary for readable hierarchy on light surfaces.
- Let spacing and typography create the website's premium feel.

## Don't

- Do not use multiple saturated colors for primary actions.
- Do not use strong drop shadows or glow effects.
- Do not rely on color alone to create text hierarchy.
- Do not use dark, blue-slate, purple, brown, beige, or one-note monochrome
  themes that override the Rox light baseline.
- Do not use oversized card walls, nested cards, or decorative floating panels.
- Do not introduce new radii outside the allowed set.
- Do not add stock-like hero imagery or generic SaaS illustrations.

## Implementation Quick Start

Use these tokens in `src/css/custom.css` or a website-specific token layer before
component-level styles consume them.

```css
:root {
  /* Colors */
  --color-page-canvas: #f5f5f4;
  --color-surface-white: #ffffff;
  --color-blueprint-blue: #0b64e9;
  --color-text-primary: #0c0a09;
  --color-text-secondary: #1c1917;
  --color-text-muted: #a6a09b;
  --color-text-subtle: #57534d;
  --color-subtle-gray: #ececea;
  --color-border-light: #f0efef;
  --color-disabled-gray: #d4d2d1;
  --color-status-red: #f24149;
  --color-status-orange: #f97006;
  --color-status-yellow: #f9b703;
  --color-status-violet: #6b4aff;

  /* Font families */
  --font-fh-total-display-regular:
    "FH Total Display Regular", "Playfair Display", ui-serif, Georgia, serif;
  --font-geist:
    "Geist", "Inter", ui-sans-serif, system-ui, -apple-system,
    BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-system-ui:
    system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-sans-serif:
    ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
    Roboto, sans-serif;

  /* Type scale */
  --text-caption: 10px;
  --leading-caption: 1.3;
  --tracking-caption: -0.03px;
  --text-body: 14px;
  --leading-body: 1.3;
  --tracking-body: -0.02px;
  --text-heading: 18px;
  --leading-heading: 1.3;
  --tracking-heading: -0.02px;
  --text-heading-lg: 20px;
  --leading-heading-lg: 1.2;
  --tracking-heading-lg: -0.02px;
  --text-display-sm: 24px;
  --leading-display-sm: 1.2;
  --tracking-display-sm: -0.02px;
  --text-display: 28px;
  --leading-display: 1.2;
  --tracking-display: -0.02px;
  --text-hero-headline-1: 106px;
  --leading-hero-headline-1: 0.8;
  --text-hero-headline-2: 183px;
  --leading-hero-headline-2: 0.8;

  /* Weights */
  --font-weight-regular: 400;
  --font-weight-medium: 500;

  /* Spacing */
  --spacing-unit: 4px;
  --spacing-4: 4px;
  --spacing-8: 8px;
  --spacing-12: 12px;
  --spacing-16: 16px;
  --spacing-20: 20px;
  --spacing-24: 24px;
  --spacing-32: 32px;
  --spacing-36: 36px;
  --spacing-40: 40px;
  --spacing-44: 44px;
  --spacing-80: 80px;
  --spacing-120: 120px;
  --spacing-140: 140px;

  /* Radius */
  --radius-sm: 1px;
  --radius-md: 6px;
  --radius-buttons: 8px;
  --radius-xl: 12px;
  --radius-2xl: 16px;
  --radius-2xl-2: 20px;
  --radius-3xl: 30px;
  --radius-3xl-2: 36px;
  --radius-pill: 100px;

  /* Shadows */
  --shadow-sm: rgba(0, 0, 0, 0.06) 0px 2px 4px 0px;
  --shadow-subtle: rgba(0, 0, 0, 0.1) 0px 1px 2px 0px;
  --shadow-subtle-2: rgba(0, 0, 0, 0.04) 0px 1px 2px 0px;
  --shadow-subtle-3: rgba(0, 0, 0, 0.08) 0px 2px 3px 0px;
  --shadow-xl: rgba(0, 0, 0, 0.25) 0px 14px 32px 0px;
}
```

### Docusaurus Mapping

When applying this design to the existing Docusaurus theme, map the site tokens
into Infima variables instead of scattering raw hex values through page CSS.

Recommended starting point:

```css
:root {
  --ifm-background-color: var(--color-page-canvas);
  --ifm-background-surface-color: var(--color-surface-white);
  --ifm-color-primary: var(--color-blueprint-blue);
  --ifm-link-color: var(--color-blueprint-blue);
  --ifm-heading-color: var(--color-text-secondary);
  --ifm-color-content: var(--color-text-primary);
  --ifm-color-content-secondary: var(--color-text-subtle);
  --ifm-navbar-background-color: color-mix(
    in srgb,
    var(--color-page-canvas) 88%,
    transparent
  );
  --ifm-navbar-shadow: 0 1px 0 var(--color-border-light);
  --ifm-global-radius: var(--radius-md);
  --ifm-font-family-base: var(--font-geist);
  --ifm-heading-font-family: var(--font-geist);
}
```

Use the display serif through explicit hero classes, not as the global heading
font.

## Website Delivery Checklist

Before shipping a website design change:

- Relevant docs under `docs/` have been checked.
- The change follows this site-specific `DESIGN.md`.
- Public copy is accurate against shipped app capabilities.
- Chinese and English mirrors are updated when user-visible site content changes.
- Windows download remains the primary CTA on homepage and download flows.
- Colors use Rox tokens or Docusaurus variables mapped from Rox tokens.
- Hero text fits at mobile and desktop widths.
- Buttons, nav links, and cards have visible hover and focus states.
- Screenshots or imagery show actual product value and are not decorative filler.
- No nested cards, heavy shadows, gradient hero bands, or off-brand accent CTAs
  were introduced.
