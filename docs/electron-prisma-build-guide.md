# Electron + Prisma + SQLite 打包问题排查与解决方案

## 问题描述

在将 Mold ERP 系统打包为 Electron 应用时，后端服务器（Node.js/Express）无法启动，并在日志中报错：

```
Error: Cannot find module '.prisma/client/default'
```

这表明打包后的环境无法正确解析 Prisma Client 生成的代码和二进制文件。

## 原因分析

1. **模块解析冲突**：项目根目录为 ESM (`"type": "module"`)，但打包后的 Electron 主进程和后端服务倾向于使用 CommonJS。
2. **ASAR 限制**：Electron 默认将应用打包为 ASAR 归档文件。Prisma Client 包含动态生成的代码和原生二进制文件 (`query-engine`)。
   - 原生二进制文件无法直接从 ASAR 中执行。
   - `.prisma` 等点号开头的目录在 ASAR 打包/解压规则中容易被忽略或处理不当，导致模块路径断裂。

## 最终解决方案

核心思路是**将 Prisma Client 相关文件作为外部资源 (`extraResources`) 提取出 ASAR**，保持其在文件系统中的完整结构，避免 ASAR 带来的解析问题。

### 1. 修改 `package.json`

在 `build` 配置中，添加 `extraResources` 字段，将 `node_modules` 中的 Prisma 相关目录显式复制到打包后的 `resources` 目录下。

```json
{
  "build": {
    // ... 其他配置
    "asar": true,
    "extraResources": [
      {
        "from": "node_modules/.prisma",
        "to": "node_modules/.prisma"
      },
      {
        "from": "node_modules/@prisma/client",
        "to": "node_modules/@prisma/client"
      }
    ],
    "files": [
      // ...
      "dist-electron/**/*.js",
      "dist-electron/**/*.cjs",
      "dist-electron/**/*.json"
      // 确保不重复打包到 ASAR 中，虽然 extraResources 会处理，但显式排除更安全（可选）
      // "!dist-electron/.prisma/**/*"
    ],
    "asarUnpack": ["**/*.node", "**/*.dll"]
  }
}
```

### 2. 确保打包前准备脚本 (`scripts/prebuild.js`) 正确

虽然最终方案主要依赖 `extraResources`，但 `prebuild.js` 仍需确保基本的 Prisma Client 已经生成。

- 确保在打包前运行了 `prisma generate`。
- 之前尝试的将 `.prisma` 复制到 `dist-electron` 的步骤可以移除，因为我们现在直接引用 `node_modules` 中的源文件。
- `prebuild.js` 会删除 `dist-electron/prisma/qiuge_helper.db`，并基于 `local_server/prisma/migrations/` 重新执行 `prisma migrate deploy` 生成一个全新的空数据库模板。
- `local_server/prisma/qiuge_helper.db` 是开发运行期本地 SQLite 文件，必须保持 Git 忽略；发布使用的内置空数据库模板只应在 `dist-electron/prisma/` 中由构建脚本生成。
- 本地后端启动时会在开发和生产环境都先检查并应用 `local_server/prisma/migrations/` 中未执行的 migration，再初始化默认数据；避免开发库或用户旧库停留在旧 schema 时，Prisma Client 先查询新字段导致启动失败。
- `npm run server:dev` 现在会先自动执行 `npm run db:generate`，避免 schema 已更新但本地 Prisma Client 仍停留在旧版本时，把 AI 工作流、Agent Run、业务记忆等接口直接打成 500。
- Prisma 初始化阶段也会显式校验关键 delegate；如果当前生成产物落后于 schema，会在服务启动时直接给出“先运行 `npm run db:generate`”的明确错误，而不是等到运行期才出现接口 500。
- 当前仓库已在首个公开版本前将迁移历史重置为单一初始基线迁移，安装包内置数据库因此不会携带旧的历史迁移链或测试数据。

### 3. 服务器代码调整 (已完成)

确保后端代码能适配 CommonJS 环境（即使项目是 ESM）。我们在 `dist-electron` 下生成了特定的 `package.json` (`{"type": "commonjs"}`) 来强制 Node.js 以 CommonJS 模式加载服务器代码。

另外，Prisma Client 在 Electron 打包后的生产进程中必须保持**进程级单例**。如果在生产环境按属性访问反复创建新的 Prisma Client，会导致交互式事务跨实例失效，出现 `Transaction not found` 之类的错误。当前实现已改为无论开发还是生产环境都复用同一个 Prisma Client 实例。

### 4. 数据库文件权限修复 (已完成)

