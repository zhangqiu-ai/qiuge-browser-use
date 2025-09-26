# Mold ERP 服务访问指南

## 概述

本指南说明如何通过IP地址和端口直接访问各项服务，无需域名配置。

## 服务访问地址

假设服务器IP地址为：`47.116.21.233`

### 🚀 主要服务

| 服务名称           | 访问地址                          | 说明        |
| ------------------ | --------------------------------- | ----------- |
| **FastAPI后端**    | `http://47.116.21.233:8000`       | 主要API服务 |
| **API文档**        | `http://47.116.21.233:8000/docs`  | Swagger UI  |
| **API文档(ReDoc)** | `http://47.116.21.233:8000/redoc` | ReDoc格式   |

### 🗄️ 数据库和存储

| 服务名称        | 访问地址                    | 说明           |
| --------------- | --------------------------- | -------------- |
| **Adminer**     | `http://47.116.21.233:8080` | 数据库管理界面 |
| **MinIO控制台** | `http://47.116.21.233:9001` | 对象存储管理   |
| **MinIO API**   | `http://47.116.21.233:9000` | 对象存储API    |
| **PostgreSQL**  | `47.116.21.233:5432`        | 数据库连接     |
| **Redis**       | `47.116.21.233:6379`        | 缓存服务       |

### 🔧 服务状态检查

| 检查项目     | 访问地址                                               | 说明             |
| ------------ | ------------------------------------------------------ | ---------------- |
| **健康检查** | `http://47.116.21.233:8000/api/v1/utils/health-check/` | 后端服务健康状态 |

## 配置修改说明

### 主要变更

1. **移除Traefik配置**：不再使用反向代理和域名路由
2. **添加端口映射**：所有服务都暴露对应端口到主机
3. **移除网络配置**：使用Docker默认网络
4. **移除SSL/TLS**：使用HTTP协议，无HTTPS重定向

### 端口分配

```
8000 - FastAPI后端服务
8080 - Adminer数据库管理
9000 - MinIO API
9001 - MinIO控制台
5432 - PostgreSQL数据库
6379 - Redis缓存
```

## 使用示例

### 1. 访问API文档

```bash
# 在浏览器中打开
http://47.116.21.233:8000/docs
```

### 2. 数据库管理

```bash
# 在浏览器中打开Adminer
http://47.116.21.233:8080

# 连接信息
服务器: db
用户名: [环境变量中的POSTGRES_USER]
密码: [环境变量中的POSTGRES_PASSWORD]
数据库: [环境变量中的POSTGRES_DB]
```

### 3. 文件存储管理

```bash
# 在浏览器中打开MinIO控制台
http://47.116.21.233:9001

# 登录信息
用户名: [环境变量中的MINIO_ROOT_USER]
密码: [环境变量中的MINIO_ROOT_PASSWORD]
```

### 4. API调用示例

```bash
# 健康检查
curl http://47.116.21.233:8000/api/v1/utils/health-check/

# 获取API根路径
curl http://47.116.21.233:8000/
```

### 5. 数据库直连

```bash
# 使用psql连接PostgreSQL
psql -h 47.116.21.233 -p 5432 -U [用户名] -d [数据库名]

# 使用redis-cli连接Redis
redis-cli -h 47.116.21.233 -p 6379 -a [密码]
```

## 安全注意事项

### 🔒 生产环境建议

1. **防火墙配置**：

   ```bash
   # 仅开放必要端口
   ufw allow 8000/tcp  # FastAPI
   ufw allow 8080/tcp  # Adminer (可选，仅管理时开放)
   ufw allow 9000/tcp  # MinIO API
   ufw allow 9001/tcp  # MinIO Console (可选，仅管理时开放)
   ```

2. **访问限制**：
   - 数据库端口(5432)和Redis端口(6379)不建议对外暴露
   - Adminer和MinIO控制台仅在需要管理时临时开放
   - 使用VPN或跳板机访问管理界面

3. **SSL/TLS配置**：
   - 生产环境建议配置Nginx反向代理和SSL证书
   - 或重新启用Traefik配置域名和自动证书

### 🛡️ 临时访问配置

如需临时关闭某些对外端口：

```yaml
# 修改docker-compose.prod.yml中的ports配置
# 注释掉不需要对外访问的端口
services:
  adminer:
    # ports:
    #   - "8080:8080"  # 注释掉此行关闭外部访问
```

## 故障排除

### 端口冲突

如果端口被占用，修改docker-compose.prod.yml中的端口映射：

```yaml
ports:
  - "18000:8000" # 将8000改为18000
```

### 服务无法访问

1. 检查防火墙设置
2. 确认服务是否正常启动
3. 检查端口是否被正确映射

```bash
# 检查端口监听状态
netstat -tlnp | grep :8000

# 检查Docker容器状态
docker-compose -f docker-compose.prod.yml ps

# 查看服务日志
docker-compose -f docker-compose.prod.yml logs backend
```
