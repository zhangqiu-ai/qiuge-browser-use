# 使用服务器端脚本的部署方案
# 本地只负责构建和传输，服务器执行部署

param(
    [string]$ConfigFile = "config\deploy-config.ps1",
    [switch]$SkipBuild = $false,
    [switch]$ShowLogs = $false,
    [switch]$UploadScripts = $false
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

Write-Host "=== Mold ERP 服务器脚本部署方案 ===" -ForegroundColor Magenta
Write-Host "目标服务器: $($DEPLOY_CONFIG.ServerHost)" -ForegroundColor White
Write-Host "应用路径: $($DEPLOY_CONFIG.AppPath)" -ForegroundColor White
Write-Host ""

# 上传服务器脚本
function Upload-ServerScripts {
    Write-Host "上传服务器端脚本..." -ForegroundColor Cyan
    
    $serverDir = Split-Path $PSScriptRoot -Parent
    $serverScriptsDir = Join-Path $serverDir "server-scripts"
    $scriptsPath = "$($DEPLOY_CONFIG.AppPath)/scripts"
    
    if (-not (Test-Path $serverScriptsDir)) {
        Write-Error "服务器脚本目录不存在: $serverScriptsDir"
        exit 1
    }
    
    try {
        # 创建服务器脚本目录
        Write-Host "创建服务器脚本目录..." -ForegroundColor Yellow
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" "sudo mkdir -p $scriptsPath && sudo chown $($DEPLOY_CONFIG.ServerUser):$($DEPLOY_CONFIG.ServerUser) $scriptsPath"
        
        # 上传所有脚本文件
        Write-Host "上传脚本文件..." -ForegroundColor Yellow
        $scriptFiles = Get-ChildItem -Path $serverScriptsDir -Filter "*.sh"
        foreach ($file in $scriptFiles) {
            scp $file.FullName "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost):$scriptsPath/"
            Write-Host "  ✓ $($file.Name)" -ForegroundColor Green
        }
        
        # 设置脚本执行权限
        Write-Host "设置脚本权限..." -ForegroundColor Yellow
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" "chmod +x $scriptsPath/*.sh"
        
        Write-Host "✓ 服务器脚本上传完成" -ForegroundColor Green
    }
    catch {
        Write-Error "服务器脚本上传失败: $_"
        exit 1
    }
}

# 上传配置文件
function Upload-ConfigFiles {
    Write-Host "上传配置文件..." -ForegroundColor Cyan
    
    $serverDir = Split-Path $PSScriptRoot -Parent
    
    try {
        # 上传docker-compose.prod.yml
        $composeFile = Join-Path $serverDir "docker-compose.prod.yml"
        if (Test-Path $composeFile) {
            scp $composeFile "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost):$($DEPLOY_CONFIG.AppPath)/"
            Write-Host "  ✓ docker-compose.prod.yml" -ForegroundColor Green
        }
        
        # 创建.env示例文件
        $envExample = @"
# 数据库配置
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_postgres_password
POSTGRES_DB=mold_erp

# Redis配置  
REDIS_PASSWORD=your_redis_password

# MinIO配置
MINIO_ROOT_USER=admin
MINIO_ROOT_PASSWORD=your_minio_password

# 应用配置
SECRET_KEY=your_secret_key_here
FIRST_SUPERUSER=admin@example.com
FIRST_SUPERUSER_PASSWORD=your_admin_password

# 环境配置
ENVIRONMENT=production
"@
        
        $tempEnvFile = Join-Path $env:TEMP ".env.example"
        $envExample | Out-File -FilePath $tempEnvFile -Encoding UTF8
        scp $tempEnvFile "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost):$($DEPLOY_CONFIG.AppPath)/"
        Remove-Item $tempEnvFile
        Write-Host "  ✓ .env.example" -ForegroundColor Green
        
        Write-Host "✓ 配置文件上传完成" -ForegroundColor Green
    }
    catch {
        Write-Error "配置文件上传失败: $_"
        exit 1
    }
}

# 构建和传输镜像
function Build-And-Transfer-Image {
    Write-Host "构建和传输镜像..." -ForegroundColor Cyan
    
    $buildScript = Join-Path $PSScriptRoot "build-and-deploy.ps1"
    
    if ($SkipBuild) {
        & $buildScript -ConfigFile $ConfigFile -SkipBuild
    } else {
        & $buildScript -ConfigFile $ConfigFile
    }
    
    if ($LASTEXITCODE -ne 0) {
        Write-Error "镜像构建和传输失败"
        exit 1
    }
}

# 执行服务器端部署
function Execute-ServerDeployment {
    Write-Host "执行服务器端部署..." -ForegroundColor Cyan
    
    $scriptsPath = "$($DEPLOY_CONFIG.AppPath)/scripts"
    $deployScript = "$scriptsPath/deploy.sh"
    
    try {
        Write-Host "运行服务器端部署脚本..." -ForegroundColor Yellow
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" "bash $deployScript"
        
        if ($LASTEXITCODE -ne 0) {
            throw "服务器端部署失败"
        }
        
        Write-Host "✓ 服务器端部署成功" -ForegroundColor Green
    }
    catch {
        Write-Error "服务器端部署失败: $_"
        exit 1
    }
}

# 显示服务日志
function Show-ServiceLogs {
    if (-not $ShowLogs) {
        return
    }
    
    Write-Host "显示服务实时日志..." -ForegroundColor Cyan
    Write-Host "按 Ctrl+C 退出日志查看" -ForegroundColor Yellow
    
    $scriptsPath = "$($DEPLOY_CONFIG.AppPath)/scripts"
    $manageScript = "$scriptsPath/manage-service.sh"
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" "bash $manageScript logs 50"
    }
    catch {
        Write-Host "日志查看已退出" -ForegroundColor Yellow
    }
}

# 主函数
function Main {
    # 步骤1: 上传服务器脚本（可选）
    if ($UploadScripts) {
        Write-Host "步骤 1/5: 上传服务器脚本" -ForegroundColor Blue
        Upload-ServerScripts
        Write-Host ""
    }
    
    # 步骤2: 上传配置文件
    Write-Host "步骤 2/5: 上传配置文件" -ForegroundColor Blue  
    Upload-ConfigFiles
    Write-Host ""
    
    # 步骤3: 构建和传输镜像
    Write-Host "步骤 3/5: 构建和传输镜像" -ForegroundColor Blue
    Build-And-Transfer-Image
    Write-Host ""
    
    # 步骤4: 执行服务器端部署
    Write-Host "步骤 4/5: 执行服务器端部署" -ForegroundColor Blue
    Execute-ServerDeployment
    Write-Host ""
    
    # 步骤5: 显示日志（可选）
    if ($ShowLogs) {
        Write-Host "步骤 5/5: 显示服务日志" -ForegroundColor Blue
        Show-ServiceLogs
    }
    
    Write-Host ""
    Write-Host "=== 部署完成！ ===" -ForegroundColor Green
    Write-Host ""
    Write-Host "后续管理命令：" -ForegroundColor Yellow
    Write-Host "  查看状态: ssh $($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost) 'bash $($DEPLOY_CONFIG.AppPath)/scripts/manage-service.sh status'" -ForegroundColor Cyan
    Write-Host "  查看日志: ssh $($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost) 'bash $($DEPLOY_CONFIG.AppPath)/scripts/manage-service.sh logs'" -ForegroundColor Cyan
    Write-Host "  重启服务: ssh $($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost) 'bash $($DEPLOY_CONFIG.AppPath)/scripts/manage-service.sh restart'" -ForegroundColor Cyan
}

# 脚本入口
try {
    Main
}
catch {
    Write-Host ""
    Write-Error "部署失败: $_"
    exit 1
}