- 打包版首次启动会把内置 `qiuge_helper.db` 复制到 `app.getPath("userData")`。
- 备份恢复、旧版本遗留文件、或某些系统复制行为可能让目标 SQLite 文件带上只读权限，导致 Prisma 在运行期报 `attempt to write a readonly database`。
- 当前实现已在两个入口补齐权限修复：
  - Electron 主进程初始化数据库时，会确保数据库目录存在，并主动修复数据库文件与目录的可写权限。
  - 服务端初始化 Prisma 前，会再次检查 `DATABASE_URL` 指向的 SQLite 文件，必要时修复权限并校验可写性。
- 这样即使用户数据目录里已经存在旧数据库，应用启动后也会优先尝试自修复，而不是等到任务编辑或看板保存时才在运行期失败。
- 云端账号登录/注册依赖的 `users` 云端身份字段和 `workspace_membership_cache` 缓存表会在迁移完成后做额外结构校验；如果旧生产库已经有缓存表但缺少后续字段，后端会重建该缓存表并保留可用记录，避免登录/注册后在本地绑定阶段失败。

### 5. 禁止按文件大小自动重建用户数据库 (已完成)

- 之前的启动逻辑曾尝试根据 `qiuge_helper.db` 的文件大小判断数据库是否“无效”，并在文件过小时自动用安装包内置模板覆盖。
- 这个策略对 SQLite 不安全。即使主 `.db` 文件较小，事务日志文件（如 `-wal` / `-shm`）里也可能仍有有效数据。
- 当前实现已改为：
  - 仅在目标数据库**不存在**时复制内置模板。
  - 只要用户数据库文件已经存在，就不再因为大小、读取异常或怀疑损坏而自动覆盖。
  - 如果现有数据库文件校验异常，应用会停止启动并保留原文件，避免静默重置用户数据。

### 6. 上传文件默认存储目录迁移到 `userData` (已完成)

- 生产环境下，业务上传文件与聊天附件的默认根目录已统一迁移到 `app.getPath("userData")/data/uploads`，不再写入安装目录下的 `resources/data/uploads`。
- 原因是安装目录会在升级、重装或卸载时被整体替换；如果仍把业务文件保存在 `resources` 下，升级后即使数据库记录还在，文件本体也可能丢失。
- 当前实现包含两层保护：
  - 新写入文件默认直接落到 `userData` 持久化目录。
  - 应用启动时会自动扫描旧版本残留的 `resources/data/uploads`，并把其中的文件迁移到新的默认目录。
- 因此后续如果继续沿用“默认存储根目录”，升级过程也不应再丢失上传文件。

## 验证结果

通过上述配置，打包后的应用结构中，`resources` 目录下会出现 `node_modules/.prisma` 和 `node_modules/@prisma/client`。Electron 运行时的 Node.js 进程能够成功解析这些外部模块，从而正常启动后端服务器。

本地后端目录已从 `server/` 迁移为 `local_server/`。安装包路径必须保持以下约定：

- 服务器入口：`resources/app.asar/dist-electron/server.cjs`
- 编译后的本地后端：`resources/app.asar/dist-electron/server/local_server/src/server.js`
- 内置空数据库模板：`resources/app.asar/dist-electron/prisma/qiuge_helper.db`
- Prisma schema/migrations：`resources/app.asar/local_server/prisma/`
- 运行期用户数据库：`app.getPath("userData")/qiuge_helper.db`

## 常用命令

- **生成 Prisma Client**: `npm run db:generate`
- **打包应用**: `npm run electron:build`

## 生产日志定位

- 打包版日志统一写入 Electron 系统日志目录 `app.getPath("logs")`，Windows 下通常位于当前用户的应用日志目录，不依赖安装目录或 `resources/app.asar` 附近的可写权限。
- 主要日志文件：
  - `main.log`：Electron 主进程、窗口恢复、自动更新、本地后端进程启动/退出、主进程未捕获异常。
  - `backend.log`：本地 Express 后端、数据库迁移、Prisma 初始化、调度器、WebSocket 和服务端运行错误。
  - `renderer.log`：渲染进程运行时错误、React ErrorBoundary、未处理 Promise、生产环境 `console.warn/error` 和主动接入的关键链路日志。
- 每类日志默认按 5MB 轮转并保留最近 5 个历史文件。排查生产问题时优先收集同一时间段内的 `main.log`、`backend.log` 和 `renderer.log`，用于串联 Electron 主进程、后端服务和前端页面链路。

## electron-builder 版本约束

