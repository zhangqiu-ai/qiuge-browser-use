@echo off
echo 正在检查端口3000的使用情况...

for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000') do (
    echo 发现进程 %%a 占用端口3000
    echo 正在终止进程 %%a...
    taskkill /PID %%a /F
    echo 进程 %%a 已终止
)

echo 端口清理完成！
pause
