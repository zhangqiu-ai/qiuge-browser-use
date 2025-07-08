#!/bin/bash

# 添加颜色支持
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
  echo -e "${GREEN}[$(date '+%Y-%m-%d %H:%M:%S')] INFO: $1${NC}"
}

log_warn() {
  echo -e "${YELLOW}[$(date '+%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

log_error() {
  echo -e "${RED}[$(date '+%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
}

# 记录开始时间
START_TIME=$(date +%s)
log_info "======= 开始部署更新 ======="

# 停止所有容器
log_info "正在停止所有容器..."
docker compose down
if [ $? -eq 0 ]; then
  log_info "所有容器已停止"
else
  log_error "停止容器失败"
  exit 1
fi

# 拉取最新代码
log_info "正在拉取最新代码..."
git pull
if [ $? -eq 0 ]; then
  log_info "代码已更新到最新版本"
else
  log_warn "拉取代码可能存在问题，请检查上方输出"
fi

# 显示当前后端镜像
log_info "当前后端镜像信息:"
docker images | grep ${DOCKER_IMAGE_BACKEND}

# 重新构建镜像
log_info "正在重新构建后端镜像..."
docker compose -f docker-compose.yml build --no-cache backend

# 启动所有容器
log_info "正在启动所有容器..."
docker compose -f docker-compose.yml up -d
if [ $? -eq 0 ]; then
  log_info "所有容器已启动"
else
  log_error "启动容器失败"
  exit 1
fi

# 检查容器状态
log_info "检查容器运行状态..."
docker compose ps

# 输出总结信息
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))
log_info "======= 部署完成 ======="
log_info "总耗时: ${DURATION} 秒"
log_info "时间: $(date '+%Y-%m-%d %H:%M:%S')"