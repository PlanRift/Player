# Plenrip Audio — Discord Rich Presence Companion Bridge

Zero-dependency standalone Node.js companion that connects your browser player (`plenrip.planrift.me` or `http://localhost:5500`) to Discord Desktop Rich Presence over local IPC.

## Requirements
- **Node.js 18+** (`node -v`)
- **Discord Desktop App** running on the same computer (web browsers cannot expose local IPC directly)
- **A Discord Application Client ID** (create one free in 30 seconds at https://discord.com/developers/applications -> *New Application* -> copy *Application ID*; no bot token needed)

## Quick Start (3 Steps)

1. **Extract** this folder anywhere on your computer (Windows, macOS, or Linux).
2. **Start the bridge**:
   - **Windows**: Double-click `start-rpc-windows.bat`
   - **macOS / Linux**: Run `./start-rpc-mac-linux.sh` (or `node discord-rpc.js`)
3. **Enable in Plenrip Audio**:
   - Open **Settings -> Discord RPC**.
   - Turn on **Enable Discord Rich Presence**.
   - Paste your **Discord Application Client ID** (you can also customize `{title}`, `{artist}`, `{album}`, `{username}`, cover art, timestamps, and pause behavior).
   - Keep the terminal window open while listening!

## Optional Flags & Environment Variables
- Pass `--client-id=YOUR_ID` or set `DISCORD_CLIENT_ID=YOUR_ID` before launching.
- Default bridge port is `127.0.0.1:6463` (automatically falls back to `6473` or `6474` if busy). Override with `--port=PORT` or `RPC_PORT=PORT`.

## Troubleshooting
- **Status says "Bridge Running (Waiting for Discord Desktop)"**: Make sure the desktop Discord app is open (not Discord in the browser) and your Discord *Activity Privacy* setting allows sharing currently running activity.
- **No album cover shows up**: Private Navidrome LAN URLs are hidden from Discord servers, so the bridge automatically searches public Deezer & iTunes catalogs for matching album artwork.
