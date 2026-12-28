param(
  [int]$Port = 4770,
  [int]$ParentPid = 0,
  [string]$Token = '',
  [string]$IconPath = ''
)

$ErrorActionPreference = 'SilentlyContinue'

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

# Single-instance mutex so duplicate tray icons never spawn
$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, 'Local\AzitPcHelperTray', [ref]$createdNew)
if (-not $createdNew) {
  exit 0
}

# Win32 sleep-prevention helper (keeps PC reachable during clinic hours while monitor can sleep)
$powerSig = @'
using System;
using System.Runtime.InteropServices;
public static class AzitPowerNative {
  [DllImport("kernel32.dll", SetLastError = true)]
  public static extern uint SetThreadExecutionState(uint esFlags);
  public const uint ES_CONTINUOUS = 0x80000000;
  public const uint ES_SYSTEM_REQUIRED = 0x00000001;
}
'@
try {
  Add-Type -TypeDefinition $powerSig -Language CSharp -ErrorAction SilentlyContinue
} catch {}

$baseUrl = "http://127.0.0.1:$Port"
$headers = @{ 'X-Azit-Local-Token' = $Token }

function Invoke-AzitLocalPost([string]$path, [string]$jsonBody = '{}') {
  try {
    Invoke-RestMethod -Uri "$baseUrl$path" -Method Post -Headers $headers -ContentType 'application/json' -Body $jsonBody -TimeoutSec 5 | Out-Null
  } catch {}
}

$notifyIcon = New-Object System.Windows.Forms.NotifyIcon
if ($IconPath -and (Test-Path $IconPath)) {
  try {
    $notifyIcon.Icon = New-Object System.Drawing.Icon($IconPath)
  } catch {
    $notifyIcon.Icon = [System.Drawing.SystemIcons]::Application
  }
} else {
  $notifyIcon.Icon = [System.Drawing.SystemIcons]::Application
}
$notifyIcon.Text = '아지트 — 한의원 오케이차트 자동 연결'
$notifyIcon.Visible = $true

$menu = New-Object System.Windows.Forms.ContextMenuStrip

$statusItem = New-Object System.Windows.Forms.ToolStripMenuItem('🟢 아지트 연결 대기 중')
$statusItem.Enabled = $false
$menu.Items.Add($statusItem) | Out-Null
$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator)) | Out-Null

$openAppItem = New-Object System.Windows.Forms.ToolStripMenuItem('아지트 창 열기')
$openAppItem.Add_Click({ Invoke-AzitLocalPost '/api/open-app' })
$menu.Items.Add($openAppItem) | Out-Null

$syncNowItem = New-Object System.Windows.Forms.ToolStripMenuItem('지금 오케이차트 동기화')
$syncNowItem.Add_Click({ Invoke-AzitLocalPost '/api/sync-now' '{"scope":"14"}' })
$menu.Items.Add($syncNowItem) | Out-Null

$openFolderItem = New-Object System.Windows.Forms.ToolStripMenuItem('바탕화면 [아지트] 폴더 열기')
$openFolderItem.Add_Click({ Invoke-AzitLocalPost '/api/open-folder' })
$menu.Items.Add($openFolderItem) | Out-Null

$openWebItem = New-Object System.Windows.Forms.ToolStripMenuItem('아지트 웹 열기')
$openWebItem.Add_Click({ Invoke-AzitLocalPost '/api/open-web' })
$menu.Items.Add($openWebItem) | Out-Null

$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator)) | Out-Null

$exitItem = New-Object System.Windows.Forms.ToolStripMenuItem('아지트 완전 종료')
$exitItem.Add_Click({
  Invoke-AzitLocalPost '/api/shutdown'
  try { [AzitPowerNative]::SetThreadExecutionState([AzitPowerNative]::ES_CONTINUOUS) | Out-Null } catch {}
  $notifyIcon.Visible = $false
  $notifyIcon.Dispose()
  [System.Windows.Forms.Application]::Exit()
})
$menu.Items.Add($exitItem) | Out-Null

$notifyIcon.ContextMenuStrip = $menu
$notifyIcon.Add_DoubleClick({ Invoke-AzitLocalPost '/api/open-app' })

$script:lastKeepAwake = $false
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 2500
$timer.Add_Tick({
  # Parent PID watchdog: never leave a ghost tray icon if Node exits
  if ($ParentPid -gt 0) {
    $parentAlive = Get-Process -Id $ParentPid -ErrorAction SilentlyContinue
    if (-not $parentAlive) {
      try { [AzitPowerNative]::SetThreadExecutionState([AzitPowerNative]::ES_CONTINUOUS) | Out-Null } catch {}
      $timer.Stop()
      $notifyIcon.Visible = $false
      $notifyIcon.Dispose()
      [System.Windows.Forms.Application]::Exit()
      return
    }
  }

  try {
    $res = Invoke-RestMethod -Uri "$baseUrl/api/tray-next" -Method Get -Headers $headers -TimeoutSec 2
    if ($res) {
      if ($res.connected) {
        if ($res.okchartRunning) {
          $statusItem.Text = '🟢 연결됨 · 오케이차트 실행 중'
        } else {
          $statusItem.Text = '🟢 아지트 원격 연결됨'
        }
      } else {
        $statusItem.Text = '🟡 아지트 연결 확인 필요'
      }

      $wantAwake = [bool]$res.keepAwake
      if ($wantAwake -ne $script:lastKeepAwake) {
        $script:lastKeepAwake = $wantAwake
        if ($wantAwake) {
          [AzitPowerNative]::SetThreadExecutionState([AzitPowerNative]::ES_CONTINUOUS -bor [AzitPowerNative]::ES_SYSTEM_REQUIRED) | Out-Null
        } else {
          [AzitPowerNative]::SetThreadExecutionState([AzitPowerNative]::ES_CONTINUOUS) | Out-Null
        }
      }

      if ($res.toast -and $res.toast.message) {
        $notifyIcon.BalloonTipTitle = [string]$res.toast.title
        $notifyIcon.BalloonTipText = [string]$res.toast.message
        $notifyIcon.BalloonTipIcon = [System.Windows.Forms.ToolTipIcon]::Info
        $notifyIcon.ShowBalloonTip(4500)
      }
    }
  } catch {}
})
$timer.Start()

[System.Windows.Forms.Application]::Run()
$mutex.ReleaseMutex() | Out-Null
$mutex.Dispose()
