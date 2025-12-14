# PowerShell 脚本：构建和推送 Docker 镜像

# 配置变量
$DOCKER_USERNAME = "zhangqiuai"  # Docker Hub 用户名
$IMAGE_NAME = "qiuge-helper-docs"
$VERSION = if ($args[0]) { $args[0] } else { "latest" }  # 版本号，默认为 latest

# 完整镜像名称
$FULL_IMAGE_NAME = "${DOCKER_USERNAME}/${IMAGE_NAME}:${VERSION}"

Write-Host "开始构建镜像: $FULL_IMAGE_NAME" -ForegroundColor Green

# 构建镜像
docker build -t $FULL_IMAGE_NAME .

if ($LASTEXITCODE -ne 0) {
    Write-Host "构建失败！" -ForegroundColor Red
    exit 1
}

# 同时打 latest 标签（如果版本不是 latest）
if ($VERSION -ne "latest") {
    docker tag $FULL_IMAGE_NAME "${DOCKER_USERNAME}/${IMAGE_NAME}:latest"
    Write-Host "已创建 latest 标签" -ForegroundColor Yellow
}

Write-Host "构建完成，开始推送镜像..." -ForegroundColor Green

# 登录 Docker Hub（如果未登录）
# docker login

# 推送镜像
docker push $FULL_IMAGE_NAME

if ($LASTEXITCODE -ne 0) {
    Write-Host "推送失败！" -ForegroundColor Red
    exit 1
}

# 推送 latest 标签（如果版本不是 latest）
if ($VERSION -ne "latest") {
    docker push "${DOCKER_USERNAME}/${IMAGE_NAME}:latest"
}

Write-Host "镜像推送完成: $FULL_IMAGE_NAME" -ForegroundColor Green
Write-Host "使用以下命令部署:" -ForegroundColor Cyan
Write-Host "  docker-compose up -d" -ForegroundColor Cyan

