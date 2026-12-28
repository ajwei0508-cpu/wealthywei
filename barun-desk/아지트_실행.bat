@echo off
chcp 65001 >nul
title 아지트 — 한의원 PC 도우미 실행
cd /d "%~dp0"
powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0azit-boot.ps1"
