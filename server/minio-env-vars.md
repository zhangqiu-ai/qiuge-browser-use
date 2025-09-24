# Docker Services Environment Variables

以下是 Docker Compose 部署所需的环境变量配置，包括 MinIO 和其他服务的端口配置：

## 服务端口配置

### 开发环境端口配置

```bash
# PostgreSQL 数据库端口 (默认: 5432)
POSTGRES_PORT=5432

# Redis 端口 (默认: 6379)
REDIS_PORT=6379

# Backend API 端口 (默认: 8000)
BACKEND_PORT=8000

# Adminer 数据库管理端口 (默认: 8080)
ADMINER_PORT=8080

# MinIO API 端口 (默认: 9000)
MINIO_API_PORT=9000

# MinIO Console 端口 (默认: 9001)
MINIO_CONSOLE_PORT=9001
```

## MinIO 必需的环境变量

### MinIO 认证配置

```bash
# MinIO Root 用户名 (管理员用户名)
MINIO_ROOT_USER=your_minio_admin_user

# MinIO Root 密码 (管理员密码，至少8位字符)
MINIO_ROOT_PASSWORD=your_secure_minio_password
```

### MinIO 服务器配置

```bash
# MinIO API 端口 (默认: 9000)
MINIO_API_PORT=9000

# MinIO Console 端口 (默认: 9001)
MINIO_CONSOLE_PORT=9001

# MinIO API 服务器 URL (生产环境使用 HTTPS)
MINIO_SERVER_URL=https://minio.your-domain.com

# MinIO Console 浏览器重定向 URL
MINIO_BROWSER_REDIRECT_URL=https://minio-console.your-domain.com
```

### Traefik 路由配置

```bash
# MinIO API 子域名
MINIO_SUB_DOMAIN=minio

# MinIO Console 子域名
MINIO_CONSOLE_SUB_DOMAIN=minio-console
```

## 开发环境默认值

在 `docker-compose.override.yml` 中，开发环境使用以下默认值：

### 端口默认值

- `POSTGRES_PORT`: 5432
- `REDIS_PORT`: 6379
- `BACKEND_PORT`: 8000
- `ADMINER_PORT`: 8080
- `MINIO_API_PORT`: 9000
- `MINIO_CONSOLE_PORT`: 9001

### MinIO 认证默认值

- `MINIO_ROOT_USER`: minioadmin
- `MINIO_ROOT_PASSWORD`: minioadmin

## 生产环境示例配置

```bash
# .env 文件示例

# 服务端口配置 (可选，使用默认值)
POSTGRES_PORT=5432
REDIS_PORT=6379
BACKEND_PORT=8000
ADMINER_PORT=8080
MINIO_API_PORT=9000
MINIO_CONSOLE_PORT=9001

# MinIO 认证配置 (必需)
MINIO_ROOT_USER=admin
MINIO_ROOT_PASSWORD=SecureMinIOPassword123!

# MinIO 服务配置
MINIO_SERVER_URL=https://minio.your-domain.com
MINIO_BROWSER_REDIRECT_URL=https://minio-console.your-domain.com

# Traefik 路由配置
MINIO_SUB_DOMAIN=minio
MINIO_CONSOLE_SUB_DOMAIN=minio-console
```

## 访问地址

### 开发环境

- PostgreSQL: localhost:${POSTGRES_PORT:-5432}
- Redis: localhost:${REDIS_PORT:-6379}
- Backend API: http://localhost:${BACKEND_PORT:-8000}
- Adminer: http://localhost:${ADMINER_PORT:-8080}
- MinIO API: http://localhost:${MINIO_API_PORT:-9000}
- MinIO Console: http://localhost:${MINIO_CONSOLE_PORT:-9001}

### 生产环境 (使用 Traefik)

- MinIO API: https://minio.your-domain.com
- MinIO Console: https://minio-console.your-domain.com

## 安全注意事项

1. **密码安全**: 生产环境中务必使用强密码，至少包含8个字符
2. **网络安全**: 生产环境建议只通过 HTTPS 访问
3. **访问控制**: 可以通过 MinIO Console 创建额外的用户和策略来限制访问权限

## 数据持久化

MinIO 数据存储在 Docker 卷中：

- 卷名称: `minio-data`
- 容器内路径: `/data`

这确保了即使容器重启，存储的文件也不会丢失。
