#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js 18+ is required but was not found on PATH."
  echo "Install Node.js from https://nodejs.org/ or via Homebrew (brew install node)."
  exit 1
fi

echo "Starting Plenrip Audio Discord Rich Presence Bridge..."
exec node "$SCRIPT_DIR/discord-rpc.js" "$@"
