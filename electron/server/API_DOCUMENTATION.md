# Mold ERP API 文档

## 概述

Mold ERP API 是一个基于 Express + TypeScript + SQLite 的 RESTful API 服务，提供用户管理和角色权限管理功能。

## 基础信息

- **基础 URL**: `http://localhost:3000`
- **API 版本**: 1.0.0
- **数据格式**: JSON
- **认证方式**: 暂未实现（计划中）

## 通用响应格式

### 成功响应

```json
{
  "message": "success",
  "data": { ... },
  "count": 10,
  "pagination": {
    "limit": 100,
    "offset": 0,
    "total": 10
  }
}
```

### 错误响应

```json
{
  "error": "错误描述",
  "message": "详细错误信息（开发环境）"
}
```

## 系统端点

### 健康检查

```http
GET /health
```

**响应示例:**

```json
{
  "status": "ok",
  "timestamp": "2025-10-26T12:35:26.428Z",
  "uptime": 36.5349778
}
```

### API 信息

```http
GET /api
```

**响应示例:**

```json
{
  "message": "Mold ERP API Server",
  "version": "1.0.0",
  "endpoints": {
    "users": "/api/users",
    "roles": "/api/roles",
    "health": "/health"
  }
}
```

## 用户管理 API

### 获取用户列表

```http
GET /api/users?limit=100&offset=0
```

**查询参数:**

- `limit` (可选): 每页数量，默认 100
- `offset` (可选): 偏移量，默认 0

**响应示例:**

```json
{
  "message": "success",
  "data": [
    {
      "id": "admin-user",
      "email": "admin@local.com",
      "is_active": true,
      "is_admin": true,
      "username": "admin",
      "nickname": "管理员",
      "role_id": "admin-role",
      "permissions": ["user:read", "user:write", "user:delete"]
    }
  ],
  "count": 3,
  "pagination": {
    "limit": 100,
    "offset": 0,
    "total": 3
  }
}
```

### 获取用户基本信息列表

```http
GET /api/users/basic?limit=100&offset=0
```

### 根据ID获取用户

```http
GET /api/users/{id}
```

### 创建用户

```http
POST /api/users
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "username": "testuser",
  "nickname": "Test User",
  "is_admin": false
}
```

### 更新用户

```http
PUT /api/users/{id}
Content-Type: application/json

{
  "nickname": "Updated Name",
  "is_admin": true
}
```

### 更新当前用户信息

```http
PUT /api/users/me/{id}
Content-Type: application/json

{
  "nickname": "My New Name",
  "email": "newemail@example.com"
}
```

### 更新密码

```http
PUT /api/users/{id}/password
Content-Type: application/json

{
  "current_password": "oldpassword",
  "new_password": "newpassword123"
}
```

### 删除用户

```http
DELETE /api/users/{id}
```

### 获取用户角色

```http
GET /api/users/{id}/role
```

### 获取用户职务

```http
GET /api/users/{id}/positions
```

## 角色管理 API

### 获取角色列表

```http
GET /api/roles?limit=100&offset=0
```

**响应示例:**

```json
{
  "message": "success",
  "data": [
    {
      "id": "admin-role",
      "name": "管理员",
      "description": "系统管理员角色",
      "permissions": ["user:read", "user:write", "user:delete"],
      "created_at": "2025-10-26T12:34:50.000Z",
      "updated_at": "2025-10-26T12:34:50.000Z",
      "user_count": 1
    }
  ],
  "count": 2
}
```

### 根据ID获取角色

```http
GET /api/roles/{id}
```

### 根据名称获取角色

```http
GET /api/roles/name/{name}
```

### 创建角色

```http
POST /api/roles
Content-Type: application/json

{
  "name": "测试角色",
  "description": "这是一个测试角色",
  "permissions": ["users:view", "data:view"]
}
```

### 更新角色

```http
PUT /api/roles/{id}
Content-Type: application/json

{
  "name": "更新后的角色名",
  "description": "更新后的描述",
  "permissions": ["users:view", "data:view", "roles:view"]
}
```

### 删除角色

```http
DELETE /api/roles/{id}
```

**注意**: 如果角色下还有用户，将返回错误。

### 创建默认角色

```http
POST /api/roles/default
```

### 同步默认角色权限

```http
POST /api/roles/sync
Content-Type: application/json

{
  "strict": true
}
```

**参数说明:**

- `strict`: 是否严格模式
  - `true`: 以默认权限为准，覆盖现有权限
  - `false`: 只追加新增权限，保留现有权限

### 同步角色权限到用户

```http
POST /api/roles/{id}/sync-users
```

### 添加权限到角色

```http
POST /api/roles/{id}/permissions
Content-Type: application/json

{
  "permission": "users:manage"
}
```

### 移除角色权限

```http
DELETE /api/roles/{id}/permissions
Content-Type: application/json

{
  "permission": "users:manage"
}
```

### 设置角色权限

