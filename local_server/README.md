# 服务器模块化架构

## 项目结构

```
local_server/
├── src/
│   ├── server.ts             # 主服务器文件
│   ├── database/
│   │   └── connection.ts     # 数据库连接管理
│   ├── models/               # 数据模型类型定义
│   ├── services/             # 业务逻辑服务
│   └── routes/               # API 路由
├── prisma/
│   ├── schema.prisma         # Prisma 数据库模式
│   ├── migrations/           # 数据库迁移文件
│   └── qiuge_helper.db          # SQLite 数据库文件
├── .env                      # 环境变量配置
└── README.md                 # 本文档
```

## 功能特性

### 🗄️ 数据库支持

- **SQLite 数据库**: 轻量级，无需额外配置
- **Prisma ORM**: 类型安全的数据库访问和迁移管理
- **自动初始化**: 启动时自动创建表和默认数据
- **连接管理**: 优雅的连接和关闭处理
- **事务支持**: 支持数据库事务操作
- **迁移系统**: 版本控制的数据库结构变更

### 👥 用户管理

- **完整的 CRUD 操作**: 创建、读取、更新、删除用户
- **密码加密**: 使用 bcrypt 进行密码哈希
- **角色权限**: 支持用户角色和权限管理
- **数据验证**: 输入数据验证和错误处理
- **默认管理员初始化**: 首次启动会自动创建本地管理员 `admin`，默认密码为 `admin123456`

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

该命令会先自动执行一次 `npm run db:generate`，再启动 `nodemon`。如果 `schema.prisma` 新增了模型或字段，优先通过这个入口启动本地服务，避免本地 Prisma Client 落后于 schema。

### 启动完整开发环境

```bash
npm run dev
```

### 数据库文件

- 开发环境: `prisma/qiuge_helper.db`
- 生产环境: 编译后的 JavaScript 文件

## 数据库迁移

### Prisma 数据库迁移流程

本项目使用 Prisma ORM 管理数据库模式。以下是在修改数据库结构后的标准迁移流程：

#### 1. 环境准备

确保已创建 `.env` 文件并配置数据库连接：

```bash
# local_server/.env
DATABASE_URL="file:./qiuge_helper.db"
```

#### 2. 修改 Schema

编辑 `prisma/schema.prisma` 文件，添加或修改数据模型：

```prisma
model YourModel {
  id        String   @id @default(uuid())
  name      String
  created_at DateTime @default(now())

  @@map("your_table")
}
```

#### 3. 生成 Prisma Client

在 `server` 目录下运行：

```bash
cd server
npx prisma generate
```

**注意**: 如果遇到 `EPERM: operation not permitted` 错误：

1. 关闭所有正在运行的 Node.js 进程（开发服务器、Electron 等）
2. 重新打开 PowerShell 终端
3. 以管理员权限运行（如需要）
4. 再次执行 `npx prisma generate`

#### 4. 创建迁移

创建新的数据库迁移：

```bash
npx prisma migrate dev --name your_migration_name
```

这个命令会：

- 对比当前数据库状态和 schema.prisma
- 生成迁移 SQL 文件到 `prisma/migrations/`
- 应用迁移到数据库
- 重新生成 Prisma Client

> 注意：当前仓库已经在首个公开版本前重置过一次 Prisma 基线，`local_server/prisma/migrations/` 现在从单一 `init` 迁移开始。后续如果再调整 schema，应继续追加新迁移，不要再次删除或改写历史。

#### 5. 应用生产环境迁移

在生产环境部署时，使用：

```bash
npx prisma migrate deploy
```

这会应用所有待执行的迁移，而不会生成新的迁移文件。

### 常见迁移场景

#### 添加新表

1. 在 `schema.prisma` 中添加新的 `model`
2. 运行 `npx prisma generate`
3. 运行 `npx prisma migrate dev --name add_new_table`

#### 修改现有表

1. 修改 `schema.prisma` 中的 `model` 定义
2. 运行 `npx prisma generate`
3. 运行 `npx prisma migrate dev --name modify_table`

#### 添加关系字段

确保在双方模型中都有对应的关系字段：

```prisma
model User {
  id            String   @id @default(uuid())
  job_tasks     Job_task[]
}

model Job_task {
  id            String   @id @default(uuid())
  user_id      String
  user          User     @relation(fields: [user_id], references: [id])
}
```

### 迁移命令速查

| 命令                        | 说明                             |
| --------------------------- | -------------------------------- |
| `npx prisma generate`       | 根据 schema 生成 Prisma Client   |
| `npx prisma migrate dev`    | 开发环境：创建并应用迁移         |
| `npx prisma migrate deploy` | 生产环境：应用待执行的迁移       |
| `npx prisma migrate reset`  | 重置数据库（删除所有数据）       |
| `npx prisma studio`         | 打开 Prisma Studio 查看/编辑数据 |

> 团队规范：禁止在提交流程中使用 `prisma db push`。请使用 `npx prisma migrate dev` 生成迁移文件。

### 故障排查

#### 问题 1: 缺少环境变量 DATABASE_URL

**错误**: `Missing required environment variable: DATABASE_URL`

**解决**:

- 确保在 `server` 目录下有 `.env` 文件
- 确保 `.env` 包含 `DATABASE_URL="file:./qiuge_helper.db"`

#### 问题 2: 文件被占用 (EPERM)

**错误**: `EPERM: operation not permitted`

**解决**:

1. 关闭所有 Node.js 进程（开发服务器、Electron 等）
2. 清理 `node_modules/.prisma` 目录（如需要）
3. 重新运行命令

#### 问题 3: 关系字段缺失反向关系

**错误**: `The relation field ... is missing an opposite relation field`

**解决**:

- 在相关模型中添加反向关系字段
- 例如：如果 `Job_task` 有 `user` 关系，`User` 必须有 `job_tasks Job_task[]` 字段

#### 问题 4: 迁移冲突

**错误**: 迁移文件冲突或数据库状态不一致

**解决**:

```bash
# 查看迁移状态
npx prisma migrate status

# 重置数据库（开发环境，会删除所有数据）
npx prisma migrate reset

# 重新创建迁移
npx prisma migrate dev --name fresh_start
```

## 扩展指南

### 添加新的数据模型

使用 Prisma 添加新数据模型的完整流程：

1. **在 `prisma/schema.prisma` 中添加模型定义**

   ```prisma
   model YourModel {
     id        String   @id @default(uuid())
     name      String
     created_at DateTime @default(now())

     @@map("your_table")
   }
   ```

2. **创建数据库迁移**

   ```bash
   cd server
   npx prisma generate
   npx prisma migrate dev --name add_your_model
   ```

3. **在 `src/models/` 目录下创建 TypeScript 类型定义**
   - 定义接口、枚举等类型
   - 用于服务层和路由层的类型安全

4. **在 `src/services/` 目录下创建业务逻辑服务**
   - 实现 CRUD 操作
   - 实现业务逻辑方法

5. **在 `src/routes/` 目录下创建 API 路由**
   - 定义 RESTful API 端点
   - 处理请求和响应

6. **在 `src/server.ts` 中注册新路由**
   - 实例化路由类
   - 使用 `app.use()` 注册路由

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
