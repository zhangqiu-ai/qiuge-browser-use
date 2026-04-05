# 秋割助手文档网站

秋割助手（QiuGe Helper）文档网站，使用 Docusaurus 构建。

## 开发环境（Windows）

### 本地开发

```powershell
# 安装依赖
npm install

# 启动开发服务器（端口 3008）
npm start
```

### 构建 Docker 镜像

#### 方式一：构建并保存为 tar 文件（推荐，适用于无法访问 Docker Hub 的服务器）

```powershell
# 构建并保存镜像为 tar 文件
.\build-and-save.ps1

# 或指定版本号
.\build-and-save.ps1 v1.0.0
```

#### 方式二：构建并推送到 Docker Hub

```powershell
# 1. 登录 Docker Hub
docker login

# 2. 构建并推送镜像
.\build-and-push.ps1

# 或指定版本号
.\build-and-push.ps1 v1.0.0
```

**注意**：首次使用 PowerShell 脚本需要设置执行策略：

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

## 生产环境（Docker）

### 方式一：通过 SSH 上传镜像（推荐，适用于无法访问 Docker Hub 的服务器）

#### 1. 本地构建并保存镜像

```powershell
# 构建并保存镜像为 tar 文件
.\build-and-save.ps1
```

#### 2. 上传镜像到服务器

```powershell
# 编辑 upload-to-server.ps1，配置服务器信息（用户名、IP、路径）
# 然后执行上传
.\upload-to-server.ps1

# 或指定版本号
.\upload-to-server.ps1 v1.0.0
```

#### 3. 在服务器上部署

```bash
# SSH 连接到服务器
ssh user@server

# 进入项目目录
cd /opt/qiuge-helper/docs-website

# 方式 A: 使用部署脚本（推荐）
chmod +x deploy-on-server.sh
./deploy-on-server.sh

# 方式 B: 手动执行
docker load -i qiuge-helper-docs-latest.tar
docker-compose down
docker-compose up -d
```

#### 4. 访问网站

访问：`http://你的服务器IP:3008`

### 方式二：通过 Docker Hub（需要服务器能访问 Docker Hub）

1. **上传文件到服务器**
   - `docker-compose.yml`

2. **部署命令**

```bash
# 拉取最新镜像并启动
docker-compose pull
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

3. **访问网站**

访问：`http://你的服务器IP:3008`

### 更新部署

#### 使用方式一（SSH 上传）

```powershell
# 在本地执行
.\build-and-save.ps1
.\upload-to-server.ps1

# 在服务器上执行
./deploy-on-server.sh
```

#### 使用方式二（Docker Hub）

```bash
# 在服务器上执行
docker-compose pull
docker-compose down
docker-compose up -d
```

## 配置文件说明

- `Dockerfile` - Docker 镜像构建文件
- `docker-compose.yml` - Docker Compose 配置
- `nginx.conf` - Nginx 配置文件
- `build-and-save.ps1` - Windows 构建并保存镜像脚本（推荐）
- `build-and-push.ps1` - Windows 构建并推送到 Docker Hub 脚本
- `upload-to-server.ps1` - Windows 上传镜像到服务器脚本
- `deploy-on-server.sh` - 服务器端部署脚本

## 镜像信息

- 本地镜像名称: `qiuge-helper-docs:latest`
- Docker Hub: `zhangqiuai/qiuge-helper-docs`（可选）
- 默认端口: `3008`
