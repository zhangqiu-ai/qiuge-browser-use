# PowerShell 脚本：构建并保存 Docker 镜像为 tar 文件

# 配置变量
$IMAGE_NAME = "qiuge-helper-docs"
$VERSION = if ($args[0]) { $args[0] } else { "latest" }  # 版本号，默认为 latest
$TAR_FILE = "${IMAGE_NAME}-${VERSION}.tar"

# 完整镜像名称（使用本地标签）
$FULL_IMAGE_NAME = "${IMAGE_NAME}:${VERSION}"

Write-Host "开始构建镜像: $FULL_IMAGE_NAME" -ForegroundColor Green

# 构建镜像
docker build -t $FULL_IMAGE_NAME .

if ($LASTEXITCODE -ne 0) {
    Write-Host "构建失败！" -ForegroundColor Red
    exit 1
}

# 同时打 latest 标签（如果版本不是 latest）
if ($VERSION -ne "latest") {
    docker tag $FULL_IMAGE_NAME "${IMAGE_NAME}:latest"
    Write-Host "已创建 latest 标签" -ForegroundColor Yellow
}

Write-Host "构建完成，开始保存镜像..." -ForegroundColor Green

# 保存镜像为 tar 文件
docker save $FULL_IMAGE_NAME -o $TAR_FILE

if ($LASTEXITCODE -ne 0) {
    Write-Host "保存镜像失败！" -ForegroundColor Red
    exit 1
}

# 获取文件大小
$fileSize = (Get-Item $TAR_FILE).Length / 1MB
Write-Host "镜像已保存: $TAR_FILE (${fileSize:F2} MB)" -ForegroundColor Green
Write-Host "使用以下命令上传到服务器:" -ForegroundColor Cyan
Write-Host "  .\upload-to-server.ps1" -ForegroundColor Cyan

