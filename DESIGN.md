# Design Guidelines

This document is the source of truth for visual design, interaction, and motion rules in this repository.
Read it before building or redesigning any user-facing screen.

## North Star

- Build with a macOS-inspired product feel: calm, polished, tactile, spatial, and intentionally understated.
- Treat the interface like a stage that frames the work, not like a chrome-heavy control panel.
- Prefer quiet confidence over ornament. Every pixel should support clarity, status, or action.
- Use strong visual narrative when it helps comprehension: hero sections, summary cards, status panels, diagrams, and staged reveals.
- Avoid generic SaaS-dashboard visuals, noisy gradients, dense gray tables, and decorative clutter.

## Content Rules

- Keep UI copy minimal. Remove prompts, helper text, and headings unless they are truly required.
- Prefer structure, spacing, grouping, and hierarchy over explanatory paragraphs.
- Production-facing screens should default to terse copy. Never surface implementation details, migration explanations, or developer hints unless the user explicitly needs them.
- Prefer labels, chips, and compact section titles over descriptive subtitles.
- When guidance is necessary, prefer icons first and add short text only if the icon alone would be ambiguous.
- Settings, dialogs, and management panels should feel operational rather than tutorial.

## Visual Language

- Use a restrained color palette built from neutral surfaces plus one clear accent color per screen.
- In Apple-inspired areas, prefer binary contrast: near-black on dark surfaces and soft light gray on light surfaces.
- Keep accent blue reserved for interactive states, links, and primary actions.
- Use rounded geometry, soft borders, layered elevation, and spacious padding instead of dense boxed layouts.
- Use translucency and blur only when they add depth or separation. Do not overuse glass effects.
- Favor clear contrast and clean color relationships over highly saturated palettes.
- Let typography and spacing do most of the hierarchy work before adding decoration.
- Preserve functional behavior when redesigning existing screens, but modernize structure, spacing, color, and component choices so the result feels intentionally designed.
- Use Apple-like chrome where it helps: subtle translucency in top bars, soft separators, pill-shaped primary actions, and minimal ornamental borders.
- Keep dark sections cinematic and light sections airy when a screen benefits from narrative pacing, but keep data-heavy management views grounded and readable.
- Treat empty states, onboarding, and splash moments as the best place for stronger visual storytelling.
- Theme behavior must follow `docs/theme-system.md`. Do not hardcode theme colors in page code, and do not create page-local dark/light logic outside the root theme system.

## Typography

- Prefer the macOS system stack when available, with `SF Pro Display` for larger display text and `SF Pro Text` for body text.
- Use tight but readable line heights for headings, and slightly looser body rhythm for scanning and comfort.
- Keep letter-spacing subtle and negative where it improves visual density, but do not squeeze body text into illegibility.
- Use typography weight sparingly. Most text should live in regular or semibold weights.
- Let size, weight, and spacing define hierarchy before adding extra styling.

## Component Strategy

- Use Ant Design as a baseline, but do not let it constrain the final visual language when a better modern primitive or component library fits the screen.
- Feel free to combine or replace Ant Design pieces with modern UI primitives when they improve the result, including Radix UI, shadcn/ui-style composition, Headless UI, Ark UI, Lucide, Embla, cmdk, Recharts, or similar libraries.
- Keep the component tree simple and composable. Prefer reusable primitives over one-off visual hacks.
- Choose modern primitives when they improve the composition, even if Ant Design can technically do the job.

## Motion & Interaction

- Add motion to clarify state changes, transitions, and affordances, not for decoration.
- Use motion for hover, press, drawer open/close, modal transitions, list insert/remove, and page-to-page changes.
- Prefer Motion (`motion.dev`) as the default animation library for React UI transitions and layout motion.
- Use AutoAnimate when you want low-friction list and content reflow animations with minimal setup.
- Use React Spring when you need spring physics or highly interactive, physically grounded motion.
- Use CSS transitions only for simple color, opacity, or shadow feedback.
- Keep animations smooth and restrained. Avoid gimmicky effects, excessive bounce, or long delays.
- Respect reduced-motion preferences and remove non-essential motion when accessibility settings request it.

## Layout & Hierarchy

- Start with hierarchy, not component choice: define the primary surface, supporting surface, and action surface first.
- Use icons, chips, and compact labels before verbose text in toolbars, lists, drawers, and dialogs.
- Keep spacing generous enough for calm reading and fast scanning.
- Make transitions between major screens feel continuous and spatially coherent.
- When a screen has a lot of structure, use cards, sections, tabs, drawers, and overlays to separate intent instead of adding more text.

## UI Delivery Checklist

- Start by defining the main surface, secondary surface, and action surface.
- Remove every sentence, subtitle, or helper line that is not required for the task.
- Keep the accent palette focused and intentional.
- Prefer rounded corners, soft borders, and layered surfaces over sharp, boxed layouts.
- Choose modern primitives when they improve the result, even if the baseline library can technically do the job.
- Use icons and compact labels before verbose text.
- Add motion only when it clarifies state, transition, or affordance.
- Check both light and dark surfaces for contrast, depth, and consistency before shipping.

## Reference

- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines)
- [Designing for macOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos)
- [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- [Motion](https://motion.dev/docs/react)
- [AutoAnimate](https://auto-animate.formkit.com/)
- [React Spring](https://www.react-spring.dev/docs)
