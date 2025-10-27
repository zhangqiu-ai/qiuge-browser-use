# 清理端口3000的PowerShell脚本
Write-Host "正在检查端口3000的使用情况..." -ForegroundColor Yellow

$processes = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue

if ($processes) {
    foreach ($process in $processes) {
        $pid = $process.OwningProcess
        $processInfo = Get-Process -Id $pid -ErrorAction SilentlyContinue
        
        if ($processInfo) {
            Write-Host "发现进程 $($processInfo.ProcessName) (PID: $pid) 占用端口3000" -ForegroundColor Red
            Write-Host "正在终止进程 $pid..." -ForegroundColor Yellow
            
            try {
                Stop-Process -Id $pid -Force
                Write-Host "进程 $pid 已成功终止" -ForegroundColor Green
            } catch {
                Write-Host "无法终止进程 $pid: $($_.Exception.Message)" -ForegroundColor Red
            }
        }
    }
} else {
    Write-Host "端口3000当前未被占用" -ForegroundColor Green
}

Write-Host "端口清理完成！" -ForegroundColor Green
Read-Host "按任意键继续..."
