# 构建和部署脚本
# 本脚本用于构建Docker镜像并传输到服务器

param(
    [string]$ConfigFile = "config\deploy-config.ps1",
    [switch]$SkipBuild = $false,
    [switch]$Verbose = $false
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

# 检查必要的工具
function Test-Prerequisites {
    $tools = @("docker", "ssh", "scp")
    foreach ($tool in $tools) {
        if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
            Write-Error "缺少必要工具: $tool"
            exit 1
        }
    }
    Write-Host "✓ 必要工具检查通过" -ForegroundColor Green
}

# 检查Docker是否运行
function Test-DockerRunning {
    try {
        docker info | Out-Null
        Write-Host "✓ Docker服务运行正常" -ForegroundColor Green
    }
    catch {
        Write-Error "Docker服务未运行，请先启动Docker Desktop"
        exit 1
    }
}

# 检查服务器连接
function Test-ServerConnection {
    Write-Host "测试服务器连接..." -ForegroundColor Yellow
    $testResult = Test-NetConnection $DEPLOY_CONFIG.ServerHost -Port 22 -WarningAction SilentlyContinue
    if (-not $testResult.TcpTestSucceeded) {
        Write-Error "无法连接到服务器: $($DEPLOY_CONFIG.ServerHost):22"
        exit 1
    }
    Write-Host "✓ 服务器连接正常" -ForegroundColor Green
}

# 构建Docker镜像
function Build-DockerImage {
    if ($SkipBuild) {
        Write-Host "跳过镜像构建" -ForegroundColor Yellow
        return
    }

    $fullImageName = "$($DEPLOY_CONFIG.ImageName):$($DEPLOY_CONFIG.Tag)"
    
    Write-Host "开始构建Docker镜像: $fullImageName" -ForegroundColor Cyan
    
    try {
        # 获取脚本目录的上级目录，然后进入backend目录
        $serverDir = Split-Path $PSScriptRoot -Parent
        $backendDir = Join-Path $serverDir "backend"
        
        if (-not (Test-Path $backendDir)) {
            throw "Backend目录不存在: $backendDir"
        }
        
        Push-Location $backendDir
        docker build -t $fullImageName .
        if ($LASTEXITCODE -ne 0) {
            throw "Docker镜像构建失败"
        }
        Write-Host "✓ 镜像构建成功" -ForegroundColor Green
    }
    finally {
        Pop-Location
    }
}

# 导出镜像
function Export-DockerImage {
    $fullImageName = "$($DEPLOY_CONFIG.ImageName):$($DEPLOY_CONFIG.Tag)"
    $tarFileName = "$($DEPLOY_CONFIG.ImageName)-$($DEPLOY_CONFIG.Tag).tar"
    $compressedFileName = "$tarFileName.gz"
    
    # 确保在正确的工作目录（server目录）
    $serverDir = Split-Path $PSScriptRoot -Parent
    $outputPath = Join-Path $serverDir $compressedFileName
    
    Write-Host "导出镜像为压缩文件..." -ForegroundColor Cyan
    
    try {
        # 删除旧的压缩文件（如果存在）
        if (Test-Path $outputPath) {
            Remove-Item $outputPath -Force
        }
        
        # 先导出为tar文件，然后压缩
        $tempTarPath = Join-Path $serverDir $tarFileName
        
        Write-Host "导出Docker镜像..." -ForegroundColor Yellow
        docker save -o $tempTarPath $fullImageName
        
        if ($LASTEXITCODE -ne 0) {
            throw "Docker save命令失败"
        }
        
        if (-not (Test-Path $tempTarPath)) {
            throw "镜像导出失败，tar文件不存在"
        }
        
        Write-Host "压缩镜像文件..." -ForegroundColor Yellow
        # 简化：直接传输tar文件，不压缩（或使用gzip命令如果可用）
        if (Get-Command "gzip" -ErrorAction SilentlyContinue) {
            # 使用gzip压缩
            gzip -c $tempTarPath > $outputPath
            Remove-Item $tempTarPath -Force
        } else {
            # 如果没有gzip，直接重命名tar文件，在服务器端处理
            Write-Host "未找到gzip，将直接传输tar文件" -ForegroundColor Yellow
            $outputPath = $tempTarPath
            $compressedFileName = $tarFileName
        }
        
        if (-not (Test-Path $outputPath)) {
            throw "镜像导出/压缩失败"
        }
        
        $fileSize = (Get-Item $outputPath).Length / 1MB
        Write-Host "✓ 镜像导出成功，大小: $([math]::Round($fileSize, 2)) MB" -ForegroundColor Green
        
        return $outputPath
    }
    catch {
        Write-Error "镜像导出失败: $_"
        exit 1
    }
}

