param(
  [switch]$NoLaunch,
  [switch]$NoStartup
)

$ErrorActionPreference = 'Stop'
$sourceDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$installDir = Join-Path $env:LOCALAPPDATA 'AzitHelper'

Write-Host ''
Write-Host '🌿 [아지트] 오케이차트 간편 자동 연결 설치를 시작합니다...' -ForegroundColor Green

# 0. Cleanly stop any previous Azit / legacy Barun Desk processes holding port 4770
try {
  $selfPid = $PID
  $parentPid = 0
  try {
    $me = Get-CimInstance Win32_Process -Filter "ProcessId=$selfPid" -ErrorAction SilentlyContinue
    if ($me -and $me.ParentProcessId) { $parentPid = [int]$me.ParentProcessId }
  } catch {}

  $conns = Get-NetTCPConnection -LocalPort 4770 -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    if ($c.OwningProcess -gt 0 -and $c.OwningProcess -ne $selfPid -and $c.OwningProcess -ne $parentPid) {
      Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
    }
  }
  Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
    ($_.ProcessId -ne $selfPid) -and ($_.ProcessId -ne $parentPid) -and (
      ($_.Name -ieq 'node.exe' -and $_.CommandLine -match 'azit-agent\.mjs|barun-desk\.mjs') -or
      ($_.Name -ieq 'powershell.exe' -and $_.CommandLine -match '-File\s+.*azit-tray\.ps1') -or
      ($_.Name -ieq 'wscript.exe' -and $_.CommandLine -match 'BarunDesk_실행')
    )
  } | ForEach-Object {
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
  }
  Start-Sleep -Milliseconds 600
} catch {}

# 1. Verify or Auto-Install Node.js 18+ via winget
function Find-NodeExe {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd -and $cmd.Source -and (Test-Path $cmd.Source)) { return $cmd.Source }
  foreach ($c in @(
    (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'nodejs\node.exe')
  )) {
    if ($c -and (Test-Path $c)) { return $c }
  }
  return $null
}

function Refresh-SessionPath {
  $mPath = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $uPath = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$mPath;$uPath"
}

$nodeExe = Find-NodeExe
$needNode = $true
if ($nodeExe) {
  try {
    $verRaw = (& $nodeExe -v).Trim()
    $major = [int]($verRaw.TrimStart('v').Split('.')[0])
    if ($major -ge 18) {
      $needNode = $false
      Write-Host "  [1/6] 실행 엔진(Node.js $verRaw) 확인 완료" -ForegroundColor Cyan
    }
  } catch {}
}

if ($needNode) {
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    Write-Host '  [1/6] 실행 엔진(Node.js)을 자동으로 설치합니다. 권한 창이 뜨면 [예]를 눌러주세요...' -ForegroundColor Yellow
    try {
      & winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
      Refresh-SessionPath
      $nodeExe = Find-NodeExe
    } catch {}
  }
  if (-not $nodeExe) {
    Write-Host '❌ Node.js 18 이상이 필요합니다.' -ForegroundColor Red
    Write-Host '   공식 다운로드 창을 엽니다. LTS 버전을 설치하신 뒤 [아지트_원클릭설치.bat]를 다시 실행해 주세요.' -ForegroundColor Yellow
    Start-Process 'https://nodejs.org/ko/download'
    exit 1
  }
  Write-Host "  [1/6] Node.js 자동 설치 완료 ($(& $nodeExe -v))" -ForegroundColor Green
}

# 2. Copy runtime cleanly to %LOCALAPPDATA%\AzitHelper (never breaks if user cleans Downloads!)
New-Item -ItemType Directory -Path $installDir -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $installDir 'assets') -Force | Out-Null

$filesToCopy = @(
  'azit-agent.mjs',
  'azit-boot.ps1',
  'azit-tray.ps1',
  'okchart-assist.ps1',
  'install-azit.ps1',
  '아지트_실행.bat',
  '사용설명서.txt'
)
foreach ($f in $filesToCopy) {
  $src = Join-Path $sourceDir $f
  if (Test-Path $src) {
    Copy-Item -Path $src -Destination (Join-Path $installDir $f) -Force
  }
}
foreach ($asset in @('azit-icon.ico', 'azit-mascot.png')) {
  $aSrc = Join-Path $sourceDir "assets\$asset"
  if (Test-Path $aSrc) {
    Copy-Item -Path $aSrc -Destination (Join-Path $installDir "assets\$asset") -Force
  }
}
# Clean up deprecated legacy barun-desk.mjs if present from an older install
$legacyAgent = Join-Path $installDir 'barun-desk.mjs'
if (Test-Path $legacyAgent) {
  Remove-Item -Path $legacyAgent -Force -ErrorAction SilentlyContinue
}

# Clear Mark-of-the-Web so Defender/SmartScreen doesn't keep blocking scripts
try {
  Get-ChildItem -Path $installDir -Recurse -File | Unblock-File -ErrorAction SilentlyContinue
} catch {}
Write-Host "  [2/6] 안전 고정 폴더 설치 완료 ($installDir)" -ForegroundColor Cyan

# 3. Resolve TRUE Desktop (handles OneDrive Desktop cleanly!) & create 바탕화면\아지트
$desktopDir = [Environment]::GetFolderPath('Desktop')
$watchDir = Join-Path $desktopDir '아지트'
New-Item -ItemType Directory -Path $watchDir -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $watchDir '처리완료') -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $watchDir '오류') -Force | Out-Null
Write-Host "  [3/6] 오케이차트 감시 폴더 생성 완료: $watchDir" -ForegroundColor Cyan

