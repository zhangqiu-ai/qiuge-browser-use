# Mold ERP 服务器部署指南

## 概述

本指南描述了如何使用Windows本地环境构建Docker镜像并部署到云端服务器的完整流程。

## 架构说明

```
Windows本地 → Docker构建 → SCP传输 → Linux服务器 → 容器运行
    UV开发     完整镜像    压缩传输    镜像导入    生产运行
```

## 前置要求

### 本地环境 (Windows)

- Docker Desktop
- PowerShell 5.0+
- SSH客户端 (Windows 10/11自带)
- Git (可选，用于版本控制)

### 服务器环境 (Linux)

- Docker
- Docker Compose
- SSH服务

## 快速开始

### 1. 配置部署参数

编辑 `config/deploy-config.ps1` 文件：

```powershell
$global:DEPLOY_CONFIG = @{
    ImageName = "mold-erp-backend"
    Tag = "latest"
    ServerUser = "your-username"      # 修改为实际用户名
    ServerHost = "your-server-ip"     # 修改为实际服务器IP
    ServerPath = "/home/your-username/docker-images"
    AppPath = "/home/your-username/mold-erp"
    ComposeFile = "docker-compose.prod.yml"
    ServiceName = "backend"
}
```

### 2. 配置SSH免密登录

```powershell
# 生成SSH密钥对
ssh-keygen -t rsa -b 4096

# 查看公钥
Get-Content $env:USERPROFILE\.ssh\id_rsa.pub

# 手动将公钥添加到服务器的 ~/.ssh/authorized_keys 文件
```

### 3. 一键部署

```powershell
cd E:\FixedGear\SystemUpdate\Projects\mold-erp\server
.\scripts\quick-deploy.ps1
```

## 详细使用说明

### 可用脚本

#### 1. build-and-deploy.ps1

**功能**: 构建镜像并传输到服务器
**用法**:

```powershell
.\scripts\build-and-deploy.ps1                    # 完整构建和传输
.\scripts\build-and-deploy.ps1 -SkipBuild         # 跳过构建，仅传输现有镜像
```

#### 2. quick-deploy.ps1

**功能**: 一键部署（构建+传输+重启服务）
**用法**:

```powershell
.\scripts\quick-deploy.ps1                        # 完整部署流程
.\scripts\quick-deploy.ps1 -SkipBuild             # 跳过构建
.\scripts\quick-deploy.ps1 -ShowLogs              # 部署后显示实时日志
```

#### 3. server-manage.ps1

**功能**: 管理远程服务
**用法**:

```powershell
.\scripts\server-manage.ps1 -Action status        # 查看服务状态
.\scripts\server-manage.ps1 -Action logs          # 查看服务日志
.\scripts\server-manage.ps1 -Action restart       # 重启服务
.\scripts\server-manage.ps1 -Action stop          # 停止服务
.\scripts\server-manage.ps1 -Action start         # 启动服务
.\scripts\server-manage.ps1 -Action logs -LogLines 100  # 查看更多日志行数
```

### 文件结构

```
server/
├── config/
│   └── deploy-config.ps1              # 部署配置文件
├── scripts/
│   ├── build-and-deploy.ps1           # 构建和传输脚本
│   ├── quick-deploy.ps1               # 一键部署脚本
│   └── server-manage.ps1              # 服务器管理脚本
├── backend/
│   ├── Dockerfile                     # 本地构建用Dockerfile
│   └── ...
├── docker-compose.yml                 # 本地开发配置
├── docker-compose.prod.yml            # 生产环境配置
└── README-DEPLOYMENT.md               # 本文档
```

### 配置说明

#### docker-compose.prod.yml 主要变化

1. **backend和prestart服务**:
   - 移除了 `build` 配置
   - 使用固定镜像名 `mold-erp-backend:latest`
   - 依赖关系保持不变

2. **其他服务**: 保持原有配置不变

#### 部署流程详解

1. **本地构建**: 使用UV创建包含所有依赖的Docker镜像
2. **镜像导出**: 将镜像保存为压缩的tar文件
3. **SCP传输**: 通过SSH将压缩文件传输到服务器
4. **远程导入**: 在服务器上解压并导入镜像
5. **服务重启**: 重启Docker Compose服务
6. **健康检查**: 验证服务运行状态

## 故障排除

### 常见问题

#### 1. SSH连接失败

```powershell
# 测试SSH连接
ssh your-username@your-server-ip

# 检查SSH密钥
ls $env:USERPROFILE\.ssh\
```

#### 2. Docker构建失败

```powershell
# 检查Docker是否运行
docker info

# 查看构建详细信息
docker build -t mold-erp-backend:latest ./backend --no-cache
```

#### 3. 服务启动失败

```powershell
# 查看服务状态
.\scripts\server-manage.ps1 -Action status

# 查看详细日志
.\scripts\server-manage.ps1 -Action logs -LogLines 100
```

#### 4. 文件传输失败

- 检查服务器磁盘空间
- 确认网络连接稳定
- 验证服务器目录权限

### 日志查看

#### 本地日志

PowerShell脚本会显示详细的执行过程，包括：

- 前置检查结果
- 构建进度
- 传输状态
- 远程执行结果

#### 服务器日志

```powershell
# 查看应用日志
.\scripts\server-manage.ps1 -Action logs

# 查看Docker Compose状态
ssh your-username@your-server-ip "cd /path/to/app && docker-compose -f docker-compose.prod.yml ps"
```

## 性能优化

### 减少传输时间

1. 优化Dockerfile层级结构
2. 使用.dockerignore排除不必要文件
3. 定期清理无用镜像

### 加快部署速度

1. 仅在必要时重新构建镜像
2. 使用 `-SkipBuild` 参数跳过构建
3. 并行执行非依赖操作

## 安全建议

1. **SSH密钥管理**:
   - 定期更换SSH密钥
   - 使用强密码保护私钥
   - 限制SSH登录IP范围

2. **服务器安全**:
   - 定期更新系统和Docker
   - 配置防火墙规则
   - 使用非root用户运行服务

3. **镜像安全**:
   - 定期更新基础镜像
   - 扫描已知漏洞
   - 不在镜像中包含敏感信息

## 版本控制

建议将部署脚本纳入版本控制，但排除敏感配置：

```gitignore
# .gitignore
config/deploy-config.ps1
*.env
```

可以创建 `config/deploy-config.ps1.example` 作为配置模板。
