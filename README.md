# 秋割助手 QiuGe Helper

秋割助手是面向模具、制造协作和团队办公场景的 Windows 优先桌面应用。项目由 Electron 桌面壳、React 渲染端、本地 Express + Prisma 服务、Cloudflare Worker 云端控制面和 Docusaurus 官网组成。

当前仓库版本：`0.3.21`。

## 当前能力

- 工作台：默认本机工作台、远程/局域网共享工作台、工作台切换、成员准入、工作台邀请码、工作台指纹校验。
- 权限与授权：本地邀请码、离线身份、云端账号、`Free / PLUS / PRO` 档位、模块级授权、角色权限、超级管理员能力。
- 工作任务：常规任务、循环任务、任务模板、任务看板、附件、提醒、WebSocket 通知、后台维护调度。
- 业务管理：模具管理、模具开发、改模管理、项目管理、报价管理、产品管理、款式管理、客户、供应商、钢材、塑胶材料。
- 聊天与协作：会话、联系人、收藏、未读治理、桌面通知、聊天附件。
- AI 助手：AI 对话、智能翻译、图片生成/编辑、会话历史、流式输出、BYOK Provider、本地加密 Key、订阅用户短期平台 Key 租约。
- 工具：文件助手、局域网助手、FTP / FTPS / SFTP、本地与远端双栏浏览、传输队列、快捷路径、Windows 优先快速预览与首期编辑。
- 发现：图片生成提示词库、模板/案例浏览、搜索、来源与协议提示。
- 桌面体验：自定义窗口、托盘、全局快捷键、滑词翻译、自动更新、生产日志、单实例运行。
- 官网与运营后台：Docusaurus 官网、下载页、FAQ、公开文档、更新日志、隐藏 `/admin` 云端运营后台。

## 技术栈

- 桌面：Electron 30、electron-builder、electron-updater。
- 渲染端：Vite 5、React 18、TypeScript、React Router、Zustand、i18next。
- UI：HeroUI/shared `frontend/components/ui` 是新增 UI 的默认方向；Ant Design 仍作为存量兼容层存在。
- 本地后端：Express、Prisma、SQLite、WebSocket、后台定时调度。
- 云端控制面：Cloudflare Worker、D1、R2、Wrangler。
- AI：Electron 主进程 Provider runtime、OpenAI / OpenAI-compatible / Anthropic / Gemini 等 Provider adapter、短期租约控制面。
- 官网：Docusaurus 3，Cloudflare Pages 部署。

## 项目结构

```text
.
├── frontend/              # React 渲染端：页面、组件、状态、路由、i18n、样式
├── electron/              # Electron 主进程、preload、IPC handler、AI runtime、自动更新
├── local_server/          # 本地 Express API、Prisma schema/migrations、业务服务、WebSocket
├── cloud_server/          # Cloudflare Worker 云端账号/订阅/Key 租约/后台 API
├── shared/                # 跨端共享协议：授权目录、AI Provider/Tool/Skill/MCP 类型
├── config/                # 全局运行配置、路由 key、API path、云端地址
├── qiuge-helper-site/     # Docusaurus 官网、文档、下载页、隐藏运营后台
├── docs/                  # 产品、发布、云端、AI、主题、打包等工程文档
├── scripts/               # 预构建、发布、R2 上传、检查脚本、邀请码生成
├── dist/                  # Vite 渲染端构建产物
├── dist-electron/         # Electron 主进程与本地服务编译产物
└── dist_electron/         # electron-builder 安装包输出
```

## 环境要求

- Node.js 20+。
- npm。
- Windows 是主要交付目标；macOS 可用于日常开发，但正式 Windows 安装包通过 GitHub Actions 的 Windows Runner 构建。
- 云端部署和发布需要 Cloudflare 账号、R2/D1 资源、Wrangler 以及对应 secrets。

## 快速开始

```bash
npm install
npm run dev
```

`npm run dev` 会同时启动：

- Vite Electron renderer：默认 `http://localhost:5173`
- 本地 Express 服务：默认 `http://localhost:8008`

首次初始化本地数据库时会创建默认本地管理员：

- 用户名：`admin`
- 密码：`admin123456`

本地服务端口来自 `BACKEND_PORT`，默认 `8008`。开发数据库默认使用 `local_server/prisma/qiuge_helper.db`；不要把运行期数据库当作发布模板手工编辑。

## 常用命令

### 开发

```bash
npm run dev              # 本地服务 + Electron renderer
npm run react:dev        # 仅 Web/Vite renderer，端口 5173
npm run electron:dev     # Electron Vite 开发模式
npm run electron:watch   # 监听 Electron 构建
npm run electron:start   # 构建后启动本地服务和 Electron
```

### 本地后端

```bash
npm run server:dev
npm run server:build
npm run server:start

# 等价别名
npm run local_server:dev
npm run local_server:build
npm run local_server:start
```

注意：`npm run server:clean` 使用 Windows PowerShell 清理脚本，当前脚本目标端口是 `3000`，而本地后端默认端口是 `8008`，使用前必须先确认端口。

### 数据库

```bash
npm run db:generate
npm run db:migrate -- --name <migration-name>
npm run db:check-drift
npm run db:studio
```

禁止使用 `prisma db push`。所有 schema 变更都必须通过 migration 文件记录。Cloudflare D1 变更放在 `cloud_server/migrations/`，通过 cloud_server 子项目命令执行。

### 质量检查

```bash
npm run ts:check
npm run lint
npm run i18n:check
npm run ui:text-check
npm run ui:theme-check
npm run ui:check
```

当前仓库尚未配置统一 `npm test`。UI 改动需要记录手动验收，并按需附截图或录屏。

### 桌面构建

```bash
npm run build
npm run electron:build
npm run electron:build:win
npm run electron:build:mac
```

`npm run electron:build:win` 会构建 Windows x64 NSIS 安装包，输出到 `dist_electron/`。正式 Windows 发布优先使用 `.github/workflows/windows-installer.yml`。

### Cloud Worker

```bash
npm run cloud_server:typecheck
npm run cloud_server:test
npm run cloud_server:build
npm run cloud_server:dev
npm run cloud_server:deploy

npm --prefix cloud_server run db:migrate:local
npm --prefix cloud_server run db:migrate:remote
```

`cloud_server/` 是平台账号、订阅、工作台 membership、设备绑定、Provider Key 池、短期 Key 租约、额度和后台管理的云端控制面。生产 API 默认是 `https://qiugeapi.zhangqiu.pro`。

### 官网

```bash
npm run site:dev
npm run site:build
npm run site:serve
```

官网子项目位于 `qiuge-helper-site/`，本地默认端口 `3008`。生产站点部署到 Cloudflare Pages：`https://qiugeapp.zhangqiu.pro`。Windows 安装包下载通过 R2 域名 `https://download.qiugeapp.zhangqiu.pro/`。

## 发布流程

版本号以根目录 `package.json` 为唯一来源。发布入口：

```bash
npm run release:patch
npm run release:minor
npm run release:major
npm run release:prepare -- <version>
npm run release:publish
npm run release:r2:upload
npm run release:r2:upload -- --dry-run
```

推荐发布路径：

1. 从干净工作区开始。
2. 发布准备在 `main` 执行，并确保本地 `main` 与 `origin/main` 对齐。
3. 运行对应 release 脚本。
4. 更新 `docs/app-changes/<version>.md`，使用中文记录用户可见变更。
5. 更新 `docs/releases/<version>.md`，记录内部发布细节和验证结果。
6. 运行 `npm run ts:check`、`npm run lint` 等验证。
7. 提交 release 文件。
8. 执行 `npm run release:publish` 推送 tag 并创建 GitHub Release。
9. 由 `Windows Installer` GitHub Actions 工作流构建 Windows NSIS 安装包、上传 R2、附加 GitHub Release Assets。
10. 验证官网、下载页、R2 更新元数据和应用内更新。

详见 [docs/release-process.md](./docs/release-process.md)。

