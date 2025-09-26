# 测试Docker环境脚本
# 用于检查服务器上的Docker和Docker Compose版本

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

Write-Host "=== Docker 环境测试 ===" -ForegroundColor Magenta
Write-Host "服务器: $($DEPLOY_CONFIG.ServerHost)" -ForegroundColor White
Write-Host ""

# 测试Docker命令
function Test-DockerCommands {
    Write-Host "测试Docker命令..." -ForegroundColor Cyan
    
    $testCommands = @(
        "echo '=== Docker版本 ==='",
        "sudo docker --version",
        "echo ''",
        "echo '=== 测试Docker Compose命令 ==='",
        "echo '尝试新版本 docker compose:'",
        "sudo docker compose version 2>/dev/null && echo 'docker compose 可用' || echo 'docker compose 不可用'",
        "echo '尝试旧版本 docker-compose:'",
        "sudo docker-compose --version 2>/dev/null && echo 'docker-compose 可用' || echo 'docker-compose 不可用'",
        "echo ''",
        "echo '=== Docker服务状态 ==='",
        "sudo systemctl status docker --no-pager -l",
        "echo ''",
        "echo '=== 当前用户和权限 ==='",
        "whoami",
        "id",
        "groups",
        "echo ''",
        "echo '=== 目录权限检查 ==='",
        "ls -la $($DEPLOY_CONFIG.AppPath) 2>/dev/null || echo '应用目录不存在'",
        "ls -la $($DEPLOY_CONFIG.ServerPath) 2>/dev/null || echo '镜像目录不存在'"
    )
    
    $commandString = $testCommands -join " && "
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $commandString
        Write-Host "✓ Docker环境测试完成" -ForegroundColor Green
    }
    catch {
        Write-Error "Docker环境测试失败: $_"
        exit 1
    }
}

# 测试sudo权限
function Test-SudoPermissions {
    Write-Host "测试sudo权限..." -ForegroundColor Cyan
    
    $sudoCommands = @(
        "echo '=== 测试sudo权限 ==='",
        "sudo whoami",
        "echo '=== 测试sudo docker ==='",
        "sudo docker ps 2>/dev/null && echo 'sudo docker 权限正常' || echo 'sudo docker 权限有问题'",
        "echo '=== 测试目录创建权限 ==='",
        "sudo mkdir -p /tmp/test-mold-erp && echo '目录创建权限正常' || echo '目录创建权限有问题'",
        "sudo rm -rf /tmp/test-mold-erp && echo '目录删除权限正常' || echo '目录删除权限有问题'"
    )
    
    $commandString = $sudoCommands -join " && "
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $commandString
        Write-Host "✓ sudo权限测试完成" -ForegroundColor Green
    }
    catch {
        Write-Warning "sudo权限测试失败，可能需要配置免密sudo"
    }
}

# 主函数
function Main {
    Test-DockerCommands
    Write-Host ""
    Test-SudoPermissions
    
    Write-Host ""
    Write-Host "=== 测试完成！ ===" -ForegroundColor Green
    Write-Host ""
    Write-Host "根据上述测试结果：" -ForegroundColor Yellow
    Write-Host "1. 确认Docker Compose命令格式（docker compose 或 docker-compose）" -ForegroundColor White
    Write-Host "2. 确认sudo权限配置正确" -ForegroundColor White
    Write-Host "3. 确认目录权限设置" -ForegroundColor White
}

# 脚本入口
try {
    Main
}
catch {
    Write-Host ""
    Write-Error "测试失败: $_"
    exit 1
}