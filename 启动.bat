@echo off
chcp 65001 >nul
cd /d "%~dp0"
title GBA Cheater Offline

where node >nul 2>nul
if errorlevel 1 goto trypython
node server.js
goto end

:trypython
where python >nul 2>nul
if errorlevel 1 goto nonode
echo 未检测到 Node.js，改用 Python 启动...
echo 请在浏览器打开 http://127.0.0.1:8788/
python -m http.server 8788 --bind 127.0.0.1
goto end

:nonode
echo.
echo   未检测到 Node.js 或 Python，无法启动本地服务。
echo   请安装 Node.js（https://nodejs.org）后重试。
echo.

:end
pause
