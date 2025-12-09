# QiuGe Helper 简化部署指南

## 概述

简化的部署方案：本地只负责构建和上传镜像，服务器端手动执行部署。

## 部署流程

### 1. 本地构建和上传镜像

```powershell
# 在Windows本地执行
cd E:\FixedGear\SystemUpdate\Projects\mold-erp\server
.\scripts\build-and-upload.ps1

# 如果跳过构建（镜像已存在）
.\scripts\build-and-upload.ps1 -SkipBuild
```

### 2. 服务器端部署

#### 首次部署

```bash
# 1. 登录服务器
ssh ecs-user@47.116.21.233

# 2. 上传部署脚本
# 将 deploy.sh 和 docker-compose.prod.yml 上传到服务器
# 可以使用 scp 或者其他方式

# 3. 准备配置文件
cd /root/code/mold-erp
cp .env.example .env
nano .env  # 编辑配置

# 4. 设置脚本权限
chmod +x prod.deploy.sh

# 5. 完整部署
./prod.deploy.sh deploy
```

#### 日常更新

```bash
# 登录服务器
ssh ecs-user@47.116.21.233

# 选择操作：

# 仅导入新镜像
./prod.deploy.sh import

# 完整部署（导入镜像+重启服务）
./prod.deploy.sh deploy

# 快速更新（导入镜像并重启所有服务）
./prod.update.sh

# 重启服务
./prod.deploy.sh restart

# 查看状态
./prod.deploy.sh status

# 查看日志
./prod.deploy.sh logs

# 查看更多日志
./prod.deploy.sh logs 100
```

## 文件说明

### 本地文件

- `scripts/build-and-upload.ps1` - Windows构建上传脚本
- `docker-compose.prod.yml` - 生产环境配置
- `.env.example` - 环境变量模板

### 服务器文件

- `prod.deploy.sh` - 服务器部署脚本（完整功能）
- `prod.update.sh` - 快速更新脚本（导入镜像并重启）
- `.env` - 环境变量配置（需要手动创建）

## 配置说明

### .env 文件示例

```bash
# 数据库配置
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_postgres_password
POSTGRES_DB=qiuge_helper

# Redis配置
REDIS_PASSWORD=your_redis_password

# MinIO配置 (必需 - 否则MinIO无法启动)
MINIO_ROOT_USER=admin
MINIO_ROOT_PASSWORD=your_minio_password

# 应用配置
SECRET_KEY=your_secret_key_here
FIRST_SUPERUSER=admin@example.com
FIRST_SUPERUSER_PASSWORD=your_admin_password

# 环境配置
ENVIRONMENT=production
```

### 重要环境变量说明

**必需的环境变量** - 缺少这些变量会导致服务无法启动：

1. **数据库变量**:
   - `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`

2. **MinIO变量** (重要 - MinIO和Adminer启动失败的主要原因):
   - `MINIO_ROOT_USER` - MinIO管理员用户名
   - `MINIO_ROOT_PASSWORD` - MinIO管理员密码

3. **应用核心变量**:
   - `SECRET_KEY`, `FIRST_SUPERUSER`, `FIRST_SUPERUSER_PASSWORD`

## 访问地址

部署完成后，可以通过以下地址访问：

- **API文档**: http://47.116.21.233:8000/docs
- **API健康检查**: http://47.116.21.233:8000/api/v1/utils/health-check/
- **数据库管理**: http://47.116.21.233:8080
- **MinIO控制台**: http://47.116.21.233:9001

## 故障排除

### 常见问题

1. **镜像导入失败**

   ```bash
   # 检查镜像文件是否存在
   ls -la /home/root/docker-images/

   # 手动导入
   sudo docker load < /home/root/docker-images/qiuge_helper-backend-latest.tar
   ```

2. **服务启动失败**

   ```bash
   # 查看详细日志
   ./prod.deploy.sh logs 100

   # 检查配置文件
   cat .env
   ```

3. **端口冲突**

   ```bash
   # 检查端口占用
   netstat -tlnp | grep :8000

   # 停止冲突服务
   sudo docker compose down
   ```

## 优势

- ✅ **简单可靠**: 避免复杂的SSH命令传输
- ✅ **权限清晰**: 服务器端脚本本地执行，权限明确
- ✅ **易于调试**: 可以直接在服务器上运行和调试
- ✅ **配置分离**: 应用配置通过.env文件管理
- ✅ **手动控制**: 部署时机和过程完全手动控制
