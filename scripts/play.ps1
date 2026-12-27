# What "Play Scim.GG.cmd" runs: gets everything the game needs, then starts it. Windows only.
#
# Needs nothing installed and no administrator rights. Node.js comes from nodejs.org, checked against
# the SHA-256 below, and stays in the git-ignored .setup-cache folder; it does not touch a Node.js that
# is already on the computer. Every step is skipped once it is done, so a later start is quick, and an
# interrupted one carries on at the step it was at.
#
#   -InstallOnly   get everything ready but do not start the game
param([switch]$InstallOnly)

$ErrorActionPreference = 'Stop'
# Without this, Windows PowerShell's own progress bar slows file work down.
$ProgressPreference = 'SilentlyContinue'

$NodeVersion = '24.24.0'
# From https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
$NodeSha256 = @{
  'x64'   = '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
  'arm64' = 'e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f'
}
# RuneLite re-renders an item icon now and then. Setup refuses the new picture, so a few can be
# missing; the game plays without them. More than this means the download itself went wrong.
$MaxMissingIcons = 50

$Root = Split-Path -Parent $PSScriptRoot
$Cache = Join-Path $Root '.setup-cache'
$PortFile = Join-Path $Cache 'play-port.txt'
$System = Join-Path $env:SystemRoot 'System32'

function Say([string]$text, [string]$color = 'Gray') { Write-Host "  $text" -ForegroundColor $color }
function Step([string]$text) { Write-Host ''; Say $text 'Cyan' }

# For a problem the player can do something about: shown as it is, without technical detail.
function Stop-Friendly([string]$text) { throw [System.InvalidOperationException]::new($text) }

