# Electron 应用打包指南

本文档说明如何构建和打包集成了 Node.js 后端服务器的 Electron 应用。

## Windows 发布通道

Windows 安装包发布优先使用 GitHub Actions 自动执行：`.github/workflows/windows-installer.yml` 会在推送 `v*` 标签时运行，使用 `windows-latest` 构建 NSIS 安装包，上传构建产物到 GitHub Actions artifact，并通过 `npm run release:r2:upload` 上传到 Cloudflare R2 bucket 根目录。

GitHub 仓库需要配置以下 repository secrets：

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

手动调试仍可在 Windows 机器执行 `npm run electron:build:win`，但正式发布不应在 macOS 上产出 Windows 安装包。

## 架构说明

本应用采用 Electron + Node.js 后端的架构：

```
Electron 应用
├── 主进程 (electron/main.ts)
│   ├── 窗口管理
│   ├── IPC 通信
│   └── 服务器管理 (自动启动/停止 Node.js 服务器)
├── 渲染进程 (frontend/)
│   └── React + TypeScript UI
└── Node.js 后端 (local_server/)
    ├── Express API
    ├── Prisma ORM
    └── WebSocket
```

## 打包流程

### 1. 开发模式

开发模式下，前端和后端分别运行：

```bash
# 启动前端开发服务器 + 后端服务器
npm run dev

# 或分别启动
npm run server:dev  # 启动后端服务器（自动重载）
npm run electron:dev  # 启动 Electron 开发模式
```

### 2. 生产打包

生产打包会自动执行以下步骤：

```bash
# 完整打包（推荐）
npm run electron:build

# 仅打包 macOS 安装包
npm run electron:build:mac

# 仅打包 Windows 安装包（建议在 Windows 机器上执行）
npm run electron:build:win
```

正式发布时，Windows 安装包由 GitHub Actions 的 `Windows Installer` 工作流生成并上传到 R2；本地命令主要用于 Windows 环境下排查打包问题。

打包步骤详解：

1. **预构建** (`prebuild`):
   - 生成 Prisma Client
   - 编译服务器代码
   - 复制必要的配置文件

2. **构建前端** (`build`):
   - TypeScript 类型检查
   - Vite 构建前端资源

3. **打包应用** (`electron-builder`):
   - 打包 Electron 应用
   - 包含所有依赖
   - 生成安装程序

说明：

- `npm run electron:build` 默认按当前运行平台出包。
- 在 macOS 上执行时通常只会生成 macOS 产物。
- Windows 安装包建议在 Windows 机器上执行 `npm run electron:build:win`，这样可以避免跨平台 native 依赖和签名环境差异带来的不稳定问题。
- 当前仓库要求 `electron-builder` / `app-builder-lib` 至少为 `26.0.13`。`26.0.12` 在部分 Windows 环境会命中已知的 `dependency path is undefined` 依赖收集缺陷，即使前面的 Vite 构建已经成功，也会在最终打包阶段失败。

### 3. 构建产物

打包完成后，在 `dist_electron/` 目录下会生成：

```
dist_electron/
├── win-unpacked/                    # 未打包的应用文件
│   ├── qiuge_helper.exe   # 可执行文件
│   └── resources/
│       └── app.asar                 # 应用代码包
└── qiuge_helper-Setup-x.x.x.exe  # 安装程序
```

说明：

- `resources/` 仅用于安装包内置程序资源，不再作为生产环境业务上传文件的默认保存位置。
- 生产环境默认会把数据库与上传文件都落到 `app.getPath("userData")` 体系下，避免升级安装包时覆盖业务数据。

## 服务器管理

### 自动启动

应用启动时会自动启动 Node.js 后端服务器：

1. Electron 主进程启动
2. 服务器管理器 (`serverManager`) 启动服务器子进程
3. 等待服务器就绪
4. 创建应用窗口

### 自动停止

应用退出时会自动停止服务器：

1. 用户关闭应用
2. 触发 `before-quit` 事件
3. 服务器管理器发送 SIGTERM 信号
4. 服务器优雅关闭
5. 应用完全退出

### 错误处理

- 服务器启动失败时，应用仍会继续运行，但功能受限
- 服务器异常退出时，会自动尝试重启（最多 3 次）
- 所有服务器日志记录在 `logs/backend.log`

## 打包配置详解

### package.json 配置

```json
{
  "build": {
    "productName": "qiuge_helper",
    "appId": "com.qiuge.qiuge_helper",
    "asar": true,
    "asarUnpack": [
      "node_modules/.prisma/**/*",
      "node_modules/@prisma/**/*",
      "local_server/prisma/**/*"
    ],
    "files": [
      "dist/**/*", // 前端构建产物
      "dist-electron/**/*", // Electron 主进程和服务器代码
      "config/**/*", // 配置文件
      "local_server/prisma/**/*", // Prisma schema
      "node_modules/.prisma/**/*", // Prisma Client
      "node_modules/@prisma/client/**/*"
    ]
  }
}
```

### 关键配置说明

#### asar 打包

- `asar: true`: 启用 asar 打包，减小体积
- `asarUnpack`: 不打包进 asar 的文件
  - Prisma 二进制文件必须解包才能正常工作
  - 数据库文件也需要解包以便读写

#### 文件包含

- `dist/**/*`: 前端构建的静态资源
- `dist-electron/**/*`: 编译后的 Electron 和服务器代码
- `local_server/prisma/**/*`: 数据库 schema 文件
- Prisma 相关文件：确保数据库客户端正常工作

## 环境变量

### 开发环境 (.env)

