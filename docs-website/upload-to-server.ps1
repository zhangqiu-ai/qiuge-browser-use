# PowerShell 脚本：上传镜像到服务器

# 配置变量 - 请根据实际情况修改
$SERVER_USER = "ecs-suer"  # 服务器用户名
$SERVER_HOST = "47.116.21.233"  # 服务器IP或域名
$SERVER_PATH = "/opt/qiuge-helper/docs-website"  # 服务器上的项目路径
$IMAGE_NAME = "qiuge-helper-docs"
$VERSION = if ($args[0]) { $args[0] } else { "latest" }
$TAR_FILE = "${IMAGE_NAME}-${VERSION}.tar"

# 检查 tar 文件是否存在
if (-not (Test-Path $TAR_FILE)) {
    Write-Host "错误: 找不到镜像文件 $TAR_FILE" -ForegroundColor Red
    Write-Host "请先运行 .\build-and-save.ps1 构建镜像" -ForegroundColor Yellow
    exit 1
}

Write-Host "开始上传镜像到服务器..." -ForegroundColor Green
Write-Host "服务器: ${SERVER_USER}@${SERVER_HOST}" -ForegroundColor Cyan
Write-Host "文件: $TAR_FILE" -ForegroundColor Cyan

# 上传 tar 文件
scp $TAR_FILE "${SERVER_USER}@${SERVER_HOST}:${SERVER_PATH}/"

if ($LASTEXITCODE -ne 0) {
    Write-Host "上传失败！" -ForegroundColor Red
    exit 1
}

Write-Host "上传完成！" -ForegroundColor Green
Write-Host "在服务器上执行以下命令加载镜像并启动:" -ForegroundColor Cyan
Write-Host "  cd ${SERVER_PATH}" -ForegroundColor Yellow
Write-Host "  docker load -i $TAR_FILE" -ForegroundColor Yellow
Write-Host "  docker-compose down" -ForegroundColor Yellow
Write-Host "  docker-compose up -d" -ForegroundColor Yellow
