#Requires -Version 5.1
<#
  Plenrip Audio — Windows Debug / Testing Live Server Runner
  Runs an isolated debug stack on alternate localhost ports so it can run
  side-by-side with the main server (5500 / 3001 / 3005) without conflicts:
    - Debug Live Server (auto-reload): http://localhost:5555
    - Debug File Bridge:               http://localhost:3011
    - Debug Lyrics Relay:              http://localhost:3055
    - Navidrome (reused if running):   http://127.0.0.1:4533
#>

param(
    [int]$WebPort = $(if ($env:WEB_PORT) { [int]$env:WEB_PORT } else { 5555 }),
    [int]$BridgePort = $(if ($env:BRIDGE_PORT) { [int]$env:BRIDGE_PORT } else { 3011 }),
    [int]$LyricsPort = $(if ($env:LYRICS_PORT) { [int]$env:LYRICS_PORT } else { 3055 }),
    [int]$NdPort = $(if ($env:ND_PORT) { [int]$env:ND_PORT } else { 4533 }),
    [switch]$NoOpen,
    [switch]$NoReload,
    [switch]$SkipBridge,
    [switch]$SkipRelay
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectDir = (Resolve-Path (Join-Path $ScriptDir '..\..')).Path
Set-Location $ProjectDir

# Prepend local portable bin\ folder (yt-dlp.exe, ffmpeg.exe) and Bun to PATH
$BinDir = Join-Path $ProjectDir 'bin'
if (Test-Path $BinDir) {
    $env:PATH = "$BinDir;$env:PATH"
}
$BunBin = Join-Path $env:USERPROFILE '.bun\bin'
if (Test-Path $BunBin) {
    $env:PATH = "$BunBin;$env:PATH"
}

$LogDir = Join-Path $ProjectDir '.debug-logs'
if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir | Out-Null
}
$RelayLog = Join-Path $LogDir 'relay.log'
$BridgeLog = Join-Path $LogDir 'bridge.log'
$FrontendLog = Join-Path $LogDir 'live-server.log'

$SpawnedProcs = New-Object System.Collections.Generic.List[System.Diagnostics.Process]

function Stop-DebugPort([int]$Port) {
    try {
        $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        if ($conns) {
            $pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
            foreach ($p in $pids) {
                if ($p -gt 0) {
                    Write-Host "[Debug] Freeing debug port $Port (PID $p)..." -ForegroundColor Yellow
                    Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
                }
            }
            Start-Sleep -Milliseconds 350
        }
    } catch {}
}

function Wait-ForHttp([string]$Url, [int]$Tries, [string]$Label, [string]$LogFile, $Proc, [hashtable]$Headers = @{}) {
    for ($i = 1; $i -le $Tries; $i++) {
        if ($Proc -and $Proc.HasExited) {
            if (Test-Path $LogFile) { Get-Content $LogFile -Tail 40 }
            throw "$Label exited unexpectedly during startup."
        }
        try {
            $resp = Invoke-WebRequest -Uri $Url -Headers $Headers -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500) {
                return
            }
        } catch {}
        Start-Sleep -Milliseconds 300
    }
    if (Test-Path $LogFile) { Get-Content $LogFile -Tail 40 }
    throw "$Label did not respond at $Url"
}

