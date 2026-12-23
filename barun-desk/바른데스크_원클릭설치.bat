@echo off
chcp 65001 >nul
title 바른 데스크 2.0 - 원클릭 자동 설치
cd /d "%~dp0"
echo.
echo ==========================================================
echo   바른 데스크 2.0 (초록 하트) 원클릭 설치를 시작합니다...
echo ==========================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-barun-desk.ps1"
echo.
pause
