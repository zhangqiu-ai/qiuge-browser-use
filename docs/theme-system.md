# 主题系统规范

本文件是项目主题治理的唯一规范来源。任何 AI 或人工修改 UI 时，都必须先遵循这里的约束，再进入页面实现。

## 1. 单一主题入口

- 主题状态唯一来源是 `useSettingsStore.isDarkMode`
- 根节点必须同步输出：
  - `html[data-theme="light"]`
  - `html[data-theme="dark"]`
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

允许扩展语义 token，但不允许新增“页面专用色”绕过这套体系。

## 3. 组件层使用规则

- 页面和组件禁止新增 `isDarkMode ? '#xxx' : '#yyy'` 形式的整块主题分支
- 优先顺序：
  - 语义 CSS 变量
  - Ant Design token
  - 已封装的主题类
- Tailwind `dark:` 只能消费根节点 `.dark`，不能假设系统深色模式就是应用深色模式
- 右键菜单、弹窗、抽屉、表格、空态、滚动条、悬浮层都必须同时验证浅色和深色表面色

## 4. 禁止事项

- 禁止在新代码里写死 `#fff`、`#111827`、`#f5f5f5`、`bg-white/80` 这类主题相关颜色
- 禁止保留 Vite 默认 `prefers-color-scheme` 背景逻辑
- 禁止只改页面主体而遗漏浮层、输入框、分页、上下文菜单等次级表面

## 5. 验收要求

每次主题相关改动至少检查：

- 设置页浅色/深色切换后无串色
- 产品管理页浅色/深色下搜索区、表格、分页、右键菜单一致
- 根节点 `data-theme` 与 `.dark` 已同步
- `npm run ts:check`
- `npm run lint`
