// Plenrip Audio — Procedural Background Effects & Shader Lab Engine
// Zero-build GPU-friendly <canvas> + SVG filter renderer for Main App & Fullscreen backdrops.
(function (global) {
  'use strict';

  const EFFECT_MODES = [
    'none',
    'symbol-dither',
    'gooey',
    'mosaic',
    'dotmatrix',
    'led-matrix',
    'halftone',
    'ascii',
    'crt',
    'fluted',
    'voronoi',
  ];

  const QUALITY_SCALES = [0.5, 0.75, 1.0, 1.5, 2.0];

  function createDefaultTargetConfig() {
    return {
      mode: 'none',
      'symbol-dither': { cellSize: 11, symbolWeight: 1.0, contrast: 1.15, blackCrush: 10, colorMode: 'tint' },
      gooey: { gridSize: 42, meltStrength: 28, blobSpacing: 0.95, wobbleSpeed: 0.6 },
      mosaic: { pixelSize: 24, gridGap: 2, cornerRadius: 18, posterize: 12 },
      dotmatrix: { dotSpacing: 16, dotScale: 1.0, ledGlow: 8, backdropOpacity: 88 },
      'led-matrix': { cellPitch: 10, cellGap: 2, cornerRadius: 35, blackCrush: 22, highlightGain: 1.35, colorMode: 'silver', audioShimmer: false },
      halftone: { dotFreq: 14, angle: 22, contrast: 1.25, monochrome: false },
      ascii: { charset: 'standard', glyphSize: 14, colorMode: 'original', shimmer: 25 },
      crt: { scanlineDensity: 4, scanlineOpacity: 42, rgbSplit: 8, audioGlitch: false },
      fluted: { fluteWidth: 26, refractionShift: 16, stripAngle: 0, specular: 35 },
      voronoi: { cellCount: 96, borderWidth: 1.5, borderOpacity: 45, colorJitter: 10 },
    };
  }

  function clampNum(v, min, max, fb, stepDecimals = 2) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    const c = Math.max(min, Math.min(max, n));
    if (stepDecimals === 0) return Math.round(c);
    const f = Math.pow(10, stepDecimals);
    return Math.round(c * f) / f;
  }

  function normalizeTargetConfig(raw) {
    const def = createDefaultTargetConfig();
    if (!raw || typeof raw !== 'object') return def;
    const mode = EFFECT_MODES.includes(raw.mode) ? raw.mode : 'none';
    const sd = raw['symbol-dither'] || {};
    const g = raw.gooey || {};
    const m = raw.mosaic || {};
    const d = raw.dotmatrix || {};
    const lm = raw['led-matrix'] || {};
    const h = raw.halftone || {};
    const a = raw.ascii || {};
    const c = raw.crt || {};
    const fl = raw.fluted || {};
    const v = raw.voronoi || {};

    return {
      mode,
      'symbol-dither': {
        cellSize: clampNum(sd.cellSize, 7, 24, def['symbol-dither'].cellSize, 0),
        symbolWeight: clampNum(sd.symbolWeight, 0.7, 1.6, def['symbol-dither'].symbolWeight, 2),
        contrast: clampNum(sd.contrast, 0.6, 2.2, def['symbol-dither'].contrast, 2),
        blackCrush: clampNum(sd.blackCrush, 0, 40, def['symbol-dither'].blackCrush, 0),
        colorMode: ['tint', 'full', 'silver'].includes(sd.colorMode) ? sd.colorMode : def['symbol-dither'].colorMode,
      },
      gooey: {
        gridSize: clampNum(g.gridSize, 12, 96, def.gooey.gridSize, 0),
        meltStrength: clampNum(g.meltStrength, 10, 50, def.gooey.meltStrength, 0),
        blobSpacing: clampNum(g.blobSpacing, 0.5, 1.4, def.gooey.blobSpacing, 2),
        wobbleSpeed: clampNum(g.wobbleSpeed, 0, 2.0, def.gooey.wobbleSpeed, 1),
      },
      mosaic: {
        pixelSize: clampNum(m.pixelSize, 4, 80, def.mosaic.pixelSize, 0),
        gridGap: clampNum(m.gridGap, 0, 8, def.mosaic.gridGap, 0),
        cornerRadius: clampNum(m.cornerRadius, 0, 50, def.mosaic.cornerRadius, 0),
        posterize: clampNum(m.posterize, 2, 32, def.mosaic.posterize, 0),
      },
      dotmatrix: {
        dotSpacing: clampNum(d.dotSpacing, 6, 40, def.dotmatrix.dotSpacing, 0),
        dotScale: clampNum(d.dotScale, 0.3, 1.5, def.dotmatrix.dotScale, 2),
        ledGlow: clampNum(d.ledGlow, 0, 20, def.dotmatrix.ledGlow, 0),
        backdropOpacity: clampNum(d.backdropOpacity, 0, 100, def.dotmatrix.backdropOpacity, 0),
      },
      'led-matrix': {
        cellPitch: clampNum(lm.cellPitch, 6, 24, def['led-matrix'].cellPitch, 0),
        cellGap: clampNum(lm.cellGap, 1, 6, def['led-matrix'].cellGap, 0),
        cornerRadius: clampNum(lm.cornerRadius, 0, 50, def['led-matrix'].cornerRadius, 0),
        blackCrush: clampNum(lm.blackCrush, 0, 80, def['led-matrix'].blackCrush, 0),
        highlightGain: clampNum(lm.highlightGain, 0.5, 2.5, def['led-matrix'].highlightGain, 2),
        colorMode: ['silver', 'accent', 'original'].includes(lm.colorMode) ? lm.colorMode : def['led-matrix'].colorMode,
        audioShimmer: Boolean(lm.audioShimmer),
      },
      halftone: {
        dotFreq: clampNum(h.dotFreq, 6, 32, def.halftone.dotFreq, 0),
        angle: clampNum(h.angle, 0, 90, def.halftone.angle, 0),
        contrast: clampNum(h.contrast, 0.5, 2.5, def.halftone.contrast, 2),
        monochrome: Boolean(h.monochrome),
      },
      ascii: {
        charset: ['standard', 'katakana', 'binary'].includes(a.charset) ? a.charset : def.ascii.charset,
        glyphSize: clampNum(a.glyphSize, 8, 28, def.ascii.glyphSize, 0),
        colorMode: a.colorMode === 'neon' ? 'neon' : 'original',
        shimmer: clampNum(a.shimmer, 0, 100, def.ascii.shimmer, 0),
      },
      crt: {
        scanlineDensity: clampNum(c.scanlineDensity, 2, 10, def.crt.scanlineDensity, 0),
        scanlineOpacity: clampNum(c.scanlineOpacity, 0, 80, def.crt.scanlineOpacity, 0),
        rgbSplit: clampNum(c.rgbSplit, 0, 24, def.crt.rgbSplit, 0),
        audioGlitch: Boolean(c.audioGlitch),
      },
      fluted: {
        fluteWidth: clampNum(fl.fluteWidth, 8, 80, def.fluted.fluteWidth, 0),
        refractionShift: clampNum(fl.refractionShift, 0, 40, def.fluted.refractionShift, 0),
        stripAngle: clampNum(fl.stripAngle, -45, 45, def.fluted.stripAngle, 0),
        specular: clampNum(fl.specular, 0, 80, def.fluted.specular, 0),
      },
      voronoi: {
        cellCount: clampNum(v.cellCount, 24, 300, def.voronoi.cellCount, 0),
        borderWidth: clampNum(v.borderWidth, 0, 4, def.voronoi.borderWidth, 1),
        borderOpacity: clampNum(v.borderOpacity, 0, 80, def.voronoi.borderOpacity, 0),
        colorJitter: clampNum(v.colorJitter, 0, 30, def.voronoi.colorJitter, 0),
      },
    };
  }

  function getReducedMotion() {
    try {
      return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    if (rr <= 0.5) {
      ctx.rect(x, y, w, h);
      return;
    }
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
  }

  function drawCoverSource(ctx, source, w, h, offsetX = 0, offsetY = 0) {
    const sw = source.naturalWidth || source.width || 256;
    const sh = source.naturalHeight || source.height || 256;
    const scale = Math.max(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = (w - dw) * 0.5 + offsetX;
    const dy = (h - dh) * 0.5 + offsetY;
    ctx.drawImage(source, dx, dy, dw, dh);
  }

  function hash2d(ix, iy) {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  class ProceduralBgEngineClass {
    constructor() {
      this.targets = {
        main: this._createTargetState('main', 'main'),
        fullscreen: this._createTargetState('fullscreen', 'fs'),
      };
      this.imageCache = new Map();
      this.fallbackCanvasCache = new Map();
      this.samplerCanvas = document.createElement('canvas');
      this.samplerCtx = this.samplerCanvas.getContext('2d', { willReadFrequently: true });
      this.voronoiBuffer = document.createElement('canvas');
      this.voronoiCtx = this.voronoiBuffer.getContext('2d');
      this.crtBuffers = {
        base: document.createElement('canvas'),
        r: document.createElement('canvas'),
        g: document.createElement('canvas'),
        b: document.createElement('canvas'),
      };
      this.getBassEnergy = () => 0;
      this.isMotionPaused = () => false;
      this.isAudioPlaying = () => false;
      this.renderQualityScale = 1.0;
      this.rafId = 0;
      this.lastFrameMs = 0;
      this.resizeTimer = 0;
      this.tabHidden = typeof document !== 'undefined' ? document.hidden : false;
      this._bound = false;
      this._bindGlobalListeners();
    }

    _createTargetState(name, filterSuffix) {
      return {
        name,
        filterSuffix,
        canvas: null,
        ctx: null,
        active: false,
        config: createDefaultTargetConfig(),
        sourceUrl: '',
        fallbackColors: ['#7085FF', '#1D1D28', '#0C0D10'],
        sourceCanvas: null,
        sourceKey: '',
        gridCacheKey: '',
        gridData: null,
        frameCacheKey: '',
        loadedUrl: '',
        loadingUrl: '',
      };
    }

    _bindGlobalListeners() {
      if (this._bound || typeof document === 'undefined') return;
      this._bound = true;
      document.addEventListener('visibilitychange', () => {
        this.tabHidden = document.hidden;
        if (this.tabHidden) {
          this._stopRaf();
        } else {
          this._invalidateAllFrames();
          this._syncLoopAndRender();
        }
      });
      if (typeof global.addEventListener === 'function') {
        global.addEventListener('resize', () => {
          clearTimeout(this.resizeTimer);
          this.resizeTimer = setTimeout(() => {
            this._invalidateAllFrames();
            this._syncLoopAndRender();
          }, 150);
        });
      }
    }

    configure(opts = {}) {
      if (typeof opts.getBassEnergy === 'function') this.getBassEnergy = opts.getBassEnergy;
      if (typeof opts.isMotionPaused === 'function') this.isMotionPaused = opts.isMotionPaused;
      if (typeof opts.isAudioPlaying === 'function') this.isAudioPlaying = opts.isAudioPlaying;
      if (opts.renderQualityScale !== undefined) {
        this.setRenderQualityScale(opts.renderQualityScale, false);
      }
    }

    setRenderQualityScale(scale, renderNow = true) {
      const next = clampNum(scale, 0.5, 2.0, 1.0, 2);
      if (Math.abs(next - this.renderQualityScale) < 0.001) return;
      this.renderQualityScale = next;
      this._invalidateAllFrames();
      if (renderNow) this._syncLoopAndRender();
    }

    notifyPlaybackStateChanged() {
      this._syncLoopAndRender();
    }

    _invalidateAllFrames() {
      this.targets.main.frameCacheKey = '';
      this.targets.fullscreen.frameCacheKey = '';
    }

    _buildFallbackCanvas(colors) {
      const list = Array.isArray(colors) && colors.length ? colors : ['#7085FF', '#242942', '#0C0D10'];
      const key = list.join('|');
      if (this.fallbackCanvasCache.has(key)) return this.fallbackCanvasCache.get(key);
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 256, 256);
      g.addColorStop(0, list[0] || '#7085FF');
      g.addColorStop(0.52, list[1] || list[0] || '#242942');
      g.addColorStop(1, list[2] || '#0C0D10');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);

      const rg = ctx.createRadialGradient(184, 72, 10, 184, 72, 160);
      rg.addColorStop(0, 'rgba(255,255,255,0.28)');
      rg.addColorStop(0.45, list[0] || '#7085FF');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, 256, 256);
      ctx.globalAlpha = 1;

      if (this.fallbackCanvasCache.size > 24) {
        const firstKey = this.fallbackCanvasCache.keys().next().value;
        this.fallbackCanvasCache.delete(firstKey);
      }
      this.fallbackCanvasCache.set(key, c);
      return c;
    }

    _ensureImageForTarget(target, url) {
      const fallback = this._buildFallbackCanvas(target.fallbackColors);
      if (!url) {
        target.sourceCanvas = fallback;
        target.sourceKey = `fb:${target.fallbackColors.join(',')}`;
        return;
      }

      const cached = this.imageCache.get(url);
      if (cached) {
        if (cached.status === 'ok' && cached.safeCanvas) {
          target.sourceCanvas = cached.safeCanvas;
          target.sourceKey = `img:${url}`;
          return;
        }
        if (cached.status === 'error') {
          target.sourceCanvas = fallback;
          target.sourceKey = `fb:${target.fallbackColors.join(',')}`;
          return;
        }
      }

      target.sourceCanvas = fallback;
      target.sourceKey = `fb:${target.fallbackColors.join(',')}`;
      if (cached && cached.status === 'loading') return;

      const entry = { status: 'loading', safeCanvas: null };
      this.imageCache.set(url, entry);
      if (this.imageCache.size > 40) {
        const first = this.imageCache.keys().next().value;
        this.imageCache.delete(first);
      }

      const img = new Image();
      if (!url.startsWith('data:') && !url.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        try {
          const maxEdge = 2560;
          const nw = img.naturalWidth || 256;
          const nh = img.naturalHeight || 256;
          const scale = Math.min(1, maxEdge / Math.max(nw, nh));
          const c = document.createElement('canvas');
          c.width = Math.max(2, Math.round(nw * scale));
          c.height = Math.max(2, Math.round(nh * scale));
          const ctx = c.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, c.width, c.height);
          // Test CORS read access right now so shader loops never throw SecurityError
          ctx.getImageData(0, 0, 1, 1);
          entry.status = 'ok';
          entry.safeCanvas = c;
        } catch {
          entry.status = 'error';
          entry.safeCanvas = null;
        }
        for (const t of Object.values(this.targets)) {
          if (t.sourceUrl === url && t.active) {
            t.frameCacheKey = '';
            t.gridCacheKey = '';
            this._ensureImageForTarget(t, t.sourceUrl);
            this._renderTarget(t, performance.now() * 0.001, false);
          }
        }
      };
      img.onerror = () => {
        entry.status = 'error';
      };
      img.src = url;
    }

    updateTarget(name, { canvas, config, sourceUrl, fallbackColors, active }) {
      const target = this.targets[name];
      if (!target) return;
      if (canvas !== undefined) {
        target.canvas = canvas;
        target.ctx = canvas ? canvas.getContext('2d') : null;
      }
      if (config !== undefined) target.config = normalizeTargetConfig(config);
      if (Array.isArray(fallbackColors) && fallbackColors.length) {
        target.fallbackColors = fallbackColors.slice(0, 3);
      }
      if (sourceUrl !== undefined) target.sourceUrl = String(sourceUrl || '');
      if (active !== undefined) target.active = Boolean(active);

      const enabled = target.active && target.config.mode !== 'none' && Boolean(target.canvas);
      if (!enabled) {
        this._clearTargetCanvas(target);
        this._syncLoopAndRender();
        return;
      }

      target.canvas.classList.remove('hidden');
      this._updateSvgGooFilter(target);
      this._ensureImageForTarget(target, target.sourceUrl);
      this._syncLoopAndRender();
    }

    _clearTargetCanvas(target) {
      if (!target.canvas) return;
      target.canvas.classList.add('hidden');
      target.canvas.removeAttribute('data-procedural-goo');
      target.canvas.width = 0;
      target.canvas.height = 0;
      target.frameCacheKey = '';
      target.gridCacheKey = '';
    }

    _updateSvgGooFilter(target) {
      if (!target.canvas || typeof document === 'undefined') return;
      const isGoo = target.config.mode === 'gooey' && target.active;
      if (!isGoo) {
        target.canvas.removeAttribute('data-procedural-goo');
        return;
      }
      target.canvas.setAttribute('data-procedural-goo', 'on');
      const sfx = target.filterSuffix;
      const blurEl = document.getElementById(`procedural-goo-blur-${sfx}`);
      const matEl = document.getElementById(`procedural-goo-matrix-${sfx}`);
      const g = target.config.gooey;
      if (blurEl) {
        const sd = Math.max(4, Math.min(22, g.gridSize * 0.24));
        blurEl.setAttribute('stdDeviation', sd.toFixed(1));
      }
      if (matEl) {
        const melt = Math.round(g.meltStrength);
        const offset = -Math.round(melt * 0.39);
        matEl.setAttribute('values', `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${melt} ${offset}`);
      }
    }

    _isTargetAnimated(target) {
      if (!target || !target.active || !target.canvas) return false;
      const mode = target.config.mode;
      if (mode === 'none') return false;
      if (this.tabHidden || this.isMotionPaused() || getReducedMotion()) return false;
      // Render-Once Static modes (0% idle CPU/GPU — never run rAF):
      if (
        mode === 'symbol-dither' ||
        mode === 'mosaic' ||
        mode === 'dotmatrix' ||
        mode === 'halftone' ||
        mode === 'fluted' ||
        mode === 'voronoi'
      ) {
        return false;
      }
      // Animated modes (only run rAF when motion/shimmer/audio-reactive is genuinely active):
      if (mode === 'gooey') return (target.config.gooey?.wobbleSpeed || 0) > 0;
      if (mode === 'ascii') return (target.config.ascii?.shimmer || 0) > 0;
      if (mode === 'crt') return Boolean(target.config.crt?.audioGlitch) && Boolean(this.isAudioPlaying());
      if (mode === 'led-matrix') return Boolean(target.config['led-matrix']?.audioShimmer) && Boolean(this.isAudioPlaying());
      return false;
    }

    _stopRaf() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    }

    _syncLoopAndRender() {
      const nowSec = performance.now() * 0.001;
      for (const target of Object.values(this.targets)) {
        if (target.active && target.config.mode !== 'none' && target.canvas) {
          this._renderTarget(target, nowSec, false);
        }
      }
      const needAnim =
        !this.tabHidden &&
        !this.isMotionPaused() &&
        !getReducedMotion() &&
        Object.values(this.targets).some((t) => this._isTargetAnimated(t));

      if (needAnim && !this.rafId) {
        const step = (ts) => {
          this.rafId = 0;
          if (this.tabHidden || this.isMotionPaused() || getReducedMotion()) return;
          if (ts - this.lastFrameMs >= 32) {
            this.lastFrameMs = ts;
            const sec = ts * 0.001;
            for (const target of Object.values(this.targets)) {
              if (this._isTargetAnimated(target)) {
                this._renderTarget(target, sec, true);
              }
            }
          }
          if (Object.values(this.targets).some((t) => this._isTargetAnimated(t))) {
            this.rafId = requestAnimationFrame(step);
          }
        };
        this.rafId = requestAnimationFrame(step);
      } else if (!needAnim) {
        this._stopRaf();
      }
    }

    _measureCanvasSize(canvas) {
      const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
      const cssW = Math.max(160, Math.round((rect && rect.width) || canvas.clientWidth || global.innerWidth || 1280));
      const cssH = Math.max(120, Math.round((rect && rect.height) || canvas.clientHeight || global.innerHeight || 720));
      const dpr = Math.max(1, Number(global.devicePixelRatio) || 1);
      const quality = clampNum(this.renderQualityScale, 0.5, 2.0, 1.0, 2);
      let dprScale = dpr * quality;
      const maxBackingEdge = 4096;
      const rawMax = Math.max(cssW * dprScale, cssH * dprScale);
      if (rawMax > maxBackingEdge) {
        dprScale = maxBackingEdge / Math.max(cssW, cssH);
      }
      const backingW = Math.max(64, Math.round(cssW * dprScale));
      const backingH = Math.max(64, Math.round(cssH * dprScale));
      return {
        cssW,
        cssH,
        backingW,
        backingH,
        dprScale,
        scale: 1,
      };
    }

    _sampleGrid(target, cols, rows) {
      const cacheKey = `${target.sourceKey}|${cols}x${rows}`;
      if (target.gridCacheKey === cacheKey && target.gridData) return target.gridData;
      const sCanvas = this.samplerCanvas;
      const sCtx = this.samplerCtx;
      sCanvas.width = cols;
      sCanvas.height = rows;
      sCtx.imageSmoothingEnabled = true;
      sCtx.imageSmoothingQuality = 'high';
      sCtx.clearRect(0, 0, cols, rows);
      drawCoverSource(sCtx, target.sourceCanvas, cols, rows);
      const data = sCtx.getImageData(0, 0, cols, rows).data;
      target.gridData = data;
      target.gridCacheKey = cacheKey;
      return data;
    }

    _renderTarget(target, timeSec, isAnimTick) {
      if (!target.active || target.config.mode === 'none' || !target.canvas || !target.ctx) return;
      if (!target.sourceCanvas) this._ensureImageForTarget(target, target.sourceUrl);
      const { cssW, cssH, backingW, backingH, dprScale, scale } = this._measureCanvasSize(target.canvas);
      const cfg = target.config;
      const animated = this._isTargetAnimated(target);
      const cacheKey = `${cfg.mode}|${target.sourceKey}|q${this.renderQualityScale}|${cssW}x${cssH}|${backingW}x${backingH}|${JSON.stringify(cfg[cfg.mode])}`;

      if (!animated && !isAnimTick && target.frameCacheKey === cacheKey) {
        return;
      }
      if (target.canvas.width !== backingW) target.canvas.width = backingW;
      if (target.canvas.height !== backingH) target.canvas.height = backingH;
      target.frameCacheKey = cacheKey;

      const ctx = target.ctx;
      const source = target.sourceCanvas;
      ctx.save();
      ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, cssW, cssH);

      switch (cfg.mode) {
        case 'symbol-dither':
          this._renderSymbolDither(ctx, cssW, cssH, target, cfg['symbol-dither']);
          break;
        case 'gooey':
          this._renderGooey(ctx, cssW, cssH, scale, target, cfg.gooey, animated ? timeSec : 0);
          break;
        case 'mosaic':
          this._renderMosaic(ctx, cssW, cssH, scale, target, cfg.mosaic);
          break;
        case 'dotmatrix':
          this._renderDotMatrix(ctx, cssW, cssH, scale, target, cfg.dotmatrix);
          break;
        case 'led-matrix':
          this._renderLedMatrix(ctx, cssW, cssH, scale, target, cfg['led-matrix'], animated ? timeSec : 0);
          break;
        case 'halftone':
          this._renderHalftone(ctx, cssW, cssH, scale, target, cfg.halftone);
          break;
        case 'ascii':
          this._renderAscii(ctx, cssW, cssH, scale, target, cfg.ascii, animated ? timeSec : 0);
          break;
        case 'crt':
          this._renderCrt(ctx, backingW, backingH, dprScale, source, cfg.crt, animated ? timeSec : 0);
          break;
        case 'fluted':
          this._renderFluted(ctx, cssW, cssH, scale, source, cfg.fluted);
          break;
        case 'voronoi':
          this._renderVoronoi(ctx, cssW, cssH, backingW, backingH, target, cfg.voronoi);
          break;
        default:
          break;
      }
      ctx.restore();
    }

    // 0. Exact 9-Stage Geometric Symbol Dither (Render-Once Static, Supersampled Vector Primitives)
    _renderSymbolDither(ctx, w, h, target, sd) {
      const BG = '#09090b';
      const cell = clampNum(sd.cellSize, 7, 24, 11, 0);
      const weight = clampNum(sd.symbolWeight, 0.7, 1.6, 1.0, 2);
      const contrast = clampNum(sd.contrast, 0.6, 2.2, 1.15, 2);
      const crush = clampNum(sd.blackCrush, 0, 40, 10, 0) / 100;
      const invCrush = 1 / Math.max(0.05, 1 - crush);
      const colorMode = sd.colorMode || 'tint';

      const cols = Math.max(1, Math.ceil(w / cell));
      const rows = Math.max(1, Math.ceil(h / cell));
      const data = this._sampleGrid(target, cols, rows);

      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);

      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';

      const sqrtW = Math.sqrt(weight);
      const sw = Math.max(1.0, cell * 0.125 * weight);
      const dotR = Math.max(0.8, Math.min(cell * 0.24, 1.5 * weight));
      const plusArm = Math.min(cell * 0.36, Math.max(2.1, cell * 0.29 * sqrtW));
      const crossArm = Math.min(cell * 0.33, Math.max(2.0, cell * 0.26 * sqrtW));
      const sqSide = Math.min(cell * 0.66, cell * 0.54 * sqrtW);
      const hollowR = Math.min(cell * 0.38, cell * 0.31 * sqrtW);
      const solidR = Math.min(cell * 0.42, cell * 0.35 * sqrtW);
      const notchSide = Math.min(cell * 0.84, cell * 0.74 * sqrtW);
      const notchCut = notchSide * 0.44;
      const hiCircleR = Math.min(cell * 0.46, cell * 0.41 * sqrtW);
      const hiCrossArm = hiCircleR * 0.64;
      const hiCrossThick = Math.max(1.1, sw * 0.96);
      const TWO_PI = Math.PI * 2;

      for (let y = 0; y < rows; y++) {
        const cy = (y + 0.5) * cell;
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const sr = data[i];
          const sg = data[i + 1];
          const sb = data[i + 2];

          const rawLuma = (0.299 * sr + 0.587 * sg + 0.114 * sb) / 255;
          const crushed = rawLuma <= crush ? 0 : (rawLuma - crush) * invCrush;
          const luma = Math.max(0, Math.min(1, (crushed - 0.5) * contrast + 0.5));

          // Band 0 (< 0.10): Empty dark #09090b canvas
          if (luma < 0.10) continue;

          const cx = (x + 0.5) * cell;
          const baseV = Math.round(Math.max(122, Math.min(246, 126 + luma * 120)));

          let fg;
          if (colorMode === 'silver') {
            fg = `rgb(${baseV},${baseV},${Math.min(250, baseV + 3)})`;
          } else if (colorMode === 'full') {
            const lift = 0.38 + 0.78 * luma;
            const fr = Math.min(255, Math.round(sr * lift + 26 * luma));
            const fgC = Math.min(255, Math.round(sg * lift + 26 * luma));
            const fb = Math.min(255, Math.round(sb * lift + 26 * luma));
            fg = `rgb(${fr},${fgC},${fb})`;
          } else {
            // Subtle Artwork Tint (default): muted artwork chroma blended into architectural silver
            const mix = 0.34;
            const boostR = Math.min(255, sr * 0.85 + 48);
            const boostG = Math.min(255, sg * 0.85 + 48);
            const boostB = Math.min(255, sb * 0.85 + 48);
            const tr = Math.round(baseV * (1 - mix) + boostR * mix);
            const tg = Math.round(baseV * (1 - mix) + boostG * mix);
            const tb = Math.round(baseV * (1 - mix) + boostB * mix);
            fg = `rgb(${tr},${tg},${tb})`;
          }

          if (luma < 0.20) {
            // Band 1 (0.10 - 0.20): Tiny center dot (1.5px radius at 1.0x weight)
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(cx, cy, dotR, 0, TWO_PI);
            ctx.fill();
          } else if (luma < 0.30) {
            // Band 2 (0.20 - 0.30): Crisp + plus cross
            ctx.fillStyle = fg;
            ctx.fillRect(cx - plusArm, cy - sw * 0.5, plusArm * 2, sw);
            ctx.fillRect(cx - sw * 0.5, cy - plusArm, sw, plusArm * 2);
          } else if (luma < 0.40) {
            // Band 3 (0.30 - 0.40): Crisp × diagonal cross
            ctx.strokeStyle = fg;
            ctx.lineWidth = sw;
            ctx.beginPath();
            ctx.moveTo(cx - crossArm, cy - crossArm);
            ctx.lineTo(cx + crossArm, cy + crossArm);
            ctx.moveTo(cx + crossArm, cy - crossArm);
            ctx.lineTo(cx - crossArm, cy + crossArm);
            ctx.stroke();
          } else if (luma < 0.50) {
            // Band 4 (0.40 - 0.50): Small hollow outline square (strokeRect)
            ctx.strokeStyle = fg;
            ctx.lineWidth = sw;
            ctx.strokeRect(cx - sqSide * 0.5, cy - sqSide * 0.5, sqSide, sqSide);
          } else if (luma < 0.62) {
            // Band 5 (0.50 - 0.62): Hollow outline circle (arc stroke)
            ctx.strokeStyle = fg;
            ctx.lineWidth = sw;
            ctx.beginPath();
            ctx.arc(cx, cy, hollowR, 0, TWO_PI);
            ctx.stroke();
          } else if (luma < 0.75) {
            // Band 6 (0.62 - 0.75): Solid filled circle (arc fill)
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(cx, cy, solidR, 0, TWO_PI);
            ctx.fill();
          } else if (luma < 0.88) {
            // Band 7 (0.75 - 0.88): Corner-notched square (filled square with bottom-right #09090b cutout -> ▛)
            const x0 = cx - notchSide * 0.5;
            const y0 = cy - notchSide * 0.5;
            ctx.fillStyle = fg;
            ctx.fillRect(x0, y0, notchSide, notchSide);
            ctx.fillStyle = BG;
            ctx.fillRect(x0 + notchSide - notchCut + 0.12, y0 + notchSide - notchCut + 0.12, notchCut, notchCut);
          } else {
            // Band 8 (0.88 - 1.00): Bright filled circle with dark #09090b inner + crosshair cutout (⊕)
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(cx, cy, hiCircleR, 0, TWO_PI);
            ctx.fill();
            ctx.fillStyle = BG;
            ctx.fillRect(cx - hiCrossArm, cy - hiCrossThick * 0.5, hiCrossArm * 2, hiCrossThick);
            ctx.fillRect(cx - hiCrossThick * 0.5, cy - hiCrossArm, hiCrossThick, hiCrossArm * 2);
          }
        }
      }
    }

    // 1. Gooey Metaball Blobs ("Pixelated into Blobs")
    _renderGooey(ctx, w, h, scale, target, g, timeSec) {
      const cell = Math.max(10, g.gridSize * scale);
      const cols = Math.max(3, Math.ceil(w / cell));
      const rows = Math.max(3, Math.ceil(h / cell));
      const data = this._sampleGrid(target, cols, rows);

      ctx.fillStyle = '#07080c';
      ctx.fillRect(0, 0, w, h);

      const cw = w / cols;
      const ch = h / rows;
      const baseR = Math.min(cw, ch) * 0.54 * g.blobSpacing;
      const speed = g.wobbleSpeed;

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const r = data[i];
          const gr = data[i + 1];
          const b = data[i + 2];
          const luma = (0.299 * r + 0.587 * gr + 0.114 * b) / 255;
          if (luma < 0.04) continue;

          const phase = x * 1.37 + y * 2.19;
          const wobX = speed > 0 ? Math.sin(timeSec * speed * 1.4 + phase) * cw * 0.24 : 0;
          const wobY = speed > 0 ? Math.cos(timeSec * speed * 1.15 + phase * 0.8) * ch * 0.24 : 0;
          const pulse = speed > 0 ? 0.9 + 0.14 * Math.sin(timeSec * speed * 1.9 + phase) : 1;
          const rad = baseR * (0.62 + 0.45 * luma) * pulse;

          ctx.fillStyle = `rgb(${r},${gr},${b})`;
          ctx.beginPath();
          ctx.arc((x + 0.5) * cw + wobX, (y + 0.5) * ch + wobY, Math.max(2, rad), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 2. Mosaic Pixelate
    _renderMosaic(ctx, w, h, scale, target, m) {
      const cell = Math.max(4, m.pixelSize * scale);
      const gap = Math.min(cell * 0.42, m.gridGap * scale);
      const cols = Math.max(2, Math.ceil(w / cell));
      const rows = Math.max(2, Math.ceil(h / cell));
      const data = this._sampleGrid(target, cols, rows);

      ctx.fillStyle = '#06070a';
      ctx.fillRect(0, 0, w, h);

      const cw = w / cols;
      const ch = h / rows;
      const drawW = Math.max(1.5, cw - gap);
      const drawH = Math.max(1.5, ch - gap);
      const cornerR = (Math.min(drawW, drawH) * (m.cornerRadius / 100));
      const levels = Math.max(2, m.posterize);
      const step = 255 / (levels - 1);

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const r = Math.round(Math.round(data[i] / step) * step);
          const g = Math.round(Math.round(data[i + 1] / step) * step);
          const b = Math.round(Math.round(data[i + 2] / step) * step);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.beginPath();
          roundRectPath(ctx, x * cw + gap * 0.5, y * ch + gap * 0.5, drawW, drawH, cornerR);
          ctx.fill();
        }
      }
    }

    // 3. Dot Matrix / LED Grid
    _renderDotMatrix(ctx, w, h, scale, target, d) {
      const spacing = Math.max(5, d.dotSpacing * scale);
      const cols = Math.max(4, Math.ceil(w / spacing));
      const rows = Math.max(4, Math.ceil(h / spacing));
      const data = this._sampleGrid(target, cols, rows);

      ctx.fillStyle = `rgba(5, 6, 10, ${(d.backdropOpacity / 100).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);

      const cw = w / cols;
      const ch = h / rows;
      const maxR = Math.min(cw, ch) * 0.44 * d.dotScale;
      const glow = d.ledGlow * scale;

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const rad = Math.max(0.8, maxR * (0.22 + 0.88 * luma));
          const cx = (x + 0.5) * cw;
          const cy = (y + 0.5) * ch;

          if (glow > 0 && luma > 0.25) {
            ctx.fillStyle = `rgba(${r},${g},${b},${(0.18 * luma).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(cx, cy, rad + glow * 0.48, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 3B. LED Pixel Matrix (Photon Style: crisp dark void + rounded micro-pixels + black crush + highlight gain)
    _renderLedMatrix(ctx, w, h, scale, target, lm, timeSec) {
      const pitch = Math.max(4, lm.cellPitch * scale);
      const gap = Math.min(pitch * 0.48, Math.max(0.5, lm.cellGap * scale));
      const cols = Math.max(4, Math.ceil(w / pitch));
      const rows = Math.max(4, Math.ceil(h / pitch));
      const data = this._sampleGrid(target, cols, rows);

      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, w, h);

      const cw = w / cols;
      const ch = h / rows;
      const maxW = Math.max(1.5, cw - gap);
      const maxH = Math.max(1.5, ch - gap);
      const radiusRatio = lm.cornerRadius / 100;
      const thresh = lm.blackCrush / 100;
      const gain = lm.highlightGain;
      const invSpan = 1 / Math.max(0.05, 1 - thresh);
      const bass = lm.audioShimmer ? Math.max(0, Math.min(1, Number(this.getBassEnergy()) || 0)) : 0;

      const accentParts = this._getThemeAccentRgb().split(',').map((n) => parseInt(n.trim(), 10) || 128);
      const ar = accentParts[0] ?? 112;
      const ag = accentParts[1] ?? 133;
      const ab = accentParts[2] ?? 255;

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const sr = data[i];
          const sg = data[i + 1];
          const sb = data[i + 2];
          const luma = (0.299 * sr + 0.587 * sg + 0.114 * sb) / 255;

          const cellX = x * cw + gap * 0.5;
          const cellY = y * ch + gap * 0.5;
          const cx = cellX + maxW * 0.5;
          const cy = cellY + maxH * 0.5;

          if (luma <= thresh) {
            // Subtle dark hardware matrix substrate for deep shadows
            ctx.fillStyle = 'rgba(255, 255, 255, 0.026)';
            ctx.beginPath();
            roundRectPath(ctx, cellX, cellY, maxW, maxH, Math.min(maxW, maxH) * radiusRatio);
            ctx.fill();
            continue;
          }

          let intensity = Math.min(1, (luma - thresh) * invSpan * gain);
          if (lm.audioShimmer && intensity > 0.25) {
            const wave = 0.5 + 0.5 * Math.sin(timeSec * 11 + x * 0.85 + y * 1.25);
            intensity = Math.min(1, intensity * (1 + bass * 0.32 * wave));
          }

          const pillScale = 0.34 + 0.66 * Math.pow(intensity, 0.72);
          const pw = Math.max(1.2, maxW * pillScale);
          const ph = Math.max(1.2, maxH * pillScale);
          const cr = Math.min(pw, ph) * radiusRatio;

          let crR;
          let crG;
          let crB;
          if (lm.colorMode === 'original') {
            const lift = 0.28 + 0.92 * intensity;
            crR = Math.min(255, Math.round(sr * lift));
            crG = Math.min(255, Math.round(sg * lift));
            crB = Math.min(255, Math.round(sb * lift));
          } else if (lm.colorMode === 'accent') {
            const whiteMix = Math.max(0, (intensity - 0.72) / 0.28) * 0.55;
            const lum = 0.18 + 0.82 * intensity;
            crR = Math.min(255, Math.round((ar + (255 - ar) * whiteMix) * lum));
            crG = Math.min(255, Math.round((ag + (255 - ag) * whiteMix) * lum));
            crB = Math.min(255, Math.round((ab + (255 - ab) * whiteMix) * lum));
          } else {
            // Monochrome Silver (Photon Grid signature aesthetic)
            const lum = Math.pow(intensity, 0.88);
            crR = Math.min(255, Math.round(32 + lum * 212));
            crG = Math.min(255, Math.round(34 + lum * 216));
            crB = Math.min(255, Math.round(38 + lum * 217));
          }

          if (intensity > 0.72) {
            ctx.fillStyle = `rgba(${crR},${crG},${crB},${((intensity - 0.68) * 0.36).toFixed(3)})`;
            ctx.beginPath();
            roundRectPath(ctx, cellX - gap * 0.25, cellY - gap * 0.25, maxW + gap * 0.5, maxH + gap * 0.5, Math.min(maxW, maxH) * radiusRatio);
            ctx.fill();
          }

          ctx.fillStyle = `rgb(${crR},${crG},${crB})`;
          ctx.beginPath();
          roundRectPath(ctx, cx - pw * 0.5, cy - ph * 0.5, pw, ph, cr);
          ctx.fill();
        }
      }
    }

    // 4. Halftone Print
    _renderHalftone(ctx, w, h, scale, target, hCfg) {
      const freq = Math.max(5, hCfg.dotFreq * scale);
      const angleRad = (hCfg.angle * Math.PI) / 180;
      const sampW = Math.max(32, Math.min(220, Math.round(w / Math.max(3, freq * 0.45))));
      const sampH = Math.max(32, Math.min(220, Math.round(h / Math.max(3, freq * 0.45))));
      const data = this._sampleGrid(target, sampW, sampH);

      ctx.fillStyle = hCfg.monochrome ? '#0c0d10' : '#08090d';
      ctx.fillRect(0, 0, w, h);

      const cos = Math.cos(angleRad);
      const sin = Math.sin(angleRad);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const diag = Math.hypot(w, h) * 0.55;
      const maxR = freq * 0.52;
      const contrast = hCfg.contrast;
      const primaryColor = this._getThemeAccentRgb();

      for (let gy = -diag; gy <= diag; gy += freq) {
        for (let gx = -diag; gx <= diag; gx += freq) {
          const px = cx + gx * cos - gy * sin;
          const py = cy + gx * sin + gy * cos;
          if (px < -freq || px > w + freq || py < -freq || py > h + freq) continue;

          const sx = Math.max(0, Math.min(sampW - 1, Math.floor((px / w) * sampW)));
          const sy = Math.max(0, Math.min(sampH - 1, Math.floor((py / h) * sampH)));
          const i = (sy * sampW + sx) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          let luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          luma = Math.max(0, Math.min(1, (luma - 0.5) * contrast + 0.5));
          const rad = maxR * Math.pow(luma, 0.85);
          if (rad < 0.7) continue;

          ctx.fillStyle = hCfg.monochrome ? `rgba(${primaryColor}, 0.92)` : `rgb(${r},${g},${b})`;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 5. ASCII / Glyph Matrix
    _renderAscii(ctx, w, h, scale, target, aCfg, timeSec) {
      const charsets = {
        standard: ' .:+*%#@',
        katakana: ' ･ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ',
        binary: ' 01',
      };
      const chars = charsets[aCfg.charset] || charsets.standard;
      const gSize = Math.max(7, aCfg.glyphSize * scale);
      const cols = Math.max(8, Math.floor(w / (gSize * 0.75)));
      const rows = Math.max(6, Math.floor(h / gSize));
      const data = this._sampleGrid(target, cols, rows);

      ctx.fillStyle = '#06070a';
      ctx.fillRect(0, 0, w, h);

      ctx.font = `600 ${Math.round(gSize)}px var(--font-mono, monospace)`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const cw = w / cols;
      const ch = h / rows;
      const neonRgb = this._getThemeAccentRgb();
      const shimmerFrac = aCfg.shimmer / 100;
      const tick = Math.floor(timeSec * 8);

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          let idx = Math.floor(luma * (chars.length - 1));
          if (shimmerFrac > 0) {
            const rnd = hash2d(x + tick * 0.37, y + tick * 0.71);
            if (rnd < shimmerFrac * 0.32) {
              idx = Math.min(chars.length - 1, Math.max(1, Math.floor(hash2d(x * 3.1, y * 5.7 + tick) * chars.length)));
            }
          }
          const chChar = chars[idx];
          if (!chChar || chChar === ' ') continue;

          if (aCfg.colorMode === 'neon') {
            ctx.fillStyle = `rgba(${neonRgb}, ${(0.25 + 0.75 * luma).toFixed(2)})`;
          } else {
            ctx.fillStyle = `rgb(${r},${g},${b})`;
          }
          ctx.fillText(chChar, (x + 0.5) * cw, (y + 0.5) * ch);
        }
      }
    }

    // 6. CRT Scanlines & Chromatic RGB Glitch (draws directly in native/supersampled backing pixels)
    _renderCrt(ctx, w, h, dprScale, source, cCfg, timeSec) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const scale = dprScale;
      const bass = cCfg.audioGlitch ? Math.max(0, Math.min(1, Number(this.getBassEnergy()) || 0)) : 0;
      const splitPx = (cCfg.rgbSplit + bass * 14) * scale;

      const { base, r, g, b } = this.crtBuffers;
      for (const buf of [base, r, g, b]) {
        if (buf.width !== w) buf.width = w;
        if (buf.height !== h) buf.height = h;
      }

      const baseCtx = base.getContext('2d');
      baseCtx.imageSmoothingEnabled = true;
      baseCtx.imageSmoothingQuality = 'high';
      baseCtx.clearRect(0, 0, w, h);
      drawCoverSource(baseCtx, source, w, h);

      if (splitPx <= 0.4) {
        ctx.drawImage(base, 0, 0);
      } else {
        const makeChannel = (buf, color, ox, oy) => {
          const c = buf.getContext('2d');
          c.globalCompositeOperation = 'copy';
          c.drawImage(base, ox, oy);
          c.globalCompositeOperation = 'multiply';
          c.fillStyle = color;
          c.fillRect(0, 0, w, h);
          c.globalCompositeOperation = 'source-over';
        };
        const jitterY = cCfg.audioGlitch && bass > 0.35 ? Math.sin(timeSec * 36) * bass * 3 * scale : 0;
        makeChannel(r, '#ff0000', -splitPx, jitterY);
        makeChannel(g, '#00ff00', 0, 0);
        makeChannel(b, '#0000ff', splitPx, -jitterY);

        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(r, 0, 0);
        ctx.drawImage(g, 0, 0);
        ctx.drawImage(b, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
      }

      if (cCfg.audioGlitch && bass > 0.42) {
        const slices = 3;
        for (let s = 0; s < slices; s++) {
          const sy = Math.floor(hash2d(s, Math.floor(timeSec * 14)) * h);
          const sh = Math.max(4, Math.round((8 + s * 6) * scale));
          const shift = (hash2d(s + 9, Math.floor(timeSec * 18)) - 0.5) * 28 * bass * scale;
          if (sy + sh < h) {
            ctx.drawImage(ctx.canvas, 0, sy, w, sh, shift, sy, w, sh);
          }
        }
      }

      if (cCfg.scanlineOpacity > 0) {
        const step = Math.max(2, Math.round(cCfg.scanlineDensity * scale));
        ctx.fillStyle = `rgba(0, 0, 0, ${(cCfg.scanlineOpacity / 100).toFixed(3)})`;
        const barH = Math.max(1, Math.floor(step * 0.5));
        for (let y = 0; y < h; y += step) {
          ctx.fillRect(0, y, w, barH);
        }
      }
      ctx.restore();
    }

    // 7. Fluted / Ribbed Refraction Glass
    _renderFluted(ctx, w, h, scale, source, fCfg) {
      const fluteW = Math.max(6, fCfg.fluteWidth * scale);
      const shiftAmt = fCfg.refractionShift * scale;
      const angleRad = (fCfg.stripAngle * Math.PI) / 180;
      const specAlpha = (fCfg.specular / 100) * 0.72;
      const diag = Math.hypot(w, h) * 0.65;

      ctx.fillStyle = '#07080c';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(angleRad);

      const startX = -diag;
      const endX = diag;
      let idx = 0;

      for (let x = startX; x < endX; x += fluteW) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, -diag, fluteW + 0.5, diag * 2);
        ctx.clip();

        const wave = ((idx % 3) - 1) * 0.45 + Math.sin(idx * 0.72) * 0.55;
        const shiftX = wave * shiftAmt;
        const shiftY = Math.cos(idx * 0.9) * shiftAmt * 0.32;

        ctx.rotate(-angleRad);
        ctx.translate(-w * 0.5 + shiftX, -h * 0.5 + shiftY);
        drawCoverSource(ctx, source, w, h);
        ctx.restore();

        // Cylindrical flute glass edge specular & groove shading
        const grad = ctx.createLinearGradient(x, 0, x + fluteW, 0);
        grad.addColorStop(0, `rgba(255, 255, 255, ${(specAlpha * 0.75).toFixed(3)})`);
        grad.addColorStop(0.18, `rgba(255, 255, 255, ${(specAlpha * 0.16).toFixed(3)})`);
        grad.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
        grad.addColorStop(0.92, `rgba(0, 0, 0, ${(0.22 + specAlpha * 0.35).toFixed(3)})`);
        grad.addColorStop(1, `rgba(255, 255, 255, ${(specAlpha * 0.42).toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, -diag, fluteW, diag * 2);

        idx++;
      }

      ctx.restore();
    }

    // 8. Voronoi Stained Glass (Supersampled O(1)/pixel 3x3 Jittered Cellular Voronoi)
    _renderVoronoi(ctx, cssW, cssH, backingW, backingH, target, vCfg) {
      const longMax = Math.min(2400, Math.max(backingW, backingH));
      const s = Math.min(1, longMax / Math.max(1, Math.max(backingW, backingH)));
      const bw = Math.max(160, Math.round(backingW * s));
      const bh = Math.max(120, Math.round(backingH * s));

      const vBuf = this.voronoiBuffer;
      const vCtx = this.voronoiCtx;
      if (vBuf.width !== bw) vBuf.width = bw;
      if (vBuf.height !== bh) vBuf.height = bh;

      const aspect = bw / bh;
      const rows = Math.max(4, Math.round(Math.sqrt(vCfg.cellCount / aspect)));
      const cols = Math.max(4, Math.round(vCfg.cellCount / rows));
      const cw = bw / cols;
      const ch = bh / rows;

      const ptsX = new Float32Array(cols * rows);
      const ptsY = new Float32Array(cols * rows);
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const i = gy * cols + gx;
          ptsX[i] = (gx + 0.15 + 0.7 * hash2d(gx * 3.1, gy * 7.3)) * cw;
          ptsY[i] = (gy + 0.15 + 0.7 * hash2d(gx * 11.7, gy * 5.9)) * ch;
        }
      }

      // Sample source image at bw x bh to pick exact colors at cell centers
      vCtx.imageSmoothingEnabled = true;
      vCtx.imageSmoothingQuality = 'high';
      vCtx.clearRect(0, 0, bw, bh);
      drawCoverSource(vCtx, target.sourceCanvas, bw, bh);
      const srcData = vCtx.getImageData(0, 0, bw, bh).data;

      const ptsR = new Uint8Array(cols * rows);
      const ptsG = new Uint8Array(cols * rows);
      const ptsB = new Uint8Array(cols * rows);
      const jitter = vCfg.colorJitter / 100;

      for (let i = 0; i < cols * rows; i++) {
        const sx = Math.max(0, Math.min(bw - 1, Math.round(ptsX[i])));
        const sy = Math.max(0, Math.min(bh - 1, Math.round(ptsY[i])));
        const p = (sy * bw + sx) * 4;
        const jVal = jitter > 0 ? (hash2d(i * 1.7, i * 2.9) - 0.5) * 2 * 255 * jitter * 0.45 : 0;
        ptsR[i] = Math.max(0, Math.min(255, Math.round(srcData[p] + jVal)));
        ptsG[i] = Math.max(0, Math.min(255, Math.round(srcData[p + 1] + jVal * 0.85)));
        ptsB[i] = Math.max(0, Math.min(255, Math.round(srcData[p + 2] + jVal * 1.1)));
      }

      const outImg = vCtx.createImageData(bw, bh);
      const out = outImg.data;
      const pxPerCss = bw / Math.max(1, cssW);
      const borderW = vCfg.borderWidth * pxPerCss * 1.15;
      const borderA = vCfg.borderOpacity / 100;
      const hasBorder = borderW > 0.05 && borderA > 0.01;

      for (let py = 0; py < bh; py++) {
        const cy = Math.min(rows - 1, Math.floor(py / ch));
        const y0 = Math.max(0, cy - 1);
        const y1 = Math.min(rows - 1, cy + 1);
        for (let px = 0; px < bw; px++) {
          const cx = Math.min(cols - 1, Math.floor(px / cw));
          let d1 = 1e12;
          let d2 = 1e12;
          let bestIdx = 0;

          const x0 = Math.max(0, cx - 1);
          const x1 = Math.min(cols - 1, cx + 1);

          for (let ny = y0; ny <= y1; ny++) {
            const rowOff = ny * cols;
            for (let nx = x0; nx <= x1; nx++) {
              const idx = rowOff + nx;
              const dx = px - ptsX[idx];
              const dy = py - ptsY[idx];
              const distSq = dx * dx + dy * dy;
              if (distSq < d1) {
                d2 = d1;
                d1 = distSq;
                bestIdx = idx;
              } else if (distSq < d2) {
                d2 = distSq;
              }
            }
          }

          let r = ptsR[bestIdx];
          let g = ptsG[bestIdx];
          let b = ptsB[bestIdx];

          if (hasBorder) {
            const distEdge = (Math.sqrt(d2) - Math.sqrt(d1)) * 0.5;
            if (distEdge < borderW) {
              const t = Math.max(0, Math.min(1, 1 - distEdge / borderW)) * borderA;
              r = Math.round(r * (1 - t));
              g = Math.round(g * (1 - t));
              b = Math.round(b * (1 - t));
            }
          }

          const oi = (py * bw + px) * 4;
          out[oi] = r;
          out[oi + 1] = g;
          out[oi + 2] = b;
          out[oi + 3] = 255;
        }
      }

      vCtx.putImageData(outImg, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(vBuf, 0, 0, cssW, cssH);
    }

    _getThemeAccentRgb() {
      try {
        const primary = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
        if (primary.startsWith('#') && (primary.length === 7 || primary.length === 4)) {
          let hex = primary.slice(1);
          if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
          const n = parseInt(hex, 16);
          if (Number.isFinite(n)) {
            return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
          }
        }
      } catch {
        // ignore
      }
      return '112, 133, 255';
    }
  }

  global.ProceduralBgEngine = new ProceduralBgEngineClass();
  global.ProceduralBgEngine.EFFECT_MODES = EFFECT_MODES;
  global.ProceduralBgEngine.QUALITY_SCALES = QUALITY_SCALES;
  global.ProceduralBgEngine.createDefaultTargetConfig = createDefaultTargetConfig;
  global.ProceduralBgEngine.normalizeTargetConfig = normalizeTargetConfig;
})(window);
