@echo off
chcp 65001 >nul
title Barun Desk - 5초 EMR 폴더 자동동기화
cd /d "%~dp0"
echo.
echo [Barun Desk] 5초 폴더 자동동기화 에이전트를 시작합니다...
node barun-desk.mjs
pause
