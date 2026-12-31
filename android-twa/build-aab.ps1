# 바른 아지트 Android App Bundle (.aab) 원클릭 빌드 스크립트
# 사전 준비: JDK 17+ 설치 또는 PWABuilder(https://www.pwabuilder.com) 무설치 웹 빌드 사용

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "=== [1/3] Java JDK 확인 ===" -ForegroundColor Cyan
if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
  Write-Host "Java JDK가 이 PC에 아직 설치되어 있지 않습니다." -ForegroundColor Yellow
  Write-Host ""
  Write-Host "가장 빠른 무설치 방법 (추천 · 3분 완료):" -ForegroundColor Green
  Write-Host "  1) https://www.pwabuilder.com 접속"
  Write-Host "  2) 주소 입력: https://wealthywei.vercel.app"
  Write-Host "  3) Package for Stores -> Android -> Generate Package 클릭"
  Write-Host "  4) Package ID: com.barunconsulting.azit / App name: 바른 아지트"
  Write-Host "  5) 다운로드된 ZIP 안의 .aab 파일을 Google Play Console에 업로드"
  Write-Host "     (함께 들어있는 signing.keystore 및 assetlinks.json 지문 보관 필수!)"
  exit 1
}

Write-Host "=== [2/3] Bubblewrap CLI 초기화 및 업데이트 ===" -ForegroundColor Cyan
if (-not (Test-Path ".\app\build.gradle")) {
  npx.cmd --yes @bubblewrap/cli init --manifest="https://wealthywei.vercel.app/manifest.webmanifest"
} else {
  npx.cmd --yes @bubblewrap/cli update
}

Write-Host "=== [3/3] 서명된 Android App Bundle (.aab) 생성 ===" -ForegroundColor Cyan
npx.cmd --yes @bubblewrap/cli build

Write-Host ""
Write-Host "완료! 생성된 app-release-bundle.aab 파일을 Google Play Console에 업로드하세요." -ForegroundColor Green
Write-Host "중요: Play Console -> 설정 -> 앱 서명(Play App Signing)의 SHA-256 지문을 복사해" -ForegroundColor Yellow
Write-Host "      public/.well-known/assetlinks.json 에 넣고 깃허브 푸시하면 주소창이 완전히 사라집니다." -ForegroundColor Yellow
