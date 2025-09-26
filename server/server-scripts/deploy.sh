#!/bin/bash
# 服务器端完整部署脚本
# 用于完整的应用部署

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

log_info "=== Mold ERP 完整部署脚本 ==="

# 初始化环境
detect_docker_compose || exit 1
create_directories
show_config

log_step "设置脚本权限..."
chmod +x "$SCRIPT_DIR"/*.sh

log_step "复制配置文件到应用目录..."
if [ -f "$SCRIPT_DIR/../docker-compose.prod.yml" ]; then
    cp "$SCRIPT_DIR/../docker-compose.prod.yml" "$APP_PATH/"
    log_success "docker-compose.prod.yml 已复制"
else
    log_warning "docker-compose.prod.yml 不存在，跳过复制"
fi

if [ -f "$SCRIPT_DIR/../.env.example" ]; then
    cp "$SCRIPT_DIR/../.env.example" "$APP_PATH/"
    log_success ".env.example 已复制"
fi

# 检查.env文件
if [ ! -f "$APP_PATH/.env" ]; then
    if [ -f "$APP_PATH/.env.example" ]; then
        log_warning ".env 文件不存在，请从 .env.example 创建："
        echo "  cd $APP_PATH"
        echo "  cp .env.example .env"
        echo "  nano .env"
    else
        log_warning ".env 文件不存在，请手动创建"
    fi
fi

log_step "检查Docker镜像..."
if sudo docker images | grep -q "$IMAGE_NAME.*$IMAGE_TAG"; then
    log_success "找到镜像: $IMAGE_NAME:$IMAGE_TAG"
    
    log_step "启动服务..."
    cd "$APP_PATH"
    
    # 停止现有服务
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" down "$SERVICE_NAME" 2>/dev/null || true
    
    # 启动新服务
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" up -d "$SERVICE_NAME"
    
    log_step "等待服务启动..."
    sleep 10
    
    log_step "检查服务状态..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps "$SERVICE_NAME"
    
    log_step "显示服务日志..."
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" logs --tail=20 "$SERVICE_NAME"
    
    echo ""
    log_success "=== 部署完成！ ==="
    echo ""
    log_info "访问地址："
    echo "- API文档: http://$SERVER_IP:$API_PORT/docs"
    echo "- API健康检查: http://$SERVER_IP:$API_PORT/api/v1/utils/health-check/"
    echo "- 数据库管理: http://$SERVER_IP:$ADMINER_PORT"
    echo "- MinIO控制台: http://$SERVER_IP:$MINIO_CONSOLE_PORT"
    echo ""
    log_info "管理命令："
    echo "- 查看状态: $SCRIPT_DIR/manage-service.sh status"
    echo "- 查看日志: $SCRIPT_DIR/manage-service.sh logs"
    echo "- 重启服务: $SCRIPT_DIR/manage-service.sh restart"
    
else
    log_error "未找到镜像: $IMAGE_NAME:$IMAGE_TAG"
    log_info "请先运行镜像导入脚本或确保镜像已正确上传"
    exit 1
fi