- 当前仓库的 Electron 打包链最低要求为 `electron-builder 26.0.13` 与 `app-builder-lib 26.0.13`。
- `26.0.12` 在部分 Windows 项目结构下存在已知缺陷：如果 `node_modules` 位于仓库根目录，而实际待打包内容位于 `dist` / `dist-electron`，依赖收集阶段可能直接抛出 `dependency path is undefined`，即使前面的 `vite build` 已经完成。
- 因此遇到这类错误时，优先检查：
  - `package-lock.json` 是否已经锁定到 `26.0.13` 或更高版本
  - 本地 `node_modules/electron-builder/package.json` 与 `node_modules/app-builder-lib/package.json` 是否和锁文件一致
  - 如果版本已更新但本地仍报旧错误，先执行一次 `npm install` 以刷新依赖树，再重新运行 `npm run electron:build:win`

## Windows 原生依赖 Rebuild 约束

- Windows 打包会在 `electron-builder` 阶段执行 `@electron/rebuild`，用于让原生依赖匹配当前 Electron ABI。
- `bcrypt` 与 `uiohook-napi` 都随包提供了 Windows x64 预编译 Node-API 二进制，但它们的文件名是包名形式（如 `uiohook-napi.node`），而 `@electron/rebuild` 的 prebuildify 检测只识别 `node.napi.node` / `electron.napi.node` 等命名。
- 如果不提前补齐别名，`@electron/rebuild` 可能误以为没有可用预编译文件，从而尝试从源码编译 `uiohook-napi`。在 Windows 环境里这会依赖本机 MSBuild 状态，常见失败点包括 `MSBUILD : error MSB1025` 或 `System.MissingMethodException`。
- 当前 `scripts/prebuild.js` 已在打包前为 `bcrypt` 与 `uiohook-napi` 的 `prebuilds/<platform>-<arch>/` 目录补齐 `node.napi*.node` 别名。
- `ssh2` 的 `cpu-features` 是可选 native 加速依赖，运行时加载失败会自动降级；该包没有 Windows 预编译文件，macOS 交叉打 Windows 包时不能让 `electron-builder` 尝试从源码重建它。因此 `electron:build:win` 使用 `--config.npmRebuild=false`，并在安装包文件清单里排除 `node_modules/cpu-features/**/*`。
- 遇到 `uiohook-napi` rebuild 报错时，先确认本地已运行最新 `npm run prebuild` 或直接重新执行 `npm run electron:build:win`。如果 Windows 本机仍然进入源码编译路径，再检查 Visual Studio 2022 的“Desktop development with C++”工作负载、MSBuild、Windows SDK、Python 3、以及 `where msbuild` / `where python` 指向是否符合预期。

## 文件助手协议依赖打包约束

- 文件助手的 SFTP 能力依赖 `ssh2` 与 `ssh2-sftp-client`；其中 `ssh2` 会在运行时按需加载可选原生绑定 `sshcrypto.node`，`ssh2-sftp-client` 则是主进程访问 SFTP 的直接入口。
- 开发模式下，Electron 主进程构建必须将 `ssh2` 与 `ssh2-sftp-client` 标记为外部依赖；否则 Vite / Rollup 可能直接解析原生绑定或在 Windows 环境下报 `Rollup failed to resolve import "ssh2-sftp-client"`，进一步表现为新加的 IPC handler 看起来“未注册”或构建直接中断。
- 开发模式下，主窗口标题栏会显示 DevTools 调试开关；该入口只在 Electron renderer 的 `import.meta.env.DEV` 下渲染，主进程 IPC 也必须继续通过 `VITE_DEV_SERVER_URL` 拦截，避免生产包打开浏览器调试工具。
- 当前仓库已经在 `vite.config.ts` 中将这两个依赖外置，并在 `package.json` 的 `build.files` 中显式保留：
  - `node_modules/ssh2/**/*`
  - `node_modules/ssh2-sftp-client/**/*`
  - `node_modules/asn1/**/*`
  - `node_modules/bcrypt-pbkdf/**/*`
- 如果后续再新增依赖可选原生绑定的 Electron 主进程库，必须先确认：
  - 开发构建是否需要 external
  - 打包文件列表是否已把运行时依赖完整带入安装包
