param(
  [switch]$Background
)

$ErrorActionPreference = 'SilentlyContinue'
$baseDir = Split-Path -Parent $MyInvocation.MyCommand.Path

function Find-NodeExe {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd -and $cmd.Source -and (Test-Path $cmd.Source)) { return $cmd.Source }
  $candidates = @(
    (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'nodejs\node.exe')
  )
  foreach ($c in $candidates) {
    if ($c -and (Test-Path $c)) { return $c }
  }
  return $null
}

$nodeExe = Find-NodeExe
if (-not $nodeExe) {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show(
    "아지트 실행에 필요한 Node.js가 설치되어 있지 않습니다.`r`n확인을 누르면 다운로드 페이지가 열립니다. 설치 후 바탕화면 [아지트]를 다시 클릭해 주세요.",
    "아지트 안내",
    [System.Windows.Forms.MessageBoxButtons]::OK,
    [System.Windows.Forms.MessageBoxIcon]::Information
  ) | Out-Null
  Start-Process 'https://nodejs.org/ko/download'
  exit 1
}

$agentPath = Join-Path $baseDir 'azit-agent.mjs'
$flag = if ($Background) { '--background' } else { '--open-app' }

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $nodeExe
$psi.Arguments = "`"$agentPath`" $flag"
$psi.WorkingDirectory = $baseDir
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $true
$psi.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Hidden

[System.Diagnostics.Process]::Start($psi) | Out-Null