```env
# 数据库配置
DATABASE_URL="file:./qiuge_helper.db"

# 服务器端口
BACKEND_PORT=8008

# 日志级别
LOG_LEVEL=DEBUG

# Node 环境
NODE_ENV=development
```

### 生产环境

生产环境变量由 Electron 主进程自动设置：

```javascript
{
  NODE_ENV: "production",
  APP_ROOT: process.env.APP_ROOT,
  // ... 其他环境变量
}
```

## 数据库处理

### Prisma Client 生成

打包前自动生成 Prisma Client：

```bash
npm run db:generate
```

### 数据库迁移

开发环境下运行迁移：

```bash
npm run db:migrate
```

### 生产环境数据库

打包后的应用使用 SQLite 数据库：

- 安装包内置模板: `dist-electron/prisma/qiuge_helper.db`
- 运行期用户数据库: `app.getPath("userData")/qiuge_helper.db`
- Prisma schema/migrations 打包路径: `local_server/prisma/**/*`
- 首次运行时从内置模板复制到用户数据目录，后续升级不覆盖已有用户数据库

## 常见问题

### 1. 打包失败

**问题**: 打包时报错 "找不到模块"

**解决**:

```bash
# 清理并重新安装依赖
npm run clean
npm install
npm run electron:build
```

### 2. 服务器启动失败

**问题**: 打包后应用启动时服务器无法启动

**解决**:

- 检查 `logs/main.log` 和 `logs/backend.log`
- 确保端口 8008 未被占用
- 检查数据库文件权限

### 3. Prisma 错误

**问题**: 打包后 Prisma 报错 "Query engine not found"

**解决**:

- 确保 Prisma Client 已生成: `npm run db:generate`
- 检查 `asarUnpack` 配置是否包含 Prisma 文件
- 重新打包应用

### 4. 数据库连接失败

**问题**: 应用无法连接到数据库

**解决**:

- 检查 `DATABASE_URL` 环境变量
- 确保数据库文件路径正确
- 检查文件读写权限

### 5. 端口占用

**问题**: 服务器启动失败，端口被占用

**解决**:

```bash
# Windows
npm run server:clean

# 或手动查找并终止进程
netstat -ano | findstr :8008
taskkill /PID <PID> /F
```

## 调试技巧

### 查看日志

```bash
# 主进程日志
type logs\main.log

# 服务器日志
type logs\backend.log

# 实时查看日志（需要安装 tail 工具）
tail -f logs/main.log
tail -f logs/backend.log
```

### 开发者工具

在 `electron/main.ts` 中：

```typescript
// 启用开发者工具
win.webContents.openDevTools();
```

### 服务器调试

在 `local_server/src/server.ts` 中添加断点或日志：

```typescript
import logger from "./utils/logger";

logger.debug("调试信息");
logger.info("普通信息");
logger.error("错误信息", error);
```

## 性能优化

### 1. 减小打包体积

- 使用 `asar` 压缩应用代码
- 排除不必要的 node_modules
- 优化前端资源（图片、字体等）

### 2. 加快启动速度

- 延迟加载非关键模块
- 优化数据库查询
- 使用缓存减少重复计算

### 3. 降低内存占用

- 及时释放不用的资源
- 使用流处理大文件
- 优化数据结构

## 发布检查清单

打包发布前请确认：

- [ ] 所有功能正常工作
- [ ] 数据库迁移已完成
- [ ] 环境变量配置正确
- [ ] 版本号已更新 (`package.json`)
- [ ] 日志功能正常
- [ ] 服务器自动启动/停止正常
- [ ] 安装程序可正常安装/卸载
- [ ] 应用图标显示正确
- [ ] 没有开发者工具默认打开
- [ ] 所有依赖项已包含在打包中

## 版本发布

### 更新版本号

```bash
# 更新版本号（遵循语义化版本）
npm version patch  # 0.0.1 -> 0.0.2
npm version minor  # 0.0.2 -> 0.1.0
npm version major  # 0.1.0 -> 1.0.0
```

### 构建发布版本

```bash
# 构建生产版本
npm run electron:build

# 生成的安装程序位于
# dist_electron/qiuge_helper-Setup-x.x.x.exe
```

### 上传更新

更新服务器配置在 `package.json`:

```json
{
  "build": {
    "publish": {
      "provider": "generic",
      "url": "https://download.qiugeapp.zhangqiu.pro/"
    }
  }
}
```

发布应用内更新时，只发布 Windows NSIS 产物。先运行 `npm run electron:build:win`
生成 `dist_electron/QiuGe-Helper-Setup-<version>.exe`、`latest.yml` 和对应
`.exe.blockmap`，再运行 `npm run release:r2:upload` 上传到 Cloudflare R2。
上传脚本会先上传安装包和 blockmap，最后上传 `latest.yml`，避免客户端读取到不完整
发布。上传成功后脚本还会清理同一 R2 前缀下的旧版安装包和 blockmap，默认只保留
最近 1 个版本；可通过 `QIUGE_R2_RELEASE_KEEP_VERSIONS` 调整保留数量，或通过
`QIUGE_R2_RELEASE_PRUNE_OLD=false` 禁用清理。客户端会在启动后和运行中定时读取
`latest.yml`，下载完成后再提示用户确认安装。

## 相关文档

- [日志系统说明](./LOGGING.md)
- [开发指南](./README.md)
- [Electron 文档](https://www.electronjs.org/docs)
- [Prisma 文档](https://www.prisma.io/docs)

## 技术支持

如有问题，请查看：

1. 项目日志文件
2. GitHub Issues
3. 开发团队联系方式

---

**注意**: 本文档会随着项目更新而持续更新，请定期查看最新版本。
