# IP访问模式部署指南

本指南介绍如何在没有域名的服务器上部署 Mold ERP 系统，支持通过IP地址直接访问。

## 快速部署

### 1. 准备工作

确保服务器已安装：

- Docker (>= 20.10)
- Docker Compose (>= 2.0)

### 2. 一键部署

```bash
# 赋予执行权限
chmod +x deploy-ip.sh

# 部署 (替换为你的实际IP)
./deploy-ip.sh 192.168.1.100
```

### 3. 访问系统

部署完成后，通过以下地址访问：

- **API文档**: `http://YOUR_IP/docs`
- **API接口**: `http://YOUR_IP/api/v1/`
- **Traefik控制台**: `http://YOUR_IP/traefik/`
- **数据库管理**: `http://YOUR_IP/adminer/`
- **文件存储控制台**: `http://YOUR_IP/minio-console/`

默认登录信息：

- **系统超级用户**: `admin@example.com` / `changethispassword123`
- **Traefik控制台**: `admin` / `admin123`

## 手动部署

如果需要手动控制部署过程：

### 1. 配置环境变量

```bash
# 复制环境变量模板
cp .env.ip.example .env

# 编辑 .env 文件，设置你的服务器IP
nano .env
```

修改以下关键配置：

```bash
SERVER_IP=192.168.1.100  # 替换为你的实际IP
ENABLE_HTTPS=false       # IP访问模式建议关闭HTTPS
```

### 2. 创建网络

```bash
docker network create traefik-public
```

### 3. 启动服务

```bash
# 启动 Traefik
docker-compose -f docker-compose.traefik.yml -f docker-compose.traefik.ip.yml up -d

# 启动主服务
docker-compose -f docker-compose.yml -f docker-compose.ip.yml up -d
```

## 架构说明

### IP访问模式特点

1. **双路由支持**: 每个服务都配置了IP和域名两套路由规则
2. **灵活SSL**: 可选择启用/禁用HTTPS，IP访问默认使用HTTP
3. **路径前缀**: IP访问使用路径前缀区分不同服务（如 `/traefik`, `/adminer`）
4. **向后兼容**: 有域名时可直接启用域名访问，无需重新部署

### 服务端口映射

| 服务          | IP访问路径                 | 域名访问                          | 内部端口 |
| ------------- | -------------------------- | --------------------------------- | -------- |
| Backend API   | `http://IP/`               | `http://api.domain.com`           | 8000     |
| Traefik       | `http://IP/traefik/`       | `http://traefik.domain.com`       | 8080     |
| Adminer       | `http://IP/adminer/`       | `http://adminer.domain.com`       | 8080     |
| MinIO Console | `http://IP/minio-console/` | `http://minio-console.domain.com` | 9001     |
| Redis         | `http://IP/redis/`         | `http://redis.domain.com`         | 6379     |

## 常见问题

### Q: 无法访问服务？

**A:** 检查以下项目：

1. 防火墙是否开放端口 80, 443
2. 服务是否正常启动: `docker-compose ps`
3. 查看日志: `docker-compose logs -f`

```bash
# 检查防火墙状态 (Ubuntu/CentOS)
sudo ufw status
# 或
sudo firewall-cmd --list-ports

# 开放端口
sudo ufw allow 80
sudo ufw allow 443
```

### Q: 如何后续添加域名访问？

**A:** 修改 `.env` 文件，添加域名配置：

```bash
DOMAIN=yourdomain.com
ENABLE_HTTPS=true
HTTPS_REDIRECT=https-redirect
EMAIL=admin@yourdomain.com
```

然后重新启动服务：

```bash
docker-compose -f docker-compose.yml -f docker-compose.ip.yml restart
```

### Q: 如何更改默认密码？

**A:** 修改 `.env` 文件中的以下配置：

```bash
FIRST_SUPERUSER_PASSWORD=your_new_password
TRAEFIK_PASSWORD=$(htpasswd -nb admin your_password)
POSTGRES_PASSWORD=your_db_password
REDIS_PASSWORD=your_redis_password
```

### Q: 数据持久化在哪里？

**A:** 数据存储在 Docker volumes：

- `app-db-data`: PostgreSQL 数据
- `redis-data`: Redis 数据
- `minio-data`: MinIO 对象存储数据
- `traefik-public-certificates`: SSL 证书

### Q: 如何备份数据？

**A:** 备份 Docker volumes：

```bash
# 创建备份目录
mkdir -p backup/$(date +%Y%m%d)

# 备份数据库
docker-compose exec db pg_dump -U $POSTGRES_USER $POSTGRES_DB > backup/$(date +%Y%m%d)/database.sql

# 备份 volumes
docker run --rm -v moldErp_app-db-data:/source -v $(pwd)/backup/$(date +%Y%m%d):/backup alpine tar czf /backup/db-data.tar.gz -C /source .
```

## 生产环境建议

1. **安全设置**:
   - 更改所有默认密码
   - 配置防火墙规则
   - 启用访问日志监控

2. **性能优化**:
   - 增加数据库连接池大小
   - 配置 Redis 内存限制
   - 设置合适的 worker 进程数

3. **备份策略**:
   - 定期备份数据库
   - 备份重要配置文件
   - 监控磁盘空间使用

4. **监控告警**:
   - 配置 Sentry 错误收集
   - 设置服务健康检查
   - 配置磁盘和内存告警

## 故障排除

### 服务启动失败

```bash
# 查看所有服务状态
docker-compose -f docker-compose.yml -f docker-compose.ip.yml ps

# 查看特定服务日志
docker-compose -f docker-compose.yml -f docker-compose.ip.yml logs backend

# 重启失败的服务
docker-compose -f docker-compose.yml -f docker-compose.ip.yml restart backend
```

### 网络连接问题

```bash
# 检查 Traefik 网络
docker network inspect traefik-public

# 重建网络
docker network rm traefik-public
docker network create traefik-public
```

### 清理和重建

```bash
# 完全清理
docker-compose -f docker-compose.yml -f docker-compose.ip.yml down -v
docker-compose -f docker-compose.traefik.yml -f docker-compose.traefik.ip.yml down -v

# 清理镜像
docker system prune -a

# 重新部署
./deploy-ip.sh YOUR_IP
```
