#!/bin/bash
# 服务器端简单部署脚本
# 用于导入镜像并启动服务

set -e

# 配置
IMAGE_NAME="mold-erp-backend"
TAG="latest"
IMAGES_PATH="/home/root/docker-images"
APP_PATH="/root/code/mold-erp/server/"
COMPOSE_FILE="docker-compose.prod.yml"
SERVICE_NAME="backend"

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

# 显示帮助
show_help() {
    echo "Mold ERP 部署脚本"
    echo ""
    echo "用法: $0 [options]"
    echo ""
    echo "选项:"
    echo "  import    - 仅导入镜像"
    echo "  deploy    - 完整部署（导入镜像+启动服务）"
    echo "  restart   - 重启服务"
    echo "  status    - 查看状态"
    echo "  logs      - 查看日志"
    echo "  help      - 显示帮助"
    echo ""
    echo "示例:"
    echo "  $0 deploy    # 完整部署"
    echo "  $0 restart   # 重启服务"
    echo "  $0 status    # 查看状态"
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
    
    # 显示镜像信息
    log_info "镜像信息:"
    sudo docker images | grep "$IMAGE_NAME" | head -5
}

# 部署服务
deploy_service() {
    log_step "部署服务..."
    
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
        log_warning ".env 文件不存在"
        if [ -f ".env.example" ]; then
            log_info "请从 .env.example 创建 .env 文件:"
            log_info "  cp .env.example .env"
            log_info "  nano .env"
        fi
        exit 1
    fi
    
    # 停止现有服务
    log_step "停止现有服务..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" down "$SERVICE_NAME" 2>/dev/null || true
    
    # 启动新服务
    log_step "启动服务..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" up -d "$SERVICE_NAME"
    
    # 等待启动
    log_step "等待服务启动..."
    sleep 5
    
    # 检查状态
    log_step "检查服务状态..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps "$SERVICE_NAME"
    
    log_success "服务部署完成"
}

# 重启服务
restart_service() {
    log_step "重启服务..."
    
    DOCKER_COMPOSE_CMD=$(detect_docker_compose)
    cd "$APP_PATH"
    
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" restart "$SERVICE_NAME"
    
    sleep 3
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps "$SERVICE_NAME"
    
    log_success "服务重启完成"
}

# 查看状态
show_status() {
    log_info "=== 服务状态 ==="
    
    DOCKER_COMPOSE_CMD=$(detect_docker_compose)
    cd "$APP_PATH"
    
    echo ""
    log_info "Docker Compose 服务:"
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps
    
    echo ""
    log_info "系统资源:"
    free -h
    
    echo ""
    log_info "Docker 镜像:"
    sudo docker images | grep "$IMAGE_NAME" || echo "未找到相关镜像"
}

# 查看日志
show_logs() {
    local lines=${1:-50}
    
    log_info "=== 服务日志 (最后 $lines 行) ==="
    
    DOCKER_COMPOSE_CMD=$(detect_docker_compose)
    cd "$APP_PATH"
    
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" logs --tail="$lines" "$SERVICE_NAME"
}

# 显示访问信息
show_access_info() {
    SERVER_IP=$(hostname -I | awk '{print $1}' 2>/dev/null || echo "localhost")
    
    echo ""
    log_success "=== 部署完成！ ==="
    echo ""
    log_info "访问地址:"
    echo "  - API文档: http://$SERVER_IP:8000/docs"
    echo "  - API健康检查: http://$SERVER_IP:8000/api/v1/utils/health-check/"
    echo "  - 数据库管理: http://$SERVER_IP:8080"
    echo "  - MinIO控制台: http://$SERVER_IP:9001"
    echo ""
    log_info "管理命令:"
    echo "  - 查看状态: $0 status"
    echo "  - 查看日志: $0 logs"
    echo "  - 重启服务: $0 restart"
    echo ""
}

# 主函数
main() {
    local action=${1:-help}
    
    case $action in
        "import")
            import_image
            ;;
        "deploy")
            # import_image
            deploy_service
            show_access_info
            ;;
        "restart")
            restart_service
            ;;
        "status")
            show_status
            ;;
        "logs")
            show_logs ${2:-50}
            ;;
        "help" | "--help" | "-h" | "")
            show_help
            ;;
        *)
            log_error "未知操作: $action"
            show_help
            exit 1
            ;;
    esac
}

# 脚本入口
main "$@"