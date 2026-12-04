// Plenrip Audio — Apple Music Animated Cover Overlay Controller
// Zero-framework vanilla JS module exposing window.MotionCover.
// Mirrors Photon-Experimental's motionCover.ts, AnimatedCoverOverlay.tsx, and
// FPS quality probe (motion.ts) for Now Playing and Signature Room covers.

(function (global) {
  'use strict';

  const STORAGE_KEY_ANIMATED_COVER = 'century.settings.animatedCover';
  const STORAGE_KEY_RELAY_URL = 'century.lyrics.relayUrl';

  const MAX_CACHE_ENTRIES = 128;
  const LOOKUP_TIMEOUT_MS = 10000;
  const MISS = Object.freeze({
    found: false,
    url: null,
    width: null,
    height: null,
    matchScore: 0,
  });

  // ---------------------------------------------------------------------------
  // Relay URL & LRU Cache + In-Flight Deduplication
  // ---------------------------------------------------------------------------
  const clientCache = new Map();
  const inFlightLookups = new Map();

  function getRelayBaseUrl() {
    try {
      const saved = global.localStorage?.getItem(STORAGE_KEY_RELAY_URL);
      if (saved && saved.trim()) {
        const trimmed = saved.trim().replace(/\/+$/, '');
        if (
          typeof global.location !== 'undefined' &&
          global.location?.protocol === 'https:' &&
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(trimmed)
        ) {
          return '';
        }
        if (/^http:\/\/(localhost|127\.0\.0\.1):3005$/i.test(trimmed)) {
          return '';
        }
        return trimmed;
      }
    } catch {
      // Ignore storage access errors
    }
    return '';
  }

  function makeCacheKey(track) {
    return [
      String(track?.artist ?? '').trim().toLowerCase(),
      String(track?.album ?? '').trim().toLowerCase(),
      String(track?.title ?? '').trim().toLowerCase(),
    ].join('|');
  }

  function getCached(key) {
    if (!clientCache.has(key)) return null;
    const value = clientCache.get(key);
    clientCache.delete(key);
    clientCache.set(key, value);
    return value;
  }

  function setCached(key, value) {
    if (clientCache.has(key)) {
      clientCache.delete(key);
    } else if (clientCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = clientCache.keys().next().value;
      if (oldest !== undefined) clientCache.delete(oldest);
    }
    clientCache.set(key, value);
  }

  function clearCache() {
    clientCache.clear();
  }

  function normalizeResponse(data) {
    const validUrl =
      data && typeof data.url === 'string' && data.url.startsWith('https://')
        ? data.url
        : null;
    return {
      found: Boolean(data?.found && validUrl),
      url: validUrl,
      width: typeof data?.width === 'number' ? data.width : null,
      height: typeof data?.height === 'number' ? data.height : null,
      matchScore: typeof data?.matchScore === 'number' ? data.matchScore : 0,
    };
  }

  function raceAbortSignal(promise, signal, onAbort) {
    if (!signal) return promise;
    if (signal.aborted) {
      if (onAbort) onAbort();
      return Promise.resolve(MISS);
    }
    return new Promise((resolve) => {
      let settled = false;
      const handleAbort = () => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', handleAbort);
        if (onAbort) onAbort();
        resolve(MISS);
      };
      signal.addEventListener('abort', handleAbort, { once: true });
      promise.then(
        (res) => {
          if (settled) return;
          settled = true;
          signal.removeEventListener('abort', handleAbort);
          resolve(res);
        },
        () => {
          if (settled) return;
          settled = true;
          signal.removeEventListener('abort', handleAbort);
          resolve(MISS);
        },
      );
    });
  }

  function lookup(track, signal, options = {}) {
    const title = String(track?.title ?? '').trim();
    const artist = String(track?.artist ?? '').trim();
    const album = String(track?.album ?? '').trim();
    if (!title || !artist) return Promise.resolve(MISS);
    if (signal?.aborted) return Promise.resolve(MISS);

    const key = makeCacheKey({ title, artist, album });
    const cached = getCached(key);
    if (cached) return Promise.resolve(cached);

    let entry = inFlightLookups.get(key);
    if (!entry) {
      const controller = new AbortController();
      const params = new URLSearchParams({ title, artist });
      if (album) params.set('album', album);
      if (
        typeof track?.duration === 'number' &&
        Number.isFinite(track.duration) &&
        track.duration > 0
      ) {
        params.set('duration', String(Math.round(track.duration)));
      }

      const baseUrl =
        typeof options.relayBaseUrl === 'string'
          ? options.relayBaseUrl.replace(/\/+$/, '')
          : getRelayBaseUrl();
      const url = `${baseUrl}/api/motion-cover/lookup?${params.toString()}`;

      const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);
      const requestPromise = fetch(url, { signal: controller.signal })
        .then(async (res) => {
          if (!res.ok) return MISS;
          const data = await res.json();
          const normalized = normalizeResponse(data);
          setCached(key, normalized);
          return normalized;
        })
        .catch(() => MISS)
        .finally(() => {
          clearTimeout(timer);
          if (inFlightLookups.get(key) === entry) {
            inFlightLookups.delete(key);
          }
        });

      entry = {
        controller,
        promise: requestPromise,
        subscribers: 0,
      };
      inFlightLookups.set(key, entry);
    }

    entry.subscribers += 1;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      entry.subscribers -= 1;
      if (entry.subscribers <= 0) {
        entry.controller.abort();
      }
    };

    return raceAbortSignal(
      entry.promise.finally(() => {
        released = true;
      }),
      signal,
      release,
    );
  }

  // ---------------------------------------------------------------------------
  // Motion Quality: prefers-reduced-motion + FPS Quality Probe
  // ---------------------------------------------------------------------------
  const FPS_PROBE_FRAMES = 60;
  const FPS_LOW_THRESHOLD = 45;
  const FPS_PROBE_INITIAL_DELAY_MS = 1000;
  const FPS_PROBE_CONFIRM_DELAY_MS = 2000;
  const FPS_PROBE_RECOVERY_DELAY_MS = 5000;

  function measureFpsOnce(onResult, onAborted) {
    if (
      typeof global.requestAnimationFrame !== 'function' ||
      typeof global.cancelAnimationFrame !== 'function'
    ) {
      onAborted?.();
      return () => {};
    }

    const isHidden = () =>
      typeof document !== 'undefined' && Boolean(document.hidden);
    if (isHidden()) {
      onAborted?.();
      return () => {};
    }

    let frames = 0;
    let hasStart = false;
    let start = 0;
    let stopped = false;
    let raf = 0;

    const tick = (t) => {
      if (stopped) return;
      if (isHidden()) {
        stopped = true;
        onAborted?.();
        return;
      }
      if (!hasStart) {
        hasStart = true;
        start = t;
        raf = global.requestAnimationFrame(tick);
        return;
      }
      frames += 1;
      if (frames >= FPS_PROBE_FRAMES) {
        stopped = true;
        const elapsed = t - start;
        onResult(elapsed > 0 ? (frames * 1000) / elapsed : 60);
        return;
      }
      raf = global.requestAnimationFrame(tick);
    };

    raf = global.requestAnimationFrame(tick);
    return () => {
      if (stopped) return;
      stopped = true;
      global.cancelAnimationFrame(raf);
    };
  }

  function startFpsQualityProbe(onLowEndChange) {
    const doc = typeof document !== 'undefined' ? document : null;
    const isHidden = () => Boolean(doc?.hidden);

    let disposed = false;
    let lowEnd = false;
    let settledHealthy = false;
    let consecutiveSlow = 0;
    let sampleToken = 0;
    let timer = null;
    let cancelSample = null;

    const clearPending = () => {
      sampleToken += 1;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      if (cancelSample !== null) {
        const cancel = cancelSample;
        cancelSample = null;
        cancel();
      }
    };

    const handleAborted = () => {
      if (disposed) return;
      if (!lowEnd) consecutiveSlow = 0;
    };

    const handleResult = (fps) => {
      if (disposed) return;
      if (isHidden()) {
        if (!lowEnd) consecutiveSlow = 0;
        return;
      }

      if (!lowEnd) {
        if (fps < FPS_LOW_THRESHOLD) {
          consecutiveSlow += 1;
          if (consecutiveSlow >= 2) {
            lowEnd = true;
            consecutiveSlow = 0;
            onLowEndChange(true);
            scheduleSample(FPS_PROBE_RECOVERY_DELAY_MS);
          } else {
            scheduleSample(FPS_PROBE_CONFIRM_DELAY_MS);
          }
        } else {
          consecutiveSlow = 0;
          settledHealthy = true;
        }
        return;
      }

      if (fps >= FPS_LOW_THRESHOLD) {
        lowEnd = false;
        consecutiveSlow = 0;
        settledHealthy = true;
        onLowEndChange(false);
      } else {
        scheduleSample(FPS_PROBE_RECOVERY_DELAY_MS);
      }
    };

    const runSample = () => {
      if (disposed || isHidden()) return;
      const token = ++sampleToken;
      let settled = false;
      const cleanup = measureFpsOnce(
        (fps) => {
          if (settled || token !== sampleToken) return;
          settled = true;
          cancelSample = null;
          handleResult(fps);
        },
        () => {
          if (settled || token !== sampleToken) return;
          settled = true;
          cancelSample = null;
          handleAborted();
        },
      );
      if (!settled && token === sampleToken && !disposed) {
        cancelSample = cleanup;
      } else if (!settled) {
        cleanup();
      }
    };

    function scheduleSample(delayMs) {
      clearPending();
      if (disposed || isHidden()) return;
      timer = setTimeout(() => {
        timer = null;
        runSample();
      }, delayMs);
    }

    const onVisibilityChange = () => {
      if (disposed) return;
      if (isHidden()) {
        clearPending();
        if (!lowEnd) consecutiveSlow = 0;
        return;
      }
      if (lowEnd) {
        scheduleSample(FPS_PROBE_INITIAL_DELAY_MS);
      } else if (timer === null && cancelSample === null && !settledHealthy) {
        scheduleSample(FPS_PROBE_INITIAL_DELAY_MS);
      }
    };

    doc?.addEventListener('visibilitychange', onVisibilityChange);
    if (!isHidden()) {
      scheduleSample(FPS_PROBE_INITIAL_DELAY_MS);
    }

    return () => {
      disposed = true;
      clearPending();
      doc?.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }

  let reducedMotion =
    typeof global.matchMedia === 'function'
      ? global.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  let lowEndFps = false;
  let stopFpsProbe = null;
  let tabHidden =
    typeof document !== 'undefined' ? Boolean(document.hidden) : false;

  const activeControllers = new Set();

  function syncAllControllers() {
    for (const ctrl of Array.from(activeControllers)) {
      ctrl._onEnvironmentChange();
    }
  }

  if (typeof global.matchMedia === 'function') {
    const mq = global.matchMedia('(prefers-reduced-motion: reduce)');
    const onReducedChange = () => {
      reducedMotion = Boolean(mq.matches);
      syncAllControllers();
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onReducedChange);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(onReducedChange);
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      tabHidden = Boolean(document.hidden);
      syncAllControllers();
    });
  }

  function ensureEnvironmentWatchers() {
    if (activeControllers.size > 0 && stopFpsProbe === null) {
      lowEndFps = false;
      stopFpsProbe = startFpsQualityProbe((nextLowEnd) => {
        lowEndFps = nextLowEnd;
        syncAllControllers();
      });
    } else if (activeControllers.size === 0 && stopFpsProbe !== null) {
      const stop = stopFpsProbe;
      stopFpsProbe = null;
      lowEndFps = false;
      stop();
    }
  }

  // ---------------------------------------------------------------------------
  // Settings Persistence
  // ---------------------------------------------------------------------------
  function isEnabled() {
    try {
      return global.localStorage?.getItem(STORAGE_KEY_ANIMATED_COVER) === 'true';
    } catch {
      return false;
    }
  }

  function setEnabled(enabled) {
    const next = Boolean(enabled);
    try {
      global.localStorage?.setItem(STORAGE_KEY_ANIMATED_COVER, next ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
    syncAllControllers();
    return next;
  }

  function isMotionAllowed() {
    return isEnabled() && !reducedMotion && !lowEndFps;
  }

  function getMotionQuality() {
    return {
      enabled: isEnabled(),
      reduced: reducedMotion,
      lowEnd: lowEndFps,
      allowed: isMotionAllowed(),
    };
  }

  // ---------------------------------------------------------------------------
  // Overlay Controller for a Cover Container
  // ---------------------------------------------------------------------------
  const containerControllers = new WeakMap();

  function trackStamp(song) {
    if (!song) return '';
    return [
      song.id ?? '',
      song.title ?? '',
      song.artist ?? '',
      song.album ?? '',
      song.duration ?? '',
    ].join('|');
  }

  function createOverlayController(container, initialOptions = {}) {
    let song = initialOptions.song || null;
    let isPlaying = Boolean(initialOptions.isPlaying);
    let suspended = Boolean(initialOptions.suspended);
    let currentStamp = '';
    let videoUrl = null;
    let isPlayable = false;
    let failed = false;
    let lookupController = null;
    let videoEl = null;
    let destroyed = false;

    function detachVideo() {
      if (!videoEl) return;
      try {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      } catch {
        // Ignore media teardown errors
      }
      videoEl.remove();
      videoEl = null;
      isPlayable = false;
    }

    function applyVideoVisibility() {
      if (!videoEl) return;
      const visible = isPlayable && !failed && isMotionAllowed() && !suspended;
      videoEl.style.opacity = visible ? '1' : '0';
      videoEl.classList.toggle('opacity-100', visible);
      videoEl.classList.toggle('opacity-0', !visible);
    }

    function syncPlayback() {
      if (!videoEl || !videoUrl || failed) return;
      const shouldPlay =
        isMotionAllowed() &&
        !suspended &&
        Boolean(videoUrl) &&
        !failed &&
        isPlaying &&
        !tabHidden;

      if (shouldPlay) {
        try {
          const playPromise = videoEl.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              // Ignore autoplay rejection; still cover remains visible underneath.
            });
          }
        } catch {
          // Ignore synchronous play errors
        }
      } else {
        try {
          videoEl.pause();
        } catch {
          // Ignore pause errors
        }
      }
    }

    function attachVideo(url) {
      detachVideo();
      if (!container || !url || destroyed) return;

      const video = document.createElement('video');
      const isHlsPlaylist = /\.m3u8(?:$|\?)/i.test(url);
      const nativeHls =
        typeof video.canPlayType === 'function' &&
        video.canPlayType('application/vnd.apple.mpegurl') !== '';

      if (isHlsPlaylist && !nativeHls) {
        failed = true;
        isPlayable = false;
        return;
      }

      video.setAttribute('data-motion-cover-video', 'true');
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.playsInline = true;
      video.disablePictureInPicture = true;
      video.disableRemotePlayback = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('muted', '');
      video.setAttribute('aria-hidden', 'true');
      video.tabIndex = -1;
      video.className =
        'motion-cover-video pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0';
      video.style.opacity = '0';
      video.style.transition = reducedMotion
        ? 'none'
        : 'opacity 300ms cubic-bezier(0.16, 1, 0.3, 1)';

      const markPlayable = () => {
        if (destroyed || videoEl !== video || failed) return;
        isPlayable = true;
        applyVideoVisibility();
        syncPlayback();
      };

      video.addEventListener('canplay', markPlayable);
      video.addEventListener('playing', markPlayable);
      video.addEventListener('error', () => {
        if (destroyed || videoEl !== video) return;
        failed = true;
        isPlayable = false;
        detachVideo();
      });

      videoEl = video;
      container.appendChild(video);
      video.src = url;
      video.load();
      syncPlayback();
    }

    function cancelLookup() {
      if (lookupController) {
        lookupController.abort();
        lookupController = null;
      }
    }

    function resolveAndMount() {
      cancelLookup();
      videoUrl = null;
      isPlayable = false;
      failed = false;
      detachVideo();

      if (destroyed || !song || !isMotionAllowed() || suspended) {
        return;
      }

      const controller = new AbortController();
      lookupController = controller;
      const requestedStamp = currentStamp;

      lookup(
        {
          title: song.title || '',
          artist: song.artist || '',
          album: song.album || '',
          duration: song.duration,
        },
        controller.signal,
      ).then((res) => {
        if (
          destroyed ||
          controller.signal.aborted ||
          requestedStamp !== currentStamp ||
          !isMotionAllowed() ||
          suspended
        ) {
          return;
        }
        if (res.found && res.url) {
          videoUrl = res.url;
          attachVideo(res.url);
        }
      });
    }

    function update(nextOptions = {}) {
      if (destroyed) return;
      const nextSong =
        'song' in nextOptions ? nextOptions.song : song;
      const nextPlaying =
        'isPlaying' in nextOptions ? Boolean(nextOptions.isPlaying) : isPlaying;
      const nextSuspended =
        'suspended' in nextOptions ? Boolean(nextOptions.suspended) : suspended;

      const nextStamp = trackStamp(nextSong);
      const trackChanged = nextStamp !== currentStamp;
      const suspendedChanged = nextSuspended !== suspended;

      song = nextSong;
      isPlaying = nextPlaying;
      suspended = nextSuspended;
      currentStamp = nextStamp;

      if (!song || suspended || !isMotionAllowed()) {
        cancelLookup();
        videoUrl = null;
        detachVideo();
        return;
      }

      if (trackChanged || suspendedChanged || (!videoEl && !failed && !lookupController)) {
        resolveAndMount();
      } else {
        applyVideoVisibility();
        syncPlayback();
      }
    }

    function setPlaying(nextPlaying) {
      update({ isPlaying: nextPlaying });
    }

    function setSuspended(nextSuspended) {
      update({ suspended: nextSuspended });
    }

    function onEnvironmentChange() {
      if (destroyed) return;
      if (!isMotionAllowed() || suspended || !song) {
        cancelLookup();
        videoUrl = null;
        detachVideo();
        return;
      }
      if (!videoEl && !failed && !lookupController) {
        resolveAndMount();
        return;
      }
      if (videoEl) {
        videoEl.style.transition = reducedMotion
          ? 'none'
          : 'opacity 300ms cubic-bezier(0.16, 1, 0.3, 1)';
      }
      applyVideoVisibility();
      syncPlayback();
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelLookup();
      detachVideo();
      activeControllers.delete(controllerApi);
      if (container && containerControllers.get(container) === controllerApi) {
        containerControllers.delete(container);
      }
      ensureEnvironmentWatchers();
    }

    const controllerApi = {
      update,
      setPlaying,
      setSuspended,
      unmount: destroy,
      destroy,
      _onEnvironmentChange: onEnvironmentChange,
    };

    activeControllers.add(controllerApi);
    ensureEnvironmentWatchers();
    update({ song, isPlaying, suspended });

    return controllerApi;
  }

  function mount(container, options = {}) {
    if (!container) return null;
    const existing = containerControllers.get(container);
    if (existing) {
      existing.update(options);
      return existing;
    }
    const ctrl = createOverlayController(container, options);
    containerControllers.set(container, ctrl);
    return ctrl;
  }

  function updateContainer(container, options = {}) {
    if (!container) return null;
    return mount(container, options);
  }

  function unmount(container) {
    if (!container) return;
    const existing = containerControllers.get(container);
    if (existing) {
      existing.destroy();
    }
  }

  global.MotionCover = {
    STORAGE_KEY: STORAGE_KEY_ANIMATED_COVER,
    isEnabled,
    setEnabled,
    lookup,
    clearCache,
    getMotionQuality,
    mount,
    updateContainer,
    unmount,
    syncAll: syncAllControllers,
  };
})(typeof window !== 'undefined' ? window : globalThis);
