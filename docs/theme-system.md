# 主题系统规范

本文件是项目主题治理的唯一规范来源。任何 AI 或人工修改 UI 时，都必须先遵循这里的约束，再进入页面实现。

## 1. 单一主题入口

- 主题状态唯一来源是 `useSettingsStore.isDarkMode`
- 根节点必须同步输出：
  - `html[data-theme="light"]`
  - `html[data-theme="dark"]`
  - `html.light`
  - `html.dark`
- 禁止页面自行根据系统 `prefers-color-scheme` 决定主题
- 禁止组件私自维护第二套主题状态

## 2. 语义 Token 规则

新增或修改 UI 时，颜色必须优先使用语义 token，而不是硬编码值。

基础 token：

- `--app-bg`
- `--surface-1`
- `--surface-2`
- `--surface-3`
- `--surface-overlay`
- `--border-default`
- `--border-strong`
- `--text-primary`
- `--text-secondary`
- `--text-muted`
- `--accent`
- `--accent-hover`
- `--danger`
- `--success`
- `--focus-ring`
- `--scrollbar-thumb`
- `--radius-xs`
- `--radius-sm`
- `--radius-md`
- `--radius-lg`
- `--radius-xl`
- `--radius-pill`

允许扩展语义 token，但不允许新增“页面专用色”绕过这套体系。

形态约束：

- 圆角不是默认视觉主角。页面结构默认使用 `--radius-sm` 到 `--radius-lg`
- `--radius-xl` 及以上只用于高强调或临时浮层，例如欢迎态、对话框、引导层、气泡类组件
- 列表、表格外壳、工具栏、常规内容面板不得默认做成“大圆角卡片墙”
- `--radius-pill` 只用于胶囊标签、状态 chip、少量紧凑按钮，不作为大面积容器默认值
- 图标默认优先使用“无背景、无边框”的纯符号形态；只有承担高强调主操作、状态语义或需要独立命中面的特殊场景，才允许再补背景或描边
- 组件默认不得使用 accent/状态色的外发光、径向光晕、bloom、彩色投影或发散背景层；普通按钮、输入框、卡片、气泡、工具栏、列表选中态和 AI 等待态默认只能使用边框、填充、中性阴影或稳定文字状态表达层级。只有明确设计指令要求时，才允许为特定状态补充流光或发散视觉效果

页面表面 contract：

- `--page-canvas-management`
- `--page-canvas-overview`
- `--page-toolbar-bg`
- `--page-panel-bg`
- `--page-panel-muted-bg`
- `--page-empty-bg`
- `--page-stat-bg`
- `--page-stat-border`
- `--page-toolbar-radius`
- `--page-panel-radius`
- `--page-empty-radius`
- `--page-stat-radius`
- `--theme-status-*`
- `--theme-priority-*`
- `--theme-deadline-*`

全局 shell 可扩展语义变量：

- `--theme-sidebar-width`
- `--theme-right-rail-width`
- `--shell-sidebar-surface`
- `--shell-center-surface`
- `--shell-right-rail-surface`
- `--shell-left-toggle-surface`
- `--shell-right-toggle-surface`
- `--shell-panel-radius`

页面必须优先通过共享页面原语消费这些语义表面，而不是在业务页里继续拼接 `#fff / rgba / linear-gradient`。

## 3. 页面家族与共享原语

新增页面前必须先声明页面家族：

- `management`
- `overview`

共享页面原语：

- `.theme-page`
- `.theme-page--management`
- `.theme-page--overview`
- `.theme-page-toolbar`
- `.theme-page-panel`
- `.theme-page-panel--muted`
- `.theme-page-empty`
- `.theme-stat-card`

推荐映射：

- 管理/列表页：搜索区、筛选区、表格外壳、空态、抽屉、详情模态统一对齐 `management`
- 概览/总览页：指标卡、图表卡、即将到期、最近任务、概览列统一对齐 `overview`
- 聊天/通知/授权等非典型页面不单独新建第三套家族；列表、弹层、详情面板继续收敛到上述 contract，只有消息气泡、在线状态等允许保留语义强调色

