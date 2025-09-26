# 服务器管理脚本
# 用于管理远程服务器上的应用服务

param(
    [string]$ConfigFile = "config\deploy-config.ps1",
    [ValidateSet("status", "logs", "restart", "stop", "start")]
    [string]$Action = "status",
    [int]$LogLines = 50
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

# 执行远程命令的通用函数
function Invoke-RemoteCommand {
    param([string]$Commands, [string]$Description)
    
    Write-Host $Description -ForegroundColor Cyan
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $Commands
        if ($LASTEXITCODE -ne 0) {
            throw "命令执行失败"
        }
    }
    catch {
        Write-Error "$Description 失败: $_"
        exit 1
    }
}

# 查看服务状态
function Show-ServiceStatus {
    $statusCommands = @(
        "cd $($DEPLOY_CONFIG.AppPath)",
        "echo '=== Docker Compose 服务状态 ==='",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) ps 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) ps",
        "echo ''",
        "echo '=== 系统资源使用情况 ==='",
        "echo 'CPU 和内存:'",
        "free -h",
        "echo ''",
        "echo 'Docker 磁盘使用:'",
        "sudo docker system df"
    )
    
    $commands = $statusCommands -join " && "
    Invoke-RemoteCommand $commands "检查服务状态"
}

# 查看服务日志
function Show-ServiceLogs {
    $logCommands = @(
        "cd $($DEPLOY_CONFIG.AppPath)",
        "echo '=== Backend 服务日志 (最后 $LogLines 行) ==='",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) logs --tail=$LogLines $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) logs --tail=$LogLines $($DEPLOY_CONFIG.ServiceName)"
    )
    
    $commands = $logCommands -join " && "
    Invoke-RemoteCommand $commands "查看服务日志"
}

# 重启服务
function Restart-Service {
    $restartCommands = @(
        "cd $($DEPLOY_CONFIG.AppPath)",
        "echo '重启 $($DEPLOY_CONFIG.ServiceName) 服务...'",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) restart $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) restart $($DEPLOY_CONFIG.ServiceName)",
        "echo '等待服务启动...'",
        "sleep 5",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) ps $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) ps $($DEPLOY_CONFIG.ServiceName)"
    )
    
    $commands = $restartCommands -join " && "
    Invoke-RemoteCommand $commands "重启服务"
}

# 停止服务
function Stop-Service {
    $stopCommands = @(
        "cd $($DEPLOY_CONFIG.AppPath)",
        "echo '停止 $($DEPLOY_CONFIG.ServiceName) 服务...'",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) stop $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) stop $($DEPLOY_CONFIG.ServiceName)",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) ps $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) ps $($DEPLOY_CONFIG.ServiceName)"
    )
    
    $commands = $stopCommands -join " && "
    Invoke-RemoteCommand $commands "停止服务"
}

# 启动服务
function Start-Service {
    $startCommands = @(
        "cd $($DEPLOY_CONFIG.AppPath)",
        "echo '启动 $($DEPLOY_CONFIG.ServiceName) 服务...'",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) up -d $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) up -d $($DEPLOY_CONFIG.ServiceName)",
        "echo '等待服务启动...'",
        "sleep 5",
        "sudo docker compose -f $($DEPLOY_CONFIG.ComposeFile) ps $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || sudo docker-compose -f $($DEPLOY_CONFIG.ComposeFile) ps $($DEPLOY_CONFIG.ServiceName)"
    )
    
    $commands = $startCommands -join " && "
    Invoke-RemoteCommand $commands "启动服务"
}

# 主函数
function Main {
    Write-Host "=== Mold ERP 服务器管理 ===" -ForegroundColor Magenta
    Write-Host "服务器: $($DEPLOY_CONFIG.ServerHost)" -ForegroundColor White
    Write-Host "操作: $Action" -ForegroundColor White
    Write-Host ""
    
    switch ($Action) {
        "status" { Show-ServiceStatus }
        "logs" { Show-ServiceLogs }
        "restart" { Restart-Service }
        "stop" { Stop-Service }
        "start" { Start-Service }
        default { 
            Write-Error "未知操作: $Action"
            exit 1
        }
    }
    
    Write-Host ""
    Write-Host "操作完成！" -ForegroundColor Green
}

# 显示帮助信息
function Show-Help {
    Write-Host "Mold ERP 服务器管理脚本" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "用法:" -ForegroundColor White
    Write-Host "  .\server-manage.ps1 -Action <action> [-LogLines <number>]" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "可用操作:" -ForegroundColor White
    Write-Host "  status   - 查看服务状态和资源使用情况" -ForegroundColor Yellow
    Write-Host "  logs     - 查看服务日志" -ForegroundColor Yellow
    Write-Host "  restart  - 重启服务" -ForegroundColor Yellow
    Write-Host "  stop     - 停止服务" -ForegroundColor Yellow
    Write-Host "  start    - 启动服务" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "示例:" -ForegroundColor White
    Write-Host "  .\server-manage.ps1 -Action status" -ForegroundColor Yellow
    Write-Host "  .\server-manage.ps1 -Action logs -LogLines 100" -ForegroundColor Yellow
}

# 脚本入口
if ($args -contains "-h" -or $args -contains "--help") {
    Show-Help
    exit 0
}

try {
    Main
}
catch {
    Write-Host ""
    Write-Error "操作失败: $_"
    exit 1
}