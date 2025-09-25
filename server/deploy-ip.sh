#!/bin/bash

# IP访问模式部署脚本
# 使用方法: ./deploy-ip.sh YOUR_SERVER_IP

set -e  # 遇到错误立即退出

# 检测 Docker Compose 命令
if command -v docker-compose &> /dev/null; then
    DOCKER_COMPOSE="docker-compose"
    echo "使用 docker-compose 命令"
elif docker compose version &> /dev/null; then
    DOCKER_COMPOSE="docker compose"
    echo "使用 docker compose 命令"
else
    echo "错误: 未找到 docker-compose 或 docker compose 命令"
    echo "请安装 Docker Compose: https://docs.docker.com/compose/install/"
    exit 1
fi

# 检查参数
if [ -z "$1" ]; then
    echo "错误: 请提供服务器IP地址"
    echo "使用方法: ./deploy-ip.sh YOUR_SERVER_IP"
    echo "示例: ./deploy-ip.sh 192.168.1.100"
    exit 1
fi

SERVER_IP=$1
echo "开始部署 Mold ERP 系统 (IP访问模式: $SERVER_IP)"

# 检查必要文件
echo "检查必要文件..."
if [ ! -f ".env.ip.example" ]; then
    echo "错误: .env.ip.example 文件不存在"
    exit 1
fi

if [ ! -f "docker-compose.yml" ]; then
    echo "错误: docker-compose.yml 文件不存在"
    exit 1
fi

if [ ! -f "docker-compose.ip.yml" ]; then
    echo "错误: docker-compose.ip.yml 文件不存在"
    exit 1
fi

# 检查是否已存在 .env 文件
if [ -f ".env" ]; then
    echo "警告: .env 文件已存在，是否备份并重新生成? (y/N)"
    read -r response
    if [[ "$response" =~ ^([yY][eE][sS]|[yY])$ ]]; then
        mv .env .env.backup.$(date +%Y%m%d_%H%M%S)
        echo "已备份原 .env 文件"
    else
        echo "保持现有 .env 文件，请手动更新 SERVER_IP=$SERVER_IP"
    fi
else
    # 复制并配置环境变量文件
    echo "生成环境变量文件..."
    cp .env.ip.example .env
    
    # 替换服务器IP
    if [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        sed -i '' "s/SERVER_IP=47\.116\.21\.233/SERVER_IP=$SERVER_IP/g" .env
        sed -i '' "s/BACKEND_CORS_ORIGINS=http:\/\/47\.116\.21\.233/BACKEND_CORS_ORIGINS=http:\/\/$SERVER_IP/g" .env
        sed -i '' "s/FRONTEND_HOST=http:\/\/47\.116\.21\.233/FRONTEND_HOST=http:\/\/$SERVER_IP/g" .env
    else
        # Linux
        sed -i "s/SERVER_IP=47\.116\.21\.233/SERVER_IP=$SERVER_IP/g" .env
        sed -i "s/BACKEND_CORS_ORIGINS=http:\/\/47\.116\.21\.233/BACKEND_CORS_ORIGINS=http:\/\/$SERVER_IP/g" .env
        sed -i "s/FRONTEND_HOST=http:\/\/47\.116\.21\.233/FRONTEND_HOST=http:\/\/$SERVER_IP/g" .env
    fi
    echo "已生成 .env 文件，服务器IP设置为: $SERVER_IP"
    
    # 验证关键环境变量
    echo "验证关键环境变量..."
    if ! grep -q "MINIO_ROOT_USER=" .env; then
        echo "错误: MINIO_ROOT_USER 变量缺失"
        exit 1
    fi
    if ! grep -q "POSTGRES_PASSWORD=" .env; then
        echo "错误: POSTGRES_PASSWORD 变量缺失"  
        exit 1
    fi
    if ! grep -q "SECRET_KEY=" .env; then
        echo "错误: SECRET_KEY 变量缺失"
        exit 1
    fi
    echo "环境变量验证通过"
fi

# 创建 Traefik 网络
echo "创建 Traefik 网络..."
docker network create traefik-public 2>/dev/null || echo "Traefik网络已存在"

# 停止现有容器
echo "停止现有容器..."
$DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.ip.yml down 2>/dev/null || true
$DOCKER_COMPOSE -f docker-compose.traefik.yml -f docker-compose.traefik.ip.yml down 2>/dev/null || true

# 构建镜像
echo "构建后端镜像..."
$DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.ip.yml build

# 启动 Traefik
echo "启动 Traefik 服务..."
$DOCKER_COMPOSE -f docker-compose.traefik.yml -f docker-compose.traefik.ip.yml up -d

# 等待 Traefik 启动
echo "等待 Traefik 启动..."
sleep 10

# 启动主服务
echo "启动主服务..."
$DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.ip.yml up -d

# 等待服务启动
echo "等待服务启动..."
sleep 30

# 检查服务状态
echo "检查服务状态..."
$DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.ip.yml ps

echo ""
echo "========================================="
echo "部署完成！"
echo "========================================="
echo ""
echo "访问地址:"
echo "- API文档: http://$SERVER_IP/docs"
echo "- API接口: http://$SERVER_IP/api/v1/"
echo "- Traefik面板: http://$SERVER_IP/traefik/ (用户名: admin, 密码: admin123)"
echo "- 数据库管理: http://$SERVER_IP/adminer/"
echo "- MinIO控制台: http://$SERVER_IP/minio-console/"
echo ""
echo "注意事项:"
echo "1. 首次启动可能需要几分钟时间进行数据库初始化"
echo "2. 如果访问失败，请检查防火墙设置，确保端口 80, 443 已开放"
echo "3. 查看日志: $DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.ip.yml logs -f"
echo "4. 默认超级用户: admin@example.com / changethispassword123"
echo ""
echo "故障排除:"
echo "- 查看所有服务状态: $DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.ip.yml ps"
echo "- 查看特定服务日志: $DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.ip.yml logs SERVICE_NAME"
echo "- 重启服务: $DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.ip.yml restart"
echo ""