- 文件助手的 FTP / FTPS 能力依赖 `basic-ftp`。该包在部分 Windows + TypeScript `moduleResolution: "bundler"` 环境下可能出现类型入口解析不稳定，导致 `Cannot find module "basic-ftp"` 或 FTP 适配器返回类型被错误推断。
- 当前仓库已在 [frontend/types/basic-ftp.d.ts](/Users/feature/code/qiuge-helper/frontend/types/basic-ftp.d.ts) 提供最小声明兜底，并在 [electron/handlers/fileAssistantHandler/index.ts](/Users/feature/code/qiuge-helper/electron/handlers/fileAssistantHandler/index.ts) 中对 FTP 列表和进度回调使用显式类型标注；后续若升级 `basic-ftp` 或调整 TS 模块解析配置，不要直接移除这层兼容，除非已在 Windows 构建链路验证通过。
- 生产构建阶段，Electron main 的 Rollup 配置还必须将 `basic-ftp` 标记为 external；否则部分 Windows 环境会在 `vite build` 阶段直接报 `Rollup failed to resolve import "basic-ftp"`。
- 对应地，安装包文件清单也必须显式保留 `node_modules/basic-ftp/**/*`，避免构建期 external 之后在运行期又找不到模块。
- 文件助手的 SMB 能力不引入新的 npm/native 依赖。Windows 通过系统 UNC 路径、`net view` 共享枚举和可选 `net use` 凭据访问共享，默认优先使用当前 Windows 登录凭据；macOS/Linux 通过用户已挂载的共享目录访问。后续如果改为第三方 SMB 客户端库，必须先验证 Windows 打包、凭据处理和 native 依赖清单，再把新依赖加入 Electron main external 与 `build.files`。

## 快速预览前端依赖约束

- 工具页的 Windows-first 快速预览当前依赖 `pdfjs-dist`、`docx-preview` 与 `react-syntax-highlighter`。
- 文件工作台新增依赖 `@monaco-editor/react`、`monaco-editor`、`markdown-it`、`react-filerobot-image-editor`、`react-konva`、`video.js` 与 `wavesurfer.js`。这些依赖必须保持在工作台组件中按需加载，不能回到 Tools 页顶层静态引入，否则会重新放大 renderer 启动包和 Windows 长时间运行内存压力。
- Monaco 必须使用本地打包的 worker 资源，不能依赖默认远程加载器；`local-media` 协议 URL 必须使用 `local-media://file/<encoded-path>` 形态，避免 Windows 盘符被解析为非法 host 导致 PDF、DOCX、图片和媒体文件在 packaged 环境中无法读取。
- 音视频基础修整通过运行时 `ffmpeg` 命令执行。若要在 Windows 安装包中内置 FFmpeg，必须先锁定许可证可接受的构建，并把可执行文件作为 sidecar 资源纳入打包清单；在未内置前，媒体导出只应在检测到系统可用 FFmpeg 时启用。
- 这些重型预览依赖必须继续保持按需加载，不允许再通过静态顶层 import 把它们直接拉进主 renderer 启动包；否则在 Windows 生产环境中容易放大长期运行下的 renderer 内存压力，最终表现为黑屏或 renderer 丢失。
- `pdfjs-dist` 的 worker 通过 renderer 侧 `?url` 方式引入，要求 Vite 在构建时继续产出对应静态资源；如果后续调整资源路径、`base`、或 Electron 自定义协议映射，必须重新验证 PDF 预览在打包版可正常翻页、缩放和选中文本。
- `docx-preview` 仅在 renderer 中消费本地缓存文件 URL，不依赖主进程额外解包资源；但若后续引入新的 Office 预览库，需要优先确认 Windows 打包体积、启动速度和授权兼容性。
- `docx-preview` 不应再启用 `useBase64URL: true` 作为默认路径。该选项会把图片、字体等资源直接展开到 DOM/CSS 中，明显放大 Word 预览的内存占用；当前实现已回退为对象 URL，并在关闭预览时主动回收。
- 快速预览的重型格式不得再走“主进程读完整文件后转 base64 回传”的旧链路。PDF、Word、音视频和远端临时缓存文件都应优先走本地文件 URL 或 Electron 自定义协议，避免大文件在 Windows 上造成明显卡顿。
- 远端预览缓存当前按 `siteId + remotePath + size/mtime` 复用，并在主进程内做上限淘汰；如果后续修改缓存目录或清理策略，必须验证切换预览、重复打开同一远端文件、以及 Windows 重启后的残留缓存不会导致预览错乱。

## 当前迁移基线约束

- 当前 `local_server/prisma/migrations/` 目录以单一初始基线迁移为起点，用于首个公开版本前的数据库初始化。
- 后续 schema 变更必须继续使用 `npm run db:migrate -- --name <migration-name>` 追加新迁移，不能在已有真实用户后再次重写迁移历史。
- 如果只是希望安装包从零开始，不需要手工清空表；打包流程本身会重新生成空数据库模板。
