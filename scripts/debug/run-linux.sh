#!/usr/bin/env bash
# Plenrip Audio — Linux Debug / Testing Live Server Runner
# Runs an isolated debug stack on alternate localhost ports so it can run
# side-by-side with the main server (5500 / 3001 / 3005) without conflicts:
#   - Debug Live Server (auto-reload): http://localhost:5555
#   - Debug File Bridge:               http://localhost:3011
#   - Debug Lyrics Relay:              http://localhost:3055
#   - Navidrome (reused if running):   http://127.0.0.1:4533
set -Eeuo pipefail

export PATH="$HOME/.bun/bin:/usr/local/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$PROJECT_DIR"

WEB_PORT="${WEB_PORT:-5555}"
BRIDGE_PORT="${BRIDGE_PORT:-3011}"
LYRICS_PORT="${LYRICS_PORT:-3055}"
export ND_PORT="${ND_PORT:-4533}"
export ND_ADDRESS="${ND_ADDRESS:-127.0.0.1}"

BRIDGE="${BRIDGE:-1}"
RELAY="${RELAY:-1}"
KILL_PORTS="${KILL_PORTS:-1}"
NO_OPEN="${NO_OPEN:-0}"
NO_RELOAD="${NO_RELOAD:-0}"
START_NAVIDROME="${START_NAVIDROME:-0}"

LOG_DIR="$PROJECT_DIR/.debug-logs"
mkdir -p "$LOG_DIR"
RELAY_LOG="$LOG_DIR/relay.log"
BRIDGE_LOG="$LOG_DIR/bridge.log"
FRONTEND_LOG="$LOG_DIR/live-server.log"
ND_LOG="$LOG_DIR/navidrome.log"

NAVIDROME_PID=""
RELAY_PID=""
BRIDGE_PID=""
FRONTEND_PID=""
TAIL_PID=""

log() { printf '%s\n' "$*"; }
fail() { printf '\n[ERROR] %s\n' "$*" >&2; exit 1; }

