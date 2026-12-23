param(
  [switch]$NoLaunch,
  [switch]$NoStartup
)

$ErrorActionPreference = 'Stop'
$baseDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$vbsPath = Join-Path $baseDir 'BarunDesk_실행.vbs'
$icoPath = Join-Path $baseDir 'assets\barun-heart.ico'
$cfgPath = Join-Path $baseDir 'barun-desk-config.json'

Write-Host ''
Write-Host '💚 [바른 데스크 2.0] 원클릭 설치를 진행합니다...' -ForegroundColor Green

# 1. Check Node.js
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Write-Host '❌ Node.js가 설치되어 있지 않습니다.' -ForegroundColor Red
  Write-Host '   브라우저에서 Node.js 공식 사이트를 엽니다. LTS 버전을 설치한 뒤 이 설치 파일을 다시 실행해 주세요.' -ForegroundColor Yellow
  Start-Process 'https://nodejs.org/ko/download'
  exit 1
}
$nodeVer = (& node -v)
Write-Host "  [1/5] Node.js 확인 완료 ($nodeVer)" -ForegroundColor Cyan

# 2. Ensure Desktop watch folder (바른자동동기화)
$desktopDir = [Environment]::GetFolderPath('Desktop')
$watchDir = Join-Path $desktopDir '바른자동동기화'
New-Item -ItemType Directory -Path $watchDir -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $watchDir '처리완료') -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $watchDir '오류') -Force | Out-Null
Write-Host "  [2/5] 감시 폴더 생성 완료: $watchDir" -ForegroundColor Cyan

# 3. Auto-import config from Downloads if local config is missing
if (-not (Test-Path $cfgPath)) {
  $dlCfg = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Downloads\barun-desk-config.json'
  if (Test-Path $dlCfg) {
    Copy-Item -Path $dlCfg -Destination $cfgPath -Force
    Write-Host '  [3/5] 다운로드 폴더에서 barun-desk-config.json 자동 가져오기 완료!' -ForegroundColor Cyan
  } else {
    Write-Host '  [3/5] 설정 파일은 바른 데스크 실행 후 [간편 연결 설정]에서 1클릭 입력 가능합니다.' -ForegroundColor Yellow
  }
} else {
  Write-Host '  [3/5] 한의원 연동 설정 파일 확인 완료 (barun-desk-config.json)' -ForegroundColor Cyan
}

# 4. Create Desktop shortcut with Emerald-Green Heart Icon (바른 데스크.lnk)
$ws = New-Object -ComObject WScript.Shell
$desktopLnk = Join-Path $desktopDir '바른 데스크.lnk'
$sc = $ws.CreateShortcut($desktopLnk)
$sc.TargetPath = 'wscript.exe'
$sc.Arguments = "`"$vbsPath`" --open-app"
$sc.WorkingDirectory = $baseDir
if (Test-Path $icoPath) {
  $sc.IconLocation = "$icoPath,0"
}
$sc.Description = '바른 데스크 2.0 — 초록 하트 원클릭 EMR 자동동기화'
$sc.Save()
Write-Host "  [4/5] 바탕화면 초록 하트 아이콘 생성 완료: $desktopLnk" -ForegroundColor Green

# 5. Register Windows Startup shortcut (silent background auto-start on boot)
if (-not $NoStartup) {
  $startupDir = [Environment]::GetFolderPath('Startup')
  $startupLnk = Join-Path $startupDir '바른 데스크.lnk'
  $su = $ws.CreateShortcut($startupLnk)
  $su.TargetPath = 'wscript.exe'
  $su.Arguments = "`"$vbsPath`" --background"
  $su.WorkingDirectory = $baseDir
  if (Test-Path $icoPath) {
    $su.IconLocation = "$icoPath,0"
  }
  $su.Description = '바른 데스크 2.0 자동 시작'
  $su.Save()
  Write-Host '  [5/5] 윈도우 시작 시 자동 실행 등록 완료 (부팅 시 백그라운드 자동 가동)' -ForegroundColor Cyan
} else {
  Write-Host '  [5/5] 시작 프로그램 등록 건너뜀 (-NoStartup)' -ForegroundColor Yellow
}

# Refresh Windows Desktop icon cache so green heart icon shows immediately
try {
  $sig = @'
[DllImport("shell32.dll", CharSet = CharSet.Auto, SetLastError = true)]
public static extern void SHChangeNotify(uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
'@
  $shell32 = Add-Type -MemberDefinition $sig -Name 'BarunShellNotify' -Namespace 'Win32' -PassThru -ErrorAction SilentlyContinue
  $shell32::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
} catch {}

Write-Host ''
Write-Host '✅ 설치가 모두 완료되었습니다!' -ForegroundColor Green
Write-Host '   이제 바탕화면의 [💚 바른 데스크] 초록 하트 아이콘만 클릭하시면 됩니다.' -ForegroundColor White
Write-Host ''

if (-not $NoLaunch) {
  Start-Process -FilePath 'wscript.exe' -ArgumentList "`"$vbsPath`" --open-app" -WorkingDirectory $baseDir
}
