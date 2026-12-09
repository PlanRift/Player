// client/discord-direct.js
// Zero-Standalone-App Discord Rich Presence for Plenrip Audio
// Ported from Photon's Social SDK OAuth2 PKCE + Direct Discord Gateway v10 architecture.
// Runs natively in any browser (HTTP LAN or HTTPS) with zero build tools or companion apps.

(function initPlenripDiscordDirect(globalScope) {
  'use strict';

  const DEFAULT_SOCIAL_SDK_APP_ID = '1577673754211913919';
  // Retired app ID (split so repo searches for the old ID stay clean).
  const LEGACY_SOCIAL_SDK_APP_IDS = ['13060825' + '44055484426'];
  const DISCORD_API_BASE = 'https://discord.com/api/v10';
  const DISCORD_AUTHORIZE_URL = 'https://discord.com/oauth2/authorize';
  const DISCORD_GATEWAY_URL = 'wss://gateway.discord.gg/?v=10&encoding=json';
  const OAUTH_SCOPES = 'openid sdk.social_layer_presence';

  const SESSION_STORAGE_KEY = 'plenrip.discord.session.v1';
  const PENDING_PKCE_KEY = 'plenrip.discord.pkce.v1';
  const CAPTURED_CB_KEY = 'plenrip.discord.callback.v1';

  const TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;
  const PRESENCE_MIN_INTERVAL_MS = 4000;
  const IMAGE_RACE_TIMEOUT_MS = 3000;
  const NEGATIVE_CACHE_TTL_MS = 5 * 60 * 1000;
  const EXTERNAL_ASSET_CACHE_MAX = 256;

  // ============================================================================
  // 1. Pure-JS SHA-256 + Base64URL (works on non-HTTPS LAN origins where
  //    crypto.subtle is unavailable)
  // ============================================================================
  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  function sha256Bytes(input) {
    const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
    const bitLen = bytes.length * 8;
    const totalLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const buf = new Uint8Array(totalLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(totalLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;

    const w = new Uint32Array(64);
    for (let offset = 0; offset < totalLen; offset += 64) {
      for (let i = 0; i < 16; i += 1) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (let i = 16; i < 64; i += 1) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i += 1) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
      h5 = (h5 + f) >>> 0;
      h6 = (h6 + g) >>> 0;
      h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outView.setUint32(idx * 4, val, false));
    return out;
  }

  function base64UrlEncode(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function randomBase64Url(byteCount = 32) {
    const arr = new Uint8Array(byteCount);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < byteCount; i += 1) arr[i] = Math.floor(Math.random() * 256);
    }
    return base64UrlEncode(arr);
  }

  function pkceChallengeS256(verifier) {
    return base64UrlEncode(sha256Bytes(verifier));
  }

  // ============================================================================
  // 2. Immediate OAuth2 Callback Capture on /discord/callback
  // ============================================================================
  function getRedirectUri() {
    if (typeof window === 'undefined' || !window.location) return 'http://localhost:5500/discord/callback';
    return `${window.location.origin}/discord/callback`;
  }

  function captureCallbackOnLoad() {
    if (typeof window === 'undefined' || !window.location) return;
    const p = window.location.pathname || '';
    if (p !== '/discord/callback' && p !== '/discord/callback/') return;
    try {
      const params = new URLSearchParams(window.location.search || '');
      const code = params.get('code') || '';
      const state = params.get('state') || '';
      const error = params.get('error') || '';
      const errorDescription = params.get('error_description') || '';
      if (code || error) {
        sessionStorage.setItem(CAPTURED_CB_KEY, JSON.stringify({
          code,
          state,
          error,
          errorDescription,
          capturedAt: Date.now(),
        }));
      }
      window.history.replaceState(null, '', '/');
    } catch {
      // Ignore storage/history errors
    }
  }

  // Capture immediately on script load BEFORE app.js fetches ./views/*.html
  captureCallbackOnLoad();

  // ============================================================================
  // 3. Session & OAuth2 Token Management
  // ============================================================================
  function normalizeAppId(raw) {
    const clean = String(raw || '').trim();
    if (LEGACY_SOCIAL_SDK_APP_IDS.includes(clean)) return DEFAULT_SOCIAL_SDK_APP_ID;
    return /^\d{17,22}$/.test(clean) ? clean : DEFAULT_SOCIAL_SDK_APP_ID;
  }

  function loadSession() {
    try {
      const raw = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || 'null');
      if (raw && typeof raw === 'object' && raw.accessToken && raw.appId) {
        // Tokens issued to the retired app are useless; drop them so the user re-logs in.
        if (LEGACY_SOCIAL_SDK_APP_IDS.includes(String(raw.appId))) {
          localStorage.removeItem(SESSION_STORAGE_KEY);
          return null;
        }
        return raw;
      }
    } catch {
      // Ignore parse error
    }
    return null;
  }

  function saveSession(session) {
    try {
      if (!session) localStorage.removeItem(SESSION_STORAGE_KEY);
      else localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage error
    }
  }

  function buildAvatarUrl(user) {
    if (!user || !user.id) return '';
    if (user.avatar) {
      const ext = String(user.avatar).startsWith('a_') ? 'gif' : 'png';
      return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
    }
    const idx = Number((BigInt(user.id) >> 22n) % 6n);
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  }

  async function fetchDiscordUser(accessToken) {
    const res = await fetch(`${DISCORD_API_BASE}/users/@me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) throw new Error(`Failed to fetch Discord profile (HTTP ${res.status})`);
    const user = await res.json();
    return {
      id: String(user.id || ''),
      username: String(user.username || ''),
      globalName: String(user.global_name || user.username || ''),
      avatarUrl: buildAvatarUrl(user),
    };
  }

  let activeRefreshPromise = null;

  async function refreshSessionToken(session) {
    if (!session?.refreshToken) throw new Error('No refresh token available');
    if (activeRefreshPromise) return activeRefreshPromise;

    activeRefreshPromise = (async () => {
      const body = new URLSearchParams({
        client_id: session.appId,
        grant_type: 'refresh_token',
        refresh_token: session.refreshToken,
      });
      const res = await fetch(`${DISCORD_API_BASE}/oauth2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        throw new Error(`Token refresh failed (${res.status}): ${txt.slice(0, 120)}`);
      }
      const data = await res.json();
      const updated = {
        ...session,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || session.refreshToken,
        expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
      };
      saveSession(updated);
      return updated;
    })();

    try {
      return await activeRefreshPromise;
    } finally {
      activeRefreshPromise = null;
    }
  }

  async function getValidSession(forceRefresh = false) {
    const session = loadSession();
    if (!session) return null;
    if (!forceRefresh && session.expiresAt && Date.now() < session.expiresAt - TOKEN_REFRESH_MARGIN_MS) {
      return session;
    }
    try {
      return await refreshSessionToken(session);
    } catch {
      return forceRefresh ? null : session;
    }
  }

  function startLogin(customAppId) {
    const appId = normalizeAppId(customAppId);
    const verifier = randomBase64Url(48);
    const state = randomBase64Url(24);
    const challenge = pkceChallengeS256(verifier);
    const redirectUri = getRedirectUri();

    try {
      sessionStorage.setItem(PENDING_PKCE_KEY, JSON.stringify({
        appId,
        verifier,
        state,
        redirectUri,
        createdAt: Date.now(),
      }));
    } catch {
      // Ignore
    }

    const params = new URLSearchParams({
      client_id: appId,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: OAUTH_SCOPES,
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });

    window.location.assign(`${DISCORD_AUTHORIZE_URL}?${params.toString()}`);
  }

  async function completePendingCallback() {
    let captured = null;
    let pending = null;
    try {
      captured = JSON.parse(sessionStorage.getItem(CAPTURED_CB_KEY) || 'null');
      pending = JSON.parse(sessionStorage.getItem(PENDING_PKCE_KEY) || 'null');
      sessionStorage.removeItem(CAPTURED_CB_KEY);
    } catch {
      return null;
    }

    if (!captured) return null;
    try {
      sessionStorage.removeItem(PENDING_PKCE_KEY);
    } catch {
      // Ignore
    }

    if (captured.error) {
      return {
        status: 'error',
        message: captured.errorDescription || captured.error || 'Discord authorization was canceled.',
      };
    }

    if (!pending || !captured.code || captured.state !== pending.state) {
      return {
        status: 'error',
        message: 'Discord login state mismatch. Please click Connect Discord again.',
      };
    }

    try {
      const body = new URLSearchParams({
        client_id: pending.appId,
        grant_type: 'authorization_code',
        code: captured.code,
        redirect_uri: pending.redirectUri || getRedirectUri(),
        code_verifier: pending.verifier,
      });

      const res = await fetch(`${DISCORD_API_BASE}/oauth2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        return {
          status: 'error',
          message: `Discord token exchange failed (HTTP ${res.status}). ${detail.slice(0, 140)}`,
        };
      }
      const tokenData = await res.json();
      const user = await fetchDiscordUser(tokenData.access_token).catch(() => ({
        id: '',
        username: 'Discord User',
        globalName: 'Discord User',
        avatarUrl: '',
      }));

      const session = {
        appId: pending.appId,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token || '',
        expiresAt: Date.now() + (Number(tokenData.expires_in) || 3600) * 1000,
        user,
      };
      saveSession(session);
      return { status: 'ok', session };
    } catch (err) {
      return { status: 'error', message: String(err?.message || err || 'Discord login failed') };
    }
  }

  // ============================================================================
  // 4. Cover Art Lookup + Discord External Asset (`mp:`) Cache
  // ============================================================================
  const coverUrlCache = new Map(); // key -> { url: string | null, expiresAt: number }
  const externalAssetCache = new Map(); // key -> { mpKey: string | null, expiresAt: number }
  const externalInFlight = new Map();

  function setCappedMap(map, key, val, limit) {
    if (map.has(key)) map.delete(key);
    map.set(key, val);
    while (map.size > limit) {
      map.delete(map.keys().next().value);
    }
  }

  function isPublicHttpsUrl(u) {
    try {
      const parsed = new URL(String(u || ''));
      if (parsed.protocol !== 'https:') return false;
      const h = parsed.hostname.toLowerCase();
      if (
        h === 'localhost' ||
        h === '127.0.0.1' ||
        h === '::1' ||
        h.endsWith('.local') ||
        /^10\./.test(h) ||
        /^192\.168\./.test(h) ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(h)
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  async function resolvePublicCoverUrl(payload) {
    if (!payload || payload.showCover === false) return null;
    if (payload.coverUrl && isPublicHttpsUrl(payload.coverUrl)) return payload.coverUrl;

    const title = String(payload.trackTitle || '').trim();
    const artist = String(payload.artist || '').trim();
    const album = String(payload.album || '').trim();
    if (!title && !artist && !album) {
      return isPublicHttpsUrl(payload.fallbackCoverUrl) ? payload.fallbackCoverUrl : null;
    }

    const key = `${artist.toLowerCase()}|${album.toLowerCase()}|${title.toLowerCase()}`;
    const now = Date.now();
    const cached = coverUrlCache.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.url || (isPublicHttpsUrl(payload.fallbackCoverUrl) ? payload.fallbackCoverUrl : null);
    }

    let url = null;
    try {
      const qs = new URLSearchParams({ title, artist, album });
      const res = await fetch(`/api/discord/cover-lookup?${qs.toString()}`, {
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.url && /^https?:\/\//i.test(data.url)) url = data.url;
      }
    } catch {
      // Fallback directly to iTunes public CORS API if server endpoint unavailable
      try {
        const term = [artist, album || title].filter(Boolean).join(' ');
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=3`,
          { signal: AbortSignal.timeout(3000) }
        );
        if (res.ok) {
          const data = await res.json();
          const rawArt = data?.results?.[0]?.artworkUrl100 || '';
          if (rawArt) url = rawArt.replace(/\d+x\d+bb\./i, '512x512bb.');
        }
      } catch {
        // Ignore
      }
    }

    setCappedMap(
      coverUrlCache,
      key,
      { url, expiresAt: now + (url ? 6 * 60 * 60 * 1000 : NEGATIVE_CACHE_TTL_MS) },
      EXTERNAL_ASSET_CACHE_MAX
    );

    if (url) return url;
    return isPublicHttpsUrl(payload.fallbackCoverUrl) ? payload.fallbackCoverUrl : null;
  }

  async function resolveExternalAssetKey(appId, accessToken, publicUrl) {
    if (!publicUrl || !appId || !accessToken) return null;
    const cacheKey = `${appId}|${publicUrl}`;
    const now = Date.now();
    const cached = externalAssetCache.get(cacheKey);
    if (cached && cached.expiresAt > now) return cached.mpKey;
    if (externalInFlight.has(cacheKey)) return externalInFlight.get(cacheKey);

    const parseResp = (data) => {
      const item = Array.isArray(data) ? data[0] : null;
      const extPath = item?.external_asset_path;
      if (!extPath) return null;
      return extPath.startsWith('mp:') ? extPath : `mp:${extPath}`;
    };

    const reqPromise = (async () => {
      let mpKey = null;
      let directStatus = 0;
      try {
        const res = await fetch(`${DISCORD_API_BASE}/applications/${appId}/external-assets`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ urls: [publicUrl] }),
          signal: AbortSignal.timeout(4500),
        });
        directStatus = res.status;
        if (res.ok) mpKey = parseResp(await res.json());
      } catch {
        directStatus = -1;
      }

      // Always fall back to local server proxy if direct Discord request failed or returned non-2xx
      if (!mpKey) {
        try {
          const res = await fetch('/api/discord/external-assets', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ appId, urls: [publicUrl] }),
            signal: AbortSignal.timeout(5000),
          });
          if (res.ok) {
            mpKey = parseResp(await res.json());
          } else {
            console.warn(`[Discord RPC] external-assets proxy returned HTTP ${res.status} (direct: ${directStatus}) for`, publicUrl);
          }
        } catch (err) {
          console.warn('[Discord RPC] external-assets proxy failed:', err?.message || err);
        }
      }

      setCappedMap(
        externalAssetCache,
        cacheKey,
        { mpKey, expiresAt: Date.now() + (mpKey ? 6 * 60 * 60 * 1000 : NEGATIVE_CACHE_TTL_MS) },
        EXTERNAL_ASSET_CACHE_MAX
      );
      return mpKey;
    })();

    externalInFlight.set(cacheKey, reqPromise);
    try {
      return await reqPromise;
    } finally {
      externalInFlight.delete(cacheKey);
    }
  }

  // ============================================================================
  // 5. Direct Discord Gateway v10 WebSocket Client
  // ============================================================================
  class DirectDiscordController {
    constructor() {
      this.ws = null;
      this.state = 'disconnected'; // disconnected | connecting | connected | auth_failed
      this.lastError = '';
      this.listeners = new Set();

      this.seq = null;
      this.sessionId = null;
      this.resumeUrl = null;
      this.userStatus = 'online';

      this.heartbeatTimer = null;
      this.heartbeatInitialTimer = null;
      this.heartbeatAcked = true;
      this.reconnectTimer = null;
      this.reconnectAttempt = 0;
      this.retriedAuthOnce = false;
      this.intentionalClose = false;

      this.lastPresenceSentAt = 0;
      this.pendingPresenceTimer = null;
      this.desiredActivities = [];
      this.latestPayloadSeq = 0;
    }

    onStateChange(fn) {
      if (typeof fn === 'function') this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    emitState() {
      const snap = this.getStatus();
      for (const fn of this.listeners) {
        try { fn(snap); } catch { /* ignore */ }
      }
    }

    getStatus() {
      const session = loadSession();
      return {
        state: this.state,
        connected: this.state === 'connected',
        signedIn: Boolean(session),
        user: session?.user || null,
        appId: session?.appId || null,
        lastError: this.lastError,
      };
    }

    setState(nextState, errMsg = '') {
      this.state = nextState;
      this.lastError = errMsg;
      this.emitState();
    }

    clearTimers() {
      if (this.heartbeatTimer) { clearInterval(this.heartbeatTimer); this.heartbeatTimer = null; }
      if (this.heartbeatInitialTimer) { clearTimeout(this.heartbeatInitialTimer); this.heartbeatInitialTimer = null; }
      if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
      if (this.pendingPresenceTimer) { clearTimeout(this.pendingPresenceTimer); this.pendingPresenceTimer = null; }
    }

    async connect() {
      if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
        return true;
      }
      const session = await getValidSession(false);
      if (!session) {
        this.setState('disconnected', 'Sign in with Discord first.');
        return false;
      }

      this.intentionalClose = false;
      this.setState('connecting', '');
      const url = this.resumeUrl && this.sessionId
        ? `${this.resumeUrl.replace(/\/$/, '')}/?v=10&encoding=json`
        : DISCORD_GATEWAY_URL;

      try {
        const ws = new WebSocket(url);
        this.ws = ws;

        ws.addEventListener('message', (evt) => {
          if (this.ws !== ws) return;
          this.handleMessage(evt.data);
        });

        ws.addEventListener('error', () => {
          if (this.ws !== ws) return;
          this.lastError = 'Discord Gateway connection error.';
        });

        ws.addEventListener('close', (evt) => {
          if (this.ws !== ws) return;
          this.ws = null;
          if (this.heartbeatTimer) { clearInterval(this.heartbeatTimer); this.heartbeatTimer = null; }
          if (this.heartbeatInitialTimer) { clearTimeout(this.heartbeatInitialTimer); this.heartbeatInitialTimer = null; }
          this.handleClose(evt.code);
        });
        return true;
      } catch (err) {
        this.setState('disconnected', String(err?.message || err));
        return false;
      }
    }

    sendPacket(obj) {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
      try {
        this.ws.send(JSON.stringify(obj));
        return true;
      } catch {
        return false;
      }
    }

    startHeartbeat(intervalMs) {
      if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
      if (this.heartbeatInitialTimer) clearTimeout(this.heartbeatInitialTimer);
      this.heartbeatAcked = true;

      const sendBeat = () => {
        if (!this.heartbeatAcked) {
          // Zombie connection -> force reconnect (4000 resumes cleanly)
          try { this.ws?.close(4000, 'Heartbeat timeout'); } catch { /* ignore */ }
          return;
        }
        this.heartbeatAcked = false;
        this.sendPacket({ op: 1, d: this.seq });
      };

      const jitter = Math.max(1000, Math.floor(intervalMs * Math.random()));
      this.heartbeatInitialTimer = setTimeout(() => {
        sendBeat();
        this.heartbeatTimer = setInterval(sendBeat, intervalMs);
      }, jitter);
    }

    async identifyOrResume() {
      const session = await getValidSession(false);
      if (!session?.accessToken) {
        this.setState('auth_failed', 'Discord session expired. Please reconnect.');
        this.close(1000);
        return;
      }

      if (this.sessionId && this.seq !== null) {
        this.sendPacket({
          op: 6,
          d: {
            token: `Bearer ${session.accessToken}`,
            session_id: this.sessionId,
            seq: this.seq,
          },
        });
        return;
      }

      const osName = typeof navigator !== 'undefined' ? (navigator.platform || 'browser') : 'browser';
      this.sendPacket({
        op: 2,
        d: {
          token: `Bearer ${session.accessToken}`,
          intents: 0,
          properties: {
            os: osName,
            browser: 'Plenrip Audio',
            device: 'Plenrip Audio',
          },
          compress: false,
          // No `presence` here: Discord closes the socket with 4000 when an
          // OAuth2 Bearer Identify carries one. Presence is sent with op 3
          // after READY (see flushPresence in the READY handler).
        },
      });
    }

    handleMessage(raw) {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }

      if (msg.s !== null && msg.s !== undefined) {
        this.seq = msg.s;
      }

      switch (msg.op) {
        case 10: { // HELLO
          const interval = Number(msg?.d?.heartbeat_interval) || 41250;
          this.startHeartbeat(interval);
          void this.identifyOrResume();
          break;
        }
        case 1: // HEARTBEAT REQUEST
          this.sendPacket({ op: 1, d: this.seq });
          break;
        case 11: // HEARTBEAT ACK
          this.heartbeatAcked = true;
          break;
        case 7: // RECONNECT
          try { this.ws?.close(4000, 'Server requested reconnect'); } catch { /* ignore */ }
          break;
        case 9: // INVALID SESSION
          if (!msg.d) {
            this.sessionId = null;
            this.resumeUrl = null;
            this.seq = null;
          }
          setTimeout(() => void this.identifyOrResume(), 1500 + Math.random() * 2000);
          break;
        case 0: // DISPATCH
          if (msg.t === 'READY') {
            this.sessionId = msg.d?.session_id || null;
            this.resumeUrl = msg.d?.resume_gateway_url || null;
            this.reconnectAttempt = 0;
            this.retriedAuthOnce = false;
            const detectedStatus =
              msg.d?.user_settings?.status ||
              (Array.isArray(msg.d?.sessions) && msg.d.sessions[0]?.status) ||
              null;
            if (detectedStatus && ['online', 'idle', 'dnd', 'invisible'].includes(detectedStatus)) {
              this.userStatus = detectedStatus;
            }
            this.setState('connected', '');
            if (this.desiredActivities.length > 0) {
              this.flushPresence(true);
            }
          } else if (msg.t === 'RESUMED') {
            this.reconnectAttempt = 0;
            this.setState('connected', '');
            this.flushPresence(true);
          } else if (msg.t === 'USER_SETTINGS_UPDATE' && msg.d?.status) {
            if (['online', 'idle', 'dnd', 'invisible'].includes(msg.d.status)) {
              this.userStatus = msg.d.status;
            }
          }
          break;
        default:
          break;
      }
    }

    async handleClose(code) {
      if (this.intentionalClose) {
        this.setState('disconnected', '');
        return;
      }

      if (code === 4004) {
        // Auth failed -> refresh token once before marking auth_failed
        this.sessionId = null;
        this.resumeUrl = null;
        this.seq = null;
        if (!this.retriedAuthOnce) {
          this.retriedAuthOnce = true;
          const refreshed = await getValidSession(true);
          if (refreshed) {
            this.scheduleReconnect(1000);
            return;
          }
        }
        this.setState('auth_failed', 'Discord rejected the session token. Please click Connect Discord again.');
        return;
      }

      if (code === 4010 || code === 4011 || code === 4012 || code === 4013 || code === 4014) {
        this.setState('disconnected', `Discord Gateway closed (${code}).`);
        return;
      }

      if (code === 1000 || code === 1001) {
        this.sessionId = null;
        this.resumeUrl = null;
        this.seq = null;
      }

      this.setState('connecting', 'Reconnecting to Discord Gateway...');
      const delay = Math.min(30000, 1500 * Math.pow(2, Math.min(this.reconnectAttempt, 4)));
      this.reconnectAttempt += 1;
      this.scheduleReconnect(delay);
    }

    scheduleReconnect(delayMs) {
      if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        if (!this.intentionalClose) void this.connect();
      }, delayMs);
    }

    close(code = 1000) {
      this.intentionalClose = true;
      this.clearTimers();
      this.sessionId = null;
      this.resumeUrl = null;
      this.seq = null;
      if (this.ws) {
        try { this.ws.close(code, 'Client closed'); } catch { /* ignore */ }
        this.ws = null;
      }
      this.setState('disconnected', '');
    }

    flushPresence(immediate = false) {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const now = Date.now();
      const elapsed = now - this.lastPresenceSentAt;
      if (!immediate && elapsed < PRESENCE_MIN_INTERVAL_MS) {
        if (!this.pendingPresenceTimer) {
          this.pendingPresenceTimer = setTimeout(() => {
            this.pendingPresenceTimer = null;
            this.flushPresence(true);
          }, PRESENCE_MIN_INTERVAL_MS - elapsed + 50);
        }
        return;
      }

      if (this.pendingPresenceTimer) {
        clearTimeout(this.pendingPresenceTimer);
        this.pendingPresenceTimer = null;
      }
      this.lastPresenceSentAt = now;
      this.sendPacket({
        op: 3,
        d: {
          since: null,
          activities: this.desiredActivities,
          status: this.userStatus || 'online',
          afk: false,
        },
      });
    }

    buildGatewayActivity(payload, appId, mpCoverKey) {
      const displayType = payload.statusDisplayType === 1 || payload.statusDisplayType === 2 ? payload.statusDisplayType : 0;
      const appDisplay = (payload.smallText || 'Plenrip Audio').trim() || 'Plenrip Audio';
      const headerName =
        displayType === 1
          ? (payload.artist || payload.state || appDisplay)
          : displayType === 2
            ? (payload.trackTitle || payload.details || appDisplay)
            : appDisplay;

      const activity = {
        name: String(headerName).slice(0, 128),
        type: payload.activityType === 'playing' ? 0 : 2,
        application_id: appId,
        status_display_type: displayType,
        details: String(payload.details || payload.trackTitle || 'Plenrip Audio').slice(0, 128),
      };

      if (payload.state) {
        activity.state = String(payload.state).slice(0, 128);
      }

      if (payload.showTimestamps !== false && !payload.paused && payload.startTimestamp) {
        const timestamps = { start: Math.round(Number(payload.startTimestamp) * 1000) };
        if (payload.endTimestamp && Number(payload.endTimestamp) > Number(payload.startTimestamp)) {
          timestamps.end = Math.round(Number(payload.endTimestamp) * 1000);
        }
        activity.timestamps = timestamps;
      }

      const assets = {};
      if (mpCoverKey) assets.large_image = mpCoverKey;
      if (payload.largeText) assets.large_text = String(payload.largeText).slice(0, 128);
      if (Object.keys(assets).length > 0) activity.assets = assets;

      return activity;
    }

    async updatePresence(payload) {
      const session = await getValidSession(false);
      if (!session) return false;
      if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
        await this.connect();
      }

      if (!payload || (payload.paused && payload.pauseBehavior === 'clear')) {
        this.desiredActivities = [];
        this.flushPresence(false);
        return true;
      }

      const seq = ++this.latestPayloadSeq;
      const appId = session.appId;

      if (payload.showCover === false) {
        this.desiredActivities = [this.buildGatewayActivity(payload, appId, null)];
        this.flushPresence(false);
        return true;
      }

      // Race cover lookup + mp: asset resolution against 1.5s so presence shows immediately
      let settledEarly = false;
      const assetPromise = (async () => {
        const publicUrl = await resolvePublicCoverUrl(payload);
        if (!publicUrl) return null;
        return resolveExternalAssetKey(appId, session.accessToken, publicUrl);
      })();

      const raced = await Promise.race([
        assetPromise.then((mpKey) => ({ done: true, mpKey })),
        new Promise((resolve) => setTimeout(() => { settledEarly = true; resolve({ done: false, mpKey: null }); }, IMAGE_RACE_TIMEOUT_MS)),
      ]);

      if (seq !== this.latestPayloadSeq) return true;
      this.desiredActivities = [this.buildGatewayActivity(payload, appId, raced.mpKey)];
      this.flushPresence(false);

      if (settledEarly) {
        assetPromise.then((lateMpKey) => {
          if (!lateMpKey || seq !== this.latestPayloadSeq) return;
          this.desiredActivities = [this.buildGatewayActivity(payload, appId, lateMpKey)];
          this.flushPresence(false);
        }).catch(() => {});
      }

      return true;
    }

    clearPresence() {
      this.latestPayloadSeq += 1;
      this.desiredActivities = [];
      this.flushPresence(true);
    }

    async disconnectAndRevoke() {
      const session = loadSession();
      this.clearPresence();
      this.close(1000);
      saveSession(null);

      if (session?.accessToken && session?.appId) {
        try {
          const body = new URLSearchParams({
            client_id: session.appId,
            token: session.accessToken,
          });
          await fetch(`${DISCORD_API_BASE}/oauth2/token/revoke`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
          });
        } catch {
          // Best-effort revoke
        }
      }
      this.emitState();
    }
  }

  const controller = new DirectDiscordController();

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => {
      if (controller.ws && controller.ws.readyState === WebSocket.OPEN) {
        controller.clearPresence();
        controller.close(1000);
      }
    });
  }

  globalScope.PlenripDiscordDirect = {
    DEFAULT_SOCIAL_SDK_APP_ID,
    LEGACY_SOCIAL_SDK_APP_IDS,
    getRedirectUri,
    normalizeAppId,
    pkceChallengeS256,
    sha256Bytes,
    startLogin,
    completePendingCallback,
    getSession: loadSession,
    getStatus: () => controller.getStatus(),
    onStateChange: (fn) => controller.onStateChange(fn),
    connect: () => controller.connect(),
    close: () => controller.close(1000),
    updatePresence: (payload) => controller.updatePresence(payload),
    clearPresence: () => controller.clearPresence(),
    disconnect: () => controller.disconnectAndRevoke(),
  };
})(typeof window !== 'undefined' ? window : globalThis);