function Start-LoggedChild([string]$FilePath, [string[]]$ArgumentList, [hashtable]$ExtraEnv, [string]$LogFile) {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $FilePath
    $psi.Arguments = ($ArgumentList | ForEach-Object { if ($_ -match '\s') { "`"$_`"" } else { $_ } }) -join ' '
    $psi.WorkingDirectory = $ProjectDir
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true

    foreach ($k in $ExtraEnv.Keys) {
        $psi.EnvironmentVariables[$k] = [string]$ExtraEnv[$k]
    }

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    [void]$proc.Start()

    $writer = [System.IO.StreamWriter]::new($LogFile, $false, [System.Text.Encoding]::UTF8)
    $writer.AutoFlush = $true

    $outTask = [System.Threading.Tasks.Task]::Run([Action]{
        while (-not $proc.StandardOutput.EndOfStream) {
            $line = $proc.StandardOutput.ReadLine()
            if ($null -ne $line) { lock ($writer) { $writer.WriteLine($line) } }
        }
    })
    $errTask = [System.Threading.Tasks.Task]::Run([Action]{
        while (-not $proc.StandardError.EndOfStream) {
            $line = $proc.StandardError.ReadLine()
            if ($null -ne $line) { lock ($writer) { $writer.WriteLine($line) } }
        }
    })

    $SpawnedProcs.Add($proc)
    return $proc
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
    throw 'Node.js was not found in PATH. Install Node.js LTS from https://nodejs.org/en/download'
}

Write-Host '========================================================' -ForegroundColor Cyan
Write-Host '  Plenrip Audio — Windows Debug Live Server' -ForegroundColor Cyan
Write-Host "  URL:         http://localhost:$WebPort"
Write-Host "  File Bridge: http://localhost:$BridgePort"
Write-Host "  Lyrics:      http://localhost:$LyricsPort"
Write-Host "  Logs:        $LogDir"
Write-Host '========================================================' -ForegroundColor Cyan

try {
    # Free only debug ports (never touches main 5500/3001/3005)
    Stop-DebugPort $WebPort
    if (-not $SkipBridge) { Stop-DebugPort $BridgePort }
    if (-not $SkipRelay)  { Stop-DebugPort $LyricsPort }

    # Check Navidrome
    try {
        Invoke-WebRequest -Uri "http://127.0.0.1:$NdPort/ping" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop | Out-Null
        Write-Host "[OK] Navidrome already responding on http://127.0.0.1:$NdPort (reusing)." -ForegroundColor Green
    } catch {
        Write-Host "[Note] Navidrome not detected on http://127.0.0.1:$NdPort (connect in Settings or start Navidrome separately)." -ForegroundColor Yellow
    }

    # 1. Debug Lyrics Relay (Bun)
    if (-not $SkipRelay) {
        $bunCmd = Get-Command bun -ErrorAction SilentlyContinue
        if ($bunCmd) {
            if (-not (Test-Path (Join-Path $ProjectDir 'relay\node_modules'))) {
                Write-Host '[Debug] Installing relay dependencies (bun install)...'
                Push-Location (Join-Path $ProjectDir 'relay')
                & $bunCmd.Source install
                Pop-Location
            }
            Write-Host "[Debug] Starting Lyrics Relay on port $LyricsPort..."
            $relayProc = Start-LoggedChild $bunCmd.Source @((Join-Path $ProjectDir 'relay\src\index.ts')) @{ PORT = "$LyricsPort" } $RelayLog
            Wait-ForHttp "http://127.0.0.1:$LyricsPort/api/health" 40 'Debug Lyrics Relay' $RelayLog $relayProc
            Write-Host "[OK] Lyrics Relay ready on http://localhost:$LyricsPort" -ForegroundColor Green
        } else {
            Write-Host '[Warn] bun not found — skipping Lyrics Relay (install bun or pass -SkipRelay).' -ForegroundColor Yellow
        }
    }

    # 2. Debug File Bridge (Node)
    if (-not $SkipBridge) {
        if (-not (Test-Path (Join-Path $ProjectDir 'node_modules\express'))) {
            Write-Host '[Debug] Installing root npm dependencies...'
            & npm install --no-audit --no-fund
        }
        $nasKeyFile = Join-Path $ProjectDir '.nas-api-key'
        $nasKey = $env:NAS_API_KEY
        if (-not $nasKey) {
            if (Test-Path $nasKeyFile) {
                $nasKey = (Get-Content $nasKeyFile -Raw).Trim()
            } else {
                $bytes = New-Object byte[] 32
                [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
                $nasKey = ($bytes | ForEach-Object { $_.ToString('x2') }) -join ''
                Set-Content -Path $nasKeyFile -Value $nasKey -NoNewline
            }
        }
        Write-Host "[Debug] Starting File Bridge on port $BridgePort..."
        $bridgeProc = Start-LoggedChild $nodeCmd.Source @((Join-Path $ProjectDir 'server\file-bridge.js')) @{
            FILE_BRIDGE_PORT = "$BridgePort"
            PORT             = "$BridgePort"
            NAS_API_KEY      = $nasKey
        } $BridgeLog
        Wait-ForHttp "http://127.0.0.1:$BridgePort/api/files/health" 40 'Debug File Bridge' $BridgeLog $bridgeProc @{ 'x-api-key' = $nasKey }
        Write-Host "[OK] File Bridge ready on http://localhost:$BridgePort" -ForegroundColor Green
    }

    # 3. Debug Live Server (Node, auto-reload)
    Write-Host "[Debug] Starting Debug Live Server on http://localhost:$WebPort..."
    $liveServerScript = Join-Path $ScriptDir 'live-server.mjs'
    $webProc = Start-LoggedChild $nodeCmd.Source @($liveServerScript) @{
        WEB_PORT         = "$WebPort"
        FILE_BRIDGE_PORT = "$BridgePort"
        LYRICS_PORT      = "$LyricsPort"
        NO_RELOAD        = $(if ($NoReload -or $env:NO_RELOAD -eq '1') { '1' } else { '0' })
    } $FrontendLog
    Wait-ForHttp "http://127.0.0.1:$WebPort/__debug_health" 40 'Debug Live Server' $FrontendLog $webProc

    Write-Host ''
    Write-Host '[READY] Plenrip Audio Debug Live Server is running!' -ForegroundColor Green
    Write-Host "  Open: http://localhost:$WebPort" -ForegroundColor Cyan
    Write-Host '  Press Ctrl+C to stop all debug services.'
    Write-Host ''

    if (-not $NoOpen -and $env:NO_OPEN -ne '1') {
        Start-Process "http://localhost:$WebPort"
    }

    # Stream live-server output until Ctrl+C or process exit
    Get-Content -Path $FrontendLog -Wait
} finally {
    Write-Host ''
    Write-Host '[Debug] Stopping debug services (main instance untouched)...' -ForegroundColor Yellow
    foreach ($p in $SpawnedProcs) {
        try {
            if ($p -and -not $p.HasExited) {
                & taskkill /PID $p.Id /T /F 2>$null | Out-Null
            }
        } catch {}
    }
    Write-Host '[Debug] Shutdown complete.' -ForegroundColor Green
}
