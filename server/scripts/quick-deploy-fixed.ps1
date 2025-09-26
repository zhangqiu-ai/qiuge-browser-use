# 修复版一键部署脚本
# 解决权限和Docker Compose版本问题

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

# 检测Docker Compose命令
function Get-DockerComposeCommand {
    param([string]$ServerUser, [string]$ServerHost)
    
    Write-Host "检测Docker Compose版本..." -ForegroundColor Yellow
    
    # 测试新版本和旧版本命令
    $testCommand = "sudo docker compose version >/dev/null 2>&1 && echo 'docker compose' || (sudo docker-compose --version >/dev/null 2>&1 && echo 'docker-compose' || echo 'none')"
    
    try {
        $result = ssh "$ServerUser@$ServerHost" $testCommand
        $result = $result.Trim()
        
        if ($result -eq "docker compose") {
            Write-Host "✓ 使用新版本: docker compose" -ForegroundColor Green
            return "docker compose"
        } elseif ($result -eq "docker-compose") {
            Write-Host "✓ 使用旧版本: docker-compose" -ForegroundColor Green
            return "docker-compose"
        } else {
            throw "未找到可用的Docker Compose命令"
        }
    }
    catch {
        Write-Error "Docker Compose检测失败: $_"
        exit 1
    }
}

# 设置服务器环境
function Setup-ServerEnvironment {
    param([string]$ServerUser, [string]$ServerHost, [string]$AppPath)
    
    Write-Host "设置服务器环境..." -ForegroundColor Cyan
    
    $setupCommands = @(
        "echo '检查并创建应用目录...'",
        "sudo mkdir -p $AppPath",
        "sudo chown ${ServerUser}:${ServerUser} $AppPath",
        "echo '应用目录权限设置完成'"
    )
    
    $commandString = $setupCommands -join " && "
    
    try {
        ssh "$ServerUser@$ServerHost" $commandString
        
        if ($LASTEXITCODE -ne 0) {
            throw "服务器环境设置失败"
        }
        
        Write-Host "✓ 服务器环境设置成功" -ForegroundColor Green
    }
    catch {
        Write-Error "服务器环境设置失败: $_"
        exit 1
    }
}

# 重启服务器上的服务
function Restart-RemoteService {
    param([string]$DockerComposeCmd)
    
    Write-Host "重启服务器上的应用服务..." -ForegroundColor Cyan
    
    $restartCommands = @(
        "cd $($DEPLOY_CONFIG.AppPath)",
        "echo '停止现有服务...'",
        "sudo $DockerComposeCmd -f $($DEPLOY_CONFIG.ComposeFile) down $($DEPLOY_CONFIG.ServiceName) 2>/dev/null || echo '服务未运行'",
        "echo '启动新服务...'",
        "sudo $DockerComposeCmd -f $($DEPLOY_CONFIG.ComposeFile) up -d $($DEPLOY_CONFIG.ServiceName)",
        "echo '等待服务启动...'",
        "sleep 5",
        "echo '检查服务状态...'",
        "sudo $DockerComposeCmd -f $($DEPLOY_CONFIG.ComposeFile) ps $($DEPLOY_CONFIG.ServiceName)"
    )
    
    $commandString = $restartCommands -join " && "
    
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
    param([string]$DockerComposeCmd)
    
    Write-Host "检查服务健康状态..." -ForegroundColor Cyan
    
    $healthCommands = @(
        "cd $($DEPLOY_CONFIG.AppPath)",
        "echo '=== 服务状态 ==='",
        "sudo $DockerComposeCmd -f $($DEPLOY_CONFIG.ComposeFile) ps",
        "echo ''",
        "echo '=== Backend 服务日志 (最后10行) ==='",
        "sudo $DockerComposeCmd -f $($DEPLOY_CONFIG.ComposeFile) logs --tail=10 $($DEPLOY_CONFIG.ServiceName)"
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
    param([string]$DockerComposeCmd)
    
    if (-not $ShowLogs) {
        return
    }
    
    Write-Host "显示服务实时日志..." -ForegroundColor Cyan
    Write-Host "按 Ctrl+C 退出日志查看" -ForegroundColor Yellow
    
    $logCommand = "cd $($DEPLOY_CONFIG.AppPath) && sudo $DockerComposeCmd -f $($DEPLOY_CONFIG.ComposeFile) logs -f $($DEPLOY_CONFIG.ServiceName)"
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $logCommand
    }
    catch {
        Write-Host "日志查看已退出" -ForegroundColor Yellow
    }
}

# 主函数
function Main {
    Write-Host "=== Mold ERP 修复版一键部署脚本 ===" -ForegroundColor Magenta
    Write-Host "目标服务器: $($DEPLOY_CONFIG.ServerHost)" -ForegroundColor White
    Write-Host "应用路径: $($DEPLOY_CONFIG.AppPath)" -ForegroundColor White
    Write-Host ""
    
    # 步骤1: 检测Docker Compose版本
    Write-Host "步骤 1/4: 检测Docker Compose版本" -ForegroundColor Blue
    $dockerComposeCmd = Get-DockerComposeCommand $DEPLOY_CONFIG.ServerUser $DEPLOY_CONFIG.ServerHost
    
    Write-Host ""
    
    # 步骤2: 设置服务器环境
    Write-Host "步骤 2/4: 设置服务器环境" -ForegroundColor Blue
    Setup-ServerEnvironment $DEPLOY_CONFIG.ServerUser $DEPLOY_CONFIG.ServerHost $DEPLOY_CONFIG.AppPath
    
    Write-Host ""
    
    # 步骤3: 构建和传输镜像
    Write-Host "步骤 3/4: 构建和传输镜像" -ForegroundColor Blue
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
    
    # 步骤4: 重启服务
    Write-Host "步骤 4/4: 重启应用服务" -ForegroundColor Blue
    Restart-RemoteService $dockerComposeCmd
    
    Write-Host ""
    
    # 健康检查
    Check-ServiceHealth $dockerComposeCmd
    
    Write-Host ""
    Write-Host "=== 修复版一键部署完成！ ===" -ForegroundColor Green
    Write-Host "应用已成功部署并重启" -ForegroundColor White
    Write-Host ""
    Write-Host "访问地址：" -ForegroundColor Yellow
    Write-Host "API文档: http://$($DEPLOY_CONFIG.ServerHost):8000/docs" -ForegroundColor Cyan
    Write-Host "数据库管理: http://$($DEPLOY_CONFIG.ServerHost):8080" -ForegroundColor Cyan
    Write-Host "MinIO控制台: http://$($DEPLOY_CONFIG.ServerHost):9001" -ForegroundColor Cyan
    Write-Host ""
    
    # 可选: 显示实时日志
    Show-ServiceLogs $dockerComposeCmd
}

# 脚本入口
try {
    Main
}
catch {
    Write-Host ""
    Write-Error "修复版一键部署失败: $_"
    exit 1
}