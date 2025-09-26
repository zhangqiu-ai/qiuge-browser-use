# 一键部署脚本
# 包含构建、传输、导入和重启服务的完整流程

param(
    [string]$ConfigFile = "config\deploy-config.ps1",
    [switch]$SkipBuild = $false,
    [switch]$ShowLogs = $false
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

# 重启服务器上的服务
function Restart-RemoteService {
    Write-Host "重启服务器上的应用服务..." -ForegroundColor Cyan
    
    # 使用数组而不是here-string来避免换行符问题
    $commands = @(
        "sudo mkdir -p $($DEPLOY_CONFIG.AppPath)",
        "sudo chown $($DEPLOY_CONFIG.ServerUser):$($DEPLOY_CONFIG.ServerUser) $($DEPLOY_CONFIG.AppPath)",
        "cd $($DEPLOY_CONFIG.AppPath)",
        "echo '停止现有服务...'",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) down $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) down $($DEPLOY_CONFIG.ServiceName)",
        "echo '启动新服务...'", 
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) up -d $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) up -d $($DEPLOY_CONFIG.ServiceName)",
        "echo '等待服务启动...'",
        "sleep 5",
        "echo '检查服务状态...'",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) ps $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) ps $($DEPLOY_CONFIG.ServiceName)"
    )
    
    $commandString = $commands -join " && "
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $commandString
        
        if ($LASTEXITCODE -ne 0) {
            throw "服务重启失败"
        }
        
        Write-Host "✓ 服务重启成功" -ForegroundColor Green
    }
    catch {
        Write-Error "服务重启失败: $_"
        exit 1
    }
}

# 检查服务健康状态
function Check-ServiceHealth {
    Write-Host "检查服务健康状态..." -ForegroundColor Cyan
    
    $healthCommands = @(
        "cd $($DEPLOY_CONFIG.AppPath)",
        "echo '=== 服务状态 ==='",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) ps 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) ps",
        "echo ''",
        "echo '=== Backend 服务日志 (最后10行) ==='",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) logs --tail=10 $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) logs --tail=10 $($DEPLOY_CONFIG.ServiceName)"
    )
    
    $healthCommandString = $healthCommands -join " && "
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $healthCommandString
        Write-Host "✓ 健康检查完成" -ForegroundColor Green
    }
    catch {
        Write-Warning "健康检查失败，但不影响部署流程"
    }
}

# 显示服务日志
function Show-ServiceLogs {
    if (-not $ShowLogs) {
        return
    }
    
    Write-Host "显示服务实时日志..." -ForegroundColor Cyan
    Write-Host "按 Ctrl+C 退出日志查看" -ForegroundColor Yellow
    
    $logCommand = "cd $($DEPLOY_CONFIG.AppPath) && sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) logs -f $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) logs -f $($DEPLOY_CONFIG.ServiceName)"
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $logCommand
    }
    catch {
        Write-Host "日志查看已退出" -ForegroundColor Yellow
    }
}

# 主函数
function Main {
    Write-Host "=== Mold ERP 一键部署脚本 ===" -ForegroundColor Magenta
    Write-Host "目标服务器: $($DEPLOY_CONFIG.ServerHost)" -ForegroundColor White
    Write-Host "应用路径: $($DEPLOY_CONFIG.AppPath)" -ForegroundColor White
    Write-Host ""
    
    # 步骤1: 构建和传输镜像
    Write-Host "步骤 1/3: 构建和传输镜像" -ForegroundColor Blue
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
    
    Write-Host ""
    
    # 步骤2: 重启服务
    Write-Host "步骤 2/3: 重启应用服务" -ForegroundColor Blue
    Restart-RemoteService
    
    Write-Host ""
    
    # 步骤3: 健康检查
    Write-Host "步骤 3/3: 健康检查" -ForegroundColor Blue
    Check-ServiceHealth
    
    Write-Host ""
    Write-Host "=== 一键部署完成！ ===" -ForegroundColor Green
    Write-Host "应用已成功部署并重启" -ForegroundColor White
    Write-Host ""
    
    # 可选: 显示实时日志
    Show-ServiceLogs
}

# 脚本入口
try {
    Main
}
catch {
    Write-Host ""
    Write-Error "一键部署失败: $_"
    exit 1
}