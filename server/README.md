# 服务器模块化架构

## 项目结构

```
electron/server/
├── server.ts                 # 主服务器文件
├── database/
│   └── connection.ts         # 数据库连接管理
├── models/
│   └── user.ts              # 用户相关类型定义
├── services/
│   └── userService.ts       # 用户业务逻辑服务
├── routes/
│   └── userRoutes.ts        # 用户 API 路由
└── README.md                # 本文档
```

## 功能特性

### 🗄️ 数据库支持

- **SQLite 数据库**: 轻量级，无需额外配置
- **自动初始化**: 启动时自动创建表和默认数据
- **连接管理**: 优雅的连接和关闭处理
- **事务支持**: 支持数据库事务操作

### 👥 用户管理

- **完整的 CRUD 操作**: 创建、读取、更新、删除用户
- **密码加密**: 使用 bcrypt 进行密码哈希
- **角色权限**: 支持用户角色和权限管理
- **数据验证**: 输入数据验证和错误处理

### 🔧 技术特性

- **TypeScript**: 全栈类型安全
- **模块化架构**: 清晰的代码组织结构
- **错误处理**: 完善的错误处理机制
- **CORS 支持**: 跨域请求支持
- **请求日志**: 详细的请求日志记录

## API 端点

### 系统端点

- `GET /health` - 健康检查
- `GET /api` - API 信息

### 用户管理端点

- `GET /api/users` - 获取用户列表
- `GET /api/users/basic` - 获取用户基本信息列表
- `GET /api/users/:id` - 获取指定用户
- `POST /api/users` - 创建用户
- `PUT /api/users/:id` - 更新用户
- `PUT /api/users/me/:id` - 更新当前用户信息
- `PUT /api/users/:id/password` - 更新密码
- `DELETE /api/users/:id` - 删除用户
- `GET /api/users/:id/role` - 获取用户角色
- `GET /api/users/:id/positions` - 获取用户职务

## 数据模型

### 用户模型 (User)

```typescript
interface User {
  id: string; // UUID
  email: string; // 邮箱（唯一）
  is_active: boolean; // 是否激活
  is_superuser: boolean; // 是否超级用户
  is_admin: boolean; // 是否管理员
  username?: string; // 用户名
  nickname?: string; // 昵称
  wxid?: string; // 微信ID
  avatar?: string; // 头像（Base64）
  employee_id?: string; // 工号
  hashed_password: string; // 密码哈希
  role_id?: string; // 角色ID
  permissions?: string[]; // 权限列表
  created_at: string; // 创建时间
  updated_at: string; // 更新时间
}
```

### 角色模型 (Role)

```typescript
interface Role {
  id: string; // UUID
  name: string; // 角色名称
  description?: string; // 角色描述
  permissions?: string[]; // 权限列表
}
```

### 职务模型 (Position)

```typescript
interface Position {
  id: string; // UUID
  name: string; // 职务名称
  type: string; // 职务类型
  level: string; // 职务级别
  department?: string; // 部门
  is_primary: boolean; // 是否主要职务
  start_date: string; // 开始日期
  end_date?: string; // 结束日期
}
```

## 使用示例

### 创建用户

```bash
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "username": "testuser",
    "nickname": "Test User"
  }'
```

### 获取用户列表

```bash
curl http://localhost:3000/api/users
```

### 更新用户

```bash
curl -X PUT http://localhost:3000/api/users/{user_id} \
  -H "Content-Type: application/json" \
  -d '{
    "nickname": "Updated Name",
    "is_admin": true
  }'
```

## 开发说明

### 启动开发服务器

```bash
npm run server:dev
```

### 启动完整开发环境

```bash
npm run dev
```

### 数据库文件

- 开发环境: `mold_erp.db`
- 生产环境: 编译后的 JavaScript 文件

## 扩展指南

### 添加新的数据模型

1. 在 `models/` 目录下创建类型定义文件
2. 在 `database/connection.ts` 中添加表创建逻辑
3. 在 `services/` 目录下创建业务逻辑服务
4. 在 `routes/` 目录下创建 API 路由
5. 在 `server.ts` 中注册新路由

### 添加新的 API 端点

1. 在相应的路由文件中添加新的方法
2. 在服务层添加对应的业务逻辑
3. 更新 API 文档

## 安全考虑

- 密码使用 bcrypt 进行哈希存储
- 输入数据验证和清理
- SQL 注入防护（使用参数化查询）
- CORS 配置限制来源
- 错误信息不暴露敏感信息

## 性能优化

- 数据库连接池管理
- 查询结果分页
- 索引优化
- 异步操作处理
- 内存使用监控
