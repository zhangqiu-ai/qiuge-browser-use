# 项目说明

## 项目结构

这是一个基于 Electron 的桌面应用程序，集成了前端、后端和数据库：

### 技术栈

- **前端**: Vite + React + TypeScript + Ant Design
- **后端**: Express + SQLite + TypeScript
- **桌面**: Electron
- **构建工具**: Vite + Electron Builder
- **官网站点**: Docusaurus (`qiuge-helper-site/`)

### 项目特点

- 🚀 **一体化开发**: 一个命令启动所有服务
- 🗄️ **内置数据库**: SQLite 数据库，无需额外配置
- 🔧 **TypeScript**: 全栈 TypeScript 支持
- 📱 **跨平台**: 支持 Windows、macOS、Linux
- 🎨 **现代 UI**: 基于 Ant Design 的响应式界面

### 参考文档

- [Ant Design 组件库](https://ant-design.antgroup.com/components/overview-cn/)
- [Electron 官方文档](https://www.electronjs.org/docs)
- [Vite 构建工具](https://vitejs.dev/)

## 快速开始

### 环境要求

- Node.js 18+
- npm 或 yarn

### 安装和运行

1. **克隆项目**

```bash
git clone <repository-url>
cd qiuge-helper
```

2. **安装依赖**

```bash
npm install
```

3. **启动开发环境**

```bash
npm run dev
```

这将同时启动：

- ✅ Express 服务器 (http://localhost:3000)
- ✅ Electron 桌面应用
- ✅ Vite 开发服务器

4. **测试 API**

```bash
# 测试用户 API
curl http://localhost:3000/api/users
```

## 前端

### 本地环境开发步骤

安装依赖

```bash
npm install
```

启动开发环境（同时启动前端、后端和 Electron）

```bash
npm run dev
```

其他可用命令：

```bash
# 仅启动 React 前端（Web 模式）
npm run react:dev

# 启动 Docusaurus 宣传站（3008）
npm run site:dev

# 仅启动 Electron 开发模式（不包含服务器）
npm run electron:watch

# 生产构建
npm run build

# 构建 Docusaurus 宣传站
npm run site:build

# 预览 Docusaurus 宣传站构建产物
npm run site:serve

# 仅打包 macOS 安装包
npm run electron:build:mac

# 仅打包 Windows 安装包
npm run electron:build:win

# 生产模式启动（包含编译后的服务器）
npm run electron:start

# 准备补丁版本
npm run release:patch

# 准备指定版本
npm run release:prepare -- 0.2.16

# 推送 tag 并自动创建 GitHub Release
npm run release:publish
```

因为每次启动都会自动清除 node_modules/.vite 缓存，所以不需要手动清除，缺点是第一次启动较慢

## 宣传站

仓库根目录新增了独立的 Docusaurus 子项目 `qiuge-helper-site/`，用于官网宣传页、产品文档和更新日志。

- 本地开发：`npm run site:dev`
- 生产构建：`npm run site:build`
- 本地预览：`npm run site:serve`

该站点使用独立 `package.json`，不会影响现有 Electron/Vite 构建链路。

## 后端

### Express + SQLite 服务器

项目包含一个内置的 Express 服务器，提供 RESTful API 接口：

- **端口**: 3000
- **数据库**: SQLite (local_data.db)
- **API 端点**: `http://localhost:3000/api/users`

#### 服务器功能

- 用户管理 API
- SQLite 数据库集成
- 自动数据库初始化
- 示例数据插入

#### 开发模式

服务器会在 `npm run dev` 时自动启动，使用 TypeScript 直接运行。

#### 生产模式

服务器会被编译为 JavaScript 并在 `npm run electron:start` 时启动。

## Git 提交规范

### Commit Message 格式

```bash
<type>: <subject>

[optional body]
```

### Type 类型

- `feat` 新功能
- `fix` 修复 bug
- `docs` 文档变更
- `style` 代码格式（不影响代码运行的变动）
- `refactor` 重构（既不是新增功能，也不是修改 bug 的代码变动）
- `perf` 性能优化
- `test` 增加测试
- `build` 构建或依赖相关变更
- `ci` CI/CD 相关变更
- `chore` 其他变更（构建过程或辅助工具的变动）
- `revert` 回滚提交
- `workflow` 工作流改进
- `mod` 不确定分类的变更
- `wip` 开发中
- `types` 类型定义文件更改
- `release` 版本发布

### 规范说明

1. subject 必须小写
2. 不要在 subject 末尾加句号
3. subject 应简短清晰（不超过50字符）
4. body 每行不超过100字符
5. body 使用短句列表，以 `-` 开头

### 示例

```bash
# 功能开发
feat: add user login component

# Bug修复
fix: correct password validation

# 文档更新
docs: update readme with git commit guidelines

# 多行提交（带描述）
chore: update dependencies

- Add prettier for code formatting
- Update eslint to latest version
```

## Electron Desktop App

A desktop application built with Electron, React, and TypeScript.

### Authentication Modes

This application supports two authentication modes, controlled by the `requireAuth` setting in `src/config/rendererConfig.json`:

#### 1. Authentication Required Mode (`requireAuth: true`)

When authentication is required:

- Users must log in to access the application
- The login page (Auth) is displayed when users are not authenticated
- User profile and authentication-specific routes are available
- The UI displays user information and logout options when authenticated

**Use this mode when:**

- Your application requires user-specific data
- You need to track user actions
- Different users need different permissions

#### 2. No Authentication Mode (`requireAuth: false`)

When authentication is not required:

- Users can access the application without logging in
- The login page is skipped entirely
- Authentication-specific routes (like user profile) are hidden
- No user-related UI elements are displayed

**Use this mode when:**

- Your application doesn't need user-specific data
- The application is meant for public or single-user use
- You want to simplify the user experience

### Switching Between Modes

To change the authentication mode:

1. Edit `src/config/rendererConfig.json`
2. Set the `appConfig.requireAuth` value to `true` or `false`
3. Restart the application

```json
{
  "appConfig": {
    "requireAuth": true, // or false
    "appName": "Electron Desktop APP"
  }
  // ... other configuration
}
```

### Implementation Details

The authentication mode affects:

- Navigation flow (AuthGuard component)
- Available routes (filtered based on auth requirements)
- UI elements (user profile, login buttons)
- API calls (user info fetching skipped when not needed)

This dual-mode approach provides flexibility while maintaining a clean user experience in both scenarios.

## 项目状态

### ✅ 已完成功能

- [x] Electron 桌面应用框架
- [x] React + TypeScript 前端
- [x] Express + SQLite 后端服务器
- [x] 一体化开发环境配置
- [x] 用户管理 API
- [x] 数据库自动初始化
- [x] 生产环境构建配置

### 🚧 开发中功能

- [ ] 完整的 ERP 业务模块
- [ ] 用户认证系统
- [ ] 数据持久化优化
- [ ] 错误处理和日志系统

### 📋 待办事项

- [ ] 添加更多 API 端点
- [ ] 实现数据模型
- [ ] 添加单元测试
- [ ] 完善文档

## 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'feat: add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

## 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。