cleanup() {
    local status=$?
    trap - EXIT INT TERM
    log ""
    log "[Debug] Stopping debug services (main instance untouched)..."
    for pid in "$TAIL_PID" "$FRONTEND_PID" "$BRIDGE_PID" "$RELAY_PID" "$NAVIDROME_PID"; do
        if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
            kill -TERM "$pid" 2>/dev/null || true
        fi
    done
    for ((i = 0; i < 20; i++)); do
        local alive=false
        for pid in "$TAIL_PID" "$FRONTEND_PID" "$BRIDGE_PID" "$RELAY_PID" "$NAVIDROME_PID"; do
            if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
                alive=true
            fi
        done
        [[ "$alive" == false ]] && break
        sleep 0.1
    done
    for pid in "$TAIL_PID" "$FRONTEND_PID" "$BRIDGE_PID" "$RELAY_PID" "$NAVIDROME_PID"; do
        if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
            kill -KILL "$pid" 2>/dev/null || true
            wait "$pid" 2>/dev/null || true
        fi
    done
    log "[Debug] Shutdown complete."
    exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

port_in_use() {
    local port="$1"
    if command -v ss >/dev/null 2>&1; then
        ss -ltn "sport = :${port}" 2>/dev/null | grep -q ":${port}\b"
    elif command -v lsof >/dev/null 2>&1; then
        lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
    else
        return 1
    fi
}

kill_port() {
    local port="$1"
    local pids=""
    if command -v fuser >/dev/null 2>&1; then
        fuser -k -TERM "${port}/tcp" >/dev/null 2>&1 || true
        sleep 0.4
        fuser -k -KILL "${port}/tcp" >/dev/null 2>&1 || true
        return 0
    fi
    if command -v lsof >/dev/null 2>&1; then
        pids="$(lsof -t -nP -iTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
    elif command -v ss >/dev/null 2>&1; then
        pids="$(ss -ltnp "sport = :${port}" 2>/dev/null | grep -oE 'pid=[0-9]+' | cut -d= -f2 | sort -u || true)"
    fi
    if [[ -n "$pids" ]]; then
        log "[Debug] Freeing debug port $port (PID: $pids)..."
        kill -TERM $pids 2>/dev/null || true
        sleep 0.4
        kill -KILL $pids 2>/dev/null || true
    fi
}

wait_for_http() {
    local url="$1" tries="$2" label="$3" logfile="$4" pid="$5" header="${6:-}"
    for ((i = 1; i <= tries; i++)); do
        if [[ -n "$pid" ]] && ! kill -0 "$pid" 2>/dev/null; then
            tail -n 60 "$logfile" 2>/dev/null || true
            fail "$label exited during startup."
        fi
        if [[ -n "$header" ]]; then
            if curl -fsS --max-time 2 -H "$header" "$url" >/dev/null 2>&1; then
                return 0
            fi
        elif curl -fsS --max-time 2 "$url" >/dev/null 2>&1; then
            return 0
        fi
        sleep 0.3
    done
    tail -n 60 "$logfile" 2>/dev/null || true
    fail "$label did not respond at $url"
}

command -v node >/dev/null 2>&1 || fail "Node.js is required."
command -v curl >/dev/null 2>&1 || fail "curl is required."

log "========================================================"
log "  Plenrip Audio — Linux Debug Live Server"
log "  URL:         http://localhost:${WEB_PORT}"
log "  File Bridge: http://localhost:${BRIDGE_PORT}"
log "  Lyrics:      http://localhost:${LYRICS_PORT}"
log "  Logs:        $LOG_DIR"
log "========================================================"

for port in "$WEB_PORT" "$BRIDGE_PORT" "$LYRICS_PORT"; do
    [[ "$port" == "$BRIDGE_PORT" && "$BRIDGE" == "0" ]] && continue
    [[ "$port" == "$LYRICS_PORT" && "$RELAY" == "0" ]] && continue
    if port_in_use "$port"; then
        if [[ "$KILL_PORTS" == "1" ]]; then
            kill_port "$port"
        else
            fail "Debug port $port is already in use (set KILL_PORTS=1 or override WEB_PORT/BRIDGE_PORT/LYRICS_PORT)."
        fi
    fi
done

if curl -fsS --max-time 2 "http://${ND_ADDRESS}:${ND_PORT}/ping" >/dev/null 2>&1; then
    log "[OK] Navidrome already responding on http://${ND_ADDRESS}:${ND_PORT} (reusing)."
elif [[ "$START_NAVIDROME" == "1" ]] && command -v navidrome >/dev/null 2>&1; then
    export ND_MUSICFOLDER="${ND_MUSICFOLDER:-$PROJECT_DIR/music}"
    export ND_DATAFOLDER="${ND_DATAFOLDER:-$PROJECT_DIR/.navidrome-data}"
    mkdir -p "$ND_MUSICFOLDER" "$ND_DATAFOLDER"
    log "[Debug] Starting Navidrome on ${ND_ADDRESS}:${ND_PORT}..."
    navidrome >"$ND_LOG" 2>&1 &
    NAVIDROME_PID=$!
else
    log "[Note] Navidrome not detected on http://${ND_ADDRESS}:${ND_PORT} (connect in Settings or set START_NAVIDROME=1)."
fi

# 1. Debug Lyrics Relay (Bun)
if [[ "$RELAY" != "0" ]]; then
    if command -v bun >/dev/null 2>&1; then
        if [[ ! -d "$PROJECT_DIR/relay/node_modules" ]]; then
            log "[Debug] Installing relay dependencies (bun install)..."
            (cd "$PROJECT_DIR/relay" && bun install)
        fi
        log "[Debug] Starting Lyrics Relay on port $LYRICS_PORT..."
        PORT="$LYRICS_PORT" bun "$PROJECT_DIR/relay/src/index.ts" >"$RELAY_LOG" 2>&1 &
        RELAY_PID=$!
        wait_for_http "http://127.0.0.1:${LYRICS_PORT}/api/health" 40 "Debug Lyrics Relay" "$RELAY_LOG" "$RELAY_PID"
        log "[OK] Lyrics Relay ready on http://localhost:${LYRICS_PORT}"
    else
        log "[Warn] bun not found — skipping Lyrics Relay (install bun or set RELAY=0)."
    fi
fi

# 2. Debug File Bridge (Node)
if [[ "$BRIDGE" != "0" ]]; then
    if [[ ! -d "$PROJECT_DIR/node_modules/express" ]]; then
        log "[Debug] Installing root npm dependencies..."
        npm install --no-audit --no-fund
    fi
    NAS_KEY_FILE="$PROJECT_DIR/.nas-api-key"
    if [[ -z "${NAS_API_KEY:-}" ]]; then
        if [[ -f "$NAS_KEY_FILE" ]]; then
            NAS_API_KEY="$(cat "$NAS_KEY_FILE")"
        else
            NAS_API_KEY="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
            (umask 077; printf '%s' "$NAS_API_KEY" > "$NAS_KEY_FILE")
        fi
    fi
    export NAS_API_KEY
    log "[Debug] Starting File Bridge on port $BRIDGE_PORT..."
    FILE_BRIDGE_PORT="$BRIDGE_PORT" PORT="$BRIDGE_PORT" node "$PROJECT_DIR/server/file-bridge.js" >"$BRIDGE_LOG" 2>&1 &
    BRIDGE_PID=$!
    wait_for_http "http://127.0.0.1:${BRIDGE_PORT}/api/files/health" 40 "Debug File Bridge" "$BRIDGE_LOG" "$BRIDGE_PID" "x-api-key: ${NAS_API_KEY}"
    log "[OK] File Bridge ready on http://localhost:${BRIDGE_PORT}"
fi

# 3. Debug Live Server (Node, auto-reload)
log "[Debug] Starting Debug Live Server on http://localhost:${WEB_PORT}..."
WEB_PORT="$WEB_PORT" FILE_BRIDGE_PORT="$BRIDGE_PORT" LYRICS_PORT="$LYRICS_PORT" NO_RELOAD="$NO_RELOAD" \
    node "$SCRIPT_DIR/live-server.mjs" >"$FRONTEND_LOG" 2>&1 &
FRONTEND_PID=$!
wait_for_http "http://127.0.0.1:${WEB_PORT}/__debug_health" 40 "Debug Live Server" "$FRONTEND_LOG" "$FRONTEND_PID"

log ""
log "[READY] Plenrip Audio Debug Live Server is running!"
log "  Open: http://localhost:${WEB_PORT}"
log "  Press Ctrl+C to stop all debug services."
log ""

if [[ "$NO_OPEN" != "1" ]] && command -v xdg-open >/dev/null 2>&1 && [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
    xdg-open "http://localhost:${WEB_PORT}" >/dev/null 2>&1 || true
fi

tail -f "$FRONTEND_LOG" &
TAIL_PID=$!
wait "$FRONTEND_PID" || true
kill "$TAIL_PID" 2>/dev/null || true