## 4. 组件层使用规则

- 页面和组件禁止新增 `isDarkMode ? '#xxx' : '#yyy'` 形式的整块主题分支
- 搜索命中高亮必须统一使用 `.app-search-highlight` 或 `HighlightText`，并只消费 `--highlight-bg` / `--highlight-text`，不得在页面内写独立高亮背景色
- 优先顺序：
  - 语义 CSS 变量
  - HeroUI theme token / slot class / shared wrapper
  - Ant Design token（仅限存量页面或迁移过渡）
  - 已封装的主题类
- 新设计、新页面、新增交互组件默认使用 HeroUI；Ant Design 不再作为新增视觉组件的首选来源
- 存量 Ant Design 页面允许渐进式迁移，但禁止为了图省事继续引入新的 Ant Design 视觉依赖来扩大替换面
- 当 HeroUI 组件进入项目时，必须让其消费根主题语义 token，而不是在页面内再维护一套 HeroUI 专用明暗配色分支
- HeroUI Provider 必须接在应用根入口，并复用 `useSettingsStore.isDarkMode`、当前语言和 React Router 导航；禁止业务页面自行创建第二个 Provider
- 新页面优先从 `frontend/components/ui` 导入 HeroUI 共享封装；只有共享封装覆盖不了的组件，才允许直接从 `@heroui/react` 引入，并应回补到共享层
- Tailwind `dark:` 只能消费根节点 `.dark`，不能假设系统深色模式就是应用深色模式
- 右键菜单、弹窗、抽屉、表格、空态、滚动条、悬浮层都必须同时验证浅色和深色表面色
- 新增页面文案必须先进入 locale 资源树，组件里只能消费 `t(...)` 或共享翻译 helper
- 同一水平工具组中的输入框、按钮、切换器容器必须声明统一的 `height`，不能只写各自的 `min-height` 后接受视觉误差
- 当开关、按钮、输入框需要并排呈现时，应优先通过共享壳层或共享类统一外框高度、圆角和垂直居中，而不是接受控件默认样式差异
- 所有可编辑输入框在默认、悬浮、聚焦、错误、禁用、浅色和深色状态下都必须保留明确可见的语义边框。禁止发布只有文字没有边界的设置表单输入框；使用 HeroUI 或自定义壳层时，必须显式设置输入框外壳 `border`，并清理原生 `input/textarea` 的默认边框和 outline，避免出现粗黑原生边框或边框消失。
- 设置页、管理页、详情页中的次级说明文案必须克制；标题、状态 tag、字段标签已经足够表达语义时，不再补一行解释性摘要

## 5. 禁止事项

- 禁止在新代码里写死 `#fff`、`#111827`、`#f5f5f5`、`bg-white/80` 这类主题相关颜色
- 禁止保留 Vite 默认 `prefers-color-scheme` 背景逻辑
- 禁止只改页面主体而遗漏浮层、输入框、分页、上下文菜单等次级表面
- 禁止新增页面本地 dark/light 颜色分叉
- 禁止在新页面里保留未国际化的中文或英文硬编码
- 禁止在新的设计任务中把 Ant Design 作为默认视觉方案继续铺开；如果必须复用，只能作为过渡并说明原因
- 禁止在同一行保留明显不等高、不同圆角语义或不同垂直节奏的成组控件
- 禁止默认添加 accent 色 `box-shadow`、带 accent 的 `radial-gradient` 或 glow/halo/blur 装饰层；只有明确设计指令要求，或焦点、拖拽命中、错误、启动页这类强状态语义确实需要时才允许例外

## 6. 验收要求

每次主题相关改动至少检查：

- 设置页浅色/深色切换后无串色
- 产品管理页浅色/深色下搜索区、表格、分页、右键菜单一致
- 根节点 `data-theme` 与 `.dark` 已同步
- `npm run ts:check`
- `npm run lint`
- `npm run i18n:check`
- `npm run ui:text-check`
- `npm run ui:theme-check`
