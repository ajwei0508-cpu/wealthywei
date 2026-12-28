@echo off
chcp 65001 >nul
title 아지트 — 한의원 오케이차트 원클릭 자동 설치
cd /d "%~dp0"
echo.
echo ==========================================================
echo   아지트 (AZIT) 한의원 PC 원클릭 설치를 시작합니다...
echo ==========================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-azit.ps1"
echo.
pause
