# Plenrip Audio — Debug & Testing Live Server (`scripts/debug/`)

Isolated debug/testing launchers that run **every feature** (Frontend Live Server with auto-reload, File Bridge + YTM Downloader, Lyrics Relay, Discord RPC, History Sync, and Navidrome) on **separate localhost ports** so you can test side-by-side with the main server without port conflicts.

## Ports (Main vs. Debug)

| Service | Main Server | Debug Live Server |
| :--- | :--- | :--- |
| Frontend Web App | `http://localhost:5500` | `http://localhost:5555` |
| File Bridge / YTM Downloader | `http://localhost:3001` | `http://localhost:3011` |
| Lyrics Relay | `http://localhost:3005` | `http://localhost:3055` |
| Navidrome (shared/reused) | `http://127.0.0.1:4533` | `http://127.0.0.1:4533` |

## Features
- **Live Server auto-reload**: Watches `client/` automatically — CSS changes hot-swap in place without refreshing the page, and JS/HTML changes trigger an automatic reload.
- **Zero caching**: Serves `client/` files with `Cache-Control: no-store`.
- **Full feature parity**: All relative routes (`/api/files/*`, `/api/ytm/*`, `/bridge/*`, `/api/*`, `/api/discord/*`, `/api/history*`) automatically proxy to the debug File Bridge (`3011`) and debug Lyrics Relay (`3055`).
- **Safe side-by-side teardown**: Stopping the debug runner (`Ctrl+C`) only stops the debug processes and writes logs to `.debug-logs/`, leaving the main server untouched.

## Usage

### macOS
```bash
./scripts/debug/run-macos.sh
```

### Linux
```bash
./scripts/debug/run-linux.sh
```

### Windows
Double-click `scripts\debug\run-windows.cmd`, or run in PowerShell:
```powershell
.\scripts\debug\run-windows.ps1
```

## Optional Overrides
- `WEB_PORT=5600 BRIDGE_PORT=3021 LYRICS_PORT=3065 ./scripts/debug/run-macos.sh` — use custom ports
- `NO_OPEN=1` (or `-NoOpen` on Windows) — don't auto-open browser
- `NO_RELOAD=1` (or `-NoReload` on Windows) — disable live-reload injection
- `BRIDGE=0` / `RELAY=0` (or `-SkipBridge` / `-SkipRelay` on Windows) — skip File Bridge or Lyrics Relay
- `START_NAVIDROME=1` (macOS/Linux) — auto-start Navidrome if not already running on `4533`
