# 聊天系统设置指南

## 🚀 启动步骤

### 1. 后端服务启动

确保以下服务已启动：

```bash
# 在 server/ 目录下
docker-compose up -d  # 启动PostgreSQL, Redis, MinIO

# 运行数据库迁移
cd backend
alembic upgrade head

# 启动FastAPI服务
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 2. 前端启动

```bash
# 在 frontend/ 目录下
npm run dev
```

### 3. 验证服务

- **PostgreSQL**: `localhost:5432`
- **Redis**: `localhost:6379`
- **MinIO**: `localhost:9000` (控制台: `localhost:9001`)
- **FastAPI**: `localhost:8000`
- **Frontend**: `localhost:3000`

## 🔧 环境配置

### 后端环境变量 (.env)

```env
# Database
POSTGRES_SERVER=localhost
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_password
POSTGRES_DB=qiuge_helper

# Redis
REDIS_SERVER=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password
REDIS_DB=0

# MinIO
MINIO_HOST=localhost
MINIO_PORT=9000
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=minioadmin
MINIO_SECURE=false

# JWT
SECRET_KEY=your_secret_key
ACCESS_TOKEN_EXPIRE_MINUTES=480
```

### 前端环境配置

确保API基础URL指向后端服务：

```typescript
// frontend/common/utils/slice/backendApiUrl.ts
const API_BASE_URL = "http://localhost:8000/api/v1";
```

## 🗃️ 数据库迁移

聊天功能需要以下数据库表：

1. `chat_groups` - 群组信息
2. `chat_group_members` - 群组成员关系
3. `chat_messages` - 聊天消息

运行迁移：

```bash
cd server/backend
alembic revision --autogenerate -m "add chat tables"
alembic upgrade head
```

## 📡 WebSocket连接

聊天系统使用WebSocket进行实时通信：

- **WebSocket URL**: `ws://localhost:8000/api/v1/chat/ws`
- **认证**: URL参数传递JWT token
- **心跳**: 30秒间隔ping/pong

### WebSocket消息格式

```json
{
  "type": "send_message",
  "data": {
    "receiver_id": "user123",
    "content": "Hello!",
    "message_type": "text"
  }
}
```

## 🎯 功能测试

### 1. 用户登录

- 确保用户已登录并获得JWT token
- WebSocket会使用token进行认证

### 2. 创建群聊

1. 进入聊天页面
2. 点击搜索框旁的+号
3. 选择"发起群聊"
4. 选择联系人并创建

### 3. 发送消息

- **实时发送**: 使用WebSocket（推荐）
- **HTTP发送**: 使用REST API

### 4. 文件上传

- 支持图片、文档、音频、视频等
- 文件存储在MinIO中
- 最大文件大小: 100MB

### 5. 任务引用

- 在聊天中引用任务对象
- 任务状态变更会实时推送到相关聊天

## 🔍 调试技巧

### 前端调试

```javascript
// 在浏览器控制台查看WebSocket状态
console.log(window.wsManager?.getReadyState());

// 查看聊天Store状态
console.log(useChatStore.getState());
```

### 后端调试

```bash
# 查看WebSocket连接
curl -X GET http://localhost:8000/api/v1/chat/online-users

# 查看聊天列表
curl -X GET http://localhost:8000/api/v1/chat/chats/ \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### 数据库调试

```sql
-- 查看聊天消息
SELECT * FROM chat_messages ORDER BY created_at DESC LIMIT 10;

-- 查看群组信息
SELECT * FROM chat_groups;

-- 查看群组成员
SELECT * FROM chat_group_members;
```

## 🐛 常见问题

### WebSocket连接失败

1. 检查后端服务是否启动
2. 验证JWT token是否有效
3. 确认防火墙设置

### 消息发送失败

1. 检查网络连接
2. 验证用户权限
3. 查看后端日志

### 文件上传失败

1. 检查MinIO服务状态
2. 验证文件大小和类型
3. 确认存储桶权限

### 群聊功能异常

1. 检查数据库表结构
2. 验证成员关系
3. 查看群组权限设置

## 📈 性能优化

### 前端优化

- 使用虚拟滚动处理大量消息
- 实现消息分页加载
- 缓存聊天列表和用户信息

### 后端优化

- 数据库查询优化和索引
- Redis缓存频繁访问的数据
- WebSocket连接池管理

### 网络优化

- 局域网内使用WebSocket内网地址
- 图片压缩和懒加载
- 消息压缩传输

## 🔐 安全考虑

1. **身份验证**: JWT token验证
2. **权限控制**: 群组成员权限检查
3. **数据加密**: 敏感数据加密存储
4. **文件安全**: 文件类型和大小限制
5. **XSS防护**: 消息内容转义处理

## 📚 API文档

完整的API文档可在FastAPI自动生成的文档中查看：
`http://localhost:8000/docs`

主要端点：

- `POST /api/v1/chat/messages/` - 发送消息
- `GET /api/v1/chat/chats/` - 获取聊天列表
- `POST /api/v1/chat/groups/` - 创建群组
- `WS /api/v1/chat/ws` - WebSocket连接
