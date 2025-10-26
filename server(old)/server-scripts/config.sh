#!/bin/bash
# 服务器端配置文件
# 包含所有部署相关的配置

# 应用配置
export APP_PATH="/root/code/mold-erp"
export COMPOSE_FILE="docker-compose.prod.yml"
export SERVICE_NAME="backend"
export IMAGE_NAME="mold-erp-backend"
export IMAGE_TAG="latest"

# 路径配置
export DOCKER_IMAGES_PATH="/home/root/docker-images"
export SCRIPTS_PATH="$APP_PATH/scripts"
export LOGS_PATH="$APP_PATH/logs"

# Docker配置
export DOCKER_COMPOSE_CMD=""  # 将在脚本中自动检测

# 网络配置
export SERVER_IP=$(hostname -I | awk '{print $1}' 2>/dev/null || echo "localhost")

# 端口配置
export API_PORT="8000"
export ADMINER_PORT="8080"
export MINIO_CONSOLE_PORT="9001"
export MINIO_API_PORT="9000"

# 颜色定义（用于日志输出）
export RED='\033[0;31m'
export GREEN='\033[0;32m'
export YELLOW='\033[1;33m'
export BLUE='\033[0;34m'
export CYAN='\033[0;36m'
export NC='\033[0m' # No Color

# 日志函数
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
    if command -v docker >/dev/null 2>&1; then
        if sudo docker compose version >/dev/null 2>&1; then
            export DOCKER_COMPOSE_CMD="sudo docker compose"
            log_info "检测到新版本: docker compose"
        elif sudo docker-compose --version >/dev/null 2>&1; then
            export DOCKER_COMPOSE_CMD="sudo docker-compose"
            log_info "检测到旧版本: docker-compose"
        else
            log_error "未找到可用的Docker Compose命令"
            return 1
        fi
    else
        log_error "未找到Docker命令"
        return 1
    fi
    return 0
}

# 创建必要的目录
create_directories() {
    log_step "创建必要的目录..."
    
    sudo mkdir -p "$APP_PATH"
    sudo mkdir -p "$DOCKER_IMAGES_PATH"
    sudo mkdir -p "$SCRIPTS_PATH"
    sudo mkdir -p "$LOGS_PATH"
    
    # 设置权限
    sudo chown -R $(whoami):$(whoami) "$APP_PATH"
    sudo chown -R $(whoami):$(whoami) "$DOCKER_IMAGES_PATH"
    
    log_success "目录创建完成"
}

# 显示配置信息
show_config() {
    echo ""
    log_info "=== 当前配置 ==="
    echo "应用路径: $APP_PATH"
    echo "Compose文件: $COMPOSE_FILE"
    echo "服务名称: $SERVICE_NAME"
    echo "镜像名称: $IMAGE_NAME:$IMAGE_TAG"
    echo "服务器IP: $SERVER_IP"
    echo "Docker Compose: $DOCKER_COMPOSE_CMD"
    echo ""
}