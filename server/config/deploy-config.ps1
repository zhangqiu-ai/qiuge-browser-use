# 部署配置文件
# 请根据实际情况修改以下配置

$global:DEPLOY_CONFIG = @{
    # 镜像配置
    ImageName = "mold-erp-backend"
    Tag = "latest"
    
    # 服务器配置
    ServerUser = "ecs-user"                    # 替换为你的服务器用户名
    ServerHost = "47.116.21.233"          # 替换为你的服务器IP地址
    ServerPath = "/home/root/docker-images" # 服务器上存储镜像的目录
    
    # 本地配置
    LocalWorkDir = "E:\FixedGear\SystemUpdate\Projects\mold-erp\server"
    
    # 应用配置
    AppPath = "/root/code/mold-erp"        # 服务器上应用部署目录
    ComposeFile = "docker-compose.prod.yml"
    ServiceName = "backend"
}

# 显示当前配置（仅在直接运行此文件时显示）
if ($MyInvocation.InvocationName -eq $MyInvocation.MyCommand.Name) {
    Write-Host "当前部署配置:" -ForegroundColor Cyan
    $DEPLOY_CONFIG.GetEnumerator() | Sort-Object Name | ForEach-Object {
        Write-Host "  $($_.Key): $($_.Value)" -ForegroundColor White
    }
    Write-Host "`n请根据实际情况修改配置后使用部署脚本" -ForegroundColor Yellow
}