```http
PUT /api/roles/{id}/permissions
Content-Type: application/json

{
  "permissions": ["users:view", "data:view", "roles:view"]
}
```

### 获取有效权限列表

```http
GET /api/roles/permissions/valid
```

**响应示例:**

```json
{
  "message": "success",
  "data": [
    "dashboard:view",
    "system:manage",
    "system:view",
    "users:manage",
    "users:view",
    "roles:manage",
    "roles:view",
    "data:manage",
    "data:view",
    "data:export",
    "notifications:manage",
    "notifications:view",
    "notifications:send",
    "tasks:manage",
    "tasks:view",
    "tasks:execute",
    "job_task:create",
    "job_task:read",
    "job_task:update",
    "job_task:delete",
    "mold:development:create",
    "mold:development:read",
    "mold:development:update",
    "mold:development:delete",
    "mold:modification:create",
    "mold:modification:read",
    "mold:modification:update",
    "mold:modification:delete",
    "mold:quotation:create",
    "mold:quotation:read",
    "mold:quotation:update",
    "mold:quotation:delete",
    "task_template:read",
    "task_template:write",
    "task_template:delete",
    "task_template:admin",
    "plastics_management:read",
    "steel_management:read"
  ]
}
```

## 权限系统

### 权限类型

#### 系统权限

- `system:manage` - 管理系统配置和设置
- `system:view` - 查看系统信息

#### 用户管理权限

- `users:manage` - 管理用户（创建、更新、删除）
- `users:view` - 查看用户信息
- `roles:manage` - 管理角色和权限
- `roles:view` - 查看角色和权限信息

#### 数据权限

- `data:manage` - 管理系统数据
- `data:view` - 查看数据
- `data:export` - 导出数据

#### 通知权限

- `notifications:manage` - 管理通知设置
- `notifications:view` - 查看通知
- `notifications:send` - 发送通知

#### 任务权限

- `tasks:manage` - 管理调度任务
- `tasks:view` - 查看调度任务
- `tasks:execute` - 执行调度任务
- `job_task:create` - 创建工作任务
- `job_task:read` - 查看工作任务
- `job_task:update` - 更新工作任务
- `job_task:delete` - 删除工作任务

#### 模具相关权限

- `mold:development:create` - 创建模具开发记录
- `mold:development:read` - 查看模具开发记录
- `mold:development:update` - 更新模具开发记录
- `mold:development:delete` - 删除模具开发记录
- `mold:modification:create` - 创建模具修改记录
- `mold:modification:read` - 查看模具修改记录
- `mold:modification:update` - 更新模具修改记录
- `mold:modification:delete` - 删除模具修改记录
- `mold:quotation:create` - 创建报价单
- `mold:quotation:read` - 查看报价单
- `mold:quotation:update` - 更新报价单
- `mold:quotation:delete` - 删除报价单

#### 任务模板权限

- `task_template:read` - 查看任务模板
- `task_template:write` - 创建和编辑任务模板
- `task_template:delete` - 删除任务模板
- `task_template:admin` - 管理任务模板（包括恢复默认模板）

#### 材料管理权限

- `plastics_management:read` - 塑胶材料读取权限
- `steel_management:read` - 模具材料读取权限

### 默认角色

#### 超级管理员 (superadmin)

拥有所有权限

#### 管理员 (admin)

拥有工作任务和任务模板相关权限

#### 普通用户 (user)

拥有数据查看和工作任务相关权限

#### 访客 (guest)

拥有基本的查看权限

## 错误码

| HTTP 状态码 | 说明           |
| ----------- | -------------- |
| 200         | 成功           |
| 201         | 创建成功       |
| 400         | 请求参数错误   |
| 404         | 资源不存在     |
| 500         | 服务器内部错误 |

## 使用示例

### 创建用户并分配角色

```bash
# 1. 创建角色
curl -X POST http://localhost:3000/api/roles \
  -H "Content-Type: application/json" \
  -d '{
    "name": "项目经理",
    "description": "项目管理角色",
    "permissions": ["job_task:create", "job_task:read", "job_task:update", "data:view"]
  }'

# 2. 创建用户
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{
    "email": "pm@example.com",
    "password": "password123",
    "username": "pm",
    "nickname": "项目经理",
    "role_id": "角色ID"
  }'
```

### 更新角色权限

```bash
# 添加权限
curl -X POST http://localhost:3000/api/roles/{role_id}/permissions \
  -H "Content-Type: application/json" \
  -d '{"permission": "users:manage"}'

# 移除权限
curl -X DELETE http://localhost:3000/api/roles/{role_id}/permissions \
  -H "Content-Type: application/json" \
  -d '{"permission": "users:manage"}'
```

## 开发说明

### 启动开发服务器

```bash
npm run dev
```

### 仅启动后端服务器

```bash
npm run server:dev
```

### 数据库文件

- 开发环境: `mold_erp.db`
- 生产环境: 编译后的 JavaScript 文件
