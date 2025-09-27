#!/bin/bash
# 快速更新脚本 - 用于导入新镜像并重启服务

set -e

# 配置
IMAGE_NAME="mold-erp-backend"
TAG="latest"
IMAGES_PATH="/home/root/docker-images"
APP_PATH="/root/code/mold-erp/server/"
COMPOSE_FILE="docker-compose.prod.yml"

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

log_info() {
    echo -e "${CYAN}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

log_step() {
    echo -e "${BLUE}[STEP]${NC} $1"
}

# 检测Docker Compose命令
detect_docker_compose() {
    if sudo docker compose version >/dev/null 2>&1; then
        echo "sudo docker compose"
    elif sudo docker-compose --version >/dev/null 2>&1; then
        echo "sudo docker-compose"
    else
        log_error "未找到可用的Docker Compose命令"
        exit 1
    fi
}

# 导入镜像
import_image() {
    log_step "导入Docker镜像..."
    
    TAR_FILE="$IMAGES_PATH/$IMAGE_NAME-$TAG.tar"
    
    if [ ! -f "$TAR_FILE" ]; then
        log_error "镜像文件不存在: $TAR_FILE"
        log_info "请先运行本地构建脚本上传镜像"
        exit 1
    fi
    
    log_info "导入镜像: $TAR_FILE"
    sudo docker load < "$TAR_FILE"
    
    log_success "镜像导入完成"
}

# 主函数
main() {
    log_info "=== Mold ERP 快速更新脚本 ==="
    log_info "用途: 导入新镜像并重启所有服务"
    log_info ""
    
    # 检测Docker Compose
    DOCKER_COMPOSE_CMD=$(detect_docker_compose)
    log_info "使用命令: $DOCKER_COMPOSE_CMD"
    
    # 切换到应用目录
    cd "$APP_PATH"
    log_info "当前目录: $(pwd)"
    
    # 检查配置文件
    if [ ! -f "$COMPOSE_FILE" ]; then
        log_error "$COMPOSE_FILE 文件不存在"
        exit 1
    fi
    
    if [ ! -f ".env" ]; then
        log_error ".env 文件不存在，请先创建"
        exit 1
    fi
    
    # 导入新镜像
    import_image
    
    # 停止现有服务
    log_step "停止现有服务..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" down 2>/dev/null || true
    
    # 启动所有服务
    log_step "启动所有服务..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" up -d
    
    # 等待启动
    log_step "等待服务启动..."
    sleep 5
    
    # 检查状态
    log_step "检查服务状态..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps
    
    log_success "=== 更新完成！ ==="
    log_info "可以使用以下命令查看日志:"
    log_info "  ./prod.deploy.sh logs"
}

# 脚本入口
main "$@"