@echo off
chcp 65001 >nul
title 바른 데스크 2.0 - 원클릭 EMR 자동동기화
cd /d "%~dp0"
echo.
echo [바른 데스크 2.0] 초록 하트 자동동기화 조종석을 시작합니다...
node barun-desk.mjs --open-app
if errorlevel 1 (
  echo.
  echo [안내] 실행 중 오류가 발생했습니다. Node.js가 설치되어 있는지 확인해 주세요.
  pause
)
