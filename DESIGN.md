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
- In settings and management detail panels, remove descriptive model/provider summaries when the title, type, and controls already communicate the state. Do not keep a second explanatory sentence just to fill space.

## Visual Language

- Use a restrained color palette built from neutral surfaces plus one clear accent color per screen.
- In Apple-inspired areas, prefer binary contrast: near-black on dark surfaces and soft light gray on light surfaces.
- Keep accent blue reserved for interactive states, links, and primary actions.
- Do not add colored glows, radial halos, bloom layers, or accent-tinted drop shadows by default. They are opt-in effects only when explicitly requested, or for strong state semantics such as focus, drag targets, errors, startup screens, or deliberately requested promotional states.
- Use restrained rounded geometry, soft borders, layered elevation, and spacious padding instead of dense boxed layouts.
- Use translucency and blur only when they add depth or separation. Do not overuse glass effects.
- Favor clear contrast and clean color relationships over highly saturated palettes.
- Let typography and spacing do most of the hierarchy work before adding decoration.
- Preserve functional behavior when redesigning existing screens, but modernize structure, spacing, color, and component choices so the result feels intentionally designed.
- Use Apple-like chrome where it helps: subtle translucency in top bars, soft separators, compact emphasis actions, and minimal ornamental borders.
- Do not default every module to oversized rounded cards. Large radii are for transient or high-emphasis surfaces, not for every toolbar, table shell, or content block.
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

- Use HeroUI as the default component system for all new user-facing design work. New pages, new modules, and newly introduced surface primitives should start from HeroUI first.
- Treat Ant Design as a legacy compatibility layer during migration, not as the default design source. Do not expand Ant Design usage in new screens or new feature surfaces unless the task is explicitly constrained by existing legacy infrastructure.
- When touching an Ant Design-heavy screen, preserve behavior and ship safely, but avoid deepening the dependency by adding more Ant Design-specific visual patterns when a scoped HeroUI replacement or wrapper is reasonable.
- Feel free to combine HeroUI with modern UI primitives when they improve the result, including Radix UI, shadcn/ui-style composition, Headless UI, Ark UI, Lucide, Embla, cmdk, Recharts, or similar libraries.
- Keep the component tree simple and composable. Prefer reusable primitives over one-off visual hacks.
- Route all new design language decisions through HeroUI-compatible primitives, semantic tokens, and shared wrappers so the migration away from Ant Design keeps moving in one direction.
- New implementation should import shared HeroUI wrappers from `frontend/components/ui` first. Direct `@heroui/react` imports are acceptable only when introducing a component not yet covered by the shared layer.
- Controls that sit in the same horizontal group must use the same explicit height, not merely similar `min-height` values. Search fields, action buttons, segmented toggles, and switch containers in one row should read as one system.
- When two or more controls in the same row are intentionally pill-shaped, make all of them pill-shaped with the same visual height and vertical centering. Do not mix rounded-rectangle inputs with pill buttons in a single toolbar.
- Inputs and buttons that are visually paired must align by content baseline and outer box height. If a native component cannot do this by default, wrap it in a shared shell rather than accepting mismatch.

## Motion & Interaction

- Add motion to clarify state changes, transitions, and affordances, not for decoration.
- Use motion for hover, press, drawer open/close, modal transitions, list insert/remove, and page-to-page changes.
- AI-related components must default to stable text or compact neutral status indicators for thinking, streaming, translation, and generation states. Do not use AI as a reason to give ordinary buttons, inputs, cards, message bubbles, or panels default outer glows.
- Beam-style effects require an explicit design instruction and must be decorative only: keep effect layers non-interactive with `pointer-events: none`, preserve readable content contrast, avoid blocking text selection, context menus, hover actions, or keyboard focus, and never add or remove wrappers that change layout when the effect starts or stops.
- If an explicit design request uses `border-beam`, route theme, intensity, duration, and reduced-motion behavior through the root theme contract and surrounding semantic tokens; do not let the effect define page structure or interaction behavior.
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
- When a screen has a lot of structure, separate intent with sections, tabs, drawers, overlays, and only the cards that genuinely need surface distinction. Dense management screens can stay flatter and tighter.
- In split-pane management views, keep list panes and detail panes visually balanced: list rows stay compact, detail actions stay consolidated, and the pane header should not compete with the form below it.
- In form-heavy settings screens, prefer vertical scrolling at the page content level over stacking multiple cramped internal scroll regions. Internal scroll areas should be reserved for genuinely long lists or code-like content.

## 页面配色规则

- 新页面必须先归类为 `management` 或 `overview`，禁止页面自行发明第三种页面基线。
- `management` 页面用于列表、表格、筛选、抽屉、模态、详情等业务管理场景；主画布、工具栏、主面板、空态面板都必须消费共享语义表面。
- `overview` 页面用于仪表盘、统计总览、任务概览、跨模块摘要等场景；允许保留更强的层级变化，但仍只能使用共享 token 和共享页面原语。
- 页面代码只能消费根主题 token、HeroUI 主题能力、存量 Ant Design token（仅迁移过渡）或共享主题类，禁止在页面内继续写死自己的背景层级、渐变层级和暗色分支。
- 允许保留的视觉特例只有三类：启动/欢迎类插画页、非业务语义的品牌映射色、聊天气泡等交互语义色；其余例外都必须进入显式 allowlist。
- 页面交付时必须同时检查主画布、工具栏、表格头、空态、抽屉、弹层、下拉层和滚动条，不能只改主体区域。

## 中英文与文案规则

- 所有用户可见文案必须先建 `zh-CN` / `en-US` key，再进入组件实现；禁止先写死中文或英文，后续再补。
- 路由与菜单继续使用 `menu.*`；页面正文、按钮、表头、空态、提示、校验、确认框、通知文案必须进入业务 namespace 或 `common.*`。
- 共享动作、状态、空态、校验词必须优先复用：
  - `common.actions.*`
  - `common.status.*`
  - `common.empty.*`
  - `common.validation.*`
- 中文默认使用简洁业务表达，不写口语化解释；英文使用产品化 UI 文案，不做逐字硬翻。
- 同一语义只保留一套 key，不允许页面各自维护“重置 / Reset / 清空”这类并行叫法。
- 新增页面或新弹层时，中英文必须同步补齐；语言适配不是后补任务，而是页面交付的一部分。

## UI Delivery Checklist

- Start by defining the main surface, secondary surface, and action surface.
- Remove every sentence, subtitle, or helper line that is not required for the task.
- Keep the accent palette focused and intentional.
- Default components must stay flat or use neutral elevation; colored ambient glow requires an explicit state or product/design instruction.
- Use small-to-medium corners by default. Reserve large radii for dialogs, floating callouts, onboarding, and other high-emphasis surfaces.
- Default new surfaces and interactive components to HeroUI. If an existing area still depends on Ant Design, keep the Ant Design footprint flat or reduce it; do not make it larger.
- Use icons and compact labels before verbose text.
- Add motion only when it clarifies state, transition, or affordance.
- Check both light and dark surfaces for contrast, depth, and consistency before shipping.
- Check every horizontal control group for explicit equal heights, aligned inner content, and matching corner treatment.
- Check settings/detail headers for redundant summary sentences and remove them unless they add real state information.

## Reference

- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines)
- [Designing for macOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos)
- [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- [Motion](https://motion.dev/docs/react)
- [AutoAnimate](https://auto-animate.formkit.com/)
- [React Spring](https://www.react-spring.dev/docs)
