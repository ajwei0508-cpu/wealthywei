param(
  [ValidateSet('probe', 'learn', 'export')]
  [string]$Mode = 'probe',
  [string]$WatchDir = '',
  [string]$ButtonName = '',
  [int]$IdleGuardSec = 10,
  [string]$Target = 'visits'
)

$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$win32Sig = @'
using System;
using System.Runtime.InteropServices;

public static class AzitWin32Helper {
  [StructLayout(LayoutKind.Sequential)]
  public struct LASTINPUTINFO {
    public uint cbSize;
    public uint dwTime;
  }

  [DllImport("user32.dll")]
  public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);

  [DllImport("user32.dll", SetLastError = true)]
  public static extern IntPtr OpenInputDesktop(uint dwFlags, bool fInherit, uint dwDesiredAccess);

  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool CloseDesktop(IntPtr hDesktop);

  public static int GetIdleSeconds() {
    LASTINPUTINFO lii = new LASTINPUTINFO();
    lii.cbSize = (uint)Marshal.SizeOf(typeof(LASTINPUTINFO));
    if (!GetLastInputInfo(ref lii)) return 0;
    uint tick = (uint)Environment.TickCount;
    uint diff = unchecked(tick - lii.dwTime);
    return (int)(diff / 1000);
  }

  public static bool IsDesktopLocked() {
    IntPtr hDesk = OpenInputDesktop(0, false, 0x0100);
    if (hDesk == IntPtr.Zero) return true;
    CloseDesktop(hDesk);
    return false;
  }
}
'@
try {
  Add-Type -TypeDefinition $win32Sig -Language CSharp -ErrorAction SilentlyContinue
} catch {}

function Emit-Json($obj) {
  Write-Output ($obj | ConvertTo-Json -Compress -Depth 4)
}

function Find-OkchartProcess {
  $procs = Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.MainWindowHandle -ne 0 -and (
      $_.ProcessName -match '(?i)(okchart|okhan|okclinic|ok_chart)' -or
      $_.MainWindowTitle -match '(?i)(okchart|ok\s*chart|ok\s*차트|오케이\s*차트|ok한의)'
    )
  }
  return ($procs | Select-Object -First 1)
}

function Get-OkchartRootElement($proc) {
  if (-not $proc -or $proc.MainWindowHandle -eq 0) { return $null }
  try {
    return [System.Windows.Automation.AutomationElement]::FromHandle($proc.MainWindowHandle)
  } catch {
    return $null
  }
}

function Find-ExportButtons($rootEl, [string]$preferredName) {
  $found = @()
  if (-not $rootEl) { return $found }
  $btnCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Button
  )
  $buttons = $rootEl.FindAll([System.Windows.Automation.TreeScope]::Descendants, $btnCond)
  foreach ($b in $buttons) {
    $name = [string]$b.Current.Name
    if ([string]::IsNullOrWhiteSpace($name)) { continue }
    if ($preferredName -and $name -eq $preferredName) {
      return @($b)
    }
    if ($name -match '(?i)(엑셀|excel|xls|저장|내보내기|출력)') {
      $found += $b
    }
  }
  return $found
}

# ============================================================================
# MODE 1: PROBE (lightweight status telemetry — zero UI disturbance)
# ============================================================================
if ($Mode -eq 'probe') {
  $proc = Find-OkchartProcess
  $locked = $false
  $idleSec = 0
  try { $locked = [AzitWin32Helper]::IsDesktopLocked() } catch {}
  try { $idleSec = [AzitWin32Helper]::GetIdleSeconds() } catch {}

  Emit-Json @{
    ok = $true
    okchartRunning = [bool]($null -ne $proc)
    sessionLocked = [bool]$locked
    idleSeconds = [int]$idleSec
  }
  exit 0
}

