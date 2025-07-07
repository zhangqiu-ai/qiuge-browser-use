# 项目说明

## 项目结构

- 使用 vite + react + antd 开发
  - 参考 [ant-design](https://ant-design.antgroup.com/components/overview-cn/)

## 前端

### 本地环境开发步骤

安装 pnpm

```bash
npm install pnpm -g
```

安装依赖

```bash
pnpm install
```

启动开发环境

```bash
pnpm dev
```

因为每次启动都会自动清除 node_modules/.vite 缓存，所以不需要手动清除，缺点是第一次启动较慢

## 后端

- 暂未定义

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
