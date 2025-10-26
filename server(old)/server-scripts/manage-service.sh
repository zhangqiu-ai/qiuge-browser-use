#!/bin/bash
# 服务器端服务管理脚本
# 用于管理Docker Compose服务

set -e

# 获取脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# 加载配置文件
if [ -f "$SCRIPT_DIR/config.sh" ]; then
    source "$SCRIPT_DIR/config.sh"
else
    echo "错误: 找不到配置文件 $SCRIPT_DIR/config.sh"
    exit 1
fi

# 帮助信息
show_help() {
    echo "Mold ERP 服务管理脚本"
    echo ""
    echo "用法: $0 <action> [options]"
    echo ""
    echo "可用操作:"
    echo "  status   - 查看服务状态"
    echo "  logs     - 查看服务日志 [行数，默认50]"
    echo "  restart  - 重启服务"
    echo "  stop     - 停止服务"
    echo "  start    - 启动服务"
    echo "  health   - 健康检查"
    echo ""
    echo "示例:"
    echo "  $0 status"
    echo "  $0 logs 100"
    echo "  $0 restart"
}

# 检查服务状态
check_status() {
    log_info "=== 服务状态检查 ==="
    
    detect_docker_compose || exit 1
    cd "$APP_PATH"
    
    log_step "Docker Compose 服务状态:"
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps
    
    echo ""
    log_step "系统资源使用情况:"
    echo "内存使用:"
    free -h
    echo ""
    echo "磁盘使用:"
    df -h
    echo ""
    echo "Docker磁盘使用:"
    sudo docker system df
}

# 查看服务日志
show_logs() {
    local lines=${1:-50}
    
    log_info "=== 服务日志 (最后 $lines 行) ==="
    
    detect_docker_compose || exit 1
    cd "$APP_PATH"
    
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" logs --tail="$lines" "$SERVICE_NAME"
}

# 重启服务
restart_service() {
    log_info "=== 重启服务 ==="
    
    detect_docker_compose || exit 1
    cd "$APP_PATH"
    
    log_step "重启 $SERVICE_NAME 服务..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" restart "$SERVICE_NAME"
    
    log_step "等待服务启动..."
    sleep 5
    
    log_step "检查服务状态..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps "$SERVICE_NAME"
    
    log_success "服务重启完成"
}

# 停止服务
stop_service() {
    log_info "=== 停止服务 ==="
    
    detect_docker_compose || exit 1
    cd "$APP_PATH"
    
    log_step "停止 $SERVICE_NAME 服务..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" stop "$SERVICE_NAME"
    
    log_step "检查服务状态..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps "$SERVICE_NAME"
    
    log_success "服务已停止"
}

# 启动服务
start_service() {
    log_info "=== 启动服务 ==="
    
    detect_docker_compose || exit 1
    cd "$APP_PATH"
    
    log_step "启动 $SERVICE_NAME 服务..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" up -d "$SERVICE_NAME"
    
    log_step "等待服务启动..."
    sleep 5
    
    log_step "检查服务状态..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps "$SERVICE_NAME"
    
    log_success "服务启动完成"
}

# 健康检查
health_check() {
    log_info "=== 服务健康检查 ==="
    
    log_step "检查API健康状态..."
    if curl -f -s "http://$SERVER_IP:$API_PORT/api/v1/utils/health-check/" > /dev/null; then
        log_success "API健康检查通过"
    else
        log_warning "API健康检查失败"
    fi
    
    log_step "检查服务端口..."
    for port in $API_PORT $ADMINER_PORT $MINIO_API_PORT $MINIO_CONSOLE_PORT; do
        if netstat -tlnp 2>/dev/null | grep -q ":$port "; then
            log_success "端口 $port 正在监听"
        else
            log_warning "端口 $port 未监听"
        fi
    done
}

# 主函数
main() {
    local action=$1
    local param2=$2
    
    case $action in
        "status")
            check_status
            ;;
        "logs")
            show_logs "$param2"
            ;;
        "restart")
            restart_service
            ;;
        "stop")
            stop_service
            ;;
        "start")
            start_service
            ;;
        "health")
            health_check
            ;;
        "--help" | "-h" | "help" | "")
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