# ============================================================================
# MODE 2: LEARN (3-second semantic button discovery inside open OKChart window)
# ============================================================================
if ($Mode -eq 'learn') {
  $proc = Find-OkchartProcess
  if (-not $proc) {
    Emit-Json @{
      ok = $false
      code = 'okchart_closed'
      message = '열려 있는 오케이차트 창을 찾지 못했습니다. 오케이차트 환자 검색 화면을 띄운 뒤 다시 눌러주세요.'
    }
    exit 0
  }
  $rootEl = Get-OkchartRootElement $proc
  $btns = Find-ExportButtons $rootEl ''
  $names = @()
  foreach ($b in $btns) {
    $n = [string]$b.Current.Name
    if ($n -and ($names -notcontains $n)) { $names += $n }
  }
  $best = $names | Where-Object { $_ -match '(?i)(엑셀|excel)' } | Select-Object -First 1
  if (-not $best) { $best = $names | Select-Object -First 1 }

  if ($best) {
    Emit-Json @{
      ok = $true
      detectedButton = $best
      candidates = $names
      message = "오케이차트에서 [$best] 버튼을 정확히 인식했습니다."
    }
  } else {
    Emit-Json @{
      ok = $false
      code = 'button_not_found'
      message = '현재 화면에서 엑셀 저장 버튼을 찾지 못했습니다. 오케이차트 [환자 검색] 화면을 연 상태에서 다시 눌러주세요.'
    }
  }
  exit 0
}

# ============================================================================
# MODE 3: EXPORT (Safe semantic UIA export with idle guard + 3s ESC cancel)
# ============================================================================
$locked = $false
$idleSec = 0
try { $locked = [AzitWin32Helper]::IsDesktopLocked() } catch {}
try { $idleSec = [AzitWin32Helper]::GetIdleSeconds() } catch {}

if ($locked) {
  Emit-Json @{ ok = $false; code = 'screen_locked'; message = 'PC 화면이 잠겨 있습니다.' }
  exit 0
}

if ($idleSec -lt $IdleGuardSec) {
  Emit-Json @{ ok = $false; code = 'user_active'; message = "직원이 사용 중입니다 (유휴 ${idleSec}초)." }
  exit 0
}

$proc = Find-OkchartProcess
if (-not $proc) {
  Emit-Json @{ ok = $false; code = 'okchart_closed'; message = '오케이차트가 실행되어 있지 않습니다.' }
  exit 0
}

$rootEl = Get-OkchartRootElement $proc
$candidates = Find-ExportButtons $rootEl $ButtonName
$targetBtn = $candidates | Where-Object { $_.Current.Name -match '(?i)(엑셀|excel)' } | Select-Object -First 1
if (-not $targetBtn) { $targetBtn = $candidates | Select-Object -First 1 }

if (-not $targetBtn) {
  Emit-Json @{
    ok = $false
    code = 'button_not_found'
    message = '오케이차트 현재 화면에서 엑셀 저장 버튼을 찾지 못했습니다.'
  }
  exit 0
}

# 3-second cancellable safety countdown banner so staff can press ESC anytime
$script:cancelled = $false
$form = New-Object System.Windows.Forms.Form
$form.Text = '아지트 차트 수집 안내'
$form.Width = 420
$form.Height = 128
$form.TopMost = $true
$form.FormBorderStyle = 'FixedToolWindow'
$form.StartPosition = 'CenterScreen'
$form.BackColor = [System.Drawing.Color]::FromArgb(6, 41, 29)
$form.ForeColor = [System.Drawing.Color]::White
$form.KeyPreview = $true

$lbl = New-Object System.Windows.Forms.Label
$lbl.Text = "원장님 요청으로 3초 뒤 오케이차트 엑셀을 저장합니다.`r`n진료 중이라면 ESC 또는 [취소]를 누르세요."
$lbl.AutoSize = $false
$lbl.SetBounds(16, 14, 380, 44)
$lbl.Font = New-Object System.Drawing.Font('Malgun Gothic', 9.5, [System.Drawing.FontStyle]::Bold)
$form.Controls.Add($lbl)

$cancelBtn = New-Object System.Windows.Forms.Button
$cancelBtn.Text = '취소 (ESC)'
$cancelBtn.SetBounds(286, 62, 108, 30)
$cancelBtn.BackColor = [System.Drawing.Color]::FromArgb(244, 63, 94)
$cancelBtn.ForeColor = [System.Drawing.Color]::White
$cancelBtn.FlatStyle = 'Flat'
$cancelBtn.Add_Click({
  $script:cancelled = $true
  $form.Close()
})
$form.Controls.Add($cancelBtn)
$form.Add_KeyDown({
  if ($_.KeyCode -eq [System.Windows.Forms.Keys]::Escape) {
    $script:cancelled = $true
    $form.Close()
  }
})

$countdown = 3
$cdTimer = New-Object System.Windows.Forms.Timer
$cdTimer.Interval = 1000
$cdTimer.Add_Tick({
  $script:countdown--
  if ($script:countdown -le 0) {
    $cdTimer.Stop()
    $form.Close()
  } else {
    $lbl.Text = "원장님 요청으로 ${script:countdown}초 뒤 오케이차트 엑셀을 저장합니다.`r`n진료 중이라면 ESC 또는 [취소]를 누르세요."
  }
})
$cdTimer.Start()
$form.ShowDialog() | Out-Null
$cdTimer.Dispose()
$form.Dispose()

if ($script:cancelled) {
  Emit-Json @{ ok = $false; code = 'user_cancelled'; message = '데스크에서 ESC 취소했습니다.' }
  exit 0
}

# Re-check idle guard right before clicking
try { $idleAfter = [AzitWin32Helper]::GetIdleSeconds() } catch { $idleAfter = $IdleGuardSec }
if ($idleAfter -lt 2) {
  Emit-Json @{ ok = $false; code = 'user_active'; message = '방금 마우스/키보드 입력이 감지되어 중단했습니다.' }
  exit 0
}

# Invoke semantic Excel export button via UIA InvokePattern
try {
  $invoke = $targetBtn.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
  $invoke.Invoke()
} catch {
  Emit-Json @{ ok = $false; code = 'invoke_failed'; message = '엑셀 버튼 실행에 실패했습니다.' }
  exit 0
}

# Wait up to 6s for standard Win32 Save-As dialog and save timestamped file into $WatchDir
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$prefix = if ($Target -eq 'reservations') { 'azit_okchart_예약' } else { 'azit_okchart_환자' }
$destFile = Join-Path $WatchDir "${prefix}_${stamp}.xlsx"

$saved = $false
$desktopRoot = [System.Windows.Automation.AutomationElement]::RootElement
for ($i = 0; $i -lt 12; $i++) {
  Start-Sleep -Milliseconds 500
  $winCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Window
  )
  $wins = $desktopRoot.FindAll([System.Windows.Automation.TreeScope]::Descendants, $winCond)
  $dlg = $wins | Where-Object {
    $_.Current.Name -match '(?i)(다른 이름으로 저장|저장|save as|export)'
  } | Select-Object -First 1

  if ($dlg) {
    $editCond = New-Object System.Windows.Automation.PropertyCondition(
      [System.Windows.Automation.AutomationElement]::AutomationIdProperty,
      '1001'
    )
    $editBox = $dlg.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $editCond)
    if ($editBox) {
      try {
        $vp = $editBox.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
        $vp.SetValue($destFile)
        Start-Sleep -Milliseconds 250
        $saveBtnCond = New-Object System.Windows.Automation.PropertyCondition(
          [System.Windows.Automation.AutomationElement]::AutomationIdProperty,
          '1'
        )
        $saveBtn = $dlg.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $saveBtnCond)
        if ($saveBtn) {
          $sp = $saveBtn.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
          $sp.Invoke()
          $saved = $true
          break
        }
      } catch {}
    }
  }
}

if ($saved) {
  Emit-Json @{ ok = $true; filePath = $destFile; message = '오케이차트 엑셀 자동 저장을 실행했습니다.' }
} else {
  Emit-Json @{ ok = $false; code = 'save_dialog_timeout'; message = '저장 창을 자동으로 처리하지 못했습니다.' }
}