function Get-Sha256([string]$path) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $stream = [System.IO.File]::OpenRead($path)
  try { return ([BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant() }
  finally { $stream.Dispose(); $sha.Dispose() }
}

function Get-Arch {
  $arch = $env:PROCESSOR_ARCHITECTURE
  if ($env:PROCESSOR_ARCHITEW6432) { $arch = $env:PROCESSOR_ARCHITEW6432 }
  if ($arch -eq 'AMD64') { return 'x64' }
  if ($arch -eq 'ARM64') { return 'arm64' }
  Stop-Friendly 'This computer has a 32-bit Windows. The game needs a 64-bit one.'
}

function Test-Computer {
  if (-not (Test-Path -LiteralPath (Join-Path $Root 'package-lock.json'))) {
    Stop-Friendly 'Some files are missing. Download the ZIP again and choose "Extract All".'
  }
  foreach ($tool in 'curl.exe', 'tar.exe') {
    if (-not (Test-Path -LiteralPath (Join-Path $System $tool))) {
      Stop-Friendly 'This Windows is too old. The game needs an up-to-date Windows 10 or 11.'
    }
  }
  if ($Root.Length -gt 100) {
    Stop-Friendly "This folder is nested too deep for Windows. Move it to a short place, such as C:\ScimGG, and try again."
  }
  try {
    [System.IO.Directory]::CreateDirectory($Cache) | Out-Null
    $probe = Join-Path $Cache 'play-write-test.tmp'
    [System.IO.File]::WriteAllText($probe, 'ok')
    [System.IO.File]::Delete($probe)
  } catch {
    Stop-Friendly 'Windows does not allow saving in this folder. Move it to your Documents folder and try again.'
  }
}

function Test-Space {
  try { $free = [System.IO.DriveInfo]::new([System.IO.Path]::GetPathRoot($Root)).AvailableFreeSpace } catch { return }
  if ($free -lt 2GB) { Stop-Friendly 'There is not enough free space on this disk. Free up 2 GB and try again.' }
}

# Returns the path of node.exe, downloading it first when needed.
function Get-Node {
  $name = "node-v$NodeVersion-win-$(Get-Arch)"
  $dir = Join-Path $Cache $name
  $exe = Join-Path $dir 'node.exe'
  if (Test-Path -LiteralPath $exe) { return $exe }

  Step 'Step 1 of 3: getting Node.js (about 35 MB)'
  Test-Space
  $zip = Join-Path $Cache "$name.zip"
  $unpack = Join-Path $Cache 'node-unpack'
  & (Join-Path $System 'curl.exe') --fail --location --retry 3 --connect-timeout 30 --progress-bar --output $zip `
    "https://nodejs.org/dist/v$NodeVersion/$name.zip" | Out-Host
  if ($LASTEXITCODE -ne 0) { Stop-Friendly 'Could not download Node.js. Check your internet connection and try again.' }
  if ((Get-Sha256 $zip) -ne $NodeSha256[(Get-Arch)]) {
    [System.IO.File]::Delete($zip)
    Stop-Friendly 'The Node.js download was damaged. Please try again.'
  }
  # Unpacked beside its place and then moved, so a half-unpacked one is never used.
  if (Test-Path -LiteralPath $unpack) { Remove-Item -LiteralPath $unpack -Recurse -Force }
  [System.IO.Directory]::CreateDirectory($unpack) | Out-Null
  & (Join-Path $System 'tar.exe') -xf $zip -C $unpack | Out-Host
  if ($LASTEXITCODE -ne 0) { Stop-Friendly 'Could not unpack Node.js. Please try again.' }
  if (Test-Path -LiteralPath $dir) { Remove-Item -LiteralPath $dir -Recurse -Force }
  Move-Item -LiteralPath (Join-Path $unpack $name) -Destination $dir
  Remove-Item -LiteralPath $unpack -Recurse -Force
  [System.IO.File]::Delete($zip)
  return $exe
}

function Install-Packages([string]$node) {
  # In node_modules, so it goes when that folder does. Written last: a broken-off install has none.
  $stamp = Join-Path $Root 'node_modules\.play-installed'
  $want = "$NodeVersion $(Get-Sha256 (Join-Path $Root 'package-lock.json'))"
  if ((Test-Path -LiteralPath $stamp) -and ([System.IO.File]::ReadAllText($stamp) -eq $want)) { return }

  Step 'Step 2 of 3: getting the building blocks of the app'
  Test-Space
  $npm = Join-Path (Split-Path -Parent $node) 'node_modules\npm\bin\npm-cli.js'
  foreach ($try in 1..3) {
    & $node $npm ci --no-audit --no-fund --loglevel=error | Out-Host
    if ($LASTEXITCODE -eq 0) { [System.IO.File]::WriteAllText($stamp, $want); return }
    if ($try -lt 3) { Say 'That did not work. Trying again...' 'Yellow'; Start-Sleep -Seconds 5 }
  }
  Stop-Friendly 'Could not get everything. Check your internet connection, close other Scim.GG windows and try again.'
}

# '' when the game files are all there, 'icons' when only a few item pictures are missing, or what is missing.
function Get-MissingAssets([string]$node, [string]$tsx) {
  # Its answer is on stderr, which Windows PowerShell would otherwise treat as a failure.
  $ErrorActionPreference = 'Continue'
  $out = (& $node $tsx (Join-Path $Root 'scripts\setupOutputs.ts') 2>&1 | ForEach-Object { "$_" }) -join "`n"
  if ($LASTEXITCODE -ne 0) { return "the check itself failed: $out" }
  if ($out -notmatch 'assets are missing \((?<list>.*)\)\. Run') { return '' }
  $list = $Matches['list']
  if (($list -match '^(\d+) item icon\(s\) in [^;]*$') -and ([int]$Matches[1] -le $MaxMissingIcons)) { return 'icons' }
  return $list
}

function Install-Assets([string]$node) {
  $tsx = Join-Path $Root 'node_modules\tsx\dist\cli.mjs'
  if ((Get-MissingAssets $node $tsx) -in '', 'icons') { return }

  Step 'Step 3 of 3: getting the game files (about 200 MB, the longest step)'
  Test-Space
  $missing = ''
  foreach ($try in 1..3) {
    & $node $tsx (Join-Path $Root 'scripts\setup.ts') | Out-Host
    if ($LASTEXITCODE -eq 0) { return }
    $missing = Get-MissingAssets $node $tsx
    if ($missing -in '', 'icons') {
      Say 'A few item pictures are not available. That is fine: the game works without them.' 'Yellow'
      return
    }
    if ($try -lt 3) { Say 'That did not work. Trying again...' 'Yellow'; Start-Sleep -Seconds 5 }
  }
  Say "Still missing: $missing"
  Stop-Friendly 'Could not get all game files. Check your internet connection and try again.'
}

function Get-FreePort {
  foreach ($port in 5173..5199) {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
    $listener.ExclusiveAddressUse = $true
    try { $listener.Start(); return $port } catch { continue } finally { $listener.Stop() }
  }
  Stop-Friendly 'Could not find a free port. Restart the computer and try again.'
}

function Start-Game([string]$node) {
  $port = Get-FreePort
  $url = "http://127.0.0.1:$port/"
  [System.IO.File]::WriteAllText($PortFile, "$port")
  Write-Host ''
  Say '=====================================================' 'Green'
  Say ' Ready! The game opens in your browser.' 'Green'
  Say " If it does not, open:  $url" 'Green'
  Say ' Keep this window open while you play.' 'Green'
  Say ' Done playing? Just close this window.' 'Green'
  Say '=====================================================' 'Green'
  Write-Host ''
  & $node (Join-Path $Root 'node_modules\vite\bin\vite.js') --port $port --strictPort --open | Out-Host
  return $LASTEXITCODE
}

$lock = $null
$owned = $false
$code = 0
try {
  Write-Host ''
  Say 'Scim.GG' 'Green'
  Test-Computer
  Set-Location -LiteralPath $Root

  # One start per folder: a second double-click shows the running game instead.
  $id = [BitConverter]::ToString([System.Security.Cryptography.MD5]::Create().ComputeHash(
      [System.Text.Encoding]::UTF8.GetBytes($Root.ToLowerInvariant()))) -replace '-', ''
  $lock = [System.Threading.Mutex]::new($false, "ScimGG-Play-$id")
  try { $owned = $lock.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $owned = $true }
  if (-not $owned) {
    if (-not (Test-Path -LiteralPath $PortFile)) {
      Stop-Friendly 'Another window is still getting the game ready. Wait for that one; you can close this one.'
    }
    Say 'The game is already running. Opening it in your browser.' 'Green'
    if (-not $InstallOnly) { Start-Process "http://127.0.0.1:$([System.IO.File]::ReadAllText($PortFile).Trim())/" }
    Start-Sleep -Seconds 3
    exit 0
  }
  if (Test-Path -LiteralPath $PortFile) { [System.IO.File]::Delete($PortFile) }

  if (-not (Test-Path -LiteralPath (Join-Path $Root 'node_modules\.play-installed'))) {
    Say 'The first start gets everything the game needs. That takes a few minutes.'
    Say 'You do not have to do anything. Later starts take a few seconds.'
  }
  $node = Get-Node
  # Install scripts start "node" by name.
  $env:Path = "$(Split-Path -Parent $node);$env:Path"
  Install-Packages $node
  Install-Assets $node
  if ($InstallOnly) { Step 'Everything is ready.' }
  else { $code = Start-Game $node }
} catch {
  $code = 1
  Write-Host ''
  Say '-----------------------------------------------------' 'Red'
  if ($_.Exception -is [System.InvalidOperationException]) { Say $_.Exception.Message 'Red' }
  else { Say 'Something went wrong.' 'Red'; Say "$($_.Exception.Message) (line $($_.InvocationInfo.ScriptLineNumber))" }
  Say 'You can always start again: it carries on where it stopped.' 'Yellow'
  Say 'Does it keep failing? Send a screenshot of this window to whoever gave you the game.' 'Yellow'
  Write-Host ''
} finally {
  if ($owned) {
    if (Test-Path -LiteralPath $PortFile) { [System.IO.File]::Delete($PortFile) }
    $lock.ReleaseMutex()
  }
}
exit $code
