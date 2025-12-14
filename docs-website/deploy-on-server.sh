#!/bin/bash
# 服务器端部署脚本

IMAGE_NAME="qiuge-helper-docs"
VERSION=${1:-latest}
TAR_FILE="${IMAGE_NAME}-${VERSION}.tar"

echo "开始部署 ${IMAGE_NAME}:${VERSION}..."

# 检查 tar 文件是否存在
if [ ! -f "$TAR_FILE" ]; then
    echo "错误: 找不到镜像文件 $TAR_FILE"
    exit 1
fi

# 加载镜像
echo "加载镜像..."
docker load -i $TAR_FILE

if [ $? -ne 0 ]; then
    echo "加载镜像失败！"
    exit 1
fi

# 停止旧容器
echo "停止旧容器..."
docker compose down

# 启动新容器
echo "启动新容器..."
docker compose up -d

# 查看日志
echo "部署完成，查看日志:"
docker compose logs -f --tail=50

