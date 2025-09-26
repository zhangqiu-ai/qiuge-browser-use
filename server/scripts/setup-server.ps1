# 服务器初始化脚本
# 用于首次设置服务器环境和复制配置文件

param(
    [string]$ConfigFile = "config\deploy-config.ps1"
)

# 设置错误处理
$ErrorActionPreference = "Stop"

# 加载配置文件
$ConfigPath = Join-Path $PSScriptRoot "..\$ConfigFile"
if (-not (Test-Path $ConfigPath)) {
    Write-Error "配置文件不存在: $ConfigPath"
    exit 1
}

. $ConfigPath

Write-Host "=== Mold ERP 服务器初始化 ===" -ForegroundColor Magenta
Write-Host "目标服务器: $($DEPLOY_CONFIG.ServerHost)" -ForegroundColor White
Write-Host "应用目录: $($DEPLOY_CONFIG.AppPath)" -ForegroundColor White
Write-Host ""

# 检查连接
function Test-ServerConnection {
    Write-Host "测试服务器连接..." -ForegroundColor Yellow
    $testResult = Test-NetConnection $DEPLOY_CONFIG.ServerHost -Port 22 -WarningAction SilentlyContinue
    if (-not $testResult.TcpTestSucceeded) {
        Write-Error "无法连接到服务器: $($DEPLOY_CONFIG.ServerHost):22"
        exit 1
    }
    Write-Host "✓ 服务器连接正常" -ForegroundColor Green
}

# 创建服务器目录结构
function Setup-ServerDirectories {
    Write-Host "创建服务器目录结构..." -ForegroundColor Cyan
    
    $setupCommands = @"
echo '创建应用目录...' &&
sudo mkdir -p $($DEPLOY_CONFIG.AppPath) &&
sudo chown $($DEPLOY_CONFIG.ServerUser):$($DEPLOY_CONFIG.ServerUser) $($DEPLOY_CONFIG.AppPath) &&
echo '创建镜像存储目录...' &&
sudo mkdir -p $($DEPLOY_CONFIG.ServerPath) &&
sudo chown $($DEPLOY_CONFIG.ServerUser):$($DEPLOY_CONFIG.ServerUser) $($DEPLOY_CONFIG.ServerPath) &&
echo '目录创建完成！'
"@
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $setupCommands
        
        if ($LASTEXITCODE -ne 0) {
            throw "目录创建失败"
        }
        
        Write-Host "✓ 目录结构创建成功" -ForegroundColor Green
    }
    catch {
        Write-Error "目录创建失败: $_"
        exit 1
    }
}

# 复制配置文件到服务器
function Copy-ConfigFiles {
    Write-Host "复制配置文件到服务器..." -ForegroundColor Cyan
    
    try {
        # 复制docker-compose.prod.yml
        $serverDir = Split-Path $PSScriptRoot -Parent
        $composeFile = Join-Path $serverDir "docker-compose.prod.yml"
        
        if (-not (Test-Path $composeFile)) {
            throw "docker-compose.prod.yml文件不存在: $composeFile"
        }
        
        Write-Host "上传docker-compose.prod.yml..." -ForegroundColor Yellow
        scp $composeFile "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost):$($DEPLOY_CONFIG.AppPath)/"
        
        if ($LASTEXITCODE -ne 0) {
            throw "配置文件复制失败"
        }
        
        Write-Host "✓ 配置文件复制成功" -ForegroundColor Green
    }
    catch {
        Write-Error "配置文件复制失败: $_"
        exit 1
    }
}

# 检查Docker环境
function Check-DockerEnvironment {
    Write-Host "检查服务器Docker环境..." -ForegroundColor Cyan
    
    $checkCommands = @"
echo '检查Docker版本...' &&
sudo docker --version &&
echo '检查Docker Compose版本...' &&
sudo docker-compose --version &&
echo '检查Docker服务状态...' &&
sudo systemctl status docker --no-pager &&
echo 'Docker环境检查完成！'
"@
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $checkCommands
        Write-Host "✓ Docker环境检查完成" -ForegroundColor Green
    }
    catch {
        Write-Warning "Docker环境检查失败，请确保Docker已正确安装"
    }
}

# 创建示例环境变量文件
function Create-EnvExample {
    Write-Host "创建示例环境变量文件..." -ForegroundColor Cyan
    
    $envContent = @"
# 数据库配置
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_password_here
POSTGRES_DB=mold_erp

# Redis配置
REDIS_PASSWORD=your_redis_password_here

# MinIO配置
MINIO_ROOT_USER=admin
MINIO_ROOT_PASSWORD=your_minio_password_here

# 应用配置
SECRET_KEY=your_secret_key_here
FIRST_SUPERUSER=admin@example.com
FIRST_SUPERUSER_PASSWORD=your_admin_password_here

# 域名配置（如果需要）
DOMAIN=your-domain.com
FRONTEND_HOST=https://your-domain.com

# 环境配置
ENVIRONMENT=production
"@
    
    $createEnvCommands = @"
cd $($DEPLOY_CONFIG.AppPath) &&
echo '创建.env示例文件...' &&
cat > .env.example << 'EOF'
$envContent
EOF
echo '.env示例文件创建完成！'
echo '请复制.env.example为.env并修改配置：'
echo 'cp .env.example .env'
echo 'nano .env'
"@
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $createEnvCommands
        Write-Host "✓ 环境变量示例文件创建成功" -ForegroundColor Green
    }
    catch {
        Write-Warning "环境变量文件创建失败"
    }
}

# 主函数
function Main {
    Test-ServerConnection
    Setup-ServerDirectories
    Copy-ConfigFiles
    Check-DockerEnvironment
    Create-EnvExample
    
    Write-Host ""
    Write-Host "=== 服务器初始化完成！ ===" -ForegroundColor Green
    Write-Host ""
    Write-Host "后续步骤：" -ForegroundColor Yellow
    Write-Host "1. 登录服务器配置环境变量：" -ForegroundColor White
    Write-Host "   ssh $($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" -ForegroundColor Cyan
    Write-Host "   cd $($DEPLOY_CONFIG.AppPath)" -ForegroundColor Cyan
    Write-Host "   cp .env.example .env" -ForegroundColor Cyan
    Write-Host "   nano .env" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "2. 运行部署脚本：" -ForegroundColor White
    Write-Host "   .\scripts\quick-deploy.ps1" -ForegroundColor Cyan
}

# 脚本入口
try {
    Main
}
catch {
    Write-Host ""
    Write-Error "服务器初始化失败: $_"
    exit 1
}