## 运行与数据边界

- 本地业务 API 使用 `/api/v1/*`，运行在内置或远程 `local_server`。
- 云端账号、订阅、额度、Provider Key 租约和运营后台走 `cloud_server` 的 `/api/cloud/*`。
- 云端登录后，本地后端会创建或更新本地用户镜像和 workspace membership cache；业务请求仍使用本地 JWT。
- 在线账号授权由云端账号类型和单账号模块覆盖决定；本地/离线账号授权由邀请码和本地模块状态决定。
- 前端菜单和路由只消费后端下发的 `allowed_route_keys`，不能在前端绕过模块授权。
- AI Provider Key 必须在 Electron 主进程处理。renderer 不得持有或发送明文 Key。
- 生产数据库和上传文件使用 Electron `userData` 路径；升级安装包不得覆盖用户数据。

## 设计与前端约束

- UI 或交互变更前先读 [DESIGN.md](./DESIGN.md) 和 [docs/theme-system.md](./docs/theme-system.md)。
- 新 UI 默认使用 HeroUI/shared `frontend/components/ui`；正在编辑的 Ant Design 区域应在同一改动中尽量向 HeroUI/shared primitives 收敛。
- 新增用户可见文案必须同步补齐 `zh-CN` / `en-US` locale。
- 页面颜色必须使用语义 token，不允许新增页面级硬编码明暗色分支。
- 新增页面需先归类为 `management` 或 `overview`。

## 文档索引

- [AGENTS.md](./AGENTS.md)：Agent 协作、分支、文档、测试、发布和代码规范。
- [docs/prd/README.md](./docs/prd/README.md)：PRD 索引、已实现功能、边界规则和验收清单。
- [docs/cloud-server.md](./docs/cloud-server.md)：Cloud Worker、D1/R2、云端账号、后台和额度。
- [docs/ai-architecture.md](./docs/ai-architecture.md)：AI 分层和执行入口。
- [docs/ai-execution-modes.md](./docs/ai-execution-modes.md)：BYOK、本地执行、短期租约和 managed-cloud 预留。
- [docs/ai-provider-policy.md](./docs/ai-provider-policy.md)：Provider Key、调用链路和图片生成策略。
- [docs/electron-prisma-build-guide.md](./docs/electron-prisma-build-guide.md)：Electron + Prisma + SQLite 打包和生产数据边界。
- [docs/marketing-site.md](./docs/marketing-site.md)：官网、下载页、Cloudflare Pages 和后台边界。
- [docs/release-process.md](./docs/release-process.md)：版本、GitHub Release、Windows Actions、R2 上传。

## 分支与提交

- 普通代码编写不能在 `main` 上进行；如果当前在 `main`，先自动切到 `feature/dev`，不存在则从当前 `main` 创建。
- 发布流程明确要求 `main` 时例外，但不要把普通功能实现混入 `main`。
- 提交信息使用 `<type>: <subject>`，subject 小写且不加句号。
- 常用 type：`feat`、`fix`、`docs`、`style`、`refactor`、`perf`、`test`、`build`、`ci`、`chore`、`revert`、`workflow`、`types`、`release`。

示例：

```bash
feat: add workspace invitation management
fix: preserve board order after route reload
docs: refresh project readme
```

## 重要注意事项

- Windows 是主要验收目标。文件系统、预览、安装包、自动更新、快捷键、托盘和原生依赖都必须优先验证 Windows 行为。
- 新依赖进入 Electron 主进程或文件预览链路前，必须确认 Windows 打包和运行期资源清单。
- 生产云端 smoke test 只能复用固定账号 `codex-smoke@qiuge.local`，密码必须来自安全环境变量或用户，不得写入仓库、日志、文档或回复。
- 邀请码码值由 `npm run invitation:generate` 追加生成到 `local_server/src/config/generatedInvitationCodes.ts`，不要手工编辑生成文件。
- 每次代码变更后都要检查 `docs/` 是否需要同步更新；行为、流程、构建、发布、数据结构或用户可见功能变化必须同步文档。
