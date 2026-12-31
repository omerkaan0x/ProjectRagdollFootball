@echo off
rem Double-click to host an online match for friends. Needs Node.js and cloudflared.
chcp 65001 >nul
title Ragdoll Football
cd /d "%~dp0.."

where node >nul 2>nul || goto no_node
if not exist node_modules\vite call npm ci || goto failed
call npm run build || goto failed
call npm run build:server || goto failed
node tools\host-match.mjs
pause
exit /b

:no_node
echo Önce Node.js LTS sürümünü kur: https://nodejs.org
pause
exit /b 1

:failed
echo.
echo Kurulum tamamlanamadı. Yukarıdaki hatayı arkadaşına gönder.
pause
exit /b 1
