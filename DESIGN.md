# Design Guidelines

This document is the source of truth for visual design, interaction, and motion rules in this repository.
Read it before building or redesigning any user-facing screen.

## Design North Star

- Aim for a polished macOS-like product feel: calm, spacious, refined, tactile, and highly intentional.
- Favor rounded geometry, soft borders, subtle shadows, layered surfaces, and balanced negative space.
- Keep interfaces quiet by default and let composition, hierarchy, and motion carry meaning.
- Prefer strong visual narrative when a screen benefits from it: hero areas, summary cards, status surfaces, illustrations, diagrams, and staged reveals.
- Avoid generic stock-dashboard aesthetics, dense gray tables, harsh gradients, and purple-on-white defaults unless the product explicitly calls for them.

## Content Rules

- Keep frontend UI copy minimal. Avoid extra prompts, helper text, and headings unless they are necessary for comprehension or task completion.
- Reduce text that competes for attention. Prefer structure, spacing, grouping, and visual hierarchy over explanatory copy.
- Production-facing desktop screens should default to terse UI copy. Do not surface implementation details, migration explanations, developer hints, or instructional paragraphs unless the user explicitly needs them to complete a risky action.
- Prefer labels, state chips, and compact section titles over descriptive subtitles. If a screen still works after removing a sentence, remove it.
- When guidance or labels are necessary, prefer clear icons first and add short text only when the icon alone would be ambiguous.
- Settings, dialogs, and management panels should feel operational rather than tutorial. Keep helper text to the minimum needed for correctness, and avoid repeating the same meaning in both title and description.

## Visual Language

- Use one clear accent color per screen unless multiple states or brand rules demand more.
- Prefer rounded corners, soft borders, layered elevation, and spacious padding over dense boxed layouts.
- Use subtle translucency and material effects only when they support depth or focus. Do not overuse glassmorphism.
- Favor clear contrast and simple color relationships over noisy palettes.
- Use typography and spacing to signal hierarchy before introducing extra visual flourishes.
- When redesigning an existing screen, preserve functional behavior but modernize structure, spacing, color, and component choices so the result feels intentionally designed.
- Theme behavior must follow `docs/theme-system.md`. Do not hardcode theme colors in page code, and do not create page-local dark/light logic outside the root theme system.

## Component Strategy

- Use Ant Design as a baseline, but do not let it constrain the final visual language when a better modern primitive or component library fits the screen.
- Feel free to combine or replace Ant Design pieces with modern UI primitives when they improve the result, including Radix UI, shadcn/ui-style composition, Headless UI, Ark UI, Lucide, Embla, cmdk, Recharts, or similar libraries.
- Keep the component tree simple and composable. Prefer reusable primitives over one-off visual hacks.
- Choose modern primitives when they improve the composition, even if Ant Design can technically do the job.

## Motion & Interaction

- Add motion to clarify state changes, transitions, and affordances, not for decoration.
- Use UI interaction motion for hover, press, drawer open/close, modal transitions, list insert/remove, and page-to-page changes.
- Prefer Motion (motion.dev, the current successor to Framer Motion) as the default animation library for React UI transitions and layout motion.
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
- [Motion for React](https://motion.dev/docs/react)
- [AutoAnimate](https://auto-animate.formkit.com/)
- [React Spring](https://www.react-spring.dev/docs)