# 传输镜像到服务器
function Transfer-ImageToServer {
    param([string]$LocalFile)
    
    Write-Host "传输镜像到服务器..." -ForegroundColor Cyan
    
    try {
        # 确保服务器目录存在（使用sudo创建目录）
        Write-Host "创建服务器目录..." -ForegroundColor Yellow
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" "sudo mkdir -p $($DEPLOY_CONFIG.ServerPath) && sudo chown $($DEPLOY_CONFIG.ServerUser):$($DEPLOY_CONFIG.ServerUser) $($DEPLOY_CONFIG.ServerPath)"
        
        if ($LASTEXITCODE -ne 0) {
            throw "创建服务器目录失败"
        }
        
        # 传输文件到临时目录，然后移动到目标目录
        $tempPath = "/tmp/$(Split-Path $LocalFile -Leaf)"
        $serverTempTarget = "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost):$tempPath"
        
        Write-Host "上传文件到临时目录..." -ForegroundColor Yellow
        scp $LocalFile $serverTempTarget
        
        if ($LASTEXITCODE -ne 0) {
            throw "文件上传失败"
        }
        
        # 移动文件到最终目录
        Write-Host "移动文件到目标目录..." -ForegroundColor Yellow
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" "sudo mv $tempPath $($DEPLOY_CONFIG.ServerPath)/ && sudo chown $($DEPLOY_CONFIG.ServerUser):$($DEPLOY_CONFIG.ServerUser) $($DEPLOY_CONFIG.ServerPath)/$(Split-Path $LocalFile -Leaf)"
        
        if ($LASTEXITCODE -ne 0) {
            throw "文件移动失败"
        }
        
        Write-Host "✓ 文件传输成功" -ForegroundColor Green
    }
    catch {
        Write-Error "文件传输失败: $_"
        exit 1
    }
}

# 在服务器上导入镜像
function Import-ImageOnServer {
    param([string]$FileName)
    
    Write-Host "在服务器上导入镜像..." -ForegroundColor Cyan
    
    # 根据文件扩展名决定如何处理，使用数组避免换行符问题
    if ($FileName.EndsWith('.gz')) {
        $importCommands = @(
            "cd $($DEPLOY_CONFIG.ServerPath)",
            "echo '开始导入压缩镜像...'",
            "gunzip -c $FileName | sudo docker load",
            "echo '清理临时文件...'",
            "rm $FileName",
            "echo '镜像导入完成！'"
        )
    } else {
        $importCommands = @(
            "cd $($DEPLOY_CONFIG.ServerPath)",
            "echo '开始导入镜像...'",
            "sudo docker load < $FileName",
            "echo '清理临时文件...'",
            # "rm $FileName",
            "echo '镜像导入完成！'"
        )
    }
    
    $commandString = $importCommands -join " && "
    
    try {
        ssh "$($DEPLOY_CONFIG.ServerUser)@$($DEPLOY_CONFIG.ServerHost)" $commandString
        
        if ($LASTEXITCODE -ne 0) {
            throw "镜像导入失败"
        }
        
        Write-Host "✓ 镜像导入成功" -ForegroundColor Green
    }
    catch {
        Write-Error "镜像导入失败: $_"
        exit 1
    }
}

# 清理本地临时文件
function Clear-LocalTempFiles {
    param([string]$FileName)
    
    Write-Host "清理本地临时文件..." -ForegroundColor Yellow
    
    if (Test-Path $FileName) {
        Remove-Item $FileName -Force
        Write-Host "✓ 本地临时文件已清理" -ForegroundColor Green
    }
}

# 主函数
function Main {
    Write-Host "=== Mold ERP Backend 部署脚本 ===" -ForegroundColor Magenta
    Write-Host "目标服务器: $($DEPLOY_CONFIG.ServerHost)" -ForegroundColor White
    Write-Host "镜像名称: $($DEPLOY_CONFIG.ImageName):$($DEPLOY_CONFIG.Tag)" -ForegroundColor White
    Write-Host ""
    
    # 前置检查
    Test-Prerequisites
    Test-DockerRunning
    Test-ServerConnection
    
    Write-Host ""
    
    # 执行部署流程
    Build-DockerImage
    $compressedFile = Export-DockerImage
    Transfer-ImageToServer $compressedFile
    Import-ImageOnServer (Split-Path $compressedFile -Leaf)
    # Clear-LocalTempFiles $compressedFile
    
    Write-Host ""
    Write-Host "=== 部署完成！ ===" -ForegroundColor Green
    Write-Host "镜像已成功部署到服务器" -ForegroundColor White
    Write-Host "可以使用 quick-deploy.ps1 脚本来重启服务" -ForegroundColor Yellow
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