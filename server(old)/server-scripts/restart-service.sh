#!/bin/bash
# 服务器端服务重启脚本
# 用于重启Docker Compose服务

set -e  # 遇到错误立即退出

# 获取脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# 加载配置文件
if [ -f "$SCRIPT_DIR/config.sh" ]; then
    source "$SCRIPT_DIR/config.sh"
else
    echo "错误: 找不到配置文件 $SCRIPT_DIR/config.sh"
    exit 1
fi

log_info "=== Mold ERP 服务重启脚本 ==="

# 初始化环境
detect_docker_compose || exit 1
create_directories
show_config

# 切换到应用目录
log_step "切换到应用目录: $APP_PATH"
cd "$APP_PATH"

# 检查compose文件是否存在
if [ ! -f "$COMPOSE_FILE" ]; then
    log_error "$COMPOSE_FILE 文件不存在"
    log_info "请确保配置文件已正确上传"
    exit 1
fi

log_step "停止现有服务..."
if $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps "$SERVICE_NAME" 2>/dev/null | grep -q "$SERVICE_NAME"; then
    $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" down "$SERVICE_NAME"
    log_success "服务已停止"
else
    log_warning "服务未运行，跳过停止步骤"
fi

log_step "启动新服务..."
$DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" up -d "$SERVICE_NAME"

log_step "等待服务启动..."
sleep 5

log_step "检查服务状态..."
$DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps "$SERVICE_NAME"

log_step "显示服务日志（最后10行）..."
$DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" logs --tail=10 "$SERVICE_NAME"

echo ""
log_success "=== 服务重启完成！ ==="
echo ""
log_info "访问地址："
echo "- API文档: http://$SERVER_IP:$API_PORT/docs"
echo "- API健康检查: http://$SERVER_IP:$API_PORT/api/v1/utils/health-check/"
echo "- 数据库管理: http://$SERVER_IP:$ADMINER_PORT"
echo "- MinIO控制台: http://$SERVER_IP:$MINIO_CONSOLE_PORT"
echo ""