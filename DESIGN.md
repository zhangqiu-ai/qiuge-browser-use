# Design Guidelines

This document is the source of truth for visual design, interaction, and motion rules in this repository.
Read it before building or redesigning any user-facing screen.

## North Star

- Use an OpenAI-inspired blank-canvas product feel: pure white space, black typography, thin neutral dividers, and almost no decorative UI color.
- Treat white space as the primary design material. Separation should come from spacing, type hierarchy, and precise borders before cards, shadows, or tinted panels.
- Let typography carry the visual weight. Use size, weight, line height, and layout density before introducing ornament.
- Reserve color for user-generated content, editorial imagery, semantic status, and explicit brand mappings. Core UI should remain achromatic.
- Avoid generic SaaS-dashboard visuals, noisy gradients, dense gray tables, decorative clutter, colored CTAs, and ambient glow.

## OpenAI-Style Visual Baseline

- Light theme is the primary design reference: `#ffffff` canvas, `#000000` primary text, `#666666` secondary text, `#8f8f8f` tertiary/disabled text, `#e5e7eb` dividers, and `#f1f1f1` subtle hover fill.
- Black is the only default filled button background. Do not use blue, green, orange, purple, or other accent fills for primary actions.
- Borders and dividers must use the lightest readable neutral divider. Do not darken or tint borders for emphasis.
- Cards should not rely on shadows. Use white space, image clipping, borders only when necessary, and clear typography.
- The only routine elevation is the almost-invisible button shadow: `rgba(0, 0, 0, 0.02) 0px 4px 6px 0px, rgba(0, 0, 0, 0.05) 0px 0px 2px 0px`.
- Colorful visuals belong inside content containers, such as thumbnails, generated previews, user media, or editorial imagery. UI backgrounds stay neutral.

## Design Tokens

- Color token intent:
  - `--color-void`: `#000000` for primary text, icons, and filled CTA backgrounds.
  - `--color-canvas`: `#ffffff` for page and primary surfaces.
  - `--color-fog-border`: `#e5e7eb` for dividers, outlines, input borders, and navigation rules.
  - `--color-chalk`: `#f1f1f1` for subtle hover and quiet surface fills.
  - `--color-graphite`: `#666666` for supporting body text and secondary labels.
  - `--color-ash`: `#8f8f8f` for tertiary labels and disabled states.
- Implementation must route these values through `docs/theme-system.md`, root semantic tokens, HeroUI theme tokens, or shared theme classes. Do not hardcode page-local color values.
- The app may keep semantic tokens such as `--accent`, `--danger`, `--success`, and `--focus-ring`, but they are state semantics, not general visual decoration.

## Typography

- Prefer a single sans-serif system across navigation, body, headlines, buttons, and inputs. Use the project/system stack unless a bundled product font is explicitly introduced.
- Recommended weights are 400 for body, 500 for UI labels, and 600 for headings. Avoid weights below 400 or above 600 in product UI.
- Use tight but readable heading line heights and looser body rhythm for scanning and comfort.
- Keep letter spacing at `0` in implementation unless an existing token or component contract requires otherwise. Use weight, size, and line height for OpenAI-style density.
- Suggested type roles:
  - Caption: 13px, line-height 1.64, medium for labels, regular for metadata.
  - Body/UI: 14px to 17px, regular or medium.
  - Heading: 22px, line-height 1.26, semibold.
  - Large heading: 28px, line-height 1.21, semibold.
  - Display: 48px, line-height about 1.16, semibold.

## Spacing, Radius, And Shape

- Base spacing unit is 4px. Prefer steps of 4, 8, 12, 16, 20, 24, 32, 40, 52, 64, 80, 112, and 120px.
- Page max width should usually be about 1200px, centered on the canvas.
- Major sections need at least 64px vertical separation unless the screen is a dense management workflow.
- Use two primary radius families:
  - `9999px` for pill buttons, ghost buttons, chips, compact filters, and conversational inputs.
  - `6.08px` for image clips, editorial cards, preview thumbnails, and near-flat content tiles.
- Use the 40px soft-button radius only for feature category chips or grouped mode selectors.
- Do not introduce casual 12px, 16px, or 24px radii for ordinary cards when the component belongs to the OpenAI-style baseline.

## Content Rules

- Keep UI copy minimal. Remove prompts, helper text, and headings unless they are truly required.
- Prefer structure, spacing, grouping, and hierarchy over explanatory paragraphs.
- Production-facing screens should default to terse copy. Never surface implementation details, migration explanations, or developer hints unless the user explicitly needs them.
- Prefer labels, chips, and compact section titles over descriptive subtitles.
- When guidance is necessary, prefer icons first and add short text only if the icon alone would be ambiguous.
- Settings, dialogs, and management panels should feel operational rather than tutorial.
- In settings and management detail panels, remove descriptive model/provider summaries when the title, type, and controls already communicate the state. Do not keep a second explanatory sentence just to fill space.
- Do not repeat a route title when the shell, navigation state, or active tab already identifies the page. Redundant page headers consume vertical space and should be removed, especially in desktop detail screens.

## Component Rules

- Primary navigation: 64px high, white background, neutral bottom divider only when separation is needed. Links are 14px medium, black, no background, underline on hover. Right-side CTAs use ghost and filled pill buttons.
- Filled pill CTA: black background, white text, 14px medium, `9999px` radius, about 10px vertical and 16px horizontal padding, optional inline arrow icon, and only the subtle button shadow.
- Ghost pill button: transparent background, black text, neutral border, `9999px` radius, about 10px vertical and 12px horizontal padding. Hover uses the chalk surface only.
- Soft rounded button: subtle neutral fill, black text, 14px medium, 40px radius, about 8px vertical and 16px horizontal padding. Use for feature category chips and grouped mode choices.
- Conversational input: transparent or canvas background, neutral border, black text, `9999px` radius, generous left icon offset, secondary placeholder text, and a compact submit affordance aligned inside the field.
- Editorial/news card: no card shadow, no decorative border by default, 0px outer padding, image clipped to `6.08px`, caption metadata in secondary text, headline in black semibold, and read-time metadata in secondary text.
- Image overlay badge: white pill, black primary text with secondary variable text, subtle neutral shadow only when needed for readability.
- Inline text links: black text, no background, underline on hover, 4px focus radius.
- Footer columns: white background, neutral top divider, 13px semibold headers in black, 13px regular links in secondary text, and clear column spacing.

## Imagery

- Use imagery as the only regular source of color: editorial thumbnails, generated previews, user files, content covers, or product-specific media.
- Prefer soft, deliberate, low-noise imagery. Avoid harsh, overly saturated, stock-like, or purely decorative images.
- Image containers use `6.08px` clipping and should not become oversized decorative cards.
- Icons are monochrome by default, using black or secondary gray with consistent stroke width.
- Icon-only buttons must use a real icon component or SVG, not text glyphs such as `×`, `+`, or `‹`, because font baselines rarely sit at the visual center of circular controls. The button shell must use a fixed square size with `display: grid`/`place-items: center` or an equivalent shared primitive, and the icon SVG must have explicit width/height and `display: block`. Before shipping, verify the icon appears visually centered inside its circular or square hit area.
- Its Hover (`https://www.itshover.com/icons`) is approved for animated React SVG icons when motion adds affordance or state clarity. Use it for hoverable controls, empty-state affordances, mode toggles, status moments, or polished feature entrances where a static glyph would under-communicate the interaction.
- Its Hover icons should usually be added through the shadcn registry command shown by the icon page, for example `npx shadcn@latest add https://itshover.com/r/<icon-name>.json`, then adapted to the local shared component style instead of pasted as unrelated one-off code.
- Do not use animated icons as routine decoration in dense navigation, tables, forms, or repeated list rows. Keep animation short, intentional, token-colored, and compatible with `prefers-reduced-motion`.

## Layout & Hierarchy

- Start with hierarchy, not component choice: define the primary surface, supporting surface, and action surface first.
- Use centered max-width layouts for overview and narrative screens; use flatter, denser structures for management screens.
- Desktop shell layout uses three full-height surfaces when enabled: left navigation rail, center workspace, and right auxiliary rail. Treat the center workspace as the primary surface; side rails use quieter supporting surfaces and 1px neutral dividers.
- Shell rail toggles stay positionally fixed while side surfaces move behind them. This preserves control stability and makes collapse/expand feel like the desktop shell is recomposing, not like a menu button is jumping.
- Hero-style entry screens should be minimal and centered: headline, conversational input, and optional pill chips. Do not add background treatments or decorative hero illustrations by default.
- Editorial grids can use asymmetric two-column layouts: one featured item and a smaller stacked column, separated by white space rather than container chrome.
- Use icons, chips, and compact labels before verbose text in toolbars, lists, drawers, and dialogs.
- Make transitions between major screens feel continuous and spatially coherent.
- When a screen has a lot of structure, separate intent with sections, tabs, drawers, overlays, and only the cards that genuinely need surface distinction.
- In split-pane management views, keep list panes and detail panes visually balanced: list rows stay compact, detail actions stay consolidated, and the pane header should not compete with the form below it.
- In form-heavy settings screens, prefer vertical scrolling at the page content level over stacking multiple cramped internal scroll regions.
- Profile, account, security, and settings detail pages must fit in one visible shell viewport when the content is small enough to do so. Do not introduce page scrolling for a single card/form workflow that can reasonably fit by tightening spacing, card height, or panel structure.
- "Fit in one viewport" does not mean hard-coding fixed card heights. These pages must adapt to the shell viewport: reduce spacing, card padding, avatar/media size, and form rhythm as height decreases; keep content visible instead of clipping controls or leaving unused top space.
- Tabbed settings/detail pages must use a stable page skeleton: the page title, tab list, panel start position, and available panel height must not shift when switching tabs. Different tab contents may have different internal composition, but the surrounding frame must feel unchanged.
- When two tabs are alternative views of the same settings/detail page, align their first meaningful content row/card to the same vertical start unless a deliberate product reason is documented in the design task.
- Do not rely on a component library tab implementation if its default layout causes parent width, height, scroll behavior, or anchor positions to change between tabs. Use a controlled lightweight tab shell or a shared layout wrapper instead.
- Tab controls in settings/profile/detail pages should be visually quiet: text plus icon with an underline or equivalent minimal active indicator. Do not show a rounded rectangular focus/active box around the tab label unless the design explicitly calls for segmented controls.
- Secondary commercial, entitlement, or account-detail flows should open as a modal or drawer from the owning context when they are not broad application preferences. Do not pin a subscription or purchase-detail page as a persistent Settings category unless it has independent settings responsibilities.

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
- Modal forms should use stable external labels when the field is part of a compact grid or paired with an inline action button. Do not use floating/default input labels if they collide with icons, borders, or adjacent controls.
- Form inputs must always retain a visible, token-colored boundary in normal, hover, focus, error, disabled, light, and dark states. Do not ship borderless text-only fields for editable settings forms, and do not rely on a component library default if the input wrapper can lose its border; explicitly style the wrapper border and reset the native input border/outline when needed.

## Motion & Interaction

- Add motion to clarify state changes, transitions, and affordances, not for decoration.
- Use motion for hover, press, drawer open/close, modal transitions, list insert/remove, and page-to-page changes.
- Keep animations smooth and restrained. Avoid gimmicky effects, excessive bounce, or long delays.
- Use CSS transitions only for simple color, opacity, or shadow feedback.
- Prefer Motion (`motion.dev`) for React UI transitions and layout motion when the interaction needs more than a simple CSS transition.
- Use AutoAnimate for low-friction list and content reflow animations.
- Use React Spring only when spring physics or highly interactive motion is genuinely useful.
- Respect reduced-motion preferences and remove non-essential motion when accessibility settings request it.
- AI-related components must default to stable text or compact neutral status indicators for thinking, streaming, translation, and generation states. Do not use AI as a reason to give ordinary buttons, inputs, cards, message bubbles, or panels default outer glows.
- Beam-style effects require an explicit design instruction and must be decorative only: keep effect layers non-interactive with `pointer-events: none`, preserve readable content contrast, avoid blocking text selection, context menus, hover actions, or keyboard focus, and never add or remove wrappers that change layout when the effect starts or stops.
- If an explicit design request uses `border-beam`, route theme, intensity, duration, and reduced-motion behavior through the root theme contract and surrounding semantic tokens; do not let the effect define page structure or interaction behavior.

## 页面配色规则

- 新页面必须先归类为 `management` 或 `overview`，禁止页面自行发明第三种页面基线。
- `management` 页面用于列表、表格、筛选、抽屉、模态、详情等业务管理场景；主画布、工具栏、主面板、空态面板都必须消费共享语义表面。
- `overview` 页面用于仪表盘、统计总览、任务概览、跨模块摘要等场景；允许保留更强的层级变化，但仍只能使用共享 token 和共享页面原语。
- 页面代码只能消费根主题 token、HeroUI 主题能力、存量 Ant Design token（仅迁移过渡）或共享主题类，禁止在页面内继续写死自己的背景层级、渐变层级和暗色分支。
- 允许保留的视觉特例只有三类：启动/欢迎类插画页、非业务语义的品牌映射色、聊天气泡等交互语义色；其余例外都必须进入显式 allowlist。
- 页面交付时必须同时检查主画布、工具栏、表格头、空态、抽屉、弹层、下拉层和滚动条，不能只改主体区域。

## Theme-System Rules

- Theme behavior must follow `docs/theme-system.md`. Do not hardcode theme colors in page code, and do not create page-local dark/light logic outside the root theme system.
- OpenAI-style colors are target values for the light visual baseline, not permission to bypass semantic tokens.
- Dark theme must be mapped through the root theme contract. Do not invent page-local dark equivalents or add saturated accents just to create contrast.
- New design tokens should be added at the root theme layer first, then consumed by shared primitives and page code.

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

- Confirm whether the screen is `management` or `overview`.
- Define the main surface, secondary surface, and action surface before selecting components.
- Keep the app canvas white or mapped to the semantic canvas token; do not add section background bands.
- Use black as the only default filled CTA color.
- Use neutral borders/dividers only; do not tint borders for ordinary emphasis.
- Remove every sentence, subtitle, or helper line that is not required for the task.
- Use icons and compact labels before verbose text.
- Use `9999px` pills for buttons/chips/inputs and `6.08px` clipping for image/card thumbnails where the OpenAI-style baseline applies.
- Avoid card shadows; use the subtle button shadow only for high-emphasis CTAs.
- Add motion only when it clarifies state, transition, or affordance.
- Default new surfaces and interactive components to HeroUI. If an existing area still depends on Ant Design, keep the Ant Design footprint flat or reduce it; do not make it larger.
- Check both light and dark surfaces for contrast, depth, and consistency before shipping.
- Check every horizontal control group for explicit equal heights, aligned inner content, and matching corner treatment.
- Check settings/detail headers for redundant summary sentences and remove them unless they add real state information.
- Check route/detail pages for redundant page titles and remove them when the selected navigation item or tabs already provide the same context.
- Check subscription, entitlement, and purchase details are launched from the relevant profile/account context as a modal or drawer, not as a permanent Settings category by default.
- For profile/settings/account/security pages, verify the default desktop viewport does not scroll when all content can fit on one screen.
- For the same pages, also verify a reduced-height desktop viewport: content must compress proportionally and must not clip primary actions, form rows, or tab controls.
- For tabbed detail pages, verify tab switching preserves the same title position, tab list position, panel top edge, and outer page height.