# 4. Import & lock down azit-config.json (inject resolved Desktop watchDir & icacls current-user only)
$cfgDest = Join-Path $installDir 'azit-config.json'
$cfgCandidates = @(
  (Join-Path $sourceDir 'azit-config.json'),
  (Join-Path $sourceDir 'barun-desk-config.json'),
  (Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Downloads\azit-config.json'),
  (Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Downloads\barun-desk-config.json')
)

$loadedCfg = $null
foreach ($c in $cfgCandidates) {
  if (Test-Path $c) {
    try {
      $loadedCfg = Get-Content -Path $c -Raw -Encoding UTF8 | ConvertFrom-Json
      if ($c -like '*\Downloads\*') {
        Remove-Item -Path $c -Force -ErrorAction SilentlyContinue
      }
      break
    } catch {}
  }
}
if (-not $loadedCfg -and (Test-Path $cfgDest)) {
  try { $loadedCfg = Get-Content -Path $cfgDest -Raw -Encoding UTF8 | ConvertFrom-Json } catch {}
}

if ($loadedCfg) {
  $loadedCfg | Add-Member -NotePropertyName 'watchDir' -NotePropertyValue $watchDir -Force
  $loadedCfg | Add-Member -NotePropertyName 'emrMode' -NotePropertyValue 'okchart' -Force
  $loadedCfg | Add-Member -NotePropertyName 'watchDownloads' -NotePropertyValue $true -Force
  $loadedCfg | Add-Member -NotePropertyName 'okchartAssist' -NotePropertyValue ([ordered]@{
    enabled = $false
    buttonName = ''
    windowTitleHint = 'OK차트'
    idleGuardSeconds = 10
  }) -Force
  $loadedCfg | Add-Member -NotePropertyName 'sigma' -NotePropertyValue ([ordered]@{
    enabled = $false
    serverUrl = ''
    apiKey = ''
    lookbackDays = 14
    futureReservationDays = 14
    intervalMinutes = 10
  }) -Force
  $jsonOut = $loadedCfg | ConvertTo-Json -Depth 5
  [System.IO.File]::WriteAllText($cfgDest, $jsonOut + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
  # Restrict config file permissions strictly to current Windows user
  try {
    & icacls $cfgDest /inheritance:r /grant:r "${env:USERNAME}:(F)" | Out-Null
  } catch {}
  Write-Host '  [4/6] 한의원 전용 암호 연동 설정 적용 및 접근 잠금 완료' -ForegroundColor Cyan
} else {
  Write-Host '  [4/6] 연동 설정은 아지트 실행 후 [설정]에서 1클릭 입력 가능합니다.' -ForegroundColor Yellow
}

# 5. Create Desktop shortcut [아지트.lnk] with Azit Mascot Icon (clean legacy Barun Desk shortcut)
$ws = New-Object -ComObject WScript.Shell
$bootPs = Join-Path $installDir 'azit-boot.ps1'
$icoPath = Join-Path $installDir 'assets\azit-icon.ico'

$legacyDesktopLnk = Join-Path $desktopDir '바른 데스크.lnk'
if (Test-Path $legacyDesktopLnk) { Remove-Item -Path $legacyDesktopLnk -Force -ErrorAction SilentlyContinue }

$desktopLnk = Join-Path $desktopDir '아지트.lnk'
$sc = $ws.CreateShortcut($desktopLnk)
$sc.TargetPath = 'powershell.exe'
$sc.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$bootPs`""
$sc.WorkingDirectory = $installDir
if (Test-Path $icoPath) { $sc.IconLocation = "$icoPath,0" }
$sc.Description = '아지트 — 한의원 오케이차트 자동 연결'
$sc.Save()
Write-Host "  [5/6] 바탕화면 [아지트] 아이콘 생성 완료" -ForegroundColor Green

# 6. Register Windows Startup auto-run [아지트.lnk]
if (-not $NoStartup) {
  $startupDir = [Environment]::GetFolderPath('Startup')
  $legacyStartup = Join-Path $startupDir '바른 데스크.lnk'
  if (Test-Path $legacyStartup) { Remove-Item -Path $legacyStartup -Force -ErrorAction SilentlyContinue }

  $startupLnk = Join-Path $startupDir '아지트.lnk'
  $su = $ws.CreateShortcut($startupLnk)
  $su.TargetPath = 'powershell.exe'
  $su.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$bootPs`" -Background"
  $su.WorkingDirectory = $installDir
  if (Test-Path $icoPath) { $su.IconLocation = "$icoPath,0" }
  $su.Description = '아지트 자동 시작'
  $su.Save()
  Write-Host '  [6/6] PC 부팅 시 자동 실행 등록 완료' -ForegroundColor Cyan
} else {
  Write-Host '  [6/6] 자동 실행 등록 건너뜀 (-NoStartup)' -ForegroundColor Yellow
}

# Refresh Windows Desktop icon cache immediately
try {
  $sig = @'
[DllImport("shell32.dll", CharSet = CharSet.Auto, SetLastError = true)]
public static extern void SHChangeNotify(uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
'@
  $shell32 = Add-Type -MemberDefinition $sig -Name 'AzitShellNotify' -Namespace 'Win32' -PassThru -ErrorAction SilentlyContinue
  $shell32::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
} catch {}

Write-Host ''
Write-Host '✅ [아지트] 설치가 모두 완료되었습니다!' -ForegroundColor Green
Write-Host '   이제 바탕화면의 [아지트] 아이콘과 시계 옆 아지트 트레이에서 자동 작동합니다.' -ForegroundColor White
Write-Host ''

if (-not $NoLaunch) {
  Start-Process -FilePath 'powershell.exe' -ArgumentList "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$bootPs`"" -WorkingDirectory $installDir -WindowStyle Hidden
}
