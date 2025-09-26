# 测试构建脚本
# 用于验证Docker镜像构建是否正常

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

Write-Host "=== Mold ERP 构建测试 ===" -ForegroundColor Magenta
Write-Host "镜像名称: $($DEPLOY_CONFIG.ImageName):$($DEPLOY_CONFIG.Tag)" -ForegroundColor White
Write-Host ""

# 检查Docker是否运行
try {
    docker info | Out-Null
    Write-Host "✓ Docker服务运行正常" -ForegroundColor Green
}
catch {
    Write-Error "Docker服务未运行，请先启动Docker Desktop"
    exit 1
}

# 构建镜像
try {
    $fullImageName = "$($DEPLOY_CONFIG.ImageName):$($DEPLOY_CONFIG.Tag)"
    
    # 获取backend目录路径
    $serverDir = Split-Path $PSScriptRoot -Parent
    $backendDir = Join-Path $serverDir "backend"
    
    Write-Host "Backend目录: $backendDir" -ForegroundColor Yellow
    
    if (-not (Test-Path $backendDir)) {
        Write-Error "Backend目录不存在: $backendDir"
        exit 1
    }
    
    Write-Host "开始构建Docker镜像: $fullImageName" -ForegroundColor Cyan
    
    Push-Location $backendDir
    docker build -t $fullImageName .
    
    if ($LASTEXITCODE -ne 0) {
        throw "Docker镜像构建失败"
    }
    
    Write-Host "✓ 镜像构建成功" -ForegroundColor Green
    
    # 查看镜像信息
    Write-Host "镜像信息:" -ForegroundColor Yellow
    docker images $fullImageName
    
}
catch {
    Write-Error "构建失败: $_"
    exit 1
}
finally {
    Pop-Location
}

Write-Host ""
Write-Host "=== 构建测试完成！ ===" -ForegroundColor Green