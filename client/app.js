// Plenrip Audio - Application UI, Views, Routing, Modals & Shortcuts
// Zero-framework vanilla JS controller. No build step: just serve this folder over HTTP.

(function () {
  const {
    STORAGE_KEYS,
    DEFAULT_CONFIG,
    LYRICS_PROVIDERS_META,
    DEFAULT_LYRICS_PRIORITY,
    PLACEHOLDER_IMAGE_HASH,
    SubsonicClient,
    SubsonicApiError,
    SubsonicRequestTimeoutError,
    normalizeServerUrlInput,
    isValidHttpUrl,
    isMixedContentRisk,
    formatServerHost,
    ensureServerFeatures,
    resetServerFeatures,
    isFeatureSupported,
    TitleTranslationStore,
    LyricsManager,
    HistoryStore,
    GaplessAudioEngine,
    findActiveLineIndex,
    findActiveLeadIndex,
    findBgParentIndex,
    findInstrumentalGaps,
    hasJapaneseScript,
    processJapaneseLyrics,
    generateAuraPlaceholder,
    fetchDeezerArtistImageJsonp,
    generatePlaylistCollage,
    balancedShuffle,
  } = window.PlenripEngine;

  // Core instances
  const client = new SubsonicClient();
  const lyricsManager = new LyricsManager();
  const historyStore = new HistoryStore();
  const titles = new TitleTranslationStore();
  let audioEngine = null;

  // ============================================================================
  // State & Appearance / Discovery Config
  // ============================================================================
  const PALETTE_VARIABLES = {
    'vela-blue': {
      '--background': '#0C0D10',
      '--sidebar': '#141414',
      '--foreground': '#EDEDED',
      '--card': '#1D1D1D',
      '--card-hover': '#262626',
      '--primary': '#7085FF',
      '--primary-foreground': '#0C0D10',
      '--primary-light': '#96A6FF',
      '--primary-hover': '#5C73F2',
      '--secondary': '#262626',
      '--muted': '#222328',
      '--muted-foreground': '#8C8E96',
      '--text-muted': '#C2C4CC',
      '--text-body': '#DCDDE3',
      '--border': '#262626',
      '--border-emphasis': '#35373E',
      '--border-strong': '#4C4F59',
      '--destructive': '#f0605a',
    },
    'plenrip-classic': {
      '--background': '#101010',
      '--sidebar': '#131313',
      '--foreground': '#ebebeb',
      '--card': '#161616',
      '--card-hover': '#1e1e1e',
      '--primary': '#8ab8a0',
      '--primary-foreground': '#101010',
      '--primary-light': '#a3d4b8',
      '--primary-hover': '#7aa892',
      '--secondary': '#1e1e1e',
      '--muted': '#1e1e1e',
      '--muted-foreground': '#939393',
      '--text-muted': '#c8c8c2',
      '--text-body': '#dcdcd6',
      '--border': '#2a2a2a',
      '--border-emphasis': '#3a3a3a',
      '--border-strong': '#525252',
      '--destructive': '#f0605a',
    },
    'crimson-rose': {
      '--background': '#0D0B0C',
      '--sidebar': '#131012',
      '--foreground': '#F2ECEE',
      '--card': '#1A1517',
      '--card-hover': '#251E21',
      '--primary': '#F43F5E',
      '--primary-foreground': '#0D0B0C',
      '--primary-light': '#FB7185',
      '--primary-hover': '#E11D48',
      '--secondary': '#251E21',
      '--muted': '#211A1D',
      '--muted-foreground': '#9A8C91',
      '--text-muted': '#CEC2C6',
      '--text-body': '#E4DCE0',
      '--border': '#2B2226',
      '--border-emphasis': '#3D3035',
      '--border-strong': '#57444C',
      '--destructive': '#f0605a',
    },
    'amber-gold': {
      '--background': '#0F0E0C',
      '--sidebar': '#151310',
      '--foreground': '#F2EFE9',
      '--card': '#1C1915',
      '--card-hover': '#27231D',
      '--primary': '#F59E0B',
      '--primary-foreground': '#0F0E0C',
      '--primary-light': '#FBBF24',
      '--primary-hover': '#D97706',
      '--secondary': '#27231D',
      '--muted': '#221E19',
      '--muted-foreground': '#9B9386',
      '--text-muted': '#CFC8BC',
      '--text-body': '#E5DFD5',
      '--border': '#2C2720',
      '--border-emphasis': '#3E372D',
      '--border-strong': '#594F41',
      '--destructive': '#f0605a',
    },
    'emerald-mint': {
      '--background': '#0B0F0E',
      '--sidebar': '#101614',
      '--foreground': '#EAF2EF',
      '--card': '#161E1C',
      '--card-hover': '#1F2A27',
      '--primary': '#10B981',
      '--primary-foreground': '#0B0F0E',
      '--primary-light': '#34D399',
      '--primary-hover': '#059669',
      '--secondary': '#1F2A27',
      '--muted': '#1B2522',
      '--muted-foreground': '#859992',
      '--text-muted': '#BDD0C9',
      '--text-body': '#D8E6E1',
      '--border-base': '#22302C',
      '--border-emphasis': '#31443F',
      '--border-strong': '#5E7871',
      '--destructive': '#f0605a',
    },
    'paper-stone': {
      '--background': '#121110',
      '--sidebar': '#171512',
      '--foreground': '#EDE9E2',
      '--card': '#1D1B18',
      '--card-hover': '#26221D',
      '--primary': '#EDE9E2',
      '--primary-foreground': '#121110',
      '--primary-light': '#F5F1EA',
      '--primary-hover': '#D8D2C6',
      '--secondary': '#26221D',
      '--muted': '#221D1A',
      '--muted-foreground': '#9E9689',
      '--text-muted': '#C9BFB7',
      '--text-body': '#E6DED7',
      '--border-base': '#292520',
      '--border-emphasis': '#3A342C',
      '--border-strong': '#6E675C',
      '--destructive': '#f0605a',
    },
    'slate-dusk': {
      '--background': '#0B0D10',
      '--sidebar': '#10131A',
      '--foreground': '#E8ECF1',
      '--card': '#141821',
      '--card-hover': '#1B212C',
      '--primary': '#8FB0C9',
      '--primary-foreground': '#0B0D10',
      '--primary-light': '#B4CBE0',
      '--primary-hover': '#6E97B8',
      '--secondary': '#1B212C',
      '--muted': '#171D27',
      '--muted-foreground': '#8F9CAB',
      '--text-muted': '#B9C4D0',
      '--text-body': '#DDE4EB',
      '--border-base': '#232A36',
      '--border-emphasis': '#313B4B',
      '--border-strong': '#5C6B80',
      '--destructive': '#f0605a',
    },
    sage: {
      '--background': '#0E120E',
      '--sidebar': '#12170F',
      '--foreground': '#E9EFE7',
      '--card': '#1A211A',
      '--card-hover': '#222B22',
      '--primary': '#93BFA5',
      '--primary-foreground': '#0E120E',
      '--primary-light': '#B5D4B5',
      '--primary-hover': '#7AA886',
      '--secondary': '#222B22',
      '--muted': '#1B231B',
      '--muted-foreground': '#95A694',
      '--text-muted': '#BCCBBB',
      '--text-body': '#DDE7DA',
      '--border-base': '#263026',
      '--border-emphasis': '#35433A',
      '--border-strong': '#6B7D6B',
      '--destructive': '#f0605a',
    },
    'dusty-rose': {
      '--background': '#131010',
      '--sidebar': '#181214',
      '--foreground': '#F2E6EA',
      '--card': '#201919',
      '--card-hover': '#2A2124',
      '--primary': '#C99AAB',
      '--primary-foreground': '#131010',
      '--primary-light': '#DDBBC7',
      '--primary-hover': '#B1849A',
      '--secondary': '#2A2124',
      '--muted': '#231C1E',
      '--muted-foreground': '#A6959A',
      '--text-muted': '#CDB7BE',
      '--text-body': '#E9DDE1',
      '--border-base': '#2D2427',
      '--border-emphasis': '#3D3136',
      '--border-strong': '#7D6A71',
      '--destructive': '#f0605a',
    },
    lavender: {
      '--background': '#0F0D13',
      '--sidebar': '#141118',
      '--foreground': '#ECE7F4',
      '--card': '#1B1723',
      '--card-hover': '#241E30',
      '--primary': '#AC8FD8',
      '--primary-foreground': '#0F0D13',
      '--primary-light': '#C4AEE6',
      '--primary-hover': '#9678C6',
      '--secondary': '#241E30',
      '--muted': '#1D1826',
      '--muted-foreground': '#9D93B0',
      '--text-muted': '#C2B8D4',
      '--text-body': '#E3DCF0',
      '--border-base': '#282133',
      '--border-emphasis': '#372E47',
      '--border-strong': '#6E6484',
      '--destructive': '#f0605a',
    },
  };

  const CUSTOM_COLOR_KEYS = ['primary', 'background', 'sidebar', 'card', 'border', 'foreground'];
  const CUSTOM_INLINE_VAR_KEYS = [
    '--background', '--sidebar', '--foreground', '--text-body', '--card', '--card-hover',
    '--surface-player', '--popover', '--secondary', '--muted', '--primary', '--primary-light',
    '--primary-hover', '--accent', '--ring', '--border', '--border-base', '--input',
  ];

  function isValidHexColor(hex) {
    return /^#[0-9a-fA-F]{6}$/.test(String(hex || '').trim());
  }

  function mixHexColors(hexA, hexB, weightB = 0.2) {
    const clean = (h) => (isValidHexColor(h) ? h.trim().slice(1) : '000000');
    const a = clean(hexA);
    const b = clean(hexB);
    const w = Math.max(0, Math.min(1, weightB));
    const ch = (offset) => {
      const va = parseInt(a.slice(offset, offset + 2), 16);
      const vb = parseInt(b.slice(offset, offset + 2), 16);
      return Math.round(va * (1 - w) + vb * w).toString(16).padStart(2, '0');
    };
    return `#${ch(0)}${ch(2)}${ch(4)}`.toUpperCase();
  }

  function getPresetBaseColors(palKey = 'vela-blue') {
    const v = PALETTE_VARIABLES[palKey] || PALETTE_VARIABLES['vela-blue'];
    return {
      primary: v['--primary'] || '#7085FF',
      background: v['--background'] || '#0C0D10',
      sidebar: v['--sidebar'] || '#141414',
      card: v['--card'] || '#1D1D1D',
      border: v['--border-base'] || v['--border'] || '#262626',
      foreground: v['--foreground'] || '#EDEDED',
    };
  }

  function readSavedCustomColors() {
    const fallback = getPresetBaseColors('vela-blue');
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.CUSTOM_COLORS) || 'null');
      if (raw && typeof raw === 'object') {
        const out = { ...fallback };
        CUSTOM_COLOR_KEYS.forEach((k) => {
          if (isValidHexColor(raw[k])) out[k] = raw[k].toUpperCase();
        });
        return out;
      }
    } catch {
      // Ignore
    }
    return fallback;
  }

  function deriveCustomColors(cc) {
    const base = { ...getPresetBaseColors('vela-blue'), ...(cc || {}) };
    return {
      '--background': base.background,
      '--sidebar': base.sidebar,
      '--foreground': base.foreground,
      '--text-body': base.foreground,
      '--card': base.card,
      '--popover': base.card,
      '--surface-player': base.card,
      '--card-hover': mixHexColors(base.card, '#FFFFFF', 0.08),
      '--secondary': mixHexColors(base.card, '#FFFFFF', 0.1),
      '--muted': mixHexColors(base.background, '#FFFFFF', 0.06),
      '--primary': base.primary,
      '--accent': base.primary,
      '--ring': base.primary,
      '--primary-light': mixHexColors(base.primary, '#FFFFFF', 0.28),
      '--primary-hover': mixHexColors(base.primary, '#000000', 0.14),
      '--border-base': base.border,
      '--input': base.border,
    };
  }

  const RADIUS_PRESETS = {
    sharp: { outer: '0px', inner: '0px' },
    subtle: { outer: '6px', inner: '4px' },
    vela: { outer: '12px', inner: '8px' },
    pill: { outer: '18px', inner: '12px' },
  };

  function readRecentSearches() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECENT_SEARCHES) || '[]');
      return Array.isArray(raw) ? raw.filter((s) => typeof s === 'string' && s.trim()).slice(0, 12) : [];
    } catch {
      return [];
    }
  }

  const state = {
    route: 'home',
    previousRoute: 'home',
    sidebarCollapsed: localStorage.getItem(STORAGE_KEYS.SIDEBAR_COLLAPSED) === 'true',
    queueOpen: false,
    lyricsDrawerOpen: false,
    signatureOpen: false,
    sigFocusMode: 'split', // 'split' | 'lyrics-only' | 'cover-only'
    lyricsSourceModalOpen: false,
    shortcutsModalOpen: false,
    settingsOpen: false,
    settingsPip: false,
    settingsPipPos: null,
    npTab: 'queue', // 'queue' | 'lyrics' | 'none'
    npLastActiveTab: 'queue',
    npMobileOverlay: null, // null | 'queue' | 'lyrics'
    npRailWidth: Math.max(280, Math.min(720, parseInt(localStorage.getItem(STORAGE_KEYS.NP_PANEL_WIDTH) || '360', 10) || 360)),

    // Appearance & Discovery Settings
    appearance: {
      palette: localStorage.getItem(STORAGE_KEYS.THEME_PALETTE) || 'vela-blue',
      radius: localStorage.getItem(STORAGE_KEYS.THEME_RADIUS) || 'vela',
      borderStrength: localStorage.getItem(STORAGE_KEYS.BORDER_STRENGTH) || 'default',
      bordersOff: localStorage.getItem(STORAGE_KEYS.BORDERS_OFF) === 'true',
      denseRows: localStorage.getItem(STORAGE_KEYS.DENSE_VARIANT) === 'true',
      pauseAnimations: localStorage.getItem(STORAGE_KEYS.PAUSE_ANIMATIONS) === 'true',
      ambientMesh: localStorage.getItem(STORAGE_KEYS.AMBIENT_MESH) !== 'false',
      ambientDrift: localStorage.getItem(STORAGE_KEYS.AMBIENT_DRIFT) !== 'false',
      ambientStyle: localStorage.getItem(STORAGE_KEYS.AMBIENT_STYLE) === 'apple' ? 'apple' : 'vela',
      animatedCover: localStorage.getItem('century.settings.animatedCover') === 'true',
      effectsGlow: localStorage.getItem(STORAGE_KEYS.EFFECTS_GLOW) !== 'false',
      effectsBlur: localStorage.getItem(STORAGE_KEYS.EFFECTS_BLUR) !== 'false',
      coverHover: localStorage.getItem(STORAGE_KEYS.COVER_HOVER) !== 'false',
      karaokeSweep: localStorage.getItem(STORAGE_KEYS.KARAOKE_SWEEP) !== 'false',
      homeHeroBanner: localStorage.getItem(STORAGE_KEYS.HOME_HERO_BANNER) !== 'false',
      customColors: readSavedCustomColors(),
    },
    discoverySettings: {
      adventurousness: localStorage.getItem(STORAGE_KEYS.ADVENTUROUSNESS) || 'balanced',
      silenceDays: Math.max(14, Math.min(180, parseInt(localStorage.getItem(STORAGE_KEYS.SILENCE_DAYS) || '45', 10) || 45)),
      starredCooldownDays: Math.max(0, Math.min(30, parseInt(localStorage.getItem(STORAGE_KEYS.STARRED_COOLDOWN_DAYS) || '7', 10) || 7)),
      quickPickExclusionHours: Math.max(0, Math.min(24, parseInt(localStorage.getItem(STORAGE_KEYS.QUICKPICK_EXCLUSION_HOURS) || '6', 10) || 6)),
      maxPerArtist: Math.max(1, Math.min(5, parseInt(localStorage.getItem(STORAGE_KEYS.MAX_PER_ARTIST_SHELF) || '2', 10) || 2)),
    },
    discordRpc: {
      enabled: false,
      bridgeUrl: 'http://127.0.0.1:6463',
      resolvedBridgeUrl: '',
      clientId: '',
      activityType: 'listening',
      detailsTemplate: '{title}',
      stateTemplate: 'by {artist}',
      appName: 'Plenrip Audio',
      username: '',
      showArtist: true,
      showAlbum: true,
      showAppName: true,
      showUsername: true,
      showCover: true,
      showTimestamps: true,
      pauseBehavior: 'clear',
      status: { checked: false, reachable: false, discordConnected: false, clientIdSet: false, port: 6463, lastError: '' },
    },

    // Library caches (loaded fully once, filtered/sorted/paginated on the client)
    artists: null,
    songs: null,
    songsPromise: null,
    albumsByType: {},
    mergedAlbums: null,
    searchIndex: null,
    artistInfoCache: new Map(),

    currentArtist: null,
    currentArtistAlbums: [],
    currentArtistSongsPromise: null,
    artistPopularSongs: [],
    artistPopularExpanded: false,
    currentAlbum: null,
    albumBackRoute: 'albums',
    currentPlaylist: null,
    deletePlaylistConfirm: false,
    smartPlaylists: [],
    playlistCoverTargetId: null,
    playlistCoverStagedDataUrl: null,
    playlistCoverOriginalSrc: null,
    homeRecentAlbums: [],

    playlists: [],
    playlistCollages: new Map(),
    starredSongIds: new Set(),
    starredAlbumIds: new Set(),
    starredArtistIds: new Set(),
    serverBookmarks: [],

    // Multi-select
    multiSelect: new Set(),
    multiSelectSongs: new Map(),
    multiSelectScope: null,
    favouriteSongs: [],
    starredArtists: [],
    starredAlbums: [],

    // Search
    searchQuery: '',
    searchTimer: null,
    searchResults: { artist: [], album: [], song: [], top: null },
    searchNavItems: [],
    searchSelectedIndex: -1,
    recentSearches: readRecentSearches(),

    // Lyrics for active track
    lyrics: {
      trackId: null,
      loading: false,
      result: null,
      romaji: null,
      en: null,
      preparing: false,
      activeIdx: -1,
    },
    providerProbes: {},

    // Ambient OKLCH mesh dual-buffer toggle
    npMeshUseB: false,
    sigMeshUseB: false,

    // Context menu + add-to-playlist
    ctxSong: null,
    ctxQueueIndex: null,
    addPlaylistSongs: [],

    scrubbing: false,
    lastNonZeroVolume: 0.85,
    connected: true,
  };

  // ============================================================================
  // Helpers & Appearance Engine
  // ============================================================================
  const $ = (id) => document.getElementById(id);

  // ============================================================================
  // Custom Background Engine (Continuous Viewport + Glass Sidebars + Filters + Motion)
  // ============================================================================
  const CUSTOM_BG_DB_NAME = 'plenrip-custom-bg-db';
  const CUSTOM_BG_STORE = 'images';
  const customBgLocalImages = { main: '', sidebar: '', side: '' };
  let customBgEditTarget = 'main'; // 'main' | 'sidebar' | 'side'

  function createDefaultBgTargetConfig() {
    return {
      mode: 'default', // 'default' | 'image' | 'gradient' | 'image-gradient'
      imageUrl: '',
      hasLocalImage: false,
      gradType: 'linear', // 'linear' | 'radial'
      gradAngle: 160,
      gradColor1: '#1e1b4b',
      gradColor2: '#09090b',
      gradColor3: '#312e81',
      gradUse3: false,
      gradOpacity: 65,
      blur: 0,
      gradBlurEnabled: false,
      gradBlurDir: 'to bottom',
      gradBlurIntensity: 20,
      dimmer: 40,
      scrimTint: 'dark', // 'dark' | 'theme'
      subtleBorder: true,
      // Visual & Color Filters
      brightness: 100, // 40..150 (%)
      contrast: 100, // 60..150 (%)
      saturation: 100, // 0..200 (%)
      hueRotate: 0, // 0..360 (deg)
      vignette: 0, // 0..90 (%)
      grain: 0, // 0..40 (%)
      // Ambient Motion & Effects
      kenBurns: false,
      kenBurnsSpeed: 50, // 10..100
      mouseParallax: false,
      mouseParallaxStrength: 35, // 5..100
      audioPulse: false,
      audioPulseStrength: 45, // 10..100
      aurora: false,
      auroraSpeed: 50, // 10..100
    };
  }

  function sanitizeBgTargetConfig(raw, { hasMatchMain = false, defaultMatchMain = false } = {}) {
    const def = createDefaultBgTargetConfig();
    const obj = raw && typeof raw === 'object' ? raw : {};
    const validModes = ['default', 'image', 'gradient', 'image-gradient'];
    const validDirs = ['to bottom', 'to top', 'to right', 'to left'];
    const clampNum = (v, min, max, fallback) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
    };
    const safeColor = (c, fb) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c.trim()) ? c.trim() : fb);
    const out = {
      mode: validModes.includes(obj.mode) ? obj.mode : def.mode,
      imageUrl: typeof obj.imageUrl === 'string' ? obj.imageUrl.trim() : '',
      hasLocalImage: Boolean(obj.hasLocalImage),
      gradType: obj.gradType === 'radial' ? 'radial' : 'linear',
      gradAngle: clampNum(obj.gradAngle, 0, 360, def.gradAngle),
      gradColor1: safeColor(obj.gradColor1, def.gradColor1),
      gradColor2: safeColor(obj.gradColor2, def.gradColor2),
      gradColor3: safeColor(obj.gradColor3, def.gradColor3),
      gradUse3: Boolean(obj.gradUse3),
      gradOpacity: clampNum(obj.gradOpacity, 0, 100, def.gradOpacity),
      blur: clampNum(obj.blur, 0, 40, def.blur),
      gradBlurEnabled: Boolean(obj.gradBlurEnabled),
      gradBlurDir: validDirs.includes(obj.gradBlurDir) ? obj.gradBlurDir : def.gradBlurDir,
      gradBlurIntensity: clampNum(obj.gradBlurIntensity, 0, 40, def.gradBlurIntensity),
      dimmer: clampNum(obj.dimmer, 0, 85, def.dimmer),
      scrimTint: obj.scrimTint === 'theme' ? 'theme' : 'dark',
      subtleBorder: typeof obj.subtleBorder === 'boolean' ? obj.subtleBorder : true,
      brightness: clampNum(obj.brightness, 40, 150, def.brightness),
      contrast: clampNum(obj.contrast, 60, 150, def.contrast),
      saturation: clampNum(obj.saturation, 0, 200, def.saturation),
      hueRotate: clampNum(obj.hueRotate, 0, 360, def.hueRotate),
      vignette: clampNum(obj.vignette, 0, 90, def.vignette),
      grain: clampNum(obj.grain, 0, 40, def.grain),
      kenBurns: Boolean(obj.kenBurns),
      kenBurnsSpeed: clampNum(obj.kenBurnsSpeed, 10, 100, def.kenBurnsSpeed),
      mouseParallax: Boolean(obj.mouseParallax),
      mouseParallaxStrength: clampNum(obj.mouseParallaxStrength, 5, 100, def.mouseParallaxStrength),
      audioPulse: Boolean(obj.audioPulse),
      audioPulseStrength: clampNum(obj.audioPulseStrength, 10, 100, def.audioPulseStrength),
      aurora: Boolean(obj.aurora),
      auroraSpeed: clampNum(obj.auroraSpeed, 10, 100, def.auroraSpeed),
    };
    if (hasMatchMain) {
      out.matchMain = typeof obj.matchMain === 'boolean' ? obj.matchMain : defaultMatchMain;
      if (obj.blur === undefined && out.matchMain) out.blur = 14;
    }
    return out;
  }

  function readSavedCustomBgConfig() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.CUSTOM_BG_CONFIG) || 'null');
      if (raw && typeof raw === 'object') {
        return {
          main: sanitizeBgTargetConfig(raw.main),
          sidebar: sanitizeBgTargetConfig(raw.sidebar, { hasMatchMain: true, defaultMatchMain: false }),
          side: sanitizeBgTargetConfig(raw.side, { hasMatchMain: true, defaultMatchMain: true }),
        };
      }
    } catch {
      // Ignore
    }
    return {
      main: createDefaultBgTargetConfig(),
      sidebar: { ...createDefaultBgTargetConfig(), blur: 14, matchMain: false },
      side: { ...createDefaultBgTargetConfig(), blur: 14, matchMain: true },
    };
  }

  let customBgConfig = readSavedCustomBgConfig();

  function saveCustomBgConfig() {
    try {
      localStorage.setItem(STORAGE_KEYS.CUSTOM_BG_CONFIG, JSON.stringify(customBgConfig));
    } catch {
      // Ignore quota errors
    }
  }

  // ============================================================================
  // Player Bar Style Engine (Floating Pill vs. Static Full-Width + Sizing)
  // ============================================================================
  function createDefaultPlayerBarConfig() {
    return {
      mode: 'floating', // 'floating' | 'static'
      staticSpan: 'content', // 'content' | 'full'
      width: 800, // 640..1400 px (Floating Pill)
      height: 76, // 64..96 px
    };
  }

  function readSavedPlayerBarConfig() {
    const def = createDefaultPlayerBarConfig();
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.PLAYER_BAR_CONFIG) || 'null');
      if (raw && typeof raw === 'object') {
        const w = Number(raw.width);
        const h = Number(raw.height);
        return {
          mode: raw.mode === 'static' ? 'static' : 'floating',
          staticSpan: raw.staticSpan === 'full' ? 'full' : 'content',
          width: Number.isFinite(w) ? Math.max(640, Math.min(1400, Math.round(w))) : def.width,
          height: Number.isFinite(h) ? Math.max(64, Math.min(96, Math.round(h))) : def.height,
        };
      }
    } catch {
      // Ignore
    }
    return def;
  }

  let playerBarConfig = readSavedPlayerBarConfig();

  function savePlayerBarConfig() {
    try {
      localStorage.setItem(STORAGE_KEYS.PLAYER_BAR_CONFIG, JSON.stringify(playerBarConfig));
    } catch {
      // Ignore
    }
  }

  function applyPlayerBarConfig() {
    const root = document.documentElement;
    if (!root) return;
    const mode = playerBarConfig.mode === 'static' ? 'static' : 'floating';
    const staticSpan = playerBarConfig.staticSpan === 'full' ? 'full' : 'content';
    const width = Math.max(640, Math.min(1400, Math.round(Number(playerBarConfig.width) || 800)));
    const height = Math.max(64, Math.min(96, Math.round(Number(playerBarConfig.height) || 76)));
    playerBarConfig.mode = mode;
    playerBarConfig.staticSpan = staticSpan;
    playerBarConfig.width = width;
    playerBarConfig.height = height;
    root.setAttribute('data-player-bar-mode', mode);
    root.setAttribute('data-player-bar-span', staticSpan);
    root.style.setProperty('--player-bar-width', `${width}px`);
    root.style.setProperty('--player-bar-height', `${height}px`);
  }

  function getPlayerBarHeightLabel(height) {
    if (height <= 68) return 'Compact';
    if (height >= 86) return 'Large';
    return 'Normal';
  }

  function renderPlayerBarControls() {
    if (!$('settings-player-bar-section')) return;
    $('settings-player-bar-mode-group')?.querySelectorAll('[data-player-bar-mode]').forEach((card) => {
      const active = card.getAttribute('data-player-bar-mode') === playerBarConfig.mode;
      card.setAttribute('aria-checked', active ? 'true' : 'false');
      card.classList.toggle('is-active', active);
      card.classList.toggle('border-emerald-400', active);
      card.classList.toggle('ring-1', active);
      card.classList.toggle('ring-emerald-400', active);
      card.classList.toggle('border-zinc-700', !active);
    });

    const isStatic = playerBarConfig.mode === 'static';
    show($('settings-player-bar-span-row'), isStatic);
    show($('settings-player-bar-width-row'), !isStatic);

    $('settings-player-bar-span-group')?.querySelectorAll('[data-player-bar-span]').forEach((btn) => {
      const active = btn.getAttribute('data-player-bar-span') === playerBarConfig.staticSpan;
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      btn.classList.toggle('is-active', active);
    });

    const wSlider = $('settings-player-bar-width');
    if (wSlider) {
      wSlider.value = String(playerBarConfig.width);
      updateSliderFill(wSlider);
    }
    if ($('settings-player-bar-width-val')) {
      $('settings-player-bar-width-val').textContent = `${playerBarConfig.width}px`;
    }

    const hSlider = $('settings-player-bar-height');
    if (hSlider) {
      hSlider.value = String(playerBarConfig.height);
      updateSliderFill(hSlider);
    }
    if ($('settings-player-bar-height-val')) {
      $('settings-player-bar-height-val').textContent = `${playerBarConfig.height}px · ${getPlayerBarHeightLabel(playerBarConfig.height)}`;
    }

    document.querySelectorAll('[data-player-bar-height-preset]').forEach((btn) => {
      const preset = parseInt(btn.getAttribute('data-player-bar-height-preset'), 10);
      btn.classList.toggle('is-active', Math.abs(preset - playerBarConfig.height) <= 3);
    });
  }

  // ============================================================================
  // PASS 3 — Fullscreen Studio Engine (4 Layouts, HUD Chrome, Glass, Motion)
  // ============================================================================
  function createDefaultFullscreenStudioConfig() {
    return {
      layoutSchemaVersion: 2,
      layout: '2', // '1'..'4'
      bgType: 'art', // 'art' | 'custom' | 'match-main' | 'gradient' | 'solid'
      hasCustomBgImage: false,
      l3ShowCenterCard: true,
      fsBgZoom: 110, // 40..220 %
      fsBgPosX: 50, // 0..100 %
      fsBgPosY: 50, // 0..100 %
      fsBgBeatEnabled: false,
      fsBgBeatSens: 1.0, // 0.2..3.0x
      fsBgDriftEnabled: false,
      fsBgDriftSpeed: 1.0, // 0.2..2.5x
      fsBgBlur: 0, // 0..80 px
      fsBgContrast: 100, // 60..150 %
      fsBgVignette: 0, // 0..90 %
      transparency: true,
      glassBlur: 24, // 0..50 px
      artworkStyle: 'rounded', // 'rounded' | 'sharp' | 'vinyl' | 'depth'
      artScale: 100, // 50..150 %
      moveWithBeat: false,
      beatSensitivity: 1.0, // 0.2..3.0x
      spinArtwork: false,
      spinSpeed: 1.0, // 0.1..3.0x
      circularVinylFrame: false,
      animatedArtwork: true,
      useMask: true,
      maskFeather: 55, // 15..90 %
      brightness: 85, // 20..140 %
      saturation: 110, // 0..200 %
      lyricsFontSize: 2.0, // 1.25..3.25 rem
      lyricsAlign: 'left', // 'left' | 'center'
      hudIdleSec: 4, // 2 | 4 | 8 | 0 (Never)
      l1Tab: 'queue', // 'queue' | 'lyrics'
    };
  }

  let fsCustomBgDataUrl = '';

  function readSavedFullscreenStudioConfig() {
    const def = createDefaultFullscreenStudioConfig();
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.FULLSCREEN_STUDIO) || 'null');
      if (raw && typeof raw === 'object') {
        const clamp = (v, min, max, fb, round = true) => {
          const n = Number(v);
          if (!Number.isFinite(n)) return fb;
          const c = Math.max(min, Math.min(max, n));
          return round ? Math.round(c) : Math.round(c * 100) / 100;
        };
        const validLayouts = ['1', '2', '3', '4'];
        const legacyLayoutMap = { '1': '1', '2': '3', '3': '1', '4': '2', '5': '3', '6': '4' };
        const rawLayout = String(raw.layout || '');
        const resolvedLayout = raw.layoutSchemaVersion === 2
          ? (validLayouts.includes(rawLayout) ? rawLayout : def.layout)
          : (legacyLayoutMap[rawLayout] || def.layout);
        const rawBg = raw.bgType === 'wallpaper' ? 'match-main' : raw.bgType === 'aurora' ? 'gradient' : raw.bgType;
        const validBgs = ['art', 'custom', 'match-main', 'gradient', 'solid'];
        const validArts = ['rounded', 'sharp', 'depth'];
        const validIdles = [0, 2, 4, 8];
        const idle = Number(raw.hudIdleSec);
        const spinOn = typeof raw.spinArtwork === 'boolean' ? raw.spinArtwork : def.spinArtwork;
        return {
          layoutSchemaVersion: 2,
          layout: resolvedLayout,
          bgType: validBgs.includes(rawBg) ? rawBg : def.bgType,
          hasCustomBgImage: Boolean(raw.hasCustomBgImage),
          l3ShowCenterCard: typeof raw.l3ShowCenterCard === 'boolean' ? raw.l3ShowCenterCard : def.l3ShowCenterCard,
          fsBgZoom: clamp(raw.fsBgZoom, 40, 220, def.fsBgZoom),
          fsBgPosX: clamp(raw.fsBgPosX, 0, 100, def.fsBgPosX),
          fsBgPosY: clamp(raw.fsBgPosY, 0, 100, def.fsBgPosY),
          fsBgBeatEnabled: Boolean(raw.fsBgBeatEnabled),
          fsBgBeatSens: clamp(raw.fsBgBeatSens, 0.2, 3.0, def.fsBgBeatSens, false),
          fsBgDriftEnabled: Boolean(raw.fsBgDriftEnabled),
          fsBgDriftSpeed: clamp(raw.fsBgDriftSpeed, 0.2, 2.5, def.fsBgDriftSpeed, false),
          fsBgBlur: clamp(raw.fsBgBlur, 0, 80, def.fsBgBlur),
          fsBgContrast: clamp(raw.fsBgContrast, 60, 150, def.fsBgContrast),
          fsBgVignette: clamp(raw.fsBgVignette, 0, 90, def.fsBgVignette),
          transparency: typeof raw.transparency === 'boolean' ? raw.transparency : def.transparency,
          glassBlur: clamp(raw.glassBlur, 0, 50, def.glassBlur),
          artworkStyle: validArts.includes(raw.artworkStyle) ? raw.artworkStyle : def.artworkStyle,
          artScale: clamp(raw.artScale, 50, 150, def.artScale),
          moveWithBeat: typeof raw.moveWithBeat === 'boolean' ? raw.moveWithBeat : def.moveWithBeat,
          beatSensitivity: clamp(raw.beatSensitivity, 0.2, 3.0, def.beatSensitivity, false),
          spinArtwork: spinOn,
          spinSpeed: clamp(raw.spinSpeed, 0.1, 3.0, def.spinSpeed, false),
          circularVinylFrame: typeof raw.circularVinylFrame === 'boolean' ? raw.circularVinylFrame : (spinOn ? true : def.circularVinylFrame),
          animatedArtwork: typeof raw.animatedArtwork === 'boolean' ? raw.animatedArtwork : def.animatedArtwork,
          useMask: typeof raw.useMask === 'boolean' ? raw.useMask : def.useMask,
          maskFeather: clamp(raw.maskFeather, 15, 90, def.maskFeather),
          brightness: clamp(raw.brightness, 20, 140, def.brightness),
          saturation: clamp(raw.saturation, 0, 200, def.saturation),
          lyricsFontSize: clamp(raw.lyricsFontSize, 1.25, 3.25, def.lyricsFontSize, false),
          lyricsAlign: raw.lyricsAlign === 'center' ? 'center' : 'left',
          hudIdleSec: validIdles.includes(idle) ? idle : def.hudIdleSec,
          l1Tab: raw.l1Tab === 'lyrics' ? 'lyrics' : 'queue',
        };
      }
    } catch {
      // Ignore
    }
    return def;
  }

  let fullscreenStudioConfig = readSavedFullscreenStudioConfig();
  const fsMotionRuntime = { raf: 0, smoothed: 0 };

  function saveFullscreenStudioConfig() {
    try {
      localStorage.setItem(STORAGE_KEYS.FULLSCREEN_STUDIO, JSON.stringify(fullscreenStudioConfig));
    } catch {
      // Ignore
    }
  }
function resetFullscreenBgBeatVars(modal) {
  const bgLayer = modal?.querySelector('.fs-bg-layer');
  if (!bgLayer) return;
  bgLayer.style.setProperty('--fs-bg-beat-scale', '1');
  bgLayer.style.setProperty('--fs-bg-beat-bright', '0%');
}

function runFullscreenMotionFrame() {
  fsMotionRuntime.raf = 0;
  const modal = $('signature-modal');
  const cfg = fullscreenStudioConfig;
  const active = Boolean(
    modal && state.signatureOpen
    && (cfg.moveWithBeat || cfg.fsBgBeatEnabled)
    && audioEngine?.isPlaying && !isCustomBgMotionBlocked()
  );
  const artWraps = modal ? modal.querySelectorAll('.sig-artwork-wrap') : [];
  const bgLayer = modal ? modal.querySelector('.fs-bg-layer') : null;

  if (!active) {
    fsMotionRuntime.smoothed = 0;
    artWraps.forEach((el) => el.style.setProperty('--fs-beat-scale', '1'));
    resetFullscreenBgBeatVars(modal);
    return;
  }

  const raw = typeof audioEngine.getBassEnergy === 'function' ? audioEngine.getBassEnergy(0, 14) : 0;
  const alpha = raw > fsMotionRuntime.smoothed ? 0.38 : 0.15;
  fsMotionRuntime.smoothed += (raw - fsMotionRuntime.smoothed) * alpha;
  const lvl = Math.max(0, Math.min(1, fsMotionRuntime.smoothed));

  if (cfg.moveWithBeat) {
    const sens = Math.max(0.2, Math.min(3.0, Number(cfg.beatSensitivity) || 1.0));
    const kick = Math.min(0.32, lvl * 0.14 * sens);
    const val = (1 + kick).toFixed(4);
    artWraps.forEach((el) => el.style.setProperty('--fs-beat-scale', val));
  } else {
    artWraps.forEach((el) => el.style.setProperty('--fs-beat-scale', '1'));
  }

  if (cfg.fsBgBeatEnabled && bgLayer) {
    const bgSens = Math.max(0.2, Math.min(3.0, Number(cfg.fsBgBeatSens) || 1.0));
    const bgKick = Math.min(0.18, lvl * 0.075 * bgSens);
    bgLayer.style.setProperty('--fs-bg-beat-scale', (1 + bgKick).toFixed(4));
    bgLayer.style.setProperty('--fs-bg-beat-bright', `${(Math.min(20, lvl * 10 * bgSens)).toFixed(2)}%`);
  } else {
    resetFullscreenBgBeatVars(modal);
  }

  fsMotionRuntime.raf = requestAnimationFrame(runFullscreenMotionFrame);
}

function syncFullscreenMotionLoop() {
  const modal = $('signature-modal');
  const cfg = fullscreenStudioConfig;
  const want = Boolean(
    state.signatureOpen
    && (cfg.moveWithBeat || cfg.fsBgBeatEnabled)
    && audioEngine?.isPlaying && !isCustomBgMotionBlocked()
  );
  if (!cfg.fsBgBeatEnabled) resetFullscreenBgBeatVars(modal);
  if (want && !fsMotionRuntime.raf) {
    fsMotionRuntime.raf = requestAnimationFrame(runFullscreenMotionFrame);
  } else if (!want) {
    if (fsMotionRuntime.raf) {
      cancelAnimationFrame(fsMotionRuntime.raf);
      fsMotionRuntime.raf = 0;
    }
    fsMotionRuntime.smoothed = 0;
    if (modal) {
      modal.querySelectorAll('.sig-artwork-wrap').forEach((el) => el.style.setProperty('--fs-beat-scale', '1'));
      resetFullscreenBgBeatVars(modal);
    }
  }
}

  // Auto-HD Fullscreen Cover Art Cache & iTunes 1400x1400 Fallback
  const HD_ART_CACHE_KEY = 'plenrip_hd_art_cache';
  let hdArtCacheMem = null;
  let fsArtReqToken = 0;

  function readHdArtCache() {
    if (hdArtCacheMem) return hdArtCacheMem;
    try {
      const parsed = JSON.parse(localStorage.getItem(HD_ART_CACHE_KEY) || '{}');
      hdArtCacheMem = parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      hdArtCacheMem = {};
    }
    return hdArtCacheMem;
  }

  function writeHdArtCache(key, url) {
    if (!key) return;
    const cache = readHdArtCache();
    const keys = Object.keys(cache);
    if (keys.length > 320) {
      delete cache[keys[0]];
    }
    cache[key] = url || '';
    try {
      localStorage.setItem(HD_ART_CACHE_KEY, JSON.stringify(cache));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getHdArtCacheKey(song) {
    if (!song) return '';
    const artist = String(song.artist || '').trim().toLowerCase();
    const title = String(song.title || '').trim().toLowerCase();
    const album = String(song.album || '').trim().toLowerCase();
    return `${artist}::${album || title || song.id || ''}`;
  }

  async function fetchItunesHdArtwork(song) {
    if (!song) return '';
    const key = getHdArtCacheKey(song);
    const cache = readHdArtCache();
    if (Object.prototype.hasOwnProperty.call(cache, key)) {
      return cache[key] || '';
    }

    const queries = [];
    const artist = String(song.artist || '').trim();
    const title = String(song.title || '').trim();
    const album = String(song.album || '').trim();
    if (artist && title) queries.push(`${artist} ${title}`);
    if (artist && album && album.toLowerCase() !== title.toLowerCase()) queries.push(`${artist} ${album}`);
    if (!queries.length && (title || album)) queries.push(title || album);

    for (const term of queries) {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1`;
      let data = null;
      try {
        const res = await fetch(url);
        if (res.ok) data = await res.json();
      } catch {
        data = null;
      }
      if (!data && typeof window.CenturyEngine?.jsonp === 'function') {
        try {
          data = await window.CenturyEngine.jsonp(url, 'callback', 5000);
        } catch {
          data = null;
        }
      }
      const art100 = data?.results?.[0]?.artworkUrl100;
      if (art100 && typeof art100 === 'string') {
        const hdUrl = art100.replace(/\d+x\d+bb\./i, '1400x1400bb.');
        writeHdArtCache(key, hdUrl);
        return hdUrl;
      }
    }

    writeHdArtCache(key, '');
    return '';
  }

  function setFullscreenLowResFlag(isLowRes) {
    const modal = $('signature-modal');
    const targets = [$('sig-fs-split-art-img'), $('sig-fs-full-art-img'), $('sig-cover-img'), $('sig-cf-cur-img'), $('sig-l3-cover-img')];
    if (modal) {
      if (isLowRes) modal.setAttribute('data-lowres', 'true');
      else modal.removeAttribute('data-lowres');
    }
    targets.forEach((el) => {
      if (!el) return;
      if (isLowRes) el.setAttribute('data-lowres', 'true');
      else el.removeAttribute('data-lowres');
    });
  }

  function applyFullscreenVisualUrls({ fullUrl, trackUrl, isLowRes = false }) {
    const fullEl = $('sig-fs-full-art');
    const fullImg = $('sig-fs-full-art-img');
    const fullAmb = $('sig-fs-full-art-ambient');
    const splitEl = $('sig-fs-split-art');
    const splitImg = $('sig-fs-split-art-img');
    const coverImg = $('sig-cover-img');
    const coverFb = $('sig-cover-fallback');
    const cfCurImg = $('sig-cf-cur-img');
    const cfCurFb = $('sig-cf-cur-fb');
    const l3CoverImg = $('sig-l3-cover-img');
    const l3CoverFb = $('sig-l3-cover-fb');
    const backdrop = $('sig-backdrop-art');

    if (fullAmb) {
      if (fullUrl) {
        fullAmb.src = fullUrl;
        fullAmb.classList.remove('hidden');
      } else {
        fullAmb.removeAttribute('src');
        fullAmb.classList.add('hidden');
      }
    }
    if (fullImg) {
      if (fullUrl) {
        fullImg.src = fullUrl;
        fullImg.classList.remove('hidden');
      } else {
        fullImg.removeAttribute('src');
        fullImg.classList.add('hidden');
      }
    }
    if (fullEl) fullEl.style.backgroundImage = 'none';

    if (splitImg) {
      if (trackUrl) {
        splitImg.src = trackUrl;
        splitImg.classList.remove('hidden');
      } else {
        splitImg.removeAttribute('src');
        splitImg.classList.add('hidden');
      }
    }
    if (splitEl) splitEl.style.backgroundImage = trackUrl ? `url("${trackUrl.replace(/"/g, '\\"')}")` : 'none';

    if (trackUrl && coverImg && coverImg.src !== trackUrl) {
      coverImg.src = trackUrl;
      coverImg.classList.remove('hidden');
      if (coverFb) coverFb.classList.add('hidden');
    }
    if (trackUrl && cfCurImg && cfCurImg.src !== trackUrl) {
      cfCurImg.src = trackUrl;
      cfCurImg.classList.remove('hidden');
      if (cfCurFb) cfCurFb.classList.add('hidden');
    }
    if (trackUrl && l3CoverImg && l3CoverImg.src !== trackUrl) {
      l3CoverImg.src = trackUrl;
      l3CoverImg.classList.remove('hidden');
      if (l3CoverFb) l3CoverFb.classList.add('hidden');
    }
    if (backdrop && trackUrl) {
      backdrop.style.backgroundImage = `url("${trackUrl.replace(/"/g, '\\"')}")`;
      backdrop.style.backgroundSize = 'cover';
      backdrop.style.backgroundPosition = 'center';
    }
    setFullscreenLowResFlag(Boolean(isLowRes));
    if (typeof syncProceduralBackgrounds === 'function') syncProceduralBackgrounds();
  }

  function updateFullscreenBackdropLayers(song = audioEngine?.currentSong) {
    const token = ++fsArtReqToken;
    const bgType = fullscreenStudioConfig.bgType;
    let wallpaperUrl = '';
    if (bgType === 'custom') {
      wallpaperUrl = fsCustomBgDataUrl || '';
    } else if (bgType === 'match-main') {
      wallpaperUrl = resolveEffectiveBgImage(customBgConfig.main, customBgLocalImages.main);
    }

    if (!song) {
      applyFullscreenVisualUrls({ fullUrl: wallpaperUrl, trackUrl: wallpaperUrl, isLowRes: false });
      return;
    }

    const coverId = song.coverArt || song.albumId;
    const subsonicHdUrl = coverId ? client.getCoverArtUrl(coverId, 1200) : '';
    const cache = readHdArtCache();
    const cacheKey = getHdArtCacheKey(song);
    const cachedItunesUrl = cache[cacheKey] || '';

    // If an iTunes 1400x1400 HD upgrade is already cached for this track, use it immediately
    if (cachedItunesUrl) {
      applyFullscreenVisualUrls({
        fullUrl: wallpaperUrl || cachedItunesUrl,
        trackUrl: cachedItunesUrl,
        isLowRes: false,
      });
      return;
    }

    // Apply Subsonic 1200px artwork right away for instant paint, then inspect naturalWidth
    applyFullscreenVisualUrls({
      fullUrl: wallpaperUrl || subsonicHdUrl,
      trackUrl: subsonicHdUrl,
      isLowRes: false,
    });

    const triggerItunesUpgrade = async (fallbackIsLowRes) => {
      const hdUrl = await fetchItunesHdArtwork(song);
      if (token !== fsArtReqToken) return;
      if (hdUrl) {
        applyFullscreenVisualUrls({
          fullUrl: wallpaperUrl || hdUrl,
          trackUrl: hdUrl,
          isLowRes: false,
        });
      } else {
        setFullscreenLowResFlag(Boolean(fallbackIsLowRes));
      }
    };

    if (!subsonicHdUrl) {
      void triggerItunesUpgrade(false);
      return;
    }

    const probe = new Image();
    probe.onload = () => {
      if (token !== fsArtReqToken) return;
      if (probe.naturalWidth > 0 && probe.naturalWidth < 600) {
        void triggerItunesUpgrade(true);
      } else {
        setFullscreenLowResFlag(false);
      }
    };
    probe.onerror = () => {
      if (token !== fsArtReqToken) return;
      void triggerItunesUpgrade(false);
    };
    probe.src = subsonicHdUrl;
  }

  function renderFullscreenQueue() {
    const list = $('sig-queue-list');
    const countEl = $('sig-queue-count');
    if (!list || !audioEngine) return;
    const q = audioEngine.queue || [];
    const curIdx = audioEngine.currentIndex;
    if (countEl) countEl.textContent = `${q.length} ${q.length === 1 ? 'track' : 'tracks'}`;
    list.innerHTML = '';
    if (!q.length) {
      list.innerHTML = '<div class="py-12 text-center text-xs font-mono text-zinc-400">Queue is empty</div>';
      return;
    }
    // Show current track + up to 35 upcoming tracks cleanly
    const startIdx = Math.max(0, curIdx >= 0 ? curIdx : 0);
    const slice = q.slice(startIdx, startIdx + 36);
    slice.forEach((song, offset) => {
      const absIdx = startIdx + offset;
      const isCur = absIdx === curIdx;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `sig-queue-item${isCur ? ' is-current' : ''}`;
      const coverUrl = (song.coverArt || song.albumId) ? client.getCoverArtUrl(song.coverArt || song.albumId, 96) : '';
      row.innerHTML = `
        <span class="w-5 text-center font-mono text-[11px] shrink-0 ${isCur ? 'text-primary font-semibold' : 'text-zinc-400'}">${isCur ? '▶' : offset}</span>
        <div class="w-10 h-10 shrink-0 rounded-lg overflow-hidden bg-zinc-900 border border-white/10 flex items-center justify-center">
          ${coverUrl ? `<img src="${escapeHtml(coverUrl)}" alt="" class="w-full h-full object-cover" loading="lazy" />` : '<i data-lucide="disc-3" class="w-4 h-4 text-zinc-500"></i>'}
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-xs sm:text-[13px] font-medium truncate ${isCur ? 'text-white' : 'text-zinc-100'}">${escapeHtml(song.title || 'Untitled')}</div>
          <div class="text-[11px] text-zinc-400 truncate">${escapeHtml(song.artist || 'Unknown Artist')}</div>
        </div>
        <span class="text-[11px] font-mono text-zinc-400 tabular-nums shrink-0">${formatDuration(song.duration || 0)}</span>`;
      row.addEventListener('click', () => {
        audioEngine.loadAndPlayOnActiveDeck(song, absIdx);
      });
      list.appendChild(row);
    });
  }

  function renderFullscreenCarousel() {
    if (!$('sig-carousel-stage') || !audioEngine) return;
    const q = audioEngine.queue || [];
    const curIdx = audioEngine.currentIndex;
    const curSong = audioEngine.currentSong || (curIdx >= 0 ? q[curIdx] : null);
    let prevSong = null;
    let nextSong = null;
    if (q.length > 0 && curIdx >= 0) {
      if (curIdx > 0) prevSong = q[curIdx - 1];
      else if (audioEngine.repeatMode === 'all' && q.length > 1) prevSong = q[q.length - 1];
      if (curIdx < q.length - 1) nextSong = q[curIdx + 1];
      else if (audioEngine.repeatMode === 'all' && q.length > 1) nextSong = q[0];
    }

    const fillCard = (cardId, imgId, fbId, titleId, artistId, song) => {
      const card = $(cardId);
      if (card) card.classList.toggle('is-disabled', !song && cardId !== 'sig-cf-current');
      if ($(titleId)) $(titleId).textContent = song ? (song.title || 'Untitled') : (cardId === 'sig-cf-current' ? 'No Track Playing' : '—');
      if ($(artistId)) $(artistId).textContent = song ? (song.artist || 'Unknown Artist') : '';
      const img = $(imgId);
      const fb = $(fbId);
      if (img && fb) {
        if (song && (song.coverArt || song.albumId)) {
          const cachedHd = readHdArtCache()[getHdArtCacheKey(song)] || '';
          if (cachedHd) {
            img.src = cachedHd;
            img.classList.remove('hidden');
            fb.classList.add('hidden');
          } else {
            attachCoverImage(img, fb, song.coverArt || song.albumId, song.id, 1200);
          }
        } else {
          img.classList.add('hidden');
          img.removeAttribute('src');
          fb.classList.remove('hidden');
        }
      }
    };

    fillCard('sig-cf-prev', 'sig-cf-prev-img', 'sig-cf-prev-fb', 'sig-cf-prev-title', 'sig-cf-prev-artist', prevSong);
    fillCard('sig-cf-current', 'sig-cf-cur-img', 'sig-cf-cur-fb', 'sig-cf-cur-title', 'sig-cf-cur-artist', curSong);
    fillCard('sig-cf-next', 'sig-cf-next-img', 'sig-cf-next-fb', 'sig-cf-next-title', 'sig-cf-next-artist', nextSong);
  }

  let lastL5LyricKey = '';

  function updateFullscreenL5LyricPill(forcedIdx = null) {
    const curEl = $('sig-l5-lyric-current');
    const nextEl = $('sig-l5-lyric-next');
    if (!curEl || !nextEl) return;
    const song = audioEngine?.currentSong;
    const L = state.lyrics;
    const res = L?.result;

    let curText = '';
    let subText = '';

    if (!song) {
      curText = 'No track playing';
    } else if (L?.loading) {
      curText = 'Loading synced lyrics...';
    } else {
      const synced = res?.status === 'ok' && res.kind === 'synced' && Array.isArray(res.lines) && res.lines.length > 0;
      if (!synced) {
        curText = song.title || 'Instrumental';
        subText = song.artist || '';
      } else {
        const lines = res.lines;
        const idx = forcedIdx !== null ? forcedIdx : (typeof L.activeIdx === 'number' ? L.activeIdx : -1);
        const activeLine = idx >= 0 && idx < lines.length ? lines[idx] : null;
        if (activeLine && (activeLine.text || '').trim()) {
          curText = activeLine.text.trim();
          const translated = typeof getTranslatedSubline === 'function' ? getTranslatedSubline(idx) : null;
          const romaji = typeof getRomajiSubline === 'function' ? getRomajiSubline(idx) : null;
          subText = (translated || romaji || '').trim();
        } else {
          curText = '• • •';
        }
      }
    }

    const nextKey = `${song?.id || ''}|${curText}|${subText}`;
    if (nextKey === lastL5LyricKey && curEl.textContent === curText) return;
    lastL5LyricKey = nextKey;

    curEl.textContent = curText;
    if (subText) {
      nextEl.textContent = subText;
      nextEl.classList.remove('hidden');
    } else {
      nextEl.textContent = '';
      nextEl.classList.add('hidden');
    }

    const inner = $('sig-l5-lyric-inner');
    if (inner) {
      inner.classList.remove('is-entering');
      void inner.offsetWidth;
      inner.classList.add('is-entering');
    }
  }

  function setFullscreenLayout(layoutNum) {
    const valid = ['1', '2', '3', '4'].includes(String(layoutNum)) ? String(layoutNum) : '2';
    fullscreenStudioConfig.layout = valid;
    saveFullscreenStudioConfig();
    applyFullscreenStudioConfig();
    renderFullscreenStudioControls();
  }

  function setFullscreenL1Tab(tab) {
    fullscreenStudioConfig.l1Tab = tab === 'lyrics' ? 'lyrics' : 'queue';
    saveFullscreenStudioConfig();
    applyFullscreenStudioConfig();
  }

  function applyFullscreenStudioConfig() {
    const modal = $('signature-modal');
    if (!modal) return;
    const cfg = fullscreenStudioConfig;
    modal.setAttribute('data-fs-layout', cfg.layout);
    modal.setAttribute('data-fs-bg', cfg.bgType);
    modal.setAttribute('data-fs-glass', cfg.transparency ? 'on' : 'off');
    modal.setAttribute('data-fs-art-style', cfg.artworkStyle);
    modal.setAttribute('data-fs-motion', cfg.animatedArtwork ? 'on' : 'off');
    modal.setAttribute('data-fs-bg-drift', cfg.fsBgDriftEnabled ? 'on' : 'off');
    modal.setAttribute('data-fs-beat', cfg.moveWithBeat ? 'on' : 'off');
    modal.setAttribute('data-fs-spin', cfg.spinArtwork ? 'on' : 'off');
    modal.setAttribute('data-fs-vinyl-frame', cfg.circularVinylFrame ? 'on' : 'off');
    modal.setAttribute('data-fs-mask', cfg.useMask ? 'on' : 'off');
    modal.setAttribute('data-fs-lyrics-align', cfg.lyricsAlign);
    modal.setAttribute('data-fs-l1-tab', cfg.l1Tab || 'queue');
    modal.setAttribute('data-fs-l3-center', cfg.l3ShowCenterCard !== false ? 'on' : 'off');
    modal.setAttribute('data-fs-playing', audioEngine?.isPlaying ? 'true' : 'false');

    const artScaleFactor = Math.max(0.5, Math.min(1.5, (Number(cfg.artScale) || 100) / 100));
    const spinSpeedVal = Math.max(0.1, Math.min(3.0, Number(cfg.spinSpeed) || 1.0));
    const spinDurationSec = Math.max(4, Math.min(240, 24 / spinSpeedVal));
    const driftSpeedVal = Math.max(0.2, Math.min(2.5, Number(cfg.fsBgDriftSpeed) || 1.0));
    const driftDurSec = Math.max(6, Math.min(120, 24 / driftSpeedVal));
    const bgZoomPct = Math.max(40, Math.min(220, Number(cfg.fsBgZoom) || 110));
    const bgZoomFactor = bgZoomPct / 100;
    modal.setAttribute('data-fs-bg-zoom-mode', bgZoomPct < 100 ? 'contain' : 'cover');
    const bgPosX = Math.max(0, Math.min(100, Number(cfg.fsBgPosX ?? 50)));
    const bgPosY = Math.max(0, Math.min(100, Number(cfg.fsBgPosY ?? 50)));
    modal.style.setProperty('--fs-art-scale', artScaleFactor.toFixed(2));
    modal.style.setProperty('--fs-spin-duration', `${spinDurationSec.toFixed(2)}s`);
    modal.style.setProperty('--fs-bg-drift-dur', `${driftDurSec.toFixed(1)}s`);
    modal.style.setProperty('--fs-bg-zoom', bgZoomFactor.toFixed(2));
    modal.style.setProperty('--fs-bg-pos-x', `${bgPosX}%`);
    modal.style.setProperty('--fs-bg-pos-y', `${bgPosY}%`);
    modal.style.setProperty('--fs-bg-blur', `${cfg.fsBgBlur || 0}px`);
    modal.style.setProperty('--fs-bg-contrast', `${cfg.fsBgContrast ?? 100}%`);
    modal.style.setProperty('--fs-bg-vignette', String(((cfg.fsBgVignette || 0) / 100).toFixed(3)));
    modal.style.setProperty('--fs-glass-blur', `${cfg.glassBlur}px`);
    if (!cfg.fsBgBeatEnabled) resetFullscreenBgBeatVars(modal);
    modal.style.setProperty('--fs-mask-feather', `${cfg.maskFeather}%`);
    modal.style.setProperty('--fs-bg-brightness', `${cfg.brightness}%`);
    modal.style.setProperty('--fs-bg-saturation', `${cfg.saturation}%`);
    modal.style.setProperty('--fs-lyric-size', `${Number(cfg.lyricsFontSize || 2).toFixed(2)}rem`);

    $('sig-layout-switcher')?.querySelectorAll('[data-fs-layout-btn]').forEach((btn) => {
      const active = btn.getAttribute('data-fs-layout-btn') === cfg.layout;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const isL1Lyrics = cfg.l1Tab === 'lyrics';
    $('sig-l1-tab-queue')?.classList.toggle('is-active', !isL1Lyrics);
    $('sig-l1-tab-queue')?.setAttribute('aria-pressed', String(!isL1Lyrics));
    $('sig-l1-tab-lyrics')?.classList.toggle('is-active', isL1Lyrics);
    $('sig-l1-tab-lyrics')?.setAttribute('aria-pressed', String(isL1Lyrics));

    updateFullscreenBackdropLayers();

    if (state.signatureOpen) {
      if (cfg.layout === '1') renderFullscreenQueue();
      if (cfg.layout === '4') renderFullscreenCarousel();
      if (cfg.layout === '2' || cfg.layout === '3' || (cfg.layout === '1' && isL1Lyrics)) {
        ensureLyrics(false);
        renderAllLyrics();
        updateFullscreenL5LyricPill();
      }
      wakeSignatureChrome();
      syncFullscreenMotionLoop();
    }
    if (typeof syncProceduralBackgrounds === 'function') syncProceduralBackgrounds();
  }

  function renderFullscreenStudioControls() {
    if (!$('settings-tab-fullscreen')) return;
    const cfg = fullscreenStudioConfig;

    const markCards = (selector, attr, val) => {
      document.querySelectorAll(selector).forEach((card) => {
        const active = card.getAttribute(attr) === String(val);
        card.setAttribute('aria-checked', active ? 'true' : 'false');
        card.classList.toggle('is-active', active);
        card.classList.toggle('border-emerald-400', active);
        card.classList.toggle('ring-1', active);
        card.classList.toggle('ring-emerald-400', active);
        card.classList.toggle('border-zinc-700', !active);
      });
    };
    markCards('[data-fs-layout-option]', 'data-fs-layout-option', cfg.layout);
    markCards('[data-fs-bg-option]', 'data-fs-bg-option', cfg.bgType);
    markCards('[data-fs-art-style-option]', 'data-fs-art-style-option', cfg.artworkStyle);

    const setChk = (id, v) => { const el = $(id); if (el) el.checked = Boolean(v); };
    setChk('settings-fs-l3-center-toggle', cfg.l3ShowCenterCard !== false);
    setChk('settings-fs-transparency-toggle', cfg.transparency);
    setChk('settings-fs-bg-beat-toggle', cfg.fsBgBeatEnabled);
    setChk('settings-fs-bg-drift-toggle', cfg.fsBgDriftEnabled);
    setChk('settings-fs-beat-toggle', cfg.moveWithBeat);
    setChk('settings-fs-spin-toggle', cfg.spinArtwork);
    setChk('settings-fs-vinyl-frame-toggle', cfg.circularVinylFrame);
    setChk('settings-fs-animated-art-toggle', cfg.animatedArtwork);
    setChk('settings-fs-mask-toggle', cfg.useMask);
    show($('settings-fs-custom-bg-row'), cfg.bgType === 'custom');
    show($('settings-fs-bg-crop-btn'), cfg.bgType === 'custom' && Boolean(fsCustomBgDataUrl));
    show($('settings-fs-bg-beat-sens-row'), Boolean(cfg.fsBgBeatEnabled));
    show($('settings-fs-bg-drift-speed-row'), Boolean(cfg.fsBgDriftEnabled));
    show($('settings-fs-beat-sens-row'), Boolean(cfg.moveWithBeat));
    show($('settings-fs-spin-controls'), Boolean(cfg.spinArtwork));
    show($('settings-fs-mask-feather-row'), Boolean(cfg.useMask));
    if ($('settings-fs-bg-status')) {
      $('settings-fs-bg-status').textContent = fsCustomBgDataUrl
        ? 'Active: Custom Fullscreen wallpaper (stored offline in browser)'
        : 'No custom fullscreen wallpaper uploaded yet';
    }

    const setRng = (id, val, lblId, text) => {
      const el = $(id);
      if (el) { el.value = String(val); updateSliderFill(el); }
      if (lblId && $(lblId)) $(lblId).textContent = text;
    };
    setRng('settings-fs-bg-zoom', cfg.fsBgZoom ?? 110, 'settings-fs-bg-zoom-val', `${cfg.fsBgZoom ?? 110}%`);
    setRng('settings-fs-bg-pos-x', cfg.fsBgPosX ?? 50, 'settings-fs-bg-pos-x-val', `${cfg.fsBgPosX ?? 50}%`);
    setRng('settings-fs-bg-pos-y', cfg.fsBgPosY ?? 50, 'settings-fs-bg-pos-y-val', `${cfg.fsBgPosY ?? 50}%`);
    setRng('settings-fs-bg-beat-sens', cfg.fsBgBeatSens ?? 1.0, 'settings-fs-bg-beat-sens-val', `${Number(cfg.fsBgBeatSens ?? 1.0).toFixed(1)}x`);
    setRng('settings-fs-bg-drift-speed', cfg.fsBgDriftSpeed ?? 1.0, 'settings-fs-bg-drift-speed-val', `${Number(cfg.fsBgDriftSpeed ?? 1.0).toFixed(1)}x`);
    setRng('settings-fs-bg-blur', cfg.fsBgBlur ?? 0, 'settings-fs-bg-blur-val', `${cfg.fsBgBlur ?? 0}px`);
    setRng('settings-fs-bg-contrast', cfg.fsBgContrast ?? 100, 'settings-fs-bg-contrast-val', `${cfg.fsBgContrast ?? 100}%`);
    setRng('settings-fs-bg-vignette', cfg.fsBgVignette ?? 0, 'settings-fs-bg-vignette-val', `${cfg.fsBgVignette ?? 0}%`);
    setRng('settings-fs-art-scale', cfg.artScale ?? 100, 'settings-fs-art-scale-val', `${cfg.artScale ?? 100}%`);
    setRng('settings-fs-beat-sens', cfg.beatSensitivity ?? 1.0, 'settings-fs-beat-sens-val', `${Number(cfg.beatSensitivity ?? 1.0).toFixed(1)}x`);
    setRng('settings-fs-spin-speed', cfg.spinSpeed ?? 1.0, 'settings-fs-spin-speed-val', `${Number(cfg.spinSpeed ?? 1.0).toFixed(1)}x`);
    setRng('settings-fs-glass-blur', cfg.glassBlur, 'settings-fs-glass-blur-val', `${cfg.glassBlur}px`);
    setRng('settings-fs-mask-feather', cfg.maskFeather, 'settings-fs-mask-feather-val', `${cfg.maskFeather}%`);
    setRng('settings-fs-brightness', cfg.brightness, 'settings-fs-brightness-val', `${cfg.brightness}%`);
    setRng('settings-fs-saturation', cfg.saturation, 'settings-fs-saturation-val', `${cfg.saturation}%`);
    setRng('settings-fs-lyrics-size', cfg.lyricsFontSize, 'settings-fs-lyrics-size-val', `${Number(cfg.lyricsFontSize).toFixed(2)}rem`);

    $('settings-fs-lyrics-align-group')?.querySelectorAll('[data-fs-lyrics-align]').forEach((b) => {
      const active = b.getAttribute('data-fs-lyrics-align') === cfg.lyricsAlign;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    $('settings-fs-hud-idle-group')?.querySelectorAll('[data-fs-hud-idle]').forEach((b) => {
      const active = Number(b.getAttribute('data-fs-hud-idle')) === Number(cfg.hudIdleSec);
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function openCustomBgDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(CUSTOM_BG_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CUSTOM_BG_STORE)) {
          db.createObjectStore(CUSTOM_BG_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed opening IndexedDB'));
    });
  }

  async function saveCustomBgImageData(targetKey, dataUrl) {
    customBgLocalImages[targetKey] = dataUrl || '';
    try {
      const db = await openCustomBgDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(CUSTOM_BG_STORE, 'readwrite');
        const store = tx.objectStore(CUSTOM_BG_STORE);
        if (dataUrl) store.put(dataUrl, targetKey);
        else store.delete(targetKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      try { localStorage.removeItem(`century.appearance.customBgImg.${targetKey}`); } catch { }
    } catch {
      // Fallback to localStorage if IndexedDB is blocked
      try {
        if (dataUrl) localStorage.setItem(`century.appearance.customBgImg.${targetKey}`, dataUrl);
        else localStorage.removeItem(`century.appearance.customBgImg.${targetKey}`);
      } catch {
        // Ignore
      }
    }
  }

  async function loadCustomBgImageData(targetKey) {
    try {
      const db = await openCustomBgDb();
      const val = await new Promise((resolve, reject) => {
        const tx = db.transaction(CUSTOM_BG_STORE, 'readonly');
        const req = tx.objectStore(CUSTOM_BG_STORE).get(targetKey);
        req.onsuccess = () => resolve(req.result || '');
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (typeof val === 'string' && val) return val;
    } catch {
      // Fallback below
    }
    try {
      return localStorage.getItem(`century.appearance.customBgImg.${targetKey}`) || '';
    } catch {
      return '';
    }
  }

  async function hydrateCustomBgImages() {
    const [mainImg, sidebarImg, sideImg] = await Promise.all([
      customBgConfig.main.hasLocalImage ? loadCustomBgImageData('main') : Promise.resolve(''),
      customBgConfig.sidebar.hasLocalImage ? loadCustomBgImageData('sidebar') : Promise.resolve(''),
      customBgConfig.side.hasLocalImage ? loadCustomBgImageData('side') : Promise.resolve(''),
    ]);
    customBgLocalImages.main = mainImg || '';
    customBgLocalImages.sidebar = sidebarImg || '';
    customBgLocalImages.side = sideImg || '';
    if (customBgConfig.main.hasLocalImage && !customBgLocalImages.main) {
      customBgConfig.main.hasLocalImage = false;
    }
    if (customBgConfig.sidebar.hasLocalImage && !customBgLocalImages.sidebar) {
      customBgConfig.sidebar.hasLocalImage = false;
    }
    if (customBgConfig.side.hasLocalImage && !customBgLocalImages.side) {
      customBgConfig.side.hasLocalImage = false;
    }
    applyCustomBackgrounds();
    if (state.settingsOpen) renderCustomBgControls();
  }

  function compressWallpaperFileToDataUrl(file, maxEdge = 3840) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file'));
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        const img = new Image();
        img.onerror = () => reject(new Error('Unsupported or corrupted image file'));
        img.onload = () => {
          const longest = Math.max(img.width || 1, img.height || 1);
          if (longest <= maxEdge) {
            resolve(rawDataUrl);
            return;
          }
          const scale = Math.min(1, maxEdge / longest);
          const w = Math.max(1, Math.round((img.width || 1) * scale));
          const h = Math.max(1, Math.round((img.height || 1) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          let out = '';
          try {
            out = canvas.toDataURL('image/webp', 0.98);
            if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', 0.98);
          } catch {
            out = canvas.toDataURL('image/jpeg', 0.98);
          }
          resolve(out);
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function getWallpaperTargetExportDims(targetKey) {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const screenLong = Math.round(Math.max(window.innerWidth || 1920, window.innerHeight || 1080) * dpr);
    const targetMax = Math.min(3840, Math.max(screenLong, 2560));
    if (targetKey === 'sidebar' || targetKey === 'side') {
      return { maxOutputWidth: Math.min(2048, targetMax), maxOutputHeight: targetMax };
    }
    return { maxOutputWidth: targetMax, maxOutputHeight: targetMax };
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file'));
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
  }

  // ============================================================================
  // Reusable Interactive HTML5 Canvas Image Cropper (Wallpapers & Playlist Covers)
  // ============================================================================
  const imageCropperState = {
    open: false,
    eventsBound: false,
    img: null,
    src: '',
    aspectRatio: 1,
    maxOutputWidth: 2560,
    maxOutputHeight: 2560,
    quality: 0.98,
    allowOriginal: false,
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    cropRect: { x: 0, y: 0, w: 300, h: 300 },
    stageW: 600,
    stageH: 380,
    drag: null,
    onConfirm: null,
    onCancel: null,
  };

  function getCropAspectRatioForTarget(targetKey) {
    const vw = window.innerWidth || 1600;
    const vh = Math.max(400, window.innerHeight || 900);
    if (targetKey === 'sidebar') {
      const sbW = $('sidebar')?.clientWidth || 240;
      return Math.max(0.22, Math.min(0.85, sbW / vh));
    }
    if (targetKey === 'side') {
      return Math.max(0.3, Math.min(0.95, 372 / vh));
    }
    return Math.max(0.6, Math.min(2.6, vw / vh));
  }

  function formatCropAspectLabel(aspectRatio) {
    if (Math.abs(aspectRatio - 1) < 0.03) return 'Aspect 1:1 (Square)';
    if (Math.abs(aspectRatio - 16 / 9) < 0.08) return 'Aspect 16:9';
    if (Math.abs(aspectRatio - 16 / 10) < 0.08) return 'Aspect 16:10';
    if (Math.abs(aspectRatio - 4 / 3) < 0.08) return 'Aspect 4:3';
    if (aspectRatio < 0.6) return `Vertical Panel (${aspectRatio.toFixed(2)}:1)`;
    return `Aspect ${aspectRatio.toFixed(2)}:1`;
  }

  function layoutImageCropperCanvas() {
    const stage = $('image-cropper-stage');
    const canvas = $('image-cropper-canvas');
    if (!stage || !canvas) return;
    const rect = stage.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 600));
    const h = Math.max(220, Math.round(rect.height || 360));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    imageCropperState.stageW = w;
    imageCropperState.stageH = h;

    const pad = 24;
    const availW = Math.max(100, w - pad * 2);
    const availH = Math.max(100, h - pad * 2);
    const ar = Math.max(0.2, Math.min(4, Number(imageCropperState.aspectRatio) || 1));
    let cropW = availW;
    let cropH = cropW / ar;
    if (cropH > availH) {
      cropH = availH;
      cropW = cropH * ar;
    }
    imageCropperState.cropRect = {
      x: (w - cropW) / 2,
      y: (h - cropH) / 2,
      w: cropW,
      h: cropH,
    };
  }

  function clampImageCropperOffsets() {
    const { img, cropRect, zoom } = imageCropperState;
    if (!img) return;
    const baseScale = Math.max(cropRect.w / img.naturalWidth, cropRect.h / img.naturalHeight);
    const scale = baseScale * zoom;
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const maxX = Math.max(0, (drawW - cropRect.w) / 2);
    const maxY = Math.max(0, (drawH - cropRect.h) / 2);
    imageCropperState.offsetX = Math.max(-maxX, Math.min(maxX, imageCropperState.offsetX));
    imageCropperState.offsetY = Math.max(-maxY, Math.min(maxY, imageCropperState.offsetY));
  }

  function drawImageCropper() {
    const canvas = $('image-cropper-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = canvas.width / Math.max(1, imageCropperState.stageW);
    const w = imageCropperState.stageW;
    const h = imageCropperState.stageH;
    const { img, cropRect, zoom } = imageCropperState;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (img && img.naturalWidth > 0) {
      clampImageCropperOffsets();
      const baseScale = Math.max(cropRect.w / img.naturalWidth, cropRect.h / img.naturalHeight);
      const scale = baseScale * zoom;
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const cx = cropRect.x + cropRect.w / 2 + imageCropperState.offsetX;
      const cy = cropRect.y + cropRect.h / 2 + imageCropperState.offsetY;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    }

    // Dimmed exterior mask around the crop frame (evenodd fill)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
    ctx.fill('evenodd');

    // Subtle rule-of-thirds guides inside crop frame
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
      const gx = Math.round(cropRect.x + (cropRect.w * i) / 3) + 0.5;
      const gy = Math.round(cropRect.y + (cropRect.h * i) / 3) + 0.5;
      ctx.beginPath();
      ctx.moveTo(gx, cropRect.y);
      ctx.lineTo(gx, cropRect.y + cropRect.h);
      ctx.moveTo(cropRect.x, gy);
      ctx.lineTo(cropRect.x + cropRect.w, gy);
      ctx.stroke();
    }

    // Crisp crop frame border + corner handles
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cropRect.x + 0.5, cropRect.y + 0.5, cropRect.w - 1, cropRect.h - 1);

    const corner = Math.min(18, cropRect.w * 0.2, cropRect.h * 0.2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    const corners = [
      [cropRect.x, cropRect.y, 1, 1],
      [cropRect.x + cropRect.w, cropRect.y, -1, 1],
      [cropRect.x, cropRect.y + cropRect.h, 1, -1],
      [cropRect.x + cropRect.w, cropRect.y + cropRect.h, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + sx * corner, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + sy * corner);
      ctx.stroke();
    }
    ctx.restore();
  }

  function setImageCropperZoom(nextZoom) {
    const clamped = Math.max(1, Math.min(3, Number(nextZoom) || 1));
    imageCropperState.zoom = clamped;
    const slider = $('image-cropper-zoom');
    if (slider) {
      slider.value = clamped.toFixed(2);
      updateSliderFill(slider);
    }
    if ($('image-cropper-zoom-val')) {
      $('image-cropper-zoom-val').textContent = `${clamped.toFixed(2)}×`;
    }
    drawImageCropper();
  }

  function exportCroppedImageDataUrl() {
    const { img, cropRect, zoom, offsetX, offsetY, aspectRatio, maxOutputWidth, maxOutputHeight, quality } = imageCropperState;
    if (!img || !img.naturalWidth) throw new Error('Image not loaded');
    const baseScale = Math.max(cropRect.w / img.naturalWidth, cropRect.h / img.naturalHeight);
    const scale = baseScale * zoom;
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const drawLeft = cropRect.x + cropRect.w / 2 + offsetX - drawW / 2;
    const drawTop = cropRect.y + cropRect.h / 2 + offsetY - drawH / 2;

    const sx = Math.max(0, (cropRect.x - drawLeft) / scale);
    const sy = Math.max(0, (cropRect.y - drawTop) / scale);
    const sw = Math.min(img.naturalWidth - sx, cropRect.w / scale);
    const sh = Math.min(img.naturalHeight - sy, cropRect.h / scale);

    // Output resolution capped cleanly up to 3840px to preserve native sharpness
    const maxW = Math.min(3840, Math.max(1, maxOutputWidth || 2560));
    const maxH = Math.min(3840, Math.max(1, maxOutputHeight || 2560));
    let outW = Math.min(maxW, Math.max(1, Math.round(sw)));
    let outH = Math.max(1, Math.round(outW / Math.max(0.2, aspectRatio)));
    if (outH > maxH) {
      outH = maxH;
      outW = Math.max(1, Math.round(outH * Math.max(0.2, aspectRatio)));
    }
    // Guarantee minimum crisp dimensions if source is small
    const minEdge = Math.min(outW, outH);
    if (minEdge < 420 && Math.min(sw, sh) >= 420) {
      const up = 420 / Math.max(1, minEdge);
      outW = Math.round(outW * up);
      outH = Math.round(outH * up);
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const octx = outCanvas.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    const q = Math.max(0.5, Math.min(0.98, Number(quality) || 0.98));
    try {
      const webp = outCanvas.toDataURL('image/webp', q);
      if (webp.startsWith('data:image/webp')) return webp;
    } catch {
      // Fallback below
    }
    if (imageCropperState.src.startsWith('data:image/png') && outW * outH <= 2560 * 1600) {
      try {
        const png = outCanvas.toDataURL('image/png');
        if (png.startsWith('data:image/png')) return png;
      } catch {
        // Fallback below
      }
    }
    return outCanvas.toDataURL('image/jpeg', q);
  }

  function closeImageCropper(cancelled = true) {
    if (!imageCropperState.open) return;
    const onCancel = imageCropperState.onCancel;
    imageCropperState.open = false;
    imageCropperState.drag = null;
    imageCropperState.img = null;
    imageCropperState.onConfirm = null;
    imageCropperState.onCancel = null;
    $('image-cropper-canvas')?.classList.remove('is-dragging');
    show($('image-cropper-modal'), false);
    if (cancelled && typeof onCancel === 'function') {
      try { onCancel(); } catch { }
    }
  }

  function initImageCropperEvents() {
    if (imageCropperState.eventsBound) return;
    const modal = $('image-cropper-modal');
    const canvas = $('image-cropper-canvas');
    if (!modal || !canvas) return;
    imageCropperState.eventsBound = true;

    canvas.addEventListener('pointerdown', (e) => {
      if (!imageCropperState.open || !imageCropperState.img) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      imageCropperState.drag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: imageCropperState.offsetX,
        originY: imageCropperState.offsetY,
      };
      canvas.classList.add('is-dragging');
      try { canvas.setPointerCapture(e.pointerId); } catch { }
      e.preventDefault();
    });

    canvas.addEventListener('pointermove', (e) => {
      const d = imageCropperState.drag;
      if (!d || e.pointerId !== d.pointerId) return;
      imageCropperState.offsetX = d.originX + (e.clientX - d.startX);
      imageCropperState.offsetY = d.originY + (e.clientY - d.startY);
      drawImageCropper();
    });

    const endDrag = (e) => {
      const d = imageCropperState.drag;
      if (!d || e.pointerId !== d.pointerId) return;
      try { canvas.releasePointerCapture(e.pointerId); } catch { }
      imageCropperState.drag = null;
      canvas.classList.remove('is-dragging');
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('wheel', (e) => {
      if (!imageCropperState.open || !imageCropperState.img) return;
      e.preventDefault();
      const delta = -Math.sign(e.deltaY) * 0.08;
      setImageCropperZoom(imageCropperState.zoom + delta);
    }, { passive: false });

    on('image-cropper-zoom', 'input', (e) => {
      setImageCropperZoom(parseFloat(e.target.value) || 1);
    });
    on('image-cropper-zoom-out', 'click', () => setImageCropperZoom(imageCropperState.zoom - 0.12));
    on('image-cropper-zoom-in', 'click', () => setImageCropperZoom(imageCropperState.zoom + 0.12));
    on('image-cropper-reset-btn', 'click', () => {
      imageCropperState.offsetX = 0;
      imageCropperState.offsetY = 0;
      setImageCropperZoom(1);
    });
    on('image-cropper-close-btn', 'click', () => closeImageCropper(true));
    on('image-cropper-cancel-btn', 'click', () => closeImageCropper(true));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeImageCropper(true);
    });

    on('image-cropper-original-btn', 'click', () => {
      if (!imageCropperState.open || !imageCropperState.src) return;
      const originalSrc = imageCropperState.src;
      const cb = imageCropperState.onConfirm;
      closeImageCropper(false);
      if (typeof cb === 'function') cb(originalSrc, { usedOriginal: true });
    });

    on('image-cropper-confirm-btn', 'click', () => {
      if (!imageCropperState.open || !imageCropperState.img) return;
      try {
        const croppedDataUrl = exportCroppedImageDataUrl();
        const cb = imageCropperState.onConfirm;
        closeImageCropper(false);
        if (typeof cb === 'function') cb(croppedDataUrl, { usedOriginal: false });
      } catch (err) {
        const msg = /tainted|security/i.test(String(err?.message || ''))
          ? 'Remote URL blocked image cropping (CORS). Download & upload the file locally to crop.'
          : (err?.message || 'Could not export cropped image');
        showToast(msg);
      }
    });

    window.addEventListener('resize', () => {
      if (!imageCropperState.open) return;
      layoutImageCropperCanvas();
      drawImageCropper();
    });
  }

  function openImageCropper({
    src,
    aspectRatio = 1,
    title = 'Crop & Position Image',
    subtitle = 'Drag to reposition · Scroll or slide to zoom',
    maxOutputWidth = 2560,
    maxOutputHeight = 2560,
    quality = 0.98,
    allowOriginal = false,
    onConfirm,
    onCancel,
  } = {}) {
    if (!src) {
      showToast('No image available to crop');
      return;
    }
    initImageCropperEvents();
    const modal = $('image-cropper-modal');
    if (!modal) return;

    imageCropperState.open = true;
    imageCropperState.src = src;
    imageCropperState.aspectRatio = Math.max(0.2, Math.min(4, Number(aspectRatio) || 1));
    imageCropperState.maxOutputWidth = maxOutputWidth;
    imageCropperState.maxOutputHeight = maxOutputHeight;
    imageCropperState.quality = quality;
    imageCropperState.allowOriginal = Boolean(allowOriginal);
    imageCropperState.zoom = 1;
    imageCropperState.offsetX = 0;
    imageCropperState.offsetY = 0;
    imageCropperState.img = null;
    imageCropperState.onConfirm = onConfirm || null;
    imageCropperState.onCancel = onCancel || null;

    if ($('image-cropper-title')) $('image-cropper-title').textContent = title;
    if ($('image-cropper-subtitle')) $('image-cropper-subtitle').textContent = subtitle;
    if ($('image-cropper-aspect-badge')) {
      $('image-cropper-aspect-badge').textContent = formatCropAspectLabel(imageCropperState.aspectRatio);
    }
    show($('image-cropper-original-btn'), Boolean(allowOriginal));

    show($('image-cropper-loading'), true);
    show(modal, true);
    refreshIcons();

    requestAnimationFrame(() => {
      layoutImageCropperCanvas();
      setImageCropperZoom(1);
    });

    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (!imageCropperState.open || imageCropperState.src !== src) return;
      imageCropperState.img = img;
      show($('image-cropper-loading'), false);
      layoutImageCropperCanvas();
      setImageCropperZoom(1);
    };
    img.onerror = () => {
      if (!imageCropperState.open || imageCropperState.src !== src) return;
      show($('image-cropper-loading'), false);
      closeImageCropper(true);
      showToast('Could not load image for cropping (check URL or CORS permissions)');
    };
    img.src = src;
  }

  function buildCustomBgGradientCss(cfg) {
    const stops = cfg.gradUse3
      ? `${cfg.gradColor1} 0%, ${cfg.gradColor2} 50%, ${cfg.gradColor3} 100%`
      : `${cfg.gradColor1} 0%, ${cfg.gradColor2} 100%`;
    return cfg.gradType === 'radial'
      ? `radial-gradient(circle at center, ${stops})`
      : `linear-gradient(${cfg.gradAngle}deg, ${stops})`;
  }

  function resolveEffectiveBgImage(cfg, localDataUrl) {
    if (cfg.hasLocalImage && localDataUrl) return localDataUrl;
    if (cfg.imageUrl && /^(https?:\/\/|data:image\/)/i.test(cfg.imageUrl)) return cfg.imageUrl;
    return '';
  }

  function applyCustomBackgroundToStage(stageEl, cfg, localDataUrl, options = {}) {
    if (!stageEl) return false;
    const { glassPassThrough = false, overrideBlur = null, forceProcedural = false } = options;

    if (glassPassThrough) {
      stageEl.classList.remove('hidden');
      stageEl.style.setProperty('--cbg-image', 'none');
      stageEl.style.setProperty('--cbg-image-opacity', '0');
      stageEl.style.setProperty('--cbg-gradient', 'none');
      stageEl.style.setProperty('--cbg-gradient-opacity', '0');
      stageEl.style.setProperty('--cbg-vignette', '0');
      stageEl.style.setProperty('--cbg-grain', '0');
      const gradBlurOn = Boolean(cfg.gradBlurEnabled) && (cfg.gradBlurIntensity || 0) > 0;
      stageEl.style.setProperty('--cbg-grad-blur-enabled', gradBlurOn ? '1' : '0');
      stageEl.style.setProperty('--cbg-grad-blur-px', `${cfg.gradBlurIntensity || 0}px`);
      stageEl.style.setProperty('--cbg-grad-blur-dir', cfg.gradBlurDir || 'to bottom');
      const scrimColor = cfg.scrimTint === 'theme' ? 'var(--background, #0c0d10)' : '#000000';
      stageEl.style.setProperty('--cbg-scrim-color', scrimColor);
      stageEl.style.setProperty('--cbg-scrim-opacity', String((cfg.dimmer || 0) / 100));
      stageEl.removeAttribute('data-cbg-ken-burns');
      stageEl.removeAttribute('data-cbg-aurora');
      return true;
    }

    const mode = cfg.mode || 'default';
    if (mode === 'default' && !forceProcedural) {
      stageEl.classList.add('hidden');
      stageEl.removeAttribute('data-cbg-ken-burns');
      stageEl.removeAttribute('data-cbg-aurora');
      return false;
    }

    const usesImage = mode === 'image' || mode === 'image-gradient';
    const usesGrad = mode === 'gradient' || mode === 'image-gradient';
    const imgSrc = usesImage ? resolveEffectiveBgImage(cfg, localDataUrl) : '';
    const hasActiveVisual = (usesImage && Boolean(imgSrc)) || usesGrad || forceProcedural;

    if (!hasActiveVisual) {
      stageEl.classList.add('hidden');
      stageEl.removeAttribute('data-cbg-ken-burns');
      stageEl.removeAttribute('data-cbg-aurora');
      return false;
    }

    stageEl.classList.remove('hidden');
    const safeCssUrl = imgSrc ? `url("${imgSrc.replace(/"/g, '\\"')}")` : 'none';
    const gradCss = usesGrad ? buildCustomBgGradientCss(cfg) : 'none';
    const gradOpacity = mode === 'gradient' ? 1 : (mode === 'image-gradient' ? (cfg.gradOpacity / 100) : 0);
    const effectiveBlur = overrideBlur !== null ? overrideBlur : (cfg.blur || 0);

    stageEl.style.setProperty('--cbg-image', safeCssUrl);
    stageEl.style.setProperty('--cbg-image-opacity', imgSrc ? '1' : '0');
    stageEl.style.setProperty('--cbg-blur', `${effectiveBlur}px`);
    stageEl.style.setProperty('--cbg-gradient', gradCss);
    stageEl.style.setProperty('--cbg-gradient-opacity', String(gradOpacity));
    stageEl.style.setProperty('--cbg-gradient-blur', mode === 'gradient' ? `${effectiveBlur}px` : '0px');

    // Visual & color filters (skip blur(0px) & neutral filters to preserve razor-sharp 1:1 rasterization)
    const brightVal = cfg.brightness ?? 100;
    const contrastVal = cfg.contrast ?? 100;
    const satVal = cfg.saturation ?? 100;
    const hueVal = cfg.hueRotate ?? 0;
    stageEl.style.setProperty('--cbg-brightness', `${brightVal}%`);
    stageEl.style.setProperty('--cbg-contrast', `${contrastVal}%`);
    stageEl.style.setProperty('--cbg-saturation', `${satVal}%`);
    stageEl.style.setProperty('--cbg-hue', `${hueVal}deg`);
    stageEl.style.setProperty('--cbg-vignette', String(((cfg.vignette || 0) / 100).toFixed(3)));
    stageEl.style.setProperty('--cbg-grain', String(((cfg.grain || 0) / 100).toFixed(3)));

    const filterParts = [];
    if (effectiveBlur > 0) filterParts.push(`blur(${effectiveBlur}px)`);
    if (brightVal !== 100 || cfg.audioPulse) filterParts.push('brightness(calc(var(--cbg-brightness, 100%) + var(--cbg-pulse-bright, 0%)))');
    if (contrastVal !== 100) filterParts.push(`contrast(${contrastVal}%)`);
    if (satVal !== 100) filterParts.push(`saturate(${satVal}%)`);
    if (hueVal !== 0) filterParts.push(`hue-rotate(${hueVal}deg)`);
    stageEl.style.setProperty('--cbg-filter', filterParts.length ? filterParts.join(' ') : 'none');

    const gradBlurOn = Boolean(cfg.gradBlurEnabled) && (cfg.gradBlurIntensity || 0) > 0;
    stageEl.style.setProperty('--cbg-grad-blur-enabled', gradBlurOn ? '1' : '0');
    stageEl.style.setProperty('--cbg-grad-blur-px', `${cfg.gradBlurIntensity || 0}px`);
    stageEl.style.setProperty('--cbg-grad-blur-dir', cfg.gradBlurDir || 'to bottom');

    const scrimColor = cfg.scrimTint === 'theme' ? 'var(--background, #0c0d10)' : '#000000';
    stageEl.style.setProperty('--cbg-scrim-color', scrimColor);
    stageEl.style.setProperty('--cbg-scrim-opacity', String((cfg.dimmer || 0) / 100));

    // Ambient CSS Motion (Ken Burns & Gradient Aurora) — applies to base layer including procedural canvas
    const kenBurnsOn = Boolean(cfg.kenBurns) && (Boolean(imgSrc) || forceProcedural);
    const kbSpeed = Math.max(10, Math.min(100, Number(cfg.kenBurnsSpeed) || 50));
    const kbDur = Math.round(44 - ((kbSpeed - 10) / 90) * 30); // 44s (slow) -> 14s (fast)
    stageEl.setAttribute('data-cbg-ken-burns', kenBurnsOn ? 'on' : 'off');
    stageEl.style.setProperty('--cbg-ken-burns-dur', `${kbDur}s`);

    // Avoid 6% CSS scale overscan softness when blur, parallax, Ken Burns, and audio pulse are all off
    const unscaledSharp = effectiveBlur <= 0 && !cfg.mouseParallax && !kenBurnsOn && !cfg.audioPulse;
    stageEl.setAttribute('data-cbg-unscaled', unscaledSharp ? 'true' : 'false');

    const auroraOn = Boolean(cfg.aurora) && usesGrad;
    const auSpeed = Math.max(10, Math.min(100, Number(cfg.auroraSpeed) || 50));
    const auDur = Math.round(36 - ((auSpeed - 10) / 90) * 28); // 36s -> 8s
    stageEl.setAttribute('data-cbg-aurora', auroraOn ? 'on' : 'off');
    stageEl.style.setProperty('--cbg-aurora-dur', `${auDur}s`);

    return true;
  }

  // Ambient JS Motion Runtime: Mouse Parallax (rAF-throttled) + Audio-Reactive Bass Pulse
  const cbgMotionRuntime = {
    parallaxListening: false,
    parallaxRaf: 0,
    pointerNx: 0,
    pointerNy: 0,
    pulseRaf: 0,
    pulseSmoothed: 0,
  };

  function isCustomBgMotionBlocked() {
    if (state.appearance?.pauseAnimations) return true;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
    return false;
  }

  function getActiveCustomBgMotionEntries() {
    const entries = [];
    const mainEl = $('app-custom-bg');
    if (mainEl && !mainEl.classList.contains('hidden')) {
      entries.push({ el: mainEl, cfg: customBgConfig.main });
    }
    if (customBgConfig.sidebar.matchMain !== true) {
      const sbEl = $('sidebar-custom-bg');
      if (sbEl && !sbEl.classList.contains('hidden')) {
        entries.push({ el: sbEl, cfg: customBgConfig.sidebar });
      }
    }
    if (customBgConfig.side.matchMain === false) {
      document.querySelectorAll('.side-custom-bg').forEach((el) => {
        if (!el.classList.contains('hidden')) entries.push({ el, cfg: customBgConfig.side });
      });
    }
    return entries;
  }

  function resetCustomBgParallaxOffsets() {
    document.querySelectorAll('.custom-bg-stage').forEach((el) => {
      el.style.setProperty('--cbg-parallax-x', '0px');
      el.style.setProperty('--cbg-parallax-y', '0px');
    });
  }

  function resetCustomBgPulseOffsets() {
    cbgMotionRuntime.pulseSmoothed = 0;
    document.querySelectorAll('.custom-bg-stage').forEach((el) => {
      el.style.setProperty('--cbg-pulse-scale', '1');
      el.style.setProperty('--cbg-pulse-bright', '0%');
    });
  }

  function handleCustomBgPointerMove(e) {
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    cbgMotionRuntime.pointerNx = (e.clientX / vw) - 0.5;
    cbgMotionRuntime.pointerNy = (e.clientY / vh) - 0.5;
    if (cbgMotionRuntime.parallaxRaf) return;
    cbgMotionRuntime.parallaxRaf = requestAnimationFrame(() => {
      cbgMotionRuntime.parallaxRaf = 0;
      if (isCustomBgMotionBlocked()) {
        resetCustomBgParallaxOffsets();
        return;
      }
      const entries = getActiveCustomBgMotionEntries();
      for (const { el, cfg } of entries) {
        if (cfg.mouseParallax) {
          const maxShift = 4 + ((cfg.mouseParallaxStrength || 35) / 100) * 26; // 5px .. 30px
          const px = (-cbgMotionRuntime.pointerNx * maxShift).toFixed(2);
          const py = (-cbgMotionRuntime.pointerNy * maxShift).toFixed(2);
          el.style.setProperty('--cbg-parallax-x', `${px}px`);
          el.style.setProperty('--cbg-parallax-y', `${py}px`);
        } else {
          el.style.setProperty('--cbg-parallax-x', '0px');
          el.style.setProperty('--cbg-parallax-y', '0px');
        }
      }
    });
  }

  function runCustomBgAudioPulseFrame() {
    cbgMotionRuntime.pulseRaf = 0;
    if (isCustomBgMotionBlocked() || !audioEngine?.isPlaying) {
      resetCustomBgPulseOffsets();
      return;
    }
    const entries = getActiveCustomBgMotionEntries().filter((e) => e.cfg.audioPulse);
    if (!entries.length) {
      resetCustomBgPulseOffsets();
      return;
    }
    const rawEnergy = typeof audioEngine.getBassEnergy === 'function' ? audioEngine.getBassEnergy() : 0;
    // Fast attack, smooth release
    const alpha = rawEnergy > cbgMotionRuntime.pulseSmoothed ? 0.35 : 0.14;
    cbgMotionRuntime.pulseSmoothed += (rawEnergy - cbgMotionRuntime.pulseSmoothed) * alpha;
    const level = Math.max(0, Math.min(1, cbgMotionRuntime.pulseSmoothed));

    for (const { el, cfg } of entries) {
      const strength = (cfg.audioPulseStrength || 45) / 100;
      const scaleVal = (1 + level * strength * 0.065).toFixed(4);
      const brightVal = (level * strength * 16).toFixed(2);
      el.style.setProperty('--cbg-pulse-scale', scaleVal);
      el.style.setProperty('--cbg-pulse-bright', `${brightVal}%`);
    }
    cbgMotionRuntime.pulseRaf = requestAnimationFrame(runCustomBgAudioPulseFrame);
  }

  function syncCustomBgMotionLoops() {
    const blocked = isCustomBgMotionBlocked();
    const entries = blocked ? [] : getActiveCustomBgMotionEntries();

    const wantParallax = entries.some((e) => e.cfg.mouseParallax);
    if (wantParallax && !cbgMotionRuntime.parallaxListening) {
      window.addEventListener('pointermove', handleCustomBgPointerMove, { passive: true });
      cbgMotionRuntime.parallaxListening = true;
    } else if (!wantParallax && cbgMotionRuntime.parallaxListening) {
      window.removeEventListener('pointermove', handleCustomBgPointerMove);
      cbgMotionRuntime.parallaxListening = false;
      if (cbgMotionRuntime.parallaxRaf) {
        cancelAnimationFrame(cbgMotionRuntime.parallaxRaf);
        cbgMotionRuntime.parallaxRaf = 0;
      }
      resetCustomBgParallaxOffsets();
    } else if (!wantParallax) {
      resetCustomBgParallaxOffsets();
    }

    const wantPulse = Boolean(audioEngine?.isPlaying) && entries.some((e) => e.cfg.audioPulse);
    if (wantPulse && !cbgMotionRuntime.pulseRaf) {
      cbgMotionRuntime.pulseRaf = requestAnimationFrame(runCustomBgAudioPulseFrame);
    } else if (!wantPulse && cbgMotionRuntime.pulseRaf) {
      cancelAnimationFrame(cbgMotionRuntime.pulseRaf);
      cbgMotionRuntime.pulseRaf = 0;
      resetCustomBgPulseOffsets();
    } else if (!wantPulse) {
      resetCustomBgPulseOffsets();
    }
  }

  function applyCustomBackgrounds() {
    const root = document.documentElement;
    const hasMainProcedural = typeof proceduralBgConfig !== 'undefined' && proceduralBgConfig?.main?.mode && proceduralBgConfig.main.mode !== 'none';
    const mainActive = applyCustomBackgroundToStage(
      $('app-custom-bg'),
      customBgConfig.main,
      customBgLocalImages.main,
      { forceProcedural: hasMainProcedural }
    );
    root.setAttribute('data-custom-bg-main', mainActive ? 'on' : 'off');

    // Left Sidebar: Continuous Glass Pass-Through when Match Main is ON & Main is active; else independent
    const useMainForSidebar = customBgConfig.sidebar.matchMain === true;
    root.setAttribute('data-custom-bg-sidebar-border', customBgConfig.sidebar.subtleBorder === false ? 'off' : 'on');
    if (useMainForSidebar && mainActive) {
      root.style.setProperty('--cbg-sidebar-glass-blur', `${customBgConfig.sidebar.blur || 0}px`);
      applyCustomBackgroundToStage($('sidebar-custom-bg'), customBgConfig.sidebar, '', { glassPassThrough: true });
      root.setAttribute('data-custom-bg-sidebar', 'glass');
    } else if (useMainForSidebar) {
      $('sidebar-custom-bg')?.classList.add('hidden');
      root.setAttribute('data-custom-bg-sidebar', 'off');
    } else {
      const sidebarActive = applyCustomBackgroundToStage(
        $('sidebar-custom-bg'),
        customBgConfig.sidebar,
        customBgLocalImages.sidebar
      );
      root.setAttribute('data-custom-bg-sidebar', sidebarActive ? 'on' : 'off');
    }

    // Right Drawers (Lyrics, Queue, Now Playing Rail): Continuous Glass Pass-Through when Match Main is ON
    const useMainForSide = customBgConfig.side.matchMain !== false;
    root.setAttribute('data-custom-bg-side-border', customBgConfig.side.subtleBorder === false ? 'off' : 'on');
    if (useMainForSide && mainActive) {
      root.style.setProperty('--cbg-side-glass-blur', `${customBgConfig.side.blur || 0}px`);
      document.querySelectorAll('.side-custom-bg').forEach((el) => {
        applyCustomBackgroundToStage(el, customBgConfig.side, '', { glassPassThrough: true });
      });
      root.setAttribute('data-custom-bg-side', 'glass');
    } else if (useMainForSide) {
      document.querySelectorAll('.side-custom-bg').forEach((el) => el.classList.add('hidden'));
      root.setAttribute('data-custom-bg-side', 'off');
    } else {
      let sideActive = false;
      document.querySelectorAll('.side-custom-bg').forEach((el) => {
        if (applyCustomBackgroundToStage(el, customBgConfig.side, customBgLocalImages.side)) {
          sideActive = true;
        }
      });
      root.setAttribute('data-custom-bg-side', sideActive ? 'on' : 'off');
    }

    // Sync live preview inside Settings if mounted
    const previewStage = $('settings-cbg-preview')?.querySelector('.cbg-preview-stage');
    if (previewStage) {
      if (customBgEditTarget === 'sidebar' && useMainForSidebar) {
        const glassPreviewCfg = {
          ...customBgConfig.main,
          blur: Math.min(40, (customBgConfig.main.blur || 0) + (customBgConfig.sidebar.blur || 0)),
          gradBlurEnabled: customBgConfig.sidebar.gradBlurEnabled,
          gradBlurDir: customBgConfig.sidebar.gradBlurDir,
          gradBlurIntensity: customBgConfig.sidebar.gradBlurIntensity,
          dimmer: customBgConfig.sidebar.dimmer,
          scrimTint: customBgConfig.sidebar.scrimTint,
        };
        applyCustomBackgroundToStage(previewStage, glassPreviewCfg, customBgLocalImages.main);
      } else if (customBgEditTarget === 'side' && useMainForSide) {
        const glassPreviewCfg = {
          ...customBgConfig.main,
          blur: Math.min(40, (customBgConfig.main.blur || 0) + (customBgConfig.side.blur || 0)),
          gradBlurEnabled: customBgConfig.side.gradBlurEnabled,
          gradBlurDir: customBgConfig.side.gradBlurDir,
          gradBlurIntensity: customBgConfig.side.gradBlurIntensity,
          dimmer: customBgConfig.side.dimmer,
          scrimTint: customBgConfig.side.scrimTint,
        };
        applyCustomBackgroundToStage(previewStage, glassPreviewCfg, customBgLocalImages.main);
      } else if (customBgEditTarget === 'sidebar') {
        applyCustomBackgroundToStage(previewStage, customBgConfig.sidebar, customBgLocalImages.sidebar);
      } else if (customBgEditTarget === 'side') {
        applyCustomBackgroundToStage(previewStage, customBgConfig.side, customBgLocalImages.side);
      } else {
        applyCustomBackgroundToStage(previewStage, customBgConfig.main, customBgLocalImages.main);
      }
    }

    syncCustomBgMotionLoops();
    updateFullscreenBackdropLayers();
    if (typeof syncProceduralBackgrounds === 'function') syncProceduralBackgrounds(true);
  }

  function getActiveCustomBgEditConfig() {
    if (customBgEditTarget === 'sidebar') return customBgConfig.sidebar;
    if (customBgEditTarget === 'side') return customBgConfig.side;
    return customBgConfig.main;
  }

  function renderCustomBgControls() {
    if (!$('settings-custom-bg-section')) return;
    const isSecondary = customBgEditTarget === 'sidebar' || customBgEditTarget === 'side';
    const cfg = getActiveCustomBgEditConfig();
    const matchMain = customBgEditTarget === 'sidebar'
      ? customBgConfig.sidebar.matchMain === true
      : customBgEditTarget === 'side'
        ? customBgConfig.side.matchMain !== false
        : false;

    $('settings-cbg-target-group')?.querySelectorAll('[data-cbg-target-tab]').forEach((btn) => {
      btn.setAttribute('aria-selected', btn.getAttribute('data-cbg-target-tab') === customBgEditTarget ? 'true' : 'false');
    });

    const matchRow = $('settings-cbg-match-main-row');
    if (matchRow) {
      matchRow.classList.toggle('hidden', !isSecondary);
      matchRow.classList.toggle('flex', isSecondary);
    }
    const matchToggle = $('settings-cbg-side-match-main');
    if (matchToggle) matchToggle.checked = matchMain;

    // Continuous Glass pass-through keeps blur, dimmer, and subtle border independently editable!
    show($('settings-cbg-glass-banner'), isSecondary && matchMain);
    show($('settings-cbg-source-wrap'), !(isSecondary && matchMain));

    const sourceCfg = matchMain ? customBgConfig.main : cfg;
    const effectiveLocal = matchMain ? customBgLocalImages.main : customBgLocalImages[customBgEditTarget];
    const usesImage = sourceCfg.mode === 'image' || sourceCfg.mode === 'image-gradient';
    const usesGrad = sourceCfg.mode === 'gradient' || sourceCfg.mode === 'image-gradient';
    const hasMainProcedural = !isSecondary && typeof proceduralBgConfig !== 'undefined' && proceduralBgConfig?.main?.mode && proceduralBgConfig.main.mode !== 'none';
    const isCustomSource = sourceCfg.mode !== 'default' || hasMainProcedural;

    $('settings-cbg-mode-group')?.querySelectorAll('[data-cbg-mode]').forEach((btn) => {
      const active = btn.getAttribute('data-cbg-mode') === cfg.mode;
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });

    show($('settings-cbg-image-panel'), !matchMain && usesImage);
    show($('settings-cbg-crop-btn'), !matchMain && usesImage && Boolean(resolveEffectiveBgImage(cfg, effectiveLocal)));
    show($('settings-cbg-gradient-panel'), !matchMain && usesGrad);
    show($('settings-cbg-effects-panel'), matchMain ? true : isCustomSource);
    show($('settings-cbg-filters-details'), !matchMain && isCustomSource);
    show($('settings-cbg-motion-details'), !matchMain && isCustomSource);
    show($('settings-cbg-aurora-section'), usesGrad);
    show($('settings-cbg-grad-angle-row'), cfg.gradType === 'linear');
    show($('settings-cbg-grad-opacity-row'), cfg.mode === 'image-gradient');
    show($('settings-cbg-grad-blur-controls'), Boolean(cfg.gradBlurEnabled));

    const borderRow = $('settings-cbg-subtle-border-row');
    if (borderRow) {
      borderRow.classList.toggle('hidden', !isSecondary);
      borderRow.classList.toggle('flex', isSecondary);
    }
    if ($('settings-cbg-subtle-border')) {
      $('settings-cbg-subtle-border').checked = cfg.subtleBorder !== false;
    }
    if ($('settings-cbg-blur-label')) {
      $('settings-cbg-blur-label').textContent = matchMain ? 'Glass Backdrop Blur' : 'Uniform Backdrop Blur';
    }

    const urlInput = $('settings-cbg-image-url');
    if (urlInput && document.activeElement !== urlInput) {
      urlInput.value = cfg.imageUrl || '';
    }
    const imgStatus = $('settings-cbg-image-status');
    if (imgStatus) {
      if (cfg.hasLocalImage && effectiveLocal) {
        imgStatus.textContent = 'Active: Uploaded local image (stored offline in browser)';
      } else if (cfg.imageUrl) {
        imgStatus.textContent = `Active URL: ${cfg.imageUrl}`;
      } else {
        imgStatus.textContent = 'No custom image selected — upload a file or paste an https:// URL';
      }
    }

    document.querySelectorAll('[data-cbg-grad-type]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-cbg-grad-type') === cfg.gradType);
    });
    if ($('settings-cbg-grad-c1')) $('settings-cbg-grad-c1').value = cfg.gradColor1;
    if ($('settings-cbg-grad-c2')) $('settings-cbg-grad-c2').value = cfg.gradColor2;
    if ($('settings-cbg-grad-c3')) {
      $('settings-cbg-grad-c3').value = cfg.gradColor3;
      $('settings-cbg-grad-c3').disabled = !cfg.gradUse3;
      $('settings-cbg-grad-c3').classList.toggle('opacity-40', !cfg.gradUse3);
    }
    if ($('settings-cbg-grad-use3')) $('settings-cbg-grad-use3').checked = Boolean(cfg.gradUse3);

    const setRange = (id, val, labelId, suffix) => {
      const el = $(id);
      if (el) {
        el.value = String(val);
        updateSliderFill(el);
      }
      if (labelId && $(labelId)) $(labelId).textContent = `${val}${suffix}`;
    };
    setRange('settings-cbg-grad-angle', cfg.gradAngle, 'settings-cbg-grad-angle-val', '°');
    setRange('settings-cbg-grad-opacity', cfg.gradOpacity, 'settings-cbg-grad-opacity-val', '%');
    setRange('settings-cbg-blur', cfg.blur, 'settings-cbg-blur-val', 'px');
    setRange('settings-cbg-grad-blur-intensity', cfg.gradBlurIntensity, 'settings-cbg-grad-blur-val', 'px');
    setRange('settings-cbg-dimmer', cfg.dimmer, 'settings-cbg-dimmer-val', '%');

    // Filter sliders
    setRange('settings-cbg-brightness', cfg.brightness ?? 100, 'settings-cbg-brightness-val', '%');
    setRange('settings-cbg-contrast', cfg.contrast ?? 100, 'settings-cbg-contrast-val', '%');
    setRange('settings-cbg-saturation', cfg.saturation ?? 100, 'settings-cbg-saturation-val', '%');
    setRange('settings-cbg-hue', cfg.hueRotate ?? 0, 'settings-cbg-hue-val', '°');
    setRange('settings-cbg-vignette', cfg.vignette ?? 0, 'settings-cbg-vignette-val', '%');
    setRange('settings-cbg-grain', cfg.grain ?? 0, 'settings-cbg-grain-val', '%');

    const filtersActive = (cfg.brightness ?? 100) !== 100
      || (cfg.contrast ?? 100) !== 100
      || (cfg.saturation ?? 100) !== 100
      || (cfg.hueRotate ?? 0) !== 0
      || (cfg.vignette ?? 0) > 0
      || (cfg.grain ?? 0) > 0;
    show($('settings-cbg-filters-badge'), filtersActive);

    // Motion toggles & speed/strength sliders
    if ($('settings-cbg-ken-burns-toggle')) $('settings-cbg-ken-burns-toggle').checked = Boolean(cfg.kenBurns);
    show($('settings-cbg-ken-burns-speed-row'), Boolean(cfg.kenBurns));
    setRange('settings-cbg-ken-burns-speed', cfg.kenBurnsSpeed ?? 50, 'settings-cbg-ken-burns-speed-val', '%');

    if ($('settings-cbg-parallax-toggle')) $('settings-cbg-parallax-toggle').checked = Boolean(cfg.mouseParallax);
    show($('settings-cbg-parallax-strength-row'), Boolean(cfg.mouseParallax));
    setRange('settings-cbg-parallax-strength', cfg.mouseParallaxStrength ?? 35, 'settings-cbg-parallax-strength-val', '%');

    if ($('settings-cbg-audio-pulse-toggle')) $('settings-cbg-audio-pulse-toggle').checked = Boolean(cfg.audioPulse);
    show($('settings-cbg-audio-pulse-strength-row'), Boolean(cfg.audioPulse));
    setRange('settings-cbg-audio-pulse-strength', cfg.audioPulseStrength ?? 45, 'settings-cbg-audio-pulse-strength-val', '%');

    if ($('settings-cbg-aurora-toggle')) $('settings-cbg-aurora-toggle').checked = Boolean(cfg.aurora);
    show($('settings-cbg-aurora-speed-row'), Boolean(cfg.aurora) && usesGrad);
    setRange('settings-cbg-aurora-speed', cfg.auroraSpeed ?? 50, 'settings-cbg-aurora-speed-val', '%');

    const motionActive = Boolean(cfg.kenBurns) || Boolean(cfg.mouseParallax) || Boolean(cfg.audioPulse) || (Boolean(cfg.aurora) && usesGrad);
    show($('settings-cbg-motion-badge'), motionActive);

    if ($('settings-cbg-grad-blur-toggle')) {
      $('settings-cbg-grad-blur-toggle').checked = Boolean(cfg.gradBlurEnabled);
    }
    document.querySelectorAll('[data-cbg-grad-blur-dir]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-cbg-grad-blur-dir') === cfg.gradBlurDir);
    });
    document.querySelectorAll('[data-cbg-scrim-tint]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-cbg-scrim-tint') === cfg.scrimTint);
    });

    const modeLabels = {
      default: 'DEFAULT',
      image: 'IMAGE',
      gradient: 'GRADIENT',
      'image-gradient': 'IMG + GRAD',
    };
    const previewTitle = $('settings-cbg-preview-title');
    const previewSub = $('settings-cbg-preview-sub');
    const previewBadge = $('settings-cbg-preview-badge');
    if (previewTitle) {
      if (customBgEditTarget === 'sidebar') {
        previewTitle.textContent = matchMain ? 'Left Sidebar (Continuous Glass)' : 'Left Sidebar (Independent)';
      } else if (customBgEditTarget === 'side') {
        previewTitle.textContent = matchMain ? 'Right Drawers (Continuous Glass)' : 'Right Drawers (Independent)';
      } else {
        previewTitle.textContent = 'Main App Background';
      }
    }
    if (previewSub) {
      if (matchMain) {
        previewSub.textContent = customBgConfig.main.mode === 'default'
          ? 'Main App is Theme Default · Enable a Main App wallpaper to reveal glass pass-through'
          : `Glass Blur ${cfg.blur}px · Dimmer ${cfg.dimmer}% · Border ${cfg.subtleBorder === false ? 'Off' : 'On'}`;
      } else {
        previewSub.textContent = cfg.mode === 'default'
          ? 'Theme Default · Standard theme surface'
          : `Blur ${cfg.blur}px · ${cfg.gradBlurEnabled ? `Edge Blur ${cfg.gradBlurIntensity}px · ` : ''}Dimmer ${cfg.dimmer}%`;
      }
    }
    if (previewBadge) previewBadge.textContent = matchMain ? 'GLASS' : (modeLabels[cfg.mode] || 'DEFAULT');

    applyCustomBackgrounds();
  }

  // ============================================================================
  // PASS 4 — App-Wide Font Changer Studio + Procedural Background Shader Lab
  // ============================================================================
  const FONT_GROUPS = [
    { id: 'default', label: 'Default' },
    { id: 'sans', label: 'Geometric & Neo-Grotesque Sans' },
    { id: 'serif', label: 'Editorial Serif' },
    { id: 'mono', label: 'Monospace & Tech' },
    { id: 'cjk', label: 'Japanese / CJK-Optimized Pairings' },
  ];

  const FONT_LIBRARY = [
    { id: 'default', name: 'System Default', group: 'default', category: 'Built-in Stack', cssStack: '', googleSpec: '', sample: 'Clean built-in typography' },
    { id: 'plus-jakarta-sans', name: 'Plus Jakarta Sans', group: 'sans', category: 'Neo-Grotesque', cssStack: "'Plus Jakarta Sans'", googleSpec: 'Plus+Jakarta+Sans:wght@400;500;600;700', sample: 'Airy & editorial sans' },
    { id: 'inter', name: 'Inter', group: 'sans', category: 'UI Standard', cssStack: "'Inter'", googleSpec: 'Inter:wght@400;500;600;700', sample: 'High-legibility studio UI' },
    { id: 'space-grotesk', name: 'Space Grotesk', group: 'sans', category: 'Technical Sans', cssStack: "'Space Grotesk'", googleSpec: 'Space+Grotesk:wght@400;500;600;700', sample: 'Crisp angular geometry' },
    { id: 'outfit', name: 'Outfit', group: 'sans', category: 'Modern Geometric', cssStack: "'Outfit'", googleSpec: 'Outfit:wght@400;500;600;700', sample: 'Balanced clean display' },
    { id: 'dm-sans', name: 'DM Sans', group: 'sans', category: 'Minimal Sans', cssStack: "'DM Sans'", googleSpec: 'DM+Sans:wght@400;500;600;700', sample: 'Compact architectural feel' },
    { id: 'sora', name: 'Sora', group: 'sans', category: 'Futuristic Sans', cssStack: "'Sora'", googleSpec: 'Sora:wght@400;500;600;700', sample: 'Open futuristic letterforms' },
    { id: 'syne', name: 'Syne', group: 'sans', category: 'Artistic Display', cssStack: "'Syne'", googleSpec: 'Syne:wght@400;500;600;700', sample: 'Distinct wide studio flair' },
    { id: 'manrope', name: 'Manrope', group: 'sans', category: 'Refined Sans', cssStack: "'Manrope'", googleSpec: 'Manrope:wght@400;500;600;700', sample: 'Warm rounded semi-geometric' },
    { id: 'instrument-serif', name: 'Instrument Serif', group: 'serif', category: 'Editorial Serif', cssStack: "'Instrument Serif'", googleSpec: 'Instrument+Serif:ital@0;1', sample: 'High-contrast magazine serif' },
    { id: 'playfair-display', name: 'Playfair Display', group: 'serif', category: 'Classic Transitional', cssStack: "'Playfair Display'", googleSpec: 'Playfair+Display:wght@400;500;600;700', sample: 'Timeless vinyl liner elegance' },
    { id: 'cormorant-garamond', name: 'Cormorant Garamond', group: 'serif', category: 'Delicate Garamond', cssStack: "'Cormorant Garamond'", googleSpec: 'Cormorant+Garamond:wght@400;500;600;700', sample: 'Refined calligraphic curves' },
    { id: 'lora', name: 'Lora', group: 'serif', category: 'Warm Serif', cssStack: "'Lora'", googleSpec: 'Lora:wght@400;500;600;700', sample: 'Smooth contemporary lyric serif' },
    { id: 'jetbrains-mono', name: 'JetBrains Mono', group: 'mono', category: 'Developer Mono', cssStack: "'JetBrains Mono'", googleSpec: 'JetBrains+Mono:wght@400;500;600;700', sample: '01:42 · Lossless 24-bit' },
    { id: 'space-mono', name: 'Space Mono', group: 'mono', category: 'Retro Tech Mono', cssStack: "'Space Mono'", googleSpec: 'Space+Mono:wght@400;700', sample: 'Hardware synth readout' },
    { id: 'ibm-plex-mono', name: 'IBM Plex Mono', group: 'mono', category: 'Precision Mono', cssStack: "'IBM Plex Mono'", googleSpec: 'IBM+Plex+Mono:wght@400;500;600;700', sample: 'Clean industrial telemetry' },
    { id: 'noto-sans-jp', name: 'Noto Sans JP', group: 'cjk', category: 'Japanese Standard', cssStack: "'Noto Sans JP'", googleSpec: 'Noto+Sans+JP:wght@400;500;700', sample: '夜に駆ける / Clear Kanji & Kana' },
    { id: 'zen-kaku-gothic-new', name: 'Zen Kaku Gothic New', group: 'cjk', category: 'Modern JP Gothic', cssStack: "'Zen Kaku Gothic New'", googleSpec: 'Zen+Kaku+Gothic+New:wght@400;500;700', sample: '現代的ゴシック体 / Crisp Lyric JP' },
    { id: 'm-plus-rounded-1c', name: 'M PLUS Rounded 1c', group: 'cjk', category: 'Rounded JP Sans', cssStack: "'M PLUS Rounded 1c'", googleSpec: 'M+PLUS+Rounded+1c:wght@400;500;700', sample: 'やさしい丸ゴシック / Soft CJK' },
  ];

  const FONT_LIBRARY_MAP = Object.fromEntries(FONT_LIBRARY.map((f) => [f.id, f]));

  function createDefaultTypographyConfig() {
    return {
      ui: 'default',
      display: 'default',
      lyrics: 'default',
      uiScale: 100,
      displayTracking: -0.025,
    };
  }

  function readSavedTypographyConfig() {
    const def = createDefaultTypographyConfig();
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.TYPOGRAPHY) || 'null');
      if (raw && typeof raw === 'object') {
        const pickFont = (id) => (FONT_LIBRARY_MAP[id] ? id : 'default');
        const scale = Number(raw.uiScale);
        const track = Number(raw.displayTracking);
        return {
          ui: pickFont(raw.ui),
          display: pickFont(raw.display),
          lyrics: pickFont(raw.lyrics),
          uiScale: Number.isFinite(scale) ? Math.max(85, Math.min(120, Math.round(scale))) : def.uiScale,
          displayTracking: Number.isFinite(track) ? Math.max(-0.04, Math.min(0.06, Math.round(track * 1000) / 1000)) : def.displayTracking,
        };
      }
    } catch {
      // Ignore
    }
    return def;
  }

  let typographyConfig = readSavedTypographyConfig();
  let typographyEditSlot = 'ui';
  let typographyPreviewLoaded = false;

  function saveTypographyConfig() {
    try {
      localStorage.setItem(STORAGE_KEYS.TYPOGRAPHY, JSON.stringify(typographyConfig));
    } catch {
      // Ignore
    }
  }

  function applyTypographyConfig() {
    const root = document.documentElement;
    const baseUiStack = "'Goeist Sans', 'Geist Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const baseDispStack = "'Goeist Serif', 'Geist Serif', Georgia, Cambria, 'Times New Roman', Times, serif";

    const uiFont = FONT_LIBRARY_MAP[typographyConfig.ui] || FONT_LIBRARY[0];
    const dispFont = FONT_LIBRARY_MAP[typographyConfig.display] || FONT_LIBRARY[0];
    const lyricFont = FONT_LIBRARY_MAP[typographyConfig.lyrics] || FONT_LIBRARY[0];

    const uiStack = uiFont.id === 'default' ? baseUiStack : `${uiFont.cssStack}, ${baseUiStack}`;
    const dispStack = dispFont.id === 'default' ? baseDispStack : `${dispFont.cssStack}, ${baseUiStack}`;
    const homeDispStack = dispFont.id === 'default' ? 'var(--font-ui)' : dispStack;
    const lyricStack = lyricFont.id === 'default' ? 'var(--font-ui)' : `${lyricFont.cssStack}, ${baseUiStack}`;

    root.style.setProperty('--font-ui', uiStack);
    root.style.setProperty('--font-sans', uiStack);
    root.style.setProperty('--font-display', dispStack);
    root.style.setProperty('--font-home-display', homeDispStack);
    root.style.setProperty('--font-lyrics', lyricStack);
    root.style.setProperty('--ui-font-scale', (typographyConfig.uiScale / 100).toFixed(2));
    root.style.setProperty('--display-tracking', `${Number(typographyConfig.displayTracking).toFixed(3)}em`);

    const link = $('dynamic-google-fonts-link');
    if (link) {
      const specs = new Set();
      [uiFont, dispFont, lyricFont].forEach((f) => {
        if (f && f.googleSpec) specs.add(f.googleSpec);
      });
      const href = specs.size
        ? `https://fonts.googleapis.com/css2?${Array.from(specs).map((s) => `family=${s}`).join('&')}&display=swap`
        : '';
      if (link.getAttribute('href') !== href) {
        link.href = href;
      }
    }
  }

  function ensureTypographyPreviewFontsLoaded() {
    if (typographyPreviewLoaded) return;
    const link = $('settings-font-preview-link');
    if (!link) return;
    typographyPreviewLoaded = true;
    const specs = FONT_LIBRARY.map((f) => f.googleSpec).filter(Boolean);
    if (specs.length) {
      link.href = `https://fonts.googleapis.com/css2?${specs.map((s) => `family=${s}`).join('&')}&display=swap`;
    }
  }

  function renderTypographyStudio() {
    if (!$('settings-typography-section')) return;
    const cfg = typographyConfig;
    const getFontName = (id) => (FONT_LIBRARY_MAP[id] || FONT_LIBRARY[0]).name;

    if ($('settings-font-slot-label-ui')) $('settings-font-slot-label-ui').textContent = getFontName(cfg.ui);
    if ($('settings-font-slot-label-display')) $('settings-font-slot-label-display').textContent = getFontName(cfg.display);
    if ($('settings-font-slot-label-lyrics')) $('settings-font-slot-label-lyrics').textContent = getFontName(cfg.lyrics);

    $('settings-font-slot-tabs')?.querySelectorAll('[data-font-slot]').forEach((btn) => {
      const active = btn.getAttribute('data-font-slot') === typographyEditSlot;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const activeFontId = cfg[typographyEditSlot] || 'default';
    const gridWrap = $('settings-font-swatch-grid');
    if (gridWrap) {
      if (!gridWrap.dataset.built) {
        gridWrap.dataset.built = 'true';
        gridWrap.innerHTML = FONT_GROUPS.map((grp) => {
          const items = FONT_LIBRARY.filter((f) => f.group === grp.id);
          return `
            <div class="space-y-1.5">
              <div class="text-[10.5px] font-mono uppercase tracking-wider text-zinc-400">${escapeHtml(grp.label)}</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                ${items.map((f) => {
            const previewFam = f.id === 'default' ? "'Goeist Sans', sans-serif" : `${f.cssStack}, sans-serif`;
            return `
                    <button type="button" role="radio" aria-checked="false" data-font-choice="${escapeHtml(f.id)}"
                      class="font-swatch-card photon-visual-card p-2.5 text-left flex items-center gap-2.5 radius-inner transition-colors">
                      <span class="w-9 h-9 shrink-0 rounded-md bg-zinc-950/90 border border-zinc-800 flex items-center justify-center text-base font-semibold text-zinc-100"
                        style="font-family: ${previewFam}">Aa</span>
                      <span class="min-w-0 flex-1">
                        <span class="block text-xs font-medium text-zinc-100 truncate" style="font-family: ${previewFam}">${escapeHtml(f.name)}</span>
                        <span class="block text-[10.5px] text-zinc-400 truncate">${escapeHtml(f.category)}</span>
                      </span>
                    </button>
                  `;
          }).join('')}
              </div>
            </div>
          `;
        }).join('');
      }

      gridWrap.querySelectorAll('[data-font-choice]').forEach((btn) => {
        const active = btn.getAttribute('data-font-choice') === activeFontId;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', active ? 'true' : 'false');
      });
    }

    const scaleInp = $('settings-font-ui-scale');
    if (scaleInp) {
      scaleInp.value = String(cfg.uiScale);
      updateSliderFill(scaleInp);
    }
    if ($('settings-font-ui-scale-val')) $('settings-font-ui-scale-val').textContent = `${cfg.uiScale}%`;

    const trackInp = $('settings-font-display-tracking');
    if (trackInp) {
      trackInp.value = String(cfg.displayTracking);
      updateSliderFill(trackInp);
    }
    if ($('settings-font-display-tracking-val')) {
      const v = Number(cfg.displayTracking);
      $('settings-font-display-tracking-val').textContent = `${v > 0 ? '+' : ''}${v.toFixed(3)}em`;
    }
  }

  // Procedural Background Effects & Shader Lab State
  const BG_RENDER_QUALITY_PRESETS = [
    { value: 0.5, short: '0.5x', label: 'Fast / Battery' },
    { value: 0.75, short: '0.75x', label: 'Balanced' },
    { value: 1.0, short: '1.0x', label: 'Native' },
    { value: 1.5, short: '1.5x', label: 'High / Crisp' },
    { value: 2.0, short: '2.0x', label: 'Ultra Supersampled' },
  ];

  function readSavedBgRenderQuality() {
    try {
      const raw = parseFloat(localStorage.getItem(STORAGE_KEYS.BG_RENDER_QUALITY) || '');
      if (BG_RENDER_QUALITY_PRESETS.some((p) => Math.abs(p.value - raw) < 0.01)) {
        return raw;
      }
    } catch {
      // Ignore
    }
    return 1.0;
  }

  let bgRenderQuality = readSavedBgRenderQuality();

  function renderBgRenderQualityControls() {
    const preset = BG_RENDER_QUALITY_PRESETS.find((p) => Math.abs(p.value - bgRenderQuality) < 0.01) || BG_RENDER_QUALITY_PRESETS[2];
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const eff = (dpr * preset.value).toFixed(dpr === 1 && preset.value % 1 === 0 ? 1 : 2).replace(/\.00$/, '.0');
    document.querySelectorAll('[data-bg-render-quality-badge]').forEach((badge) => {
      badge.textContent = `${preset.short} · ${preset.label} (${eff}x DPR)`;
    });
    document.querySelectorAll('[data-bg-render-quality]').forEach((btn) => {
      const val = parseFloat(btn.getAttribute('data-bg-render-quality') || '1');
      const active = Math.abs(val - preset.value) < 0.01;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function setBgRenderQuality(nextScale) {
    const preset = BG_RENDER_QUALITY_PRESETS.find((p) => Math.abs(p.value - Number(nextScale)) < 0.01) || BG_RENDER_QUALITY_PRESETS[2];
    bgRenderQuality = preset.value;
    try {
      localStorage.setItem(STORAGE_KEYS.BG_RENDER_QUALITY, String(bgRenderQuality));
    } catch {
      // Ignore
    }
    window.ProceduralBgEngine?.setRenderQualityScale?.(bgRenderQuality, false);
    syncProceduralBackgrounds();
    renderBgRenderQualityControls();
  }

  const PBG_MODE_LABELS = {
    none: 'Off',
    'symbol-dither': 'Geometric Symbol Dither',
    gooey: 'Gooey Blobs',
    mosaic: 'Mosaic',
    dotmatrix: 'Dot Matrix',
    'led-matrix': 'LED Pixel Matrix',
    halftone: 'Halftone',
    ascii: 'ASCII Matrix',
    crt: 'CRT Glitch',
    fluted: 'Fluted Glass',
    voronoi: 'Voronoi Glass',
  };

  const PBG_PARAM_SCHEMAS = {
    'symbol-dither': [
      { key: 'cellSize', label: 'Cell Size / Density', type: 'range', min: 7, max: 24, step: 1, unit: 'px' },
      { key: 'symbolWeight', label: 'Symbol Stroke & Scale Weight', type: 'range', min: 0.7, max: 1.6, step: 0.05, decimals: 2, unit: 'x' },
      { key: 'contrast', label: 'Contrast / Gamma', type: 'range', min: 0.6, max: 2.2, step: 0.05, decimals: 2, unit: 'x' },
      { key: 'blackCrush', label: 'Black Crush Threshold', type: 'range', min: 0, max: 40, step: 1, unit: '%' },
      {
        key: 'colorMode', label: 'Color Blend Mode', type: 'select',
        options: [
          { value: 'tint', label: 'Subtle Artwork Tint' },
          { value: 'full', label: 'Full Artwork Color' },
          { value: 'silver', label: 'Pure Monochrome Silver' },
        ],
      },
    ],
    gooey: [
      { key: 'gridSize', label: 'Blob Grid Size', type: 'range', min: 12, max: 96, step: 2, unit: 'px' },
      { key: 'meltStrength', label: 'Melt / Threshold Strength', type: 'range', min: 10, max: 50, step: 1, unit: '' },
      { key: 'blobSpacing', label: 'Blob Spacing', type: 'range', min: 0.5, max: 1.4, step: 0.05, decimals: 2, unit: 'x' },
      { key: 'wobbleSpeed', label: 'Organic Wobble Speed', type: 'range', min: 0, max: 2.0, step: 0.1, decimals: 1, unit: 'x' },
    ],
    mosaic: [
      { key: 'pixelSize', label: 'Pixel Size', type: 'range', min: 4, max: 80, step: 2, unit: 'px' },
      { key: 'gridGap', label: 'Grid Gap', type: 'range', min: 0, max: 8, step: 1, unit: 'px' },
      { key: 'cornerRadius', label: 'Corner Radius', type: 'range', min: 0, max: 50, step: 2, unit: '%' },
      { key: 'posterize', label: 'Color Posterize Levels', type: 'range', min: 2, max: 32, step: 1, unit: '' },
    ],
    dotmatrix: [
      { key: 'dotSpacing', label: 'Dot Spacing', type: 'range', min: 6, max: 40, step: 1, unit: 'px' },
      { key: 'dotScale', label: 'Dot Scale', type: 'range', min: 0.3, max: 1.5, step: 0.05, decimals: 2, unit: 'x' },
      { key: 'ledGlow', label: 'LED Glow Bloom', type: 'range', min: 0, max: 20, step: 1, unit: 'px' },
      { key: 'backdropOpacity', label: 'Dark Backdrop Opacity', type: 'range', min: 0, max: 100, step: 2, unit: '%' },
    ],
    'led-matrix': [
      { key: 'cellPitch', label: 'Grid Pitch', type: 'range', min: 6, max: 24, step: 1, unit: 'px' },
      { key: 'cellGap', label: 'Grid Gap', type: 'range', min: 1, max: 6, step: 1, unit: 'px' },
      { key: 'cornerRadius', label: 'Pixel Corner Radius', type: 'range', min: 0, max: 50, step: 1, unit: '%' },
      { key: 'blackCrush', label: 'Black Crush / Threshold', type: 'range', min: 0, max: 80, step: 1, unit: '%' },
      { key: 'highlightGain', label: 'Highlight Gain', type: 'range', min: 0.5, max: 2.5, step: 0.05, decimals: 2, unit: 'x' },
      {
        key: 'colorMode', label: 'Color Mode', type: 'select',
        options: [
          { value: 'silver', label: 'Monochrome Silver' },
          { value: 'accent', label: 'Accent Tinted' },
          { value: 'original', label: 'Original Image Colors' },
        ],
      },
      { key: 'audioShimmer', label: 'Audio-Reactive Highlight Shimmer', type: 'toggle' },
    ],
    halftone: [
      { key: 'dotFreq', label: 'Dot Frequency', type: 'range', min: 6, max: 32, step: 1, unit: 'px' },
      { key: 'angle', label: 'Screen Angle', type: 'range', min: 0, max: 90, step: 1, unit: '°' },
      { key: 'contrast', label: 'Contrast Curve', type: 'range', min: 0.5, max: 2.5, step: 0.05, decimals: 2, unit: 'x' },
      { key: 'monochrome', label: 'Monochrome Ink (Theme Accent)', type: 'toggle' },
    ],
    ascii: [
      {
        key: 'charset', label: 'Charset Preset', type: 'select',
        options: [
          { value: 'standard', label: 'Standard @#%*+:.' },
          { value: 'katakana', label: 'Katakana ｱｲｳｴｵ' },
          { value: 'binary', label: 'Binary 01' },
        ],
      },
      { key: 'glyphSize', label: 'Glyph Size', type: 'range', min: 8, max: 28, step: 1, unit: 'px' },
      {
        key: 'colorMode', label: 'Color Mode', type: 'select',
        options: [
          { value: 'original', label: 'Original Art Colors' },
          { value: 'neon', label: 'Neon Monochrome' },
        ],
      },
      { key: 'shimmer', label: 'Matrix Shimmer', type: 'range', min: 0, max: 100, step: 5, unit: '%' },
    ],
    crt: [
      { key: 'scanlineDensity', label: 'Scanline Density', type: 'range', min: 2, max: 10, step: 1, unit: 'px' },
      { key: 'scanlineOpacity', label: 'Scanline Opacity', type: 'range', min: 0, max: 80, step: 2, unit: '%' },
      { key: 'rgbSplit', label: 'RGB Split Offset', type: 'range', min: 0, max: 24, step: 1, unit: 'px' },
      { key: 'audioGlitch', label: 'Audio-Reactive Glitch Kick', type: 'toggle' },
    ],
    fluted: [
      { key: 'fluteWidth', label: 'Flute Width', type: 'range', min: 8, max: 80, step: 2, unit: 'px' },
      { key: 'refractionShift', label: 'Refraction Shift', type: 'range', min: 0, max: 40, step: 1, unit: 'px' },
      { key: 'stripAngle', label: 'Strip Angle', type: 'range', min: -45, max: 45, step: 1, unit: '°' },
      { key: 'specular', label: 'Glass Edge Specular Highlight', type: 'range', min: 0, max: 80, step: 2, unit: '%' },
    ],
    voronoi: [
      { key: 'cellCount', label: 'Cell Count', type: 'range', min: 24, max: 300, step: 4, unit: '' },
      { key: 'borderWidth', label: 'Cell Border Width', type: 'range', min: 0, max: 4, step: 0.5, decimals: 1, unit: 'px' },
      { key: 'borderOpacity', label: 'Border Opacity', type: 'range', min: 0, max: 80, step: 2, unit: '%' },
      { key: 'colorJitter', label: 'Color Jitter', type: 'range', min: 0, max: 30, step: 1, unit: '%' },
    ],
  };

  function createDefaultProceduralBgConfig() {
    const defTarget = () => (window.ProceduralBgEngine
      ? window.ProceduralBgEngine.createDefaultTargetConfig()
      : { mode: 'none' });
    return { main: defTarget(), fullscreen: defTarget() };
  }

  function readSavedProceduralBgConfig() {
    const norm = (r) => (window.ProceduralBgEngine ? window.ProceduralBgEngine.normalizeTargetConfig(r) : { mode: 'none' });
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROCEDURAL_BG) || 'null');
      if (raw && typeof raw === 'object') {
        return { main: norm(raw.main), fullscreen: norm(raw.fullscreen) };
      }
    } catch {
      // Ignore
    }
    return createDefaultProceduralBgConfig();
  }

  let proceduralBgConfig = readSavedProceduralBgConfig();
  let proceduralBgEditTarget = 'main';

  function saveProceduralBgConfig() {
    try {
      localStorage.setItem(STORAGE_KEYS.PROCEDURAL_BG, JSON.stringify(proceduralBgConfig));
    } catch {
      // Ignore
    }
  }

  function getProceduralPaletteFallbacks() {
    const pal = state.appearance.palette === 'custom'
      ? (state.appearance.customColors || {})
      : (PALETTE_VARIABLES[state.appearance.palette] || PALETTE_VARIABLES['vela-blue']);
    const primary = pal['--primary'] || pal.primary || '#7085FF';
    const card = pal['--card'] || pal.card || '#1D1D1D';
    const bg = pal['--background'] || pal.background || '#0C0D10';
    return [primary, card, bg];
  }

  function resolveProceduralSourceUrl(targetName) {
    const song = audioEngine?.currentSong;
    const coverId = song?.coverArt || song?.albumId;
    const cachedHd = song ? (readHdArtCache()[getHdArtCacheKey(song)] || '') : '';
    const songArtUrl = cachedHd || (coverId ? client.getCoverArtUrl(coverId, 1200) : '');

    if (targetName === 'main') {
      const mainImg = resolveEffectiveBgImage(customBgConfig.main, customBgLocalImages.main);
      return mainImg || songArtUrl || '';
    }
    if (fullscreenStudioConfig.bgType === 'custom' && fsCustomBgDataUrl) {
      return fsCustomBgDataUrl;
    }
    if (fullscreenStudioConfig.bgType === 'match-main') {
      const mainImg = resolveEffectiveBgImage(customBgConfig.main, customBgLocalImages.main);
      if (mainImg) return mainImg;
    }
    return songArtUrl || '';
  }

  let isSyncingProceduralBg = false;
  let pbgSliderRaf = 0;
  let pbgSliderDebounceTimer = 0;

  function scheduleProceduralSliderSync(mode) {
    const isHeavy = (mode === 'voronoi' || mode === 'symbol-dither') && bgRenderQuality >= 1.5;
    if (isHeavy) {
      clearTimeout(pbgSliderDebounceTimer);
      pbgSliderDebounceTimer = setTimeout(() => {
        pbgSliderDebounceTimer = 0;
        syncProceduralBackgrounds();
      }, 55);
      return;
    }
    if (pbgSliderRaf) return;
    pbgSliderRaf = requestAnimationFrame(() => {
      pbgSliderRaf = 0;
      syncProceduralBackgrounds();
    });
  }

  function syncProceduralBackgrounds(fromApplyCustomBg = false) {
    if (isSyncingProceduralBg) return;
    const engine = window.ProceduralBgEngine;
    if (!engine) return;
    isSyncingProceduralBg = true;
    try {
      engine.configure({
        getBassEnergy: () => (typeof audioEngine?.getBassEnergy === 'function' ? audioEngine.getBassEnergy(0, 14) : 0),
        isMotionPaused: () => isCustomBgMotionBlocked(),
        isAudioPlaying: () => Boolean(audioEngine?.isPlaying),
        renderQualityScale: bgRenderQuality,
      });

      const fallbackColors = getProceduralPaletteFallbacks();
      const mainCfg = proceduralBgConfig.main;
      const fsCfg = proceduralBgConfig.fullscreen;
      const mainHasEffect = Boolean(mainCfg && mainCfg.mode !== 'none');
      const fsHasEffect = Boolean(fsCfg && fsCfg.mode !== 'none');

      const mainStage = $('app-custom-bg');
      if (mainStage) {
        const wasProceduralOn = mainStage.getAttribute('data-procedural-bg') === 'on';
        if (mainHasEffect) {
          mainStage.setAttribute('data-procedural-bg', 'on');
          mainStage.classList.remove('hidden');
          document.documentElement.setAttribute('data-custom-bg-main', 'on');
        } else {
          mainStage.removeAttribute('data-procedural-bg');
        }
        if (wasProceduralOn !== mainHasEffect && !fromApplyCustomBg) {
          applyCustomBackgrounds();
          renderCustomBgControls();
        }
      }

      const fsModal = $('signature-modal');
      if (fsModal) {
        fsModal.setAttribute('data-procedural-bg-fs', fsHasEffect ? 'on' : 'off');
      }

      engine.updateTarget('main', {
        canvas: $('app-procedural-bg-canvas'),
        config: mainCfg,
        sourceUrl: resolveProceduralSourceUrl('main'),
        fallbackColors,
        active: mainHasEffect && !state.signatureOpen,
      });

      engine.updateTarget('fullscreen', {
        canvas: $('sig-procedural-bg-canvas'),
        config: fsCfg,
        sourceUrl: resolveProceduralSourceUrl('fullscreen'),
        fallbackColors,
        active: fsHasEffect && Boolean(state.signatureOpen),
      });

      const fsSummary = $('settings-fs-pbg-summary');
      if (fsSummary) {
        fsSummary.textContent = fsHasEffect
          ? `Active: ${PBG_MODE_LABELS[fsCfg.mode] || fsCfg.mode}`
          : 'Off (Standard Backdrop)';
      }
    } finally {
      isSyncingProceduralBg = false;
    }
  }

  function renderProceduralBgControls() {
    renderBgRenderQualityControls();
    if (!$('settings-procedural-bg-section')) return;
    const targetName = proceduralBgEditTarget === 'fullscreen' ? 'fullscreen' : 'main';
    const cfg = proceduralBgConfig[targetName];
    const mode = cfg?.mode || 'none';

    const bMain = $('settings-pbg-badge-main');
    if (bMain) {
      const m = proceduralBgConfig.main.mode;
      bMain.textContent = m === 'none' ? 'OFF' : (PBG_MODE_LABELS[m] || m).toUpperCase();
    }
    const bFs = $('settings-pbg-badge-fs');
    if (bFs) {
      const m = proceduralBgConfig.fullscreen.mode;
      bFs.textContent = m === 'none' ? 'OFF' : (PBG_MODE_LABELS[m] || m).toUpperCase();
    }

    $('settings-pbg-target-group')?.querySelectorAll('[data-pbg-target]').forEach((btn) => {
      const active = btn.getAttribute('data-pbg-target') === targetName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    $('settings-pbg-mode-grid')?.querySelectorAll('[data-pbg-mode]').forEach((card) => {
      const active = card.getAttribute('data-pbg-mode') === mode;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-checked', active ? 'true' : 'false');
    });

    const panel = $('settings-pbg-params-panel');
    if (!panel) return;
    const schema = PBG_PARAM_SCHEMAS[mode];
    if (!schema || mode === 'none') {
      panel.classList.add('hidden');
      panel.innerHTML = '';
      return;
    }

    panel.classList.remove('hidden');
    const modeParams = cfg[mode] || {};
    const fmtVal = (field, val) => {
      if (field.decimals) return `${Number(val).toFixed(field.decimals)}${field.unit || ''}`;
      return `${val}${field.unit || ''}`;
    };

    panel.innerHTML = `
      <div class="text-xs font-medium text-zinc-200">${escapeHtml(PBG_MODE_LABELS[mode] || mode)} Parameters</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        ${schema.map((field) => {
      const val = modeParams[field.key];
      if (field.type === 'toggle') {
        return `
              <div class="sm:col-span-2 flex items-center justify-between gap-3 pt-1">
                <span class="text-xs text-zinc-200">${escapeHtml(field.label)}</span>
                <label class="vela-switch">
                  <input type="checkbox" data-pbg-param="${escapeHtml(field.key)}" ${val ? 'checked' : ''} />
                  <span class="vela-switch-track"><span class="vela-switch-knob"></span></span>
                </label>
              </div>
            `;
      }
      if (field.type === 'select') {
        return `
              <div class="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs text-zinc-200">${escapeHtml(field.label)}</span>
                <div class="inline-flex flex-wrap p-0.5 bg-zinc-950 border border-zinc-700 radius-inner gap-0.5">
                  ${field.options.map((opt) => `
                    <button type="button" data-pbg-param="${escapeHtml(field.key)}" data-pbg-opt="${escapeHtml(opt.value)}"
                      class="pbg-seg-btn ${val === opt.value ? 'is-active' : ''} px-2.5 py-1 text-[11px] font-medium radius-action transition-colors">
                      ${escapeHtml(opt.label)}
                    </button>
                  `).join('')}
                </div>
              </div>
            `;
      }
      return `
            <div class="space-y-1">
              <div class="flex items-center justify-between text-xs">
                <span class="text-zinc-200">${escapeHtml(field.label)}</span>
                <span data-pbg-val-for="${escapeHtml(field.key)}" class="font-mono text-[11px] text-zinc-400">${escapeHtml(fmtVal(field, val))}</span>
              </div>
              <input type="range" data-pbg-param="${escapeHtml(field.key)}"
                min="${field.min}" max="${field.max}" step="${field.step}" value="${val}"
                class="studio-range w-full" />
            </div>
          `;
    }).join('')}
      </div>
    `;

    panel.querySelectorAll('input[type="range"][data-pbg-param]').forEach((inp) => {
      updateSliderFill(inp);
      inp.addEventListener('input', (e) => {
        const key = inp.getAttribute('data-pbg-param');
        const field = schema.find((f) => f.key === key);
        const raw = parseFloat(e.target.value);
        if (!field || !Number.isFinite(raw)) return;
        const val = field.decimals ? Number(raw.toFixed(field.decimals)) : Math.round(raw);
        proceduralBgConfig[targetName][mode][key] = val;
        updateSliderFill(inp);
        const lbl = panel.querySelector(`[data-pbg-val-for="${key}"]`);
        if (lbl) lbl.textContent = fmtVal(field, val);
        saveProceduralBgConfig();
        scheduleProceduralSliderSync(mode);
      });
    });

    panel.querySelectorAll('input[type="checkbox"][data-pbg-param]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const key = chk.getAttribute('data-pbg-param');
        proceduralBgConfig[targetName][mode][key] = Boolean(e.target.checked);
        saveProceduralBgConfig();
        syncProceduralBackgrounds();
      });
    });

    panel.querySelectorAll('button[data-pbg-param][data-pbg-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-pbg-param');
        const optVal = btn.getAttribute('data-pbg-opt');
        proceduralBgConfig[targetName][mode][key] = optVal;
        panel.querySelectorAll(`button[data-pbg-param="${key}"]`).forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        saveProceduralBgConfig();
        syncProceduralBackgrounds();
      });
    });
  }

  function applyAppearanceTheme() {
    const rawPal = state.appearance.palette;
    const palKey = rawPal === 'custom' || PALETTE_VARIABLES[rawPal] ? rawPal : 'vela-blue';
    const radKey = RADIUS_PRESETS[state.appearance.radius] ? state.appearance.radius : 'vela';
    const bs = ['subtle', 'default', 'strong'].includes(state.appearance.borderStrength)
      ? state.appearance.borderStrength
      : 'default';
    state.appearance.palette = palKey;
    state.appearance.radius = radKey;
    state.appearance.borderStrength = bs;

    const root = document.documentElement;
    const ambientStyle = state.appearance.ambientStyle === 'apple' ? 'apple' : 'vela';
    state.appearance.ambientStyle = ambientStyle;
    root.setAttribute('data-palette', palKey);
    root.setAttribute('data-radius', radKey);
    root.setAttribute('data-border-strength', bs);
    root.setAttribute('data-ambient-style', ambientStyle);

    const toggleAttr = (attr, offVal, isOff) => {
      if (isOff) root.setAttribute(attr, offVal);
      else root.removeAttribute(attr);
    };
    toggleAttr('data-borders-off', 'true', state.appearance.bordersOff);
    toggleAttr('data-motion-paused', 'true', state.appearance.pauseAnimations);
    toggleAttr('data-ambient-mesh', 'off', !state.appearance.ambientMesh);
    toggleAttr('data-ambient-drift', 'off', !state.appearance.ambientDrift);
    toggleAttr('data-effects-glow', 'off', !state.appearance.effectsGlow);
    toggleAttr('data-effects-blur', 'off', !state.appearance.effectsBlur);
    toggleAttr('data-cover-hover', 'off', !state.appearance.coverHover);
    toggleAttr('data-karaoke-sweep', 'off', !state.appearance.karaokeSweep);

    if (palKey === 'custom') {
      CUSTOM_INLINE_VAR_KEYS.forEach((k) => root.style.removeProperty(k));
      const derived = deriveCustomColors(state.appearance.customColors);
      for (const [k, v] of Object.entries(derived)) {
        root.style.setProperty(k, v);
      }
    } else {
      CUSTOM_INLINE_VAR_KEYS.forEach((k) => root.style.removeProperty(k));
    }

    const rad = RADIUS_PRESETS[radKey];
    root.style.setProperty('--radius', rad.outer);
    root.style.setProperty('--radius-inner', rad.inner);

    if (document.body) {
      document.body.dataset.variant = state.appearance.denseRows ? 'dense' : 'comfortable';
    }
    if (typeof lyricsManager?.setWordSweep === 'function') {
      lyricsManager.setWordSweep(state.appearance.karaokeSweep);
    }
    applyPlayerBarConfig();
    syncCustomBgMotionLoops();
    if (typeof syncProceduralBackgrounds === 'function') syncProceduralBackgrounds();
  }

  function updateViewportScale() {
    if (typeof window === 'undefined') return;
    const w = document.documentElement?.clientWidth || window.innerWidth || 1920;
    let scale = 1;
    if (w >= 768) {
      scale = state.sidebarCollapsed
        ? Math.max(0.65, Math.min(1920 / 1735, w / 1735))
        : Math.max(0.65, Math.min(1, w / 1920));
    }
    document.documentElement.style.setProperty('--scale', scale.toFixed(3));
  }

  function triggerCoverFly(sourceEl, targetSelector = '#player-cover-btn') {
    if (!sourceEl || state.appearance.pauseAnimations) return;
    if (window.PlenripAnimations?.coverFly) {
      window.PlenripAnimations.coverFly(sourceEl, targetSelector);
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDuration(seconds) {
    if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '0:00';
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  function formatTotalDuration(seconds) {
    if (!seconds || seconds <= 0) return '0 min';
    const hours = Math.floor(seconds / 3600);
    const mins = Math.max(1, Math.round((seconds % 3600) / 60));
    return hours > 0 ? `${hours} hr ${mins} min` : `${mins} min`;
  }

  function formatRelativeDaysAgo(ms) {
    if (!ms || ms <= 0) return 'Never played';
    const days = Math.max(1, Math.floor((Date.now() - ms) / 86400000));
    if (days >= 365) return `${Math.floor(days / 365)}y ago`;
    if (days >= 30) return `${Math.floor(days / 30)}mo ago`;
    return `${days}d ago`;
  }

  let iconTimer = null;
  function refreshIcons() {
    if (iconTimer) return;
    iconTimer = requestAnimationFrame(() => {
      iconTimer = null;
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    });
  }

  function setIcon(el, name) {
    if (!el || el.getAttribute('data-lucide') === name) return;
    el.setAttribute('data-lucide', name);
    refreshIcons();
  }

  function show(el, visible = true) {
    if (el) el.classList.toggle('hidden', !visible);
  }

  let toastTimer = null;
  function showToast(message) {
    const el = $('toast-banner');
    if (!el) return;
    if (window.PlenripAnimations?.showToast) {
      window.PlenripAnimations.showToast(el, message);
      return;
    }
    el.textContent = message;
    el.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function titleHtml(title, artist = '') {
    return titles.formatDisplayTitleHtml(title, artist);
  }

  function queueTranslations(items) {
    titles.ensureTranslations(items);
  }

  const MODE_ACTIVE = ['bg-emerald-400', 'text-zinc-950', 'font-semibold'];
  function setModeButton(btn, active) {
    MODE_ACTIVE.forEach((c) => btn.classList.toggle(c, active));
    btn.classList.toggle('text-zinc-400', !active);
    btn.classList.toggle('text-zinc-300', false);
    btn.classList.toggle('bg-zinc-900', !active && (btn.classList.contains('norm-mode-btn') || btn.classList.contains('adv-mode-btn')));
    btn.classList.toggle('border-emerald-400', active && (btn.classList.contains('norm-mode-btn') || btn.classList.contains('adv-mode-btn')));
  }

  function setPressed(btn, pressed) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    btn.classList.toggle('text-emerald-400', pressed);
    btn.classList.toggle('border-emerald-400', pressed);
    btn.classList.toggle('text-zinc-400', !pressed);
  }

  function getCustomPlaylistCover(playlistId) {
    if (!playlistId) return '';
    try {
      return localStorage.getItem(`century.playlist.cover.${playlistId}`) || '';
    } catch {
      return '';
    }
  }

  function setCustomPlaylistCover(playlistId, dataUrl) {
    if (!playlistId) return;
    try {
      if (dataUrl) localStorage.setItem(`century.playlist.cover.${playlistId}`, dataUrl);
      else localStorage.removeItem(`century.playlist.cover.${playlistId}`);
    } catch {
      showToast('Image too large for browser storage');
    }
  }

  function formatCompactAge(dateStr) {
    if (!dateStr) return '';
    const ms = Date.parse(dateStr);
    if (!Number.isFinite(ms)) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 3600) return `${Math.max(1, Math.floor(diffSec / 60))}m`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
    const days = Math.floor(diffSec / 86400);
    if (days < 30) return `${days}d`;
    const months = Math.floor(days / 30);
    return months < 12 ? `${months}mo` : `${Math.floor(months / 12)}y`;
  }

  function updateSidebarCounts() {
    const setCnt = (id, val) => {
      const el = $(id);
      if (el) el.textContent = typeof val === 'number' && val > 0 ? String(val) : '';
    };
    const artistsCnt = state.artists?.length || 0;
    const albumsCnt = state.mergedAlbums?.length || state.albumsByType?.newest?.length || 0;
    const songsCnt = state.songs?.length || 0;
    const plCnt = state.playlists?.length || 0;
    const favCnt = state.favouriteSongs?.length || state.starredSongIds?.size || 0;

    setCnt('nav-count-artists', artistsCnt);
    setCnt('nav-count-albums', albumsCnt);
    setCnt('nav-count-songs', songsCnt);
    setCnt('nav-count-playlists', plCnt);
    setCnt('sidebar-playlists-header-count', plCnt);
    setCnt('nav-count-favourites', favCnt);

    // Update Photon sidebar account footer
    const userLabel = (client?.username || '').trim();
    if ($('sidebar-footer-avatar')) {
      $('sidebar-footer-avatar').textContent = (userLabel || 'P').slice(0, 1).toUpperCase();
    }
    if ($('sidebar-footer-name')) {
      $('sidebar-footer-name').textContent = userLabel || 'Settings';
    }
    if ($('sidebar-footer-songs')) {
      $('sidebar-footer-songs').innerHTML = songsCnt > 0
        ? `<span class="font-mono tabular-nums">${songsCnt.toLocaleString()}</span> songs`
        : 'Plenrip Audio';
    }
    // Update Home library summary stats line: "{songs} songs • {artists} artists"
    const homeSub = $('home-subtitle');
    if (homeSub && (songsCnt > 0 || artistsCnt > 0)) {
      const parts = [];
      if (songsCnt > 0) parts.push(`${songsCnt.toLocaleString()} songs`);
      if (artistsCnt > 0) parts.push(`${artistsCnt.toLocaleString()} artists`);
      homeSub.textContent = parts.join(' • ');
    }
  }

  function renderSidebarRecent(albums) {
    const wrap = $('sidebar-recent-section');
    const list = $('sidebar-recent-list');
    if (!wrap || !list) return;
    const items = (albums || []).slice(0, 3);
    show(wrap, items.length > 0 && !state.sidebarCollapsed);
    list.innerHTML = '';
    items.forEach((alb) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'sidebar-nav-btn pressable flex h-8 w-full shrink-0 items-center gap-2.5 rounded-xl px-2 text-left text-zinc-100 hover:bg-zinc-900 cursor-pointer';
      const age = formatCompactAge(alb.created);
      btn.innerHTML = `
        <i data-lucide="disc-3" class="nav-icon w-4 h-4 shrink-0 text-zinc-500"></i>
        <span class="sidebar-label min-w-0 flex-1 truncate text-[13px] leading-5 text-zinc-100">${escapeHtml(alb.name || 'Untitled Album')}</span>
        ${age ? `<span class="sidebar-nav-count shrink-0 font-mono text-xs leading-4 tabular-nums text-zinc-400">${escapeHtml(age)}</span>` : ''}`;
      btn.addEventListener('click', () => openAlbumDetail(alb, 'home'));
      list.appendChild(btn);
    });
    refreshIcons();
  }

  function renderSidebarContinue() {
    const wrap = $('sidebar-continue-section');
    const list = $('sidebar-continue-list');
    if (!wrap || !list) return;
    const currentId = audioEngine?.currentSong?.id || null;
    const localItems = historyStore.getContinueListening(currentId, 3);
    const seen = new Set(localItems.map((i) => i.song?.id).filter(Boolean));
    const combined = [...localItems];
    for (const bm of state.serverBookmarks || []) {
      if (combined.length >= 3) break;
      if (!bm?.entry?.id || bm.entry.id === currentId || seen.has(bm.entry.id)) continue;
      seen.add(bm.entry.id);
      combined.push({
        song: bm.entry,
        positionSeconds: Math.round((bm.position || 0) / 1000),
        durationSeconds: bm.entry.duration || 180,
      });
    }
    show(wrap, combined.length > 0 && !state.sidebarCollapsed);
    list.innerHTML = '';
    combined.slice(0, 3).forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'sidebar-nav-btn pressable flex h-8 w-full shrink-0 items-center gap-2.5 rounded-xl px-2 text-left text-zinc-100 hover:bg-zinc-900 cursor-pointer';
      const pct = Math.max(4, Math.min(98, Math.round((item.positionSeconds / Math.max(1, item.durationSeconds)) * 100)));
      btn.innerHTML = `
        <i data-lucide="play" class="nav-icon w-4 h-4 shrink-0 text-zinc-500"></i>
        <span class="sidebar-label min-w-0 flex-1 truncate text-[13px] leading-5 text-zinc-100">${escapeHtml(item.song.title || 'Untitled')}</span>
        <span class="sidebar-nav-count shrink-0 font-mono text-xs leading-4 tabular-nums text-zinc-400">${pct}%</span>`;
      btn.addEventListener('click', () => {
        audioEngine.playQueue([item.song], 0, {
          shuffle: false,
          startTime: item.positionSeconds,
          source: 'shelf',
          contextName: 'Continue Listening',
        });
      });
      list.appendChild(btn);
    });
    refreshIcons();
  }

  // Cache of verified album cover URLs loaded on the Artist Discography / Album views (keyed by album.id)
  const artistAlbumCoverCache = new Map();

  // Reference 16x16 pixel fingerprint for Navidrome's default blue vinyl placeholder image
  const navidromePlaceholderState = {
    probing: null,
    pixels: null,
  };

  function isPlaceholderCoverValue(val) {
    if (!val || typeof val !== 'string') return true;
    const clean = val.trim();
    if (!clean) return true;
    if (clean.includes(PLACEHOLDER_IMAGE_HASH)) return true;
    if (/placeholder|default[-_]?album|no[-_]?album|no[-_]?cover|default[-_]?cover/i.test(clean)) {
      return true;
    }
    // Navidrome emits "al-<albumId>_0" when an album has no indexed coverArt (zero timestamp)
    if (/^al-[^_]+_0(?:$|\?|&)/i.test(clean) || /[?&]id=al-[^&_]+_0(?:$|&)/i.test(clean)) {
      return true;
    }
    return false;
  }

  function sampleImagePixels16(url) {
    return new Promise((resolve) => {
      if (!url || typeof document === 'undefined') return resolve(null);
      const probeImg = new Image();
      probeImg.crossOrigin = 'anonymous';
      probeImg.onload = () => {
        try {
          if (probeImg.naturalWidth <= 2 || probeImg.naturalHeight <= 2) {
            return resolve(null);
          }
          const canvas = document.createElement('canvas');
          canvas.width = 16;
          canvas.height = 16;
          const ctx = canvas.getContext('2d');
          if (!ctx) return resolve(null);
          ctx.drawImage(probeImg, 0, 0, 16, 16);
          const data = ctx.getImageData(0, 0, 16, 16).data;
          resolve(data);
        } catch {
          resolve(null);
        }
      };
      probeImg.onerror = () => resolve(null);
      probeImg.src = url;
    });
  }

  function getNavidromePlaceholderFingerprint() {
    if (navidromePlaceholderState.pixels) {
      return Promise.resolve(navidromePlaceholderState.pixels);
    }
    if (navidromePlaceholderState.probing) {
      return navidromePlaceholderState.probing;
    }
    const probeUrl = client.getCoverArtUrl('al-__navidrome_placeholder_probe___0', 64);
    navidromePlaceholderState.probing = sampleImagePixels16(probeUrl)
      .then((px) => {
        navidromePlaceholderState.pixels = px;
        return px;
      })
      .catch(() => null);
    return navidromePlaceholderState.probing;
  }

  function matchesBlueVinylPlaceholderGeometry(px) {
    if (!px || px.length < 16 * 16 * 4) return false;
    const getRgb = (x, y) => {
      const idx = (y * 16 + x) * 4;
      return [px[idx], px[idx + 1], px[idx + 2]];
    };
    const colorDiff = (a, b) =>
      Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

    // 1. All 4 outer background corners must be uniform solid dark/neutral gray
    const c1 = getRgb(1, 1);
    const c2 = getRgb(14, 1);
    const c3 = getRgb(1, 14);
    const c4 = getRgb(14, 14);
    if (colorDiff(c1, c2) > 8 || colorDiff(c1, c3) > 8 || colorDiff(c1, c4) > 8) {
      return false;
    }

    // 2. 4 cardinal points on the vinyl disc ring must be symmetrical and distinctly blue-dominant (B > R + 25)
    const rTop = getRgb(8, 4);
    const rBot = getRgb(8, 11);
    const rLeft = getRgb(4, 8);
    const rRight = getRgb(11, 8);
    const isBlueDisc =
      rTop[2] > rTop[0] + 25 &&
      rBot[2] > rBot[0] + 25 &&
      rLeft[2] > rLeft[0] + 25 &&
      rRight[2] > rRight[0] + 25;
    if (!isBlueDisc) return false;

    const ringSymmetric =
      colorDiff(rTop, rBot) < 24 &&
      colorDiff(rLeft, rRight) < 24 &&
      colorDiff(rTop, rLeft) < 28;
    const distinctFromBg = colorDiff(c1, rTop) > 35;

    return ringSymmetric && distinctFromBg;
  }

  async function isNavidromePlaceholderImageUrl(url) {
    if (isPlaceholderCoverValue(url)) return true;
    const px = await sampleImagePixels16(url);
    if (!px) return false;

    const refPx = await getNavidromePlaceholderFingerprint();
    if (refPx && refPx.length === px.length) {
      let totalDiff = 0;
      const channels = 16 * 16 * 3;
      for (let i = 0; i < px.length; i += 4) {
        totalDiff +=
          Math.abs(px[i] - refPx[i]) +
          Math.abs(px[i + 1] - refPx[i + 1]) +
          Math.abs(px[i + 2] - refPx[i + 2]);
      }
      if (totalDiff / channels < 4.5) {
        return true;
      }
    }

    return matchesBlueVinylPlaceholderGeometry(px);
  }

  /**
   * Build ordered fallback cover URLs from an album's tracks (/rest/getCoverArt?id=<track.coverArt>).
   */
  function resolveAlbumTrackFallbackUrls(album, size = 500) {
    const tracks = Array.isArray(album?.song)
      ? album.song
      : Array.isArray(album?._virtualSongs)
        ? album._virtualSongs
        : [];
    const urls = [];
    const pushCoverId = (cid) => {
      if (!cid || isPlaceholderCoverValue(cid)) return;
      const u = client.getCoverArtUrl(cid, size);
      if (u && !urls.includes(u)) urls.push(u);
    };

    // 1. Prefer the first track whose valid coverArt ID differs from the album-level coverArt ID
    const distinctTrack = tracks.find(
      (t) => t && t.coverArt && !isPlaceholderCoverValue(t.coverArt) && t.coverArt !== album?.coverArt
    );
    if (distinctTrack?.coverArt) {
      pushCoverId(distinctTrack.coverArt);
    }

    // 2. First track in album.song that has any valid coverArt ID (tracks[0].coverArt)
    const firstWithCover = tracks.find((t) => t && t.coverArt && !isPlaceholderCoverValue(t.coverArt));
    if (firstWithCover?.coverArt) {
      pushCoverId(firstWithCover.coverArt);
    }

    // 3. Direct Navidrome mediafile coverArt ID (mf-<track.id>) and raw track.id for the first track
    const firstTrack = firstWithCover || tracks[0];
    if (firstTrack?.id) {
      if (!String(firstTrack.id).startsWith('mf-')) {
        pushCoverId(`mf-${firstTrack.id}`);
      }
      pushCoverId(firstTrack.id);
    }

    return {
      trackFallbackUrls: urls,
      firstTrackCoverUrl: urls[0] || '',
      fallbackSongId: firstTrack?.id || null,
    };
  }

  /**
   * Dedicated Album Detail Page Header Cover Resolver:
   * 1. Check if a valid coverArt URL was already loaded/cached from the Artist page view for album.id.
   * 2. Otherwise, use album.coverArt via /rest/getCoverArt.
   * 3. Automatic Track Fallback: If album.coverArt is missing, null, fails to load (onerror), or resolves
   *    to Navidrome's placeholder image, automatically fall back to the first track's artwork
   *    (tracks[0].coverArt or first track in album.song with a valid coverArt ID) via /rest/getCoverArt?id=<track.coverArt>.
   */
  function attachAlbumDetailCover(imgEl, fallbackEl, album, size = 500) {
    if (!imgEl || !album) return;
    imgEl.classList.add('hidden');
    if (fallbackEl) fallbackEl.classList.remove('hidden');
    imgEl.onload = null;
    imgEl.onerror = null;
    imgEl.removeAttribute('src');
    imgEl.dataset.fallbackAttempted = 'false';
    imgEl.dataset.streamFallbackAttempted = 'false';

    const albumId = album.id || '';
    const { trackFallbackUrls, firstTrackCoverUrl, fallbackSongId } = resolveAlbumTrackFallbackUrls(album, size);

    // Priority 1: Valid coverArt URL already loaded/cached from the Artist page view for this album.id
    const artistViewAlbum =
      (Array.isArray(state.currentArtistAlbums) && albumId
        ? state.currentArtistAlbums.find((a) => a && a.id === albumId)
        : null) || null;
    const cachedUrl =
      (albumId && artistAlbumCoverCache.get(albumId)) ||
      album._cachedCoverUrl ||
      artistViewAlbum?._cachedCoverUrl ||
      '';

    // Priority 2: album.coverArt via /rest/getCoverArt (or artistViewAlbum.coverArt if present)
    const rawAlbumCoverId =
      (!isPlaceholderCoverValue(album.coverArt) ? album.coverArt : '') ||
      (!isPlaceholderCoverValue(artistViewAlbum?.coverArt) ? artistViewAlbum.coverArt : '');
    const albumCoverUrl = rawAlbumCoverId ? client.getCoverArtUrl(rawAlbumCoverId, size) : '';

    // Priority 3: Automatic Track Fallback when album.coverArt is missing, null, or a placeholder ID
    let primaryUrl = '';
    let usingTrackFallbackInitially = false;
    if (cachedUrl && !isPlaceholderCoverValue(cachedUrl)) {
      primaryUrl = cachedUrl;
    } else if (albumCoverUrl && !isPlaceholderCoverValue(albumCoverUrl)) {
      primaryUrl = albumCoverUrl;
    } else if (firstTrackCoverUrl) {
      primaryUrl = firstTrackCoverUrl;
      usingTrackFallbackInitially = true;
      imgEl.dataset.fallbackAttempted = 'true';
    }

    const remainingFallbacks = trackFallbackUrls.filter((u) => u && u !== primaryUrl);

    const swapToTrackFallback = async () => {
      // Guarded fallback swap: first swap to the first track's getCoverArt URL, then any remaining candidate
      if (imgEl.dataset.fallbackAttempted !== 'true' && firstTrackCoverUrl && firstTrackCoverUrl !== imgEl.src) {
        imgEl.dataset.fallbackAttempted = 'true';
        const idx = remainingFallbacks.indexOf(firstTrackCoverUrl);
        if (idx >= 0) remainingFallbacks.splice(idx, 1);
        imgEl.src = firstTrackCoverUrl;
        return;
      }

      if (remainingFallbacks.length > 0) {
        imgEl.dataset.fallbackAttempted = 'true';
        const nextUrl = remainingFallbacks.shift();
        if (nextUrl && nextUrl !== imgEl.src) {
          imgEl.src = nextUrl;
          return;
        }
      }

      if (fallbackSongId && imgEl.dataset.streamFallbackAttempted !== 'true') {
        imgEl.dataset.streamFallbackAttempted = 'true';
        const streamUrl = await client.extractCoverFromStream(fallbackSongId);
        if (streamUrl) {
          imgEl.onload = () => {
            imgEl.classList.remove('hidden');
            if (fallbackEl) fallbackEl.classList.add('hidden');
          };
          imgEl.onerror = null;
          imgEl.src = streamUrl;
          return;
        }
      }

      imgEl.onload = null;
      imgEl.onerror = null;
      imgEl.classList.add('hidden');
      if (fallbackEl) fallbackEl.classList.remove('hidden');
    };

    imgEl.onerror = () => {
      swapToTrackFallback();
    };

    imgEl.onload = async () => {
      const loadedSrc = imgEl.currentSrc || imgEl.src || '';
      if (imgEl.naturalWidth <= 2 || isPlaceholderCoverValue(loadedSrc)) {
        swapToTrackFallback();
        return;
      }

      imgEl.classList.remove('hidden');
      if (fallbackEl) fallbackEl.classList.add('hidden');

      // If we haven't fallen back to track art yet (or if additional fallbacks exist), verify Navidrome didn't return its blue vinyl placeholder
      if (
        (!usingTrackFallbackInitially || remainingFallbacks.length > 0) &&
        (firstTrackCoverUrl || remainingFallbacks.length > 0 || fallbackSongId)
      ) {
        const isPlaceholder = await isNavidromePlaceholderImageUrl(loadedSrc);
        if (isPlaceholder) {
          if (albumId && artistAlbumCoverCache.get(albumId) === loadedSrc) {
            artistAlbumCoverCache.delete(albumId);
          }
          swapToTrackFallback();
          return;
        }
      }

      if (albumId && loadedSrc) {
        artistAlbumCoverCache.set(albumId, loadedSrc);
        album._cachedCoverUrl = loadedSrc;
      }
    };

    if (primaryUrl) {
      imgEl.src = primaryUrl;
      if (imgEl.complete && imgEl.naturalWidth > 2) {
        imgEl.classList.remove('hidden');
        if (fallbackEl) fallbackEl.classList.add('hidden');
      }
    } else {
      swapToTrackFallback();
    }
  }

  // Cover art with optional track coverId & stream-header fallback
  function attachCoverImage(imgEl, fallbackEl, coverId, fallbackSongId, size = 300, extraOpts = {}) {
    if (!imgEl) return;
    const fallbackId = fallbackEl?.id || '';
    const resolveFallback = () => {
      if (fallbackEl && fallbackEl.isConnected) return fallbackEl;
      if (fallbackId) return document.getElementById(fallbackId);
      return null;
    };
    const hideFallback = () => {
      const fb = resolveFallback();
      if (fb) fb.classList.add('hidden');
    };
    const showFallback = () => {
      const fb = resolveFallback();
      if (fb) fb.classList.remove('hidden');
    };
    const useFade = Boolean(extraOpts.animateFade);
    if (useFade) {
      window.PlenripAnimations?.prepareCoverCrossfade?.(imgEl);
    }
    imgEl.classList.add('hidden');
    showFallback();
    imgEl.removeAttribute('src');
    imgEl.dataset.fallbackAttempted = 'false';

    const fallbackCoverId = extraOpts.fallbackCoverId || null;
    const cacheAlbumId = extraOpts.cacheAlbumId || null;
    const fallbackCoverUrl =
      fallbackCoverId && !isPlaceholderCoverValue(fallbackCoverId)
        ? client.getCoverArtUrl(fallbackCoverId, size)
        : '';

    const tryFallback = async () => {
      if (
        imgEl.dataset.fallbackAttempted !== 'true' &&
        fallbackCoverUrl &&
        imgEl.src !== fallbackCoverUrl
      ) {
        imgEl.dataset.fallbackAttempted = 'true';
        imgEl.src = fallbackCoverUrl;
        return;
      }
      imgEl.onload = null;
      imgEl.onerror = null;
      if (fallbackSongId) {
        const streamUrl = await client.extractCoverFromStream(fallbackSongId);
        if (streamUrl) {
          imgEl.src = streamUrl;
          imgEl.classList.remove('hidden');
          hideFallback();
          if (useFade) window.PlenripAnimations?.finishCoverCrossfade?.(imgEl);
          if (cacheAlbumId) {
            artistAlbumCoverCache.set(cacheAlbumId, streamUrl);
          }
        }
      }
    };

    const showImg = (url) => {
      if (!url) return;
      let fadeFinished = false;
      const revealLoaded = () => {
        imgEl.classList.remove('hidden');
        hideFallback();
        if (useFade && !fadeFinished) {
          fadeFinished = true;
          window.PlenripAnimations?.finishCoverCrossfade?.(imgEl);
        }
      };
      imgEl.onload = async () => {
        const loadedSrc = imgEl.currentSrc || imgEl.src || url;
        revealLoaded();

        if (cacheAlbumId) {
          const isPlaceholder = await isNavidromePlaceholderImageUrl(loadedSrc);
          if (isPlaceholder) {
            tryFallback();
            return;
          }
          artistAlbumCoverCache.set(cacheAlbumId, loadedSrc);
          if (extraOpts.albumRef) {
            extraOpts.albumRef._cachedCoverUrl = loadedSrc;
          }
        }
      };
      imgEl.onerror = () => {
        tryFallback();
      };
      imgEl.src = url;
      if (imgEl.complete && imgEl.naturalWidth > 0) {
        revealLoaded();
      }
    };

    const validPrimaryId = coverId && !isPlaceholderCoverValue(coverId) ? coverId : fallbackCoverId;
    if (extraOpts.cachedCoverUrl && !isPlaceholderCoverValue(extraOpts.cachedCoverUrl)) {
      showImg(extraOpts.cachedCoverUrl);
    } else if (validPrimaryId && !isPlaceholderCoverValue(validPrimaryId)) {
      showImg(client.getCoverArtUrl(validPrimaryId, size));
    } else if (fallbackSongId) {
      client.extractCoverFromStream(fallbackSongId).then((u) => u && showImg(u));
    }
  }

  // 5-tier artist image resolver: coverArt -> artistImageUrl -> Deezer -> first album cover -> aura placeholder
  const artistImageCache = new Map();

  function probeImage(url) {
    return new Promise((resolve) => {
      if (!url) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth > 2 ? url : null);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  function resolveArtistImage(artist) {
    const key = artist.id || artist.name;
    if (artistImageCache.has(key)) return artistImageCache.get(key);
    const promise = (async () => {
      if (artist.coverArt) {
        const ok = await probeImage(client.getCoverArtUrl(artist.coverArt, 300));
        if (ok) return ok;
      }
      const remote = artist.artistImageUrl;
      if (remote && !String(remote).includes(PLACEHOLDER_IMAGE_HASH)) {
        const ok = await probeImage(remote);
        if (ok) return ok;
      }
      const deezer = await fetchDeezerArtistImageJsonp(artist.name);
      if (deezer) {
        const ok = await probeImage(deezer);
        if (ok) return ok;
      }
      if (artist.id) {
        try {
          const detail = await client.getArtist(artist.id);
          const cover = (detail.album || []).find((a) => a.coverArt)?.coverArt;
          if (cover) {
            const ok = await probeImage(client.getCoverArtUrl(cover, 300));
            if (ok) return ok;
          }
        } catch {
          // fall through to placeholder
        }
      }
      return generateAuraPlaceholder(artist.name || artist.id);
    })();
    artistImageCache.set(key, promise);
    return promise;
  }

  function attachArtistImage(imgEl, fallbackEl, artist) {
    if (!imgEl) return;
    imgEl.classList.add('hidden');
    if (fallbackEl) fallbackEl.classList.remove('hidden');
    resolveArtistImage(artist).then((url) => {
      imgEl.onload = () => {
        imgEl.classList.remove('hidden');
        if (fallbackEl) fallbackEl.classList.add('hidden');
      };
      imgEl.src = url;
    });
  }

  // Listening statistics derived from the local history
  function getPlayStats() {
    const bySong = new Map();
    const byArtist = new Map();
    const byAlbum = new Map();
    const bump = (map, id, at) => {
      if (!id) return;
      const cur = map.get(id) || { count: 0, last: 0 };
      cur.count += 1;
      if (at > cur.last) cur.last = at;
      map.set(id, cur);
    };
    for (const e of historyStore.entries) {
      bump(bySong, e.songId, e.playedAt);
      bump(byArtist, e.artistId, e.playedAt);
      bump(byAlbum, e.albumId, e.playedAt);
    }
    return { bySong, byArtist, byAlbum };
  }

  // ============================================================================
  // Sidebar, Mobile Chrome & Navigation
  // ============================================================================
  const MAIN_VIEWS = [
    'welcome',
    'home',
    'now-playing',
    'search',
    'artists',
    'artist-detail',
    'albums',
    'album-detail',
    'songs',
    'files',
    'playlists',
    'playlist-detail',
    'favourites',
    'history',
  ];
  const DETAIL_ROUTES = ['artist-detail', 'album-detail', 'playlist-detail'];

  function readWalkthroughState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.WALKTHROUGH_STATE);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return {
        status: ['in_progress', 'completed', 'skipped'].includes(parsed.status) ? parsed.status : 'in_progress',
        skippedSteps: Array.isArray(parsed.skippedSteps) ? parsed.skippedSteps.filter((n) => Number.isInteger(n)) : [],
        completedAt: typeof parsed.completedAt === 'number' ? parsed.completedAt : undefined,
      };
    } catch {
      return null;
    }
  }

  function writeWalkthroughState(next) {
    try {
      localStorage.setItem(STORAGE_KEYS.WALKTHROUGH_STATE, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  function needsFirstWalkthrough() {
    if (!client.hasSavedCredentials()) return true;
    const wt = readWalkthroughState();
    return wt?.status === 'in_progress';
  }

  function applySidebarState() {
    const sidebar = $('sidebar');
    if (!sidebar) return;
    sidebar.classList.toggle('sidebar-collapsed', state.sidebarCollapsed);
    document.documentElement.style.setProperty('--sidebar-width', state.sidebarCollapsed ? '56px' : '15rem');
    setIcon($('sidebar-toggle-icon'), state.sidebarCollapsed ? 'panel-left-open' : 'panel-left-close');
    updateViewportScale();
  }

  function toggleSidebar() {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    localStorage.setItem(STORAGE_KEYS.SIDEBAR_COLLAPSED, state.sidebarCollapsed ? 'true' : 'false');
    document.documentElement.style.setProperty('--sidebar-width', state.sidebarCollapsed ? '56px' : '15rem');
    const sidebar = $('sidebar');
    if (window.PlenripAnimations?.animateSidebarWidth && sidebar) {
      window.PlenripAnimations.animateSidebarWidth(sidebar, state.sidebarCollapsed);
      setIcon($('sidebar-toggle-icon'), state.sidebarCollapsed ? 'panel-left-open' : 'panel-left-close');
      updateViewportScale();
    } else {
      applySidebarState();
    }
  }

  function setMobileSidebar(open) {
    const sidebar = $('sidebar');
    if (!sidebar) return;
    if (window.PlenripAnimations?.setMobileSidebar) {
      window.PlenripAnimations.setMobileSidebar(sidebar, $('mobile-sidebar-backdrop'), open);
      return;
    }
    sidebar.classList.toggle('-translate-x-full', !open);
    sidebar.classList.toggle('translate-x-0', open);
    show($('mobile-sidebar-backdrop'), open);
  }

  function navigateTo(route, options = {}) {
    if (!MAIN_VIEWS.includes(route)) route = 'home';
    const fromRoute = state.route;
    const fromEl = $(`view-${fromRoute}`);
    const toEl = $(`view-${route}`);
    const wasWelcome = fromRoute === 'welcome';
    if (fromRoute !== route) {
      state.previousRoute = wasWelcome ? 'home' : fromRoute;
    }
    state.route = route;
    const isWelcome = route === 'welcome';
    setMobileSidebar(false);
    // Multi-select is scoped to one view; leaving it clears the selection
    // so the action bar never acts on songs from a view the user left.
    clearMultiSelect();

    // Hide app chrome during onboarding walkthrough (update chrome BEFORE route transition so shell reveal sees visible chrome)
    show($('sidebar'), !isWelcome);
    show($('bottom-player-bar'), !isWelcome);
    document.documentElement.toggleAttribute('data-player-bar-hidden', isWelcome);
    if (isWelcome) {
      show($('mobile-top-bar'), false);
      show($('mobile-sidebar-backdrop'), false);
      show($('error-banner'), false);
    }

    const main = $('main-content');
    const allViewEls = MAIN_VIEWS.map((v) => $(`view-${v}`));
    if (window.PlenripAnimations?.transitionRoute) {
      window.PlenripAnimations.transitionRoute({
        fromRoute,
        toRoute: route,
        fromEl,
        toEl,
        mainEl: main,
        allViewEls,
        trigger: options.trigger,
        preserveScroll: options.preserveScroll,
        immediate: options.immediate,
        animateSameRoute: options.animateSameRoute,
      });
    } else {
      for (const v of MAIN_VIEWS) {
        show($(`view-${v}`), v === route);
      }
      if (main && !options.preserveScroll) main.scrollTop = 0;
    }

    document.querySelectorAll('.sidebar-nav-btn[data-route]').forEach((btn) => {
      const r = btn.getAttribute('data-route');
      const match =
        r === route ||
        (r === 'artists' && route === 'artist-detail') ||
        (r === 'albums' && route === 'album-detail' && state.albumBackRoute === 'albums') ||
        (r === 'artists' && route === 'album-detail' && state.albumBackRoute === 'artist-detail') ||
        (r === 'playlists' && route === 'playlist-detail');
      btn.classList.toggle('nav-item-active', match);
    });
    // Mobile tab bar active state (same mapping as the sidebar)
    document.querySelectorAll('.mobile-tab-btn[data-route]').forEach((btn) => {
      const r = btn.getAttribute('data-route');
      const match =
        r === route ||
        (r === 'artists' && route === 'artist-detail') ||
        (r === 'albums' && route === 'album-detail' && state.albumBackRoute === 'albums') ||
        (r === 'artists' && route === 'album-detail' && state.albumBackRoute === 'artist-detail') ||
        (r === 'playlists' && route === 'playlist-detail');
      btn.classList.toggle('text-primary', match);
      btn.classList.toggle('text-zinc-400', !match);
      btn.setAttribute('aria-current', match ? 'page' : 'false');
    });
    highlightSidebarPlaylists();

    // Mobile chrome
    const isNp = route === 'now-playing';
    if (!isWelcome) {
      show($('mobile-top-bar'), !isNp);
      $('mobile-top-bar')?.classList.toggle('md:hidden', true);
      const isDetail = DETAIL_ROUTES.includes(route);
      show($('mobile-back-btn'), isDetail);
      show($('mobile-menu-btn'), !isDetail);
      $('bottom-player-bar')?.classList.toggle('max-md:hidden', isNp);
    }

    if (route === 'welcome') initWelcomeView();
    else if (route === 'home') loadHomeView();
    else if (route === 'search') setTimeout(() => $('search-input')?.focus({ preventScroll: true }), 40);
    else if (route === 'artists') libraryViews.artists.load();
    else if (route === 'albums') libraryViews.albums.load();
    else if (route === 'songs') libraryViews.songs.load();
    else if (route === 'files') loadFilesView();
    else if (route === 'playlists') loadPlaylistsView();
    else if (route === 'favourites') loadFavouritesView();
    else if (route === 'history') void loadHistoryView();
    else if (route === 'now-playing') renderNowPlaying();

    updateLyricsVisibilityDependents();
    refreshIcons();
  }

  function goBack() {
    const r = state.route;
    if (r === 'welcome') return;
    if (r === 'album-detail') navigateTo(state.albumBackRoute || 'albums', { preserveScroll: true });
    else if (r === 'artist-detail') navigateTo('artists', { preserveScroll: true });
    else if (r === 'playlist-detail') navigateTo('playlists', { preserveScroll: true });
    else navigateTo(state.previousRoute && state.previousRoute !== 'now-playing' && state.previousRoute !== 'welcome' ? state.previousRoute : 'home');
  }

  // ============================================================================
  // Reusable UI builders: track rows, media cards
  // ============================================================================
  function isCurrentSong(song) {
    return Boolean(audioEngine?.currentSong && audioEngine.currentSong.id === song.id);
  }

  function updateRowActiveState(row) {
    const id = row.getAttribute('data-song-id');
    const current = audioEngine?.currentSong?.id === id;
    const playing = current && Boolean(audioEngine?.isPlaying);
    row.setAttribute('data-active', current ? 'true' : 'false');
    const idx = row.querySelector('.row-index');
    if (idx) {
      const num = escapeHtml(idx.getAttribute('data-num'));
      idx.innerHTML = `<span class="${current ? 'text-primary' : 'text-zinc-400'}">${num}</span>`;
    }
    const titleEl = row.querySelector('.row-title');
    if (titleEl) {
      titleEl.classList.toggle('text-primary', current);
      titleEl.classList.toggle('text-zinc-100', !current);
    }
    const eq = row.querySelector('.row-playing-indicator');
    if (eq) {
      eq.classList.toggle('hidden', !current);
      eq.classList.toggle('is-paused', !playing);
    }
    const stateLabel = row.querySelector('.row-playing-label');
    if (stateLabel) {
      stateLabel.classList.toggle('hidden', !current);
      stateLabel.textContent = playing ? 'Playing' : 'Paused';
    }
  }

  function refreshRowHighlights() {
    document.querySelectorAll('[data-song-id]').forEach(updateRowActiveState);
    refreshIcons();
  }

  function refreshStarButtons() {
    document.querySelectorAll('[data-star-song-id]').forEach((btn) => {
      const starred = state.starredSongIds.has(btn.getAttribute('data-star-song-id'));
      btn.classList.toggle('press-toggle-active', starred);
      btn.classList.toggle('text-primary', starred);
      btn.classList.toggle('text-zinc-400', !starred);
      if (btn.hasAttribute('data-hover-star')) {
        btn.classList.toggle('sm:opacity-0', !starred);
        btn.classList.toggle('sm:group-hover:opacity-100', !starred);
        btn.classList.toggle('opacity-100', starred);
      }
      const icon = btn.querySelector('svg, i');
      if (icon) icon.classList.toggle('fill-current', starred);
    });
  }

  function createTrackRowElement(song, index, queueContext, options = {}) {
    if (song.starred) state.starredSongIds.add(song.id);
    const isStarred = state.starredSongIds.has(song.id);

    const row = document.createElement('div');
    row.setAttribute('data-song-id', song.id);
    row.__song = song;
    row.draggable = true;
    row.className =
      'song-row pressable group relative flex items-center justify-between gap-3 px-3 py-2.5 sm:px-4 text-zinc-300 cursor-pointer select-none';
    if (options.selectable && state.multiSelect.has(song.id)) {
      row.classList.add('song-row-selected');
    }

    row.addEventListener('dragstart', (e) => {
      const selectedIds =
        state.multiSelect.has(song.id) && state.multiSelect.size > 0
          ? [...state.multiSelect]
          : [song.id];
      e.dataTransfer?.setData('application/x-plenrip-songs', JSON.stringify(selectedIds));
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copyMove';
    });

    const left = document.createElement('div');
    left.className = 'flex items-center gap-3 sm:gap-4 min-w-0 flex-1 pr-2';

    if (options.selectable) {
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'multi-select-checkbox shrink-0 w-4 h-4 cursor-pointer';
      cb.setAttribute('data-multi-select-checkbox', 'true');
      cb.setAttribute('data-song-id', song.id);
      cb.setAttribute('aria-label', `Select ${song.title || 'track'}`);
      cb.checked = state.multiSelect.has(song.id);
      cb.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleMultiSelect(song, options.selectScope || state.route);
      });
      left.appendChild(cb);
      row.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          toggleMultiSelect(song, options.selectScope || state.route);
        }
      });
    }

    const rawNum = options.showTrackNumber && song.track ? song.track : index + 1;
    const paddedNum = String(rawNum).padStart(2, '0');
    const idxBtn = document.createElement('button');
    idxBtn.type = 'button';
    idxBtn.className = 'row-index w-6 sm:w-8 flex items-center justify-end shrink-0 text-xs font-mono tabular-nums text-zinc-400';
    idxBtn.setAttribute('aria-label', `Play ${song.title || 'track'}`);
    idxBtn.setAttribute('data-num', paddedNum);

    let coverWrap = null;
    if (options.showCover !== false) {
      coverWrap = document.createElement('div');
      coverWrap.className = 'song-row-cover w-9 h-9 bg-zinc-950 border border-zinc-700 overflow-hidden shrink-0 flex items-center justify-center relative radius-inner';
      const img = document.createElement('img');
      img.alt = '';
      img.className = 'hidden w-full h-full object-cover';
      const fb = document.createElement('div');
      fb.setAttribute('data-cover-fallback', '');
      fb.className = 'absolute inset-0 text-zinc-400 flex items-center justify-center pointer-events-none';
      fb.innerHTML = '<i data-lucide="music" class="w-3.5 h-3.5"></i>';
      const overlay = document.createElement('span');
      overlay.setAttribute('aria-hidden', 'true');
      overlay.className = 'absolute inset-0 flex items-center justify-center bg-black/40 text-zinc-100 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none';
      overlay.innerHTML = '<i data-lucide="play" class="w-3.5 h-3.5 fill-current"></i>';
      coverWrap.appendChild(img);
      coverWrap.appendChild(fb);
      coverWrap.appendChild(overlay);
      attachCoverImage(img, fb, song.coverArt || song.albumId, song.id, 100);
    }

    const handlePlayClick = () => {
      if (!isCurrentSong(song) && coverWrap) {
        triggerCoverFly(coverWrap, '#player-cover-btn');
      }
      if (typeof options.onActivated === 'function') options.onActivated(song);
      playOrToggle(song, queueContext, index, {
        contextName: options.contextName,
        source: options.source,
      });
    };

    idxBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handlePlayClick();
    });
    if (options.showIndex !== false) left.appendChild(idxBtn);
    if (coverWrap) left.appendChild(coverWrap);

    const textWrap = document.createElement('div');
    textWrap.className = 'song-row-meta-stack min-w-0 flex-1';

    const titleLine = document.createElement('div');
    titleLine.className = 'song-row-title-wrap flex items-center gap-2 min-w-0';

    const titleBtn = document.createElement('button');
    titleBtn.type = 'button';
    titleBtn.className = 'row-title block max-w-full truncate text-[13px] leading-5 text-left font-medium tracking-[-0.01em] text-zinc-100';
    titleBtn.innerHTML = titleHtml(song.title || 'Untitled Track', song.artist);
    titleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handlePlayClick();
    });

    const eq = document.createElement('span');
    eq.className = 'row-playing-indicator playing-indicator hidden';
    eq.setAttribute('aria-hidden', 'true');
    eq.innerHTML = '<span></span><span></span><span></span>';

    const playingText = document.createElement('span');
    playingText.className = 'row-playing-label hidden shrink-0 select-none font-sans text-[11px] leading-none text-zinc-400';
    playingText.textContent = 'Playing';

    titleLine.appendChild(titleBtn);
    titleLine.appendChild(eq);
    titleLine.appendChild(playingText);

    const subLine = document.createElement('div');
    subLine.className = 'song-row-subtitle flex items-center gap-1.5 text-xs tracking-[-0.015em] text-zinc-400 truncate mt-0.5';
    const artistBtn = document.createElement('button');
    artistBtn.type = 'button';
    artistBtn.className = 'min-w-0 truncate text-left hover:text-zinc-100 hover:underline transition-colors';
    artistBtn.textContent = song.artist || 'Unknown Artist';
    artistBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (song.artistId) openArtistDetail(song.artistId);
    });
    subLine.appendChild(artistBtn);

    if (options.showAlbum !== false && song.album) {
      const dot = document.createElement('span');
      dot.textContent = '•';
      subLine.appendChild(dot);
      const albumBtn = document.createElement('button');
      albumBtn.type = 'button';
      albumBtn.className = 'min-w-0 truncate text-left hover:text-zinc-100 hover:underline transition-colors';
      albumBtn.textContent = song.album;
      albumBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (song.albumId) openAlbumDetail(song.albumId, state.route);
      });
      subLine.appendChild(albumBtn);
    }

    if (options.subtitleNote) {
      const dot = document.createElement('span');
      dot.textContent = '•';
      subLine.appendChild(dot);
      const noteSpan = document.createElement('span');
      noteSpan.className = 'font-mono tabular-nums text-zinc-400 shrink-0';
      noteSpan.textContent = options.subtitleNote;
      subLine.appendChild(noteSpan);
    }

    textWrap.appendChild(titleLine);
    textWrap.appendChild(subLine);
    left.appendChild(textWrap);

    const right = document.createElement('div');
    right.className = 'flex items-center gap-2 sm:gap-3 shrink-0';

    if (options.badgeText || options.extraRightText) {
      const badge = document.createElement('span');
      badge.className = 'hidden sm:inline-block font-mono tabular-nums text-xs text-zinc-400';
      badge.textContent = options.badgeText || options.extraRightText;
      right.appendChild(badge);
    }

    if (options.showStar !== false) {
      const starBtn = document.createElement('button');
      starBtn.type = 'button';
      starBtn.setAttribute('data-star-song-id', song.id);
      starBtn.setAttribute('data-hover-star', 'true');
      starBtn.setAttribute('aria-label', 'Star track');
      starBtn.title = 'Star track';
      starBtn.className = `h-8 w-8 flex items-center justify-center radius-action transition-all ${isStarred
        ? 'press-toggle-active text-primary opacity-100'
        : 'text-zinc-400 hover:text-zinc-100 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100'
        }`;
      starBtn.innerHTML = `<i data-lucide="star" class="w-3.5 h-3.5 ${isStarred ? 'fill-current' : ''}"></i>`;
      starBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleStarTrack(song);
      });
      right.appendChild(starBtn);
    }

    const durSpan = document.createElement('span');
    durSpan.className = 'w-14 text-right text-xs font-mono tabular-nums text-zinc-400';
    durSpan.textContent = formatDuration(song.duration);
    right.appendChild(durSpan);

    const actionsGroup = document.createElement('div');
    actionsGroup.className = 'flex items-center gap-1 sm:gap-1.5';

    if (options.showEnqueue !== false) {
      const qBtn = document.createElement('button');
      qBtn.type = 'button';
      qBtn.title = 'Add to queue';
      qBtn.setAttribute('aria-label', 'Add to queue');
      qBtn.className = 'pressable px-2 py-0.5 text-xs font-sans bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800 hover:border-zinc-500 radius-action transition-colors';
      qBtn.textContent = '+Q';
      qBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (coverWrap) triggerCoverFly(coverWrap, '#btn-queue');
        audioEngine.addToQueue(song);
        showToast(`Added "${song.title}" to queue`);
      });
      actionsGroup.appendChild(qBtn);
    }

    if (typeof options.onRemoveFromPlaylist === 'function') {
      const remBtn = document.createElement('button');
      remBtn.type = 'button';
      remBtn.title = 'Remove from playlist';
      remBtn.className = 'h-8 w-8 flex items-center justify-center text-zinc-400 hover:text-[#f0605a] radius-action';
      remBtn.innerHTML = '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i>';
      remBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        options.onRemoveFromPlaylist(index);
      });
      actionsGroup.appendChild(remBtn);
    }

    if (typeof options.onMoveTrack === 'function') {
      const total = Array.isArray(queueContext) ? queueContext.length : 0;
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.title = 'Move up (Alt+Up)';
      upBtn.setAttribute('aria-label', 'Move track up');
      upBtn.disabled = index <= 0;
      upBtn.className = `p-1 text-zinc-400 hover:text-zinc-100 disabled:opacity-30 disabled:pointer-events-none ${index <= 0 ? 'opacity-30' : ''}`;
      upBtn.innerHTML = '<i data-lucide="chevron-up" class="w-4 h-4"></i>';
      upBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        options.onMoveTrack(index, index - 1);
      });
      actionsGroup.appendChild(upBtn);
      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.title = 'Move down (Alt+Down)';
      downBtn.setAttribute('aria-label', 'Move track down');
      downBtn.disabled = index >= total - 1;
      downBtn.className = `p-1 text-zinc-400 hover:text-zinc-100 disabled:opacity-30 disabled:pointer-events-none ${index >= total - 1 ? 'opacity-30' : ''}`;
      downBtn.innerHTML = '<i data-lucide="chevron-down" class="w-4 h-4"></i>';
      downBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        options.onMoveTrack(index, index + 1);
      });
      actionsGroup.appendChild(downBtn);
      row.setAttribute('tabindex', '0');
      row.addEventListener('keydown', (e) => {
        if (!e.altKey) return;
        if (e.key === 'ArrowUp' && index > 0) {
          e.preventDefault();
          options.onMoveTrack(index, index - 1);
        } else if (e.key === 'ArrowDown' && index < total - 1) {
          e.preventDefault();
          options.onMoveTrack(index, index + 1);
        }
      });
    }

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.title = 'Track options';
    menuBtn.setAttribute('aria-label', 'More actions for track');
    menuBtn.className = 'h-8 w-8 flex items-center justify-center text-zinc-400 hover:text-zinc-100 radius-action';
    menuBtn.innerHTML = '<i data-lucide="more-horizontal" class="w-4 h-4"></i>';
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openTrackContextMenu(e, song, null);
    });
    actionsGroup.appendChild(menuBtn);
    right.appendChild(actionsGroup);

    row.appendChild(left);
    row.appendChild(right);
    row.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey) return;
      handlePlayClick();
    });
    updateRowActiveState(row);
    return row;
  }

  function inferRouteContext() {
    if (state.route === 'album-detail' && state.currentAlbum) {
      return { contextName: state.currentAlbum.name || 'Album', source: 'album' };
    }
    if (state.route === 'playlist-detail' && state.currentPlaylist) {
      return { contextName: state.currentPlaylist.name || 'Playlist', source: 'playlist' };
    }
    if (state.route === 'artist-detail' && state.currentArtist) {
      return { contextName: state.currentArtist.name || 'Artist', source: 'artist' };
    }
    if (state.route === 'favourites') {
      return { contextName: 'Favourite Songs', source: 'playlist' };
    }
    if (state.route === 'songs') {
      return { contextName: 'Songs', source: 'other' };
    }
    if (state.route === 'search') {
      return { contextName: 'Search Results', source: 'search' };
    }
    if (state.route === 'home') {
      return { contextName: 'Home Mix', source: 'shelf' };
    }
    return { contextName: '', source: 'other' };
  }

  function playOrToggle(song, queueContext, index, extraOptions = {}) {
    if (isCurrentSong(song)) {
      audioEngine.togglePlayPause();
      return;
    }
    const queue = queueContext && queueContext.length > 0 ? queueContext : [song];
    const idx = typeof index === 'number' && queue[index]?.id === song.id ? index : queue.findIndex((s) => s.id === song.id);
    const inferred = inferRouteContext();
    audioEngine.playQueue(queue, Math.max(0, idx), {
      shuffle: false,
      contextName: extraOptions.contextName ?? inferred.contextName,
      source: extraOptions.source ?? inferred.source,
    });
  }

  function playSongs(songs, { shuffle = false, contextName, source } = {}) {
    if (!songs || songs.length === 0) {
      showToast('Nothing to play');
      return;
    }
    const inferred = inferRouteContext();
    audioEngine.playQueue(songs, 0, {
      shuffle,
      contextName: contextName ?? inferred.contextName,
      source: source ?? inferred.source,
    });
  }

  // ============================================================================
  // Photon Discovery Radio Engine + Fallback
  // ============================================================================
  function normalizeRadioTrack(entry, libraryById = null) {
    if (!entry) return null;
    // Unwrap Photon Discovery radio wrapper { song, slot, why, score } or nested Subsonic { song }
    let raw = entry;
    if (typeof raw === 'string') {
      raw = libraryById?.get(raw) || (state.songs || []).find((s) => s?.id === raw) || null;
    } else if (raw && typeof raw === 'object' && raw.song && typeof raw.song === 'object') {
      raw = raw.song;
    }
    if (!raw || typeof raw !== 'object') return null;

    const id = raw.id !== undefined && raw.id !== null ? String(raw.id).trim() : '';
    if (!id) return null;

    const libMatch = libraryById?.get(id) || (state.songs || []).find((s) => s?.id === id) || null;
    const merged = libMatch ? { ...libMatch, ...raw } : raw;
    const title = String(merged.title || merged.name || libMatch?.title || '').trim();
    if (!title) return null;

    return {
      ...merged,
      id,
      title,
      artist: String(merged.artist || libMatch?.artist || 'Unknown Artist').trim() || 'Unknown Artist',
      album: String(merged.album || libMatch?.album || '').trim(),
      coverArt: merged.coverArt || libMatch?.coverArt || merged.albumId || libMatch?.albumId || '',
      duration: Number.isFinite(Number(merged.duration)) ? Number(merged.duration) : (Number(libMatch?.duration) || 0),
    };
  }

  async function generateRadioTracks(seed, limit = 25, excludeIds = []) {
    if (!seed) return [];
    const D = window.PlenripDiscovery;
    const lib = (state.songs && state.songs.length > 0 ? state.songs : null) || (await loadAllSongs().catch(() => []));
    const libById = new Map((lib || []).filter((s) => s?.id).map((s) => [String(s.id), s]));
    const cleanSeed = normalizeRadioTrack(seed, libById);
    if (!cleanSeed) return [];

    const exclude = new Set([cleanSeed.id, ...(excludeIds || []).map((x) => String(x || ''))]);
    const collectNormalized = (items, maxCount = limit) => {
      const seen = new Set();
      const result = [];
      for (const item of items || []) {
        const track = normalizeRadioTrack(item, libById);
        if (!track || exclude.has(track.id) || seen.has(track.id)) continue;
        seen.add(track.id);
        result.push(track);
        if (result.length >= maxCount) break;
      }
      return result;
    };

    // Primary: Photon 3-window taste + ItemKNN co-occurrence + Subsonic similarity + RRF + MMR
    if (D?.generateRadioQueue) {
      try {
        if (lib.length > 0) {
          const radioRes = await D.generateRadioQueue({
            seed: cleanSeed,
            library: [...lib],
            client,
            limit,
            excludeIds: [...exclude],
            adventurousness: state.discoverySettings.adventurousness || 'balanced',
            starredIdsSet: state.starredSongIds,
            consecutiveSkips: audioEngine?.sessionSkipStreak || 0,
            consecutiveDeepCutCompletions: audioEngine?.sessionDeepCutStreak || 0,
            explorationSuppressed: Boolean(audioEngine?.explorationSuppressed),
          });
          if (Array.isArray(radioRes?.tracks) && radioRes.tracks.length > 0) {
            // Unwrap { song, slot, why, score } entries and normalize every track before returning
            const normalized = collectNormalized(radioRes.tracks, limit);
            if (normalized.length > 0) {
              return normalized;
            }
          }
        }
      } catch {
        // Fall through to Subsonic similar-songs / artist / genre fallback
      }
    }

    // Fallback: Subsonic similar songs -> same artist -> similar artists -> same genre -> library
    const out = [];
    const seen = new Set();
    const pushAll = (songs) => {
      for (const raw of songs || []) {
        const s = normalizeRadioTrack(raw, libById);
        if (!s || exclude.has(s.id) || seen.has(s.id)) continue;
        seen.add(s.id);
        out.push(s);
      }
    };

    if (client?.getSimilarSongs2) {
      try {
        pushAll(await client.getSimilarSongs2(cleanSeed.id, limit));
      } catch {
        // Ignore
      }
    }

    const artistSongs = async (artistId) => {
      try {
        const artist = await client.getArtist(artistId);
        const songs = [];
        for (const alb of artist.album || []) {
          const detail = await client.resolveAlbumSongs(alb).catch(() => null);
          songs.push(...(detail?.song || []));
        }
        return songs;
      } catch {
        return [];
      }
    };

    const seedArtistId = cleanSeed.artistId || '';
    const seedArtistName = String(cleanSeed.artist || '').toLowerCase();
    if (out.length < limit) {
      // First check in-memory library for fast same-artist matches
      if (lib.length > 0 && (seedArtistId || seedArtistName)) {
        const sameArtistLib = lib.filter(
          (s) =>
            (seedArtistId && s.artistId === seedArtistId) ||
            (seedArtistName && String(s.artist || '').toLowerCase() === seedArtistName)
        );
        pushAll(sameArtistLib);
      }
      if (seedArtistId && out.length < limit) {
        pushAll(await artistSongs(seedArtistId));
      }
    }

    const similarBefore = out.length;
    if (seedArtistId && out.length < limit) {
      try {
        const info = await client.getArtistInfo2(seedArtistId);
        const similars = (info?.similarArtist || []).filter((a) => a?.id).slice(0, 5);
        const libraryArtists = await loadAllArtists().catch(() => []);
        const byName = new Map(libraryArtists.map((a) => [String(a.name || '').toLowerCase(), a]));
        for (const sim of similars) {
          if (out.length >= limit) break;
          const local = byName.get(String(sim.name || '').toLowerCase());
          const simId = local?.id || sim.id;
          if (!simId) continue;
          pushAll((await artistSongs(simId)).slice(0, 4));
        }
      } catch {
        // Ignore
      }
    }

    // Same-genre fallback from library
    const seedGenre = String(cleanSeed.genre || '').trim().toLowerCase();
    if (seedGenre && out.length < limit && lib.length > 0) {
      const sameGenre = lib.filter((s) => String(s.genre || '').trim().toLowerCase() === seedGenre);
      pushAll(balancedShuffle(sameGenre).slice(0, limit));
    }

    const similarAdded = out.length - similarBefore;
    if (similarAdded === 0 && out.length < limit) {
      try {
        const top = historyStore.getListenAgain(libById, limit) || [];
        pushAll(top.map((t) => t.song).filter(Boolean));
      } catch {
        // Ignore
      }
    }

    if (out.length < limit && lib.length > 0) {
      pushAll(balancedShuffle(lib).slice(0, limit));
    }

    const shuffled = out.length > 1 ? [out[0], ...balancedShuffle(out.slice(1))] : out;
    return shuffled.slice(0, limit);
  }

  async function startRadio(seed, labelOverride = '') {
    const libById = new Map((state.songs || []).filter((s) => s?.id).map((s) => [String(s.id), s]));
    const cleanSeed = normalizeRadioTrack(seed, libById);
    if (!cleanSeed) return;
    const label = labelOverride || cleanSeed.title || 'Radio';
    showToast(`Starting radio from "${label}"...`);
    const tracks = await generateRadioTracks(cleanSeed, 25);
    if (tracks.length === 0) {
      showToast('No similar tracks found for radio');
      return;
    }
    audioEngine.playQueue([cleanSeed, ...tracks], 0, {
      shuffle: false,
      source: 'radio',
      origin: 'autoplay',
      seedFirstTrack: true,
      contextName: `${label} Radio`,
    });
    renderQueueViews(true);
  }

  async function startPersonalRadio() {
    try {
      const songs = state.songs || (await loadAllSongs().catch(() => []));
      let seed = audioEngine?.currentSong || null;
      if (!seed && state.favouriteSongs.length > 0) {
        seed = state.favouriteSongs[Math.floor(Math.random() * state.favouriteSongs.length)];
      }
      if (!seed && songs.length > 0) {
        const withPlays = songs.filter((s) => (s.playCount || 0) > 0);
        const pool = withPlays.length > 0 ? withPlays : songs;
        seed = pool[Math.floor(Math.random() * pool.length)];
      }
      if (!seed) {
        const rand = await client.getRandomSongs(5).catch(() => []);
        seed = rand[0] || null;
      }
      if (!seed) {
        showToast('Add tracks to your library to start Personal Radio');
        return;
      }
      await startRadio(seed, 'Personal');
    } catch (err) {
      showToast(`Could not start radio: ${err.message}`);
    }
  }

  // Generic media card (Photon MediaCard: layout='card' | 'row' | 'fixed')
  function createMediaCard(opts) {
    const layout = opts.layout || 'card';
    const card = document.createElement('div');
    if (layout === 'row') {
      card.className =
        'media-card pressable studio-panel p-3 flex items-center gap-3 group select-none cursor-pointer min-w-0';
    } else if (layout === 'fixed') {
      card.className =
        'media-card pressable group relative flex flex-col w-[calc(221px*var(--scale))] min-h-[calc(267px*var(--scale))] p-[calc(12px*var(--scale))] shrink-0 border border-zinc-700 bg-zinc-900 select-none cursor-pointer radius-card';
    } else {
      card.className =
        'media-card pressable studio-panel p-2.5 flex flex-col gap-2 text-left group w-full select-none cursor-pointer min-w-0';
    }

    const cover = document.createElement('div');
    if (layout === 'row') {
      cover.className = 'relative w-12 h-12 shrink-0 bg-zinc-950 border border-zinc-700 overflow-hidden flex items-center justify-center radius-inner';
    } else {
      cover.className = `relative aspect-square w-full bg-zinc-950 border border-zinc-700 overflow-hidden flex items-center justify-center shrink-0 ${opts.roundCover ? 'artist-avatar-round' : 'radius-inner'
        }`;
    }

    const img = document.createElement('img');
    img.alt = '';
    img.className = 'hidden w-full h-full object-cover';
    const fb = document.createElement('div');
    fb.setAttribute('data-cover-fallback', '');
    fb.className = 'absolute inset-0 flex flex-col items-center justify-center text-zinc-500 pointer-events-none';
    fb.innerHTML = `<i data-lucide="${opts.fallbackIcon || 'disc-3'}" class="${layout === 'row' ? 'w-5 h-5' : 'w-8 h-8 opacity-60'}"></i>`;
    cover.appendChild(img);
    cover.appendChild(fb);

    if (opts.artist) attachArtistImage(img, fb, opts.artist);
    else if (opts.coverUrl) {
      img.onload = () => {
        img.classList.remove('hidden');
        fb.classList.add('hidden');
      };
      img.src = opts.coverUrl;
      if (img.complete && img.naturalWidth > 0) {
        img.classList.remove('hidden');
        fb.classList.add('hidden');
      }
    } else {
      attachCoverImage(img, fb, opts.coverId, opts.fallbackSongId, 300, {
        fallbackCoverId: opts.fallbackCoverId,
        cacheAlbumId: opts.cacheAlbumId,
        cachedCoverUrl: opts.cachedCoverUrl,
        albumRef: opts.albumRef,
      });
    }

    // Photon hover scrim + centered circular play button
    const scrim = document.createElement('span');
    scrim.setAttribute('aria-hidden', 'true');
    scrim.className =
      'absolute inset-0 flex items-center justify-center bg-black/40 text-zinc-100 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none';
    if (typeof opts.onPlay !== 'function') {
      scrim.innerHTML = `<i data-lucide="play" class="${layout === 'row' ? 'w-4 h-4' : 'w-8 h-8'} fill-current"></i>`;
    }
    cover.appendChild(scrim);

    if (typeof opts.onPlay === 'function') {
      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.setAttribute('aria-label', `Play ${opts.title || ''}`);
      playBtn.title = `Play ${opts.title || ''}`;
      playBtn.className = layout === 'row'
        ? 'pill-round absolute inset-0 m-auto h-8 w-8 flex items-center justify-center bg-black/60 text-zinc-100 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 cursor-pointer'
        : 'pill-round absolute inset-0 m-auto h-12 w-12 flex items-center justify-center bg-black/60 text-zinc-100 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 cursor-pointer';
      playBtn.innerHTML = `<i data-lucide="play" class="${layout === 'row' ? 'w-4 h-4' : 'w-7 h-7'} fill-current"></i>`;
      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerCoverFly(cover, '#player-cover-btn');
        opts.onPlay();
      });
      cover.appendChild(playBtn);
    }

    if (typeof opts.progressPercent === 'number') {
      const bar = document.createElement('div');
      bar.className = 'absolute bottom-0 left-0 h-[2px] bg-primary z-10';
      bar.style.width = `${Math.max(2, Math.min(100, opts.progressPercent))}%`;
      cover.appendChild(bar);
    }

    const textBox = document.createElement('div');
    if (layout === 'row') {
      textBox.className = 'flex-1 min-w-0';
    } else if (layout === 'fixed') {
      textBox.className = 'mt-[calc(12px*var(--scale))] min-w-0';
    } else {
      textBox.className = 'truncate w-full min-w-0';
    }

    const title = document.createElement('div');
    title.className = layout === 'fixed'
      ? 'truncate text-[max(10px,calc(13px*var(--scale)))] leading-[normal] font-medium text-zinc-100'
      : 'text-[13px] leading-5 font-medium text-zinc-100 truncate';
    title.innerHTML = opts.titleHtml || escapeHtml(opts.title || '');
    textBox.appendChild(title);

    if (opts.subtitle) {
      const sub = document.createElement('div');
      sub.className = layout === 'fixed'
        ? 'mt-[calc(2px*var(--scale))] truncate text-[max(10px,calc(12px*var(--scale)))] leading-[normal] text-zinc-400'
        : 'text-xs text-zinc-400 truncate mt-0.5';
      sub.textContent = opts.subtitle;
      textBox.appendChild(sub);
    }
    if (opts.meta) {
      const meta = document.createElement('div');
      meta.className = layout === 'row'
        ? 'font-sans text-xs text-zinc-400 mt-1 flex items-center gap-1.5 truncate'
        : 'text-xs font-mono tabular-nums text-zinc-400 mt-1 truncate';
      if (opts.metaHtml) meta.innerHTML = opts.metaHtml;
      else meta.textContent = opts.meta;
      textBox.appendChild(meta);
    }

    card.appendChild(cover);
    card.appendChild(textBox);
    card.addEventListener('click', () => opts.onClick && opts.onClick());
    return card;
  }

  function createAlbumCard(album, backRoute = 'albums', withPlay = true) {
    const tracks = album?.song || album?._virtualSongs || [];
    const firstTrackWithCover =
      tracks.find((t) => t && t.coverArt && !isPlaceholderCoverValue(t.coverArt)) || tracks[0];
    const cachedUrl =
      (album?.id && artistAlbumCoverCache.get(album.id)) || album?._cachedCoverUrl || '';

    return createMediaCard({
      coverId: !isPlaceholderCoverValue(album?.coverArt)
        ? album.coverArt
        : firstTrackWithCover?.coverArt || (String(album?.id).startsWith('singles-') ? null : album?.id),
      fallbackCoverId: firstTrackWithCover?.coverArt || null,
      fallbackSongId: firstTrackWithCover?.id || album?._virtualSongs?.[0]?.id,
      cacheAlbumId: album?.id || null,
      cachedCoverUrl: cachedUrl,
      albumRef: album,
      fallbackIcon: String(album.id).startsWith('singles-') ? 'music-2' : 'disc-3',
      titleHtml: titleHtml(album.name || 'Untitled Album', album.artist),
      subtitle: album.artist || 'Unknown Artist',
      meta: `${album.year ? album.year + ' • ' : ''}${album.songCount ? album.songCount + ' tracks' : 'Album'}`,
      onClick: () => openAlbumDetail(album, backRoute),
      onPlay: withPlay
        ? async () => {
          try {
            const detail = await client.resolveAlbumSongs(album);
            playSongs(detail.song, { shuffle: false, contextName: album.name, source: 'album' });
          } catch (err) {
            showToast(`Failed to play album: ${err.message}`);
          }
        }
        : undefined,
    });
  }

  function createSongCard(song, queueContext, extra = {}) {
    return createMediaCard({
      layout: extra.layout || 'card',
      coverId: song.coverArt || song.albumId,
      fallbackSongId: song.id,
      fallbackIcon: 'music',
      titleHtml: titleHtml(song.title || 'Untitled', song.artist),
      subtitle: song.artist || 'Unknown Artist',
      meta: extra.meta,
      progressPercent: extra.progressPercent,
      onClick: () =>
        extra.onClick
          ? extra.onClick()
          : playOrToggle(song, queueContext, undefined, { contextName: extra.contextName || 'Home Mix', source: 'shelf' }),
      onPlay: () =>
        extra.onClick
          ? extra.onClick()
          : playOrToggle(song, queueContext, undefined, { contextName: extra.contextName || 'Home Mix', source: 'shelf' }),
    });
  }

  function createArtistCard(artist) {
    return createMediaCard({
      artist,
      roundCover: false,
      titleHtml: titleHtml(artist.name || 'Unknown Artist', ''),
      meta: `${artist.albumCount ?? 0} ${artist.albumCount === 1 ? 'album' : 'albums'}`,
      onClick: () => openArtistDetail(artist.id),
    });
  }

  function createDenseArtistRow(artist) {
    const row = document.createElement('div');
    row.className = 'dense-index-row cursor-pointer';
    const thumb = document.createElement('div');
    thumb.className = 'relative w-7 h-7 bg-zinc-950 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center artist-avatar-round';
    const img = document.createElement('img');
    img.alt = '';
    img.className = 'hidden w-full h-full object-cover';
    const fb = document.createElement('div');
    fb.setAttribute('data-cover-fallback', '');
    fb.className = 'absolute inset-0 text-zinc-400 flex items-center justify-center pointer-events-none';
    fb.innerHTML = '<i data-lucide="user" class="w-3.5 h-3.5"></i>';
    thumb.appendChild(img);
    thumb.appendChild(fb);
    attachArtistImage(img, fb, artist);

    const title = document.createElement('div');
    title.className = 'min-w-0 flex-1 text-[13px] font-medium text-zinc-100 truncate';
    title.innerHTML = titleHtml(artist.name || 'Unknown Artist', '');

    const meta = document.createElement('div');
    meta.className = 'text-[11px] font-mono text-zinc-400 shrink-0';
    meta.textContent = `${artist.albumCount ?? 0} ${artist.albumCount === 1 ? 'alb' : 'albs'}`;

    row.appendChild(thumb);
    row.appendChild(title);
    row.appendChild(meta);
    row.addEventListener('click', () => openArtistDetail(artist.id));
    return row;
  }

  function createDenseAlbumRow(album, backRoute = 'albums') {
    const row = document.createElement('div');
    row.className = 'dense-index-row cursor-pointer';
    const thumb = document.createElement('div');
    thumb.className = 'relative w-7 h-7 bg-zinc-950 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center radius-inner';
    const img = document.createElement('img');
    img.alt = '';
    img.className = 'hidden w-full h-full object-cover';
    const fb = document.createElement('div');
    fb.setAttribute('data-cover-fallback', '');
    fb.className = 'absolute inset-0 text-zinc-400 flex items-center justify-center pointer-events-none';
    fb.innerHTML = '<i data-lucide="disc" class="w-3.5 h-3.5"></i>';
    thumb.appendChild(img);
    thumb.appendChild(fb);

    const tracks = album?.song || album?._virtualSongs || [];
    const firstTrackWithCover =
      tracks.find((t) => t && t.coverArt && !isPlaceholderCoverValue(t.coverArt)) || tracks[0];
    const cachedUrl = (album?.id && artistAlbumCoverCache.get(album.id)) || album?._cachedCoverUrl || '';
    attachCoverImage(img, fb, !isPlaceholderCoverValue(album?.coverArt) ? album.coverArt : firstTrackWithCover?.coverArt || album?.id, firstTrackWithCover?.id, 120, {
      fallbackCoverId: firstTrackWithCover?.coverArt || null,
      cacheAlbumId: album?.id || null,
      cachedCoverUrl: cachedUrl,
      albumRef: album,
    });

    const info = document.createElement('div');
    info.className = 'min-w-0 flex-1 flex items-center gap-2';
    info.innerHTML = `<span class="text-[13px] font-medium text-zinc-100 truncate">${titleHtml(album.name || 'Untitled Album', album.artist)}</span><span class="text-xs text-zinc-400 truncate hidden sm:inline">· ${escapeHtml(album.artist || 'Unknown Artist')}</span>`;

    const meta = document.createElement('div');
    meta.className = 'text-[11px] font-mono text-zinc-400 shrink-0';
    meta.textContent = `${album.year ? album.year + ' · ' : ''}${album.songCount ? album.songCount + ' trk' : 'Album'}`;

    row.appendChild(thumb);
    row.appendChild(info);
    row.appendChild(meta);
    row.addEventListener('click', () => openAlbumDetail(album, backRoute));
    return row;
  }

  // ============================================================================
  // Star / Unstar & Multi-select
  // ============================================================================
  async function syncStarredFromServer() {
    try {
      const starred = await client.getStarred2();
      state.starredSongIds = new Set((starred.song || []).map((s) => s.id));
      state.starredAlbumIds = new Set((starred.album || []).map((a) => a.id));
      state.starredArtistIds = new Set((starred.artist || []).map((a) => a.id));
      state.favouriteSongs = starred.song || [];
      state.starredArtists = starred.artist || [];
      state.starredAlbums = starred.album || [];
      updateSidebarCounts();
    } catch {
      // Ignore if offline
    }
  }

  function getMultiSelectSongs() {
    return [...state.multiSelectSongs.values()].filter(Boolean);
  }

  function updateMultiSelectBar() {
    const bar = $('multi-select-bar');
    if (!bar) return;
    const n = state.multiSelect.size;
    show(bar, n > 0);
    const count = $('multi-select-count');
    if (count) count.textContent = `${n} selected`;
    document.querySelectorAll('[data-multi-select-checkbox]').forEach((cb) => {
      const id = cb.getAttribute('data-song-id');
      const checked = state.multiSelect.has(id);
      cb.checked = checked;
      cb.closest('.song-row')?.classList.toggle('song-row-selected', checked);
    });
  }

  function toggleMultiSelect(song, scope) {
    if (!song?.id) return;
    if (state.multiSelectScope !== null && state.multiSelectScope !== scope) {
      clearMultiSelect();
    }
    state.multiSelectScope = scope;
    if (state.multiSelect.has(song.id)) {
      state.multiSelect.delete(song.id);
      state.multiSelectSongs.delete(song.id);
    } else {
      state.multiSelect.add(song.id);
      state.multiSelectSongs.set(song.id, song);
    }
    if (state.multiSelect.size === 0) state.multiSelectScope = null;
    updateMultiSelectBar();
  }

  function clearMultiSelect() {
    state.multiSelect.clear();
    state.multiSelectSongs.clear();
    state.multiSelectScope = null;
    updateMultiSelectBar();
  }

  function multiSelectPlay() {
    const songs = getMultiSelectSongs();
    if (songs.length === 0) return;
    audioEngine.playQueue(songs, 0, { contextName: 'Selection', source: 'other' });
    clearMultiSelect();
  }

  function multiSelectAddToQueue() {
    const songs = getMultiSelectSongs();
    if (songs.length === 0) return;
    songs.forEach((s) => audioEngine.addToQueue(s));
    showToast(`Added ${songs.length} track${songs.length === 1 ? '' : 's'} to queue`);
    clearMultiSelect();
  }

  async function multiSelectStar() {
    const songs = getMultiSelectSongs().filter((s) => !state.starredSongIds.has(s.id));
    if (songs.length === 0) {
      clearMultiSelect();
      return;
    }
    for (const s of songs) {
      try {
        await client.star({ id: s.id });
        state.starredSongIds.add(s.id);
        state.favouriteSongs = [s, ...state.favouriteSongs];
        s.starred = new Date().toISOString();
      } catch {
        // Ignore per-song failures
      }
    }
    updateSidebarCounts();
    showToast(`Starred ${songs.length} track${songs.length === 1 ? '' : 's'}`);
    refreshRowHighlights();
    clearMultiSelect();
  }

  function multiSelectAddToPlaylist() {
    const songs = getMultiSelectSongs();
    if (songs.length === 0) return;
    openAddToPlaylistModal(songs);
    clearMultiSelect();
  }

  async function toggleStarTrack(song) {
    if (!song?.id) return;
    const was = state.starredSongIds.has(song.id);
    try {
      if (was) {
        await client.unstar({ id: song.id });
        state.starredSongIds.delete(song.id);
        state.favouriteSongs = state.favouriteSongs.filter((s) => s.id !== song.id);
        song.starred = undefined;
        showToast(`Removed "${song.title}" from Favourites`);
      } else {
        await client.star({ id: song.id });
        state.starredSongIds.add(song.id);
        state.favouriteSongs = [song, ...state.favouriteSongs];
        song.starred = new Date().toISOString();
        showToast(`Added "${song.title}" to Favourites`);
      }
      window.PlenripDiscovery?.clearShelfCache?.();
      updateSidebarCounts();
      refreshStarButtons();
      updatePlayerBarUI();
      if (state.route === 'favourites') loadFavouritesView();
    } catch (err) {
      showToast(`Star action failed: ${err.message}`);
    }
  }

  function setAlbumStarred(albumId, starred) {
    if (!albumId) return;
    const stamp = starred ? new Date().toISOString() : undefined;
    const apply = (list) => {
      if (!Array.isArray(list)) return;
      for (const a of list) {
        if (a && a.id === albumId) a.starred = stamp;
      }
    };
    for (const type of Object.keys(state.albumsByType || {})) {
      apply(state.albumsByType[type]);
    }
    apply(state.currentArtistAlbums);
  }

  async function toggleStarAlbum(album) {
    if (!album?.id || String(album.id).startsWith('singles-')) return;
    const was = state.starredAlbumIds.has(album.id);
    try {
      if (was) {
        await client.unstar({ albumId: album.id });
        state.starredAlbumIds.delete(album.id);
        album.starred = undefined;
        setAlbumStarred(album.id, false);
      } else {
        await client.star({ albumId: album.id });
        state.starredAlbumIds.add(album.id);
        album.starred = new Date().toISOString();
        setAlbumStarred(album.id, true);
      }
      renderAlbumStarButton();
    } catch (err) {
      showToast(`Album star failed: ${err.message}`);
    }
  }

  async function toggleStarArtist(artist) {
    if (!artist?.id) return;
    const was = state.starredArtistIds.has(artist.id);
    try {
      if (was) {
        await client.unstar({ artistId: artist.id });
        state.starredArtistIds.delete(artist.id);
      } else {
        await client.star({ artistId: artist.id });
        state.starredArtistIds.add(artist.id);
      }
      renderArtistStarButton();
    } catch (err) {
      showToast(`Artist star failed: ${err.message}`);
    }
  }

  // ============================================================================
  // Library Data Loading + Search Index + Album Merging
  // ============================================================================
  async function ensureLocalSearchIndex() {
    const D = window.PlenripDiscovery;
    if (!D?.ensureSearchIndex) return null;
    const [songs, albums, artists] = await Promise.all([
      loadAllSongs().catch(() => []),
      loadAllAlbums('newest').catch(() => []),
      loadAllArtists().catch(() => []),
    ]);
    state.searchIndex = await D.ensureSearchIndex(songs, albums, artists, null);
    return state.searchIndex;
  }

  async function loadAllSongs() {
    if (state.songs) return state.songs;
    if (state.songsPromise) return state.songsPromise;
    state.songsPromise = (async () => {
      const all = [];
      const BATCH = 500;
      for (let offset = 0; offset < 40000; offset += BATCH) {
        const res = await client.search3('', { songCount: BATCH, songOffset: offset, albumCount: 0, artistCount: 0 });
        const batch = res.song || [];
        all.push(...batch);
        if (batch.length < BATCH) break;
      }
      state.songs = all;
      updateSidebarCounts();
      if (window.PlenripDiscovery?.reconcileServerPlays) {
        void window.PlenripDiscovery.reconcileServerPlays(all);
      }
      if (window.PlenripDiscovery?.getOrRunServerSimilarityProbe) {
        void window.PlenripDiscovery.getOrRunServerSimilarityProbe(client, all).catch(() => { });
      }
      if (state.route === 'search' && !state.searchQuery) {
        renderSearchResults();
      }
      return all;
    })().catch((err) => {
      state.songsPromise = null;
      throw err;
    });
    return state.songsPromise;
  }

  async function loadAllArtists() {
    if (state.artists) return state.artists;
    state.artists = await client.getArtists();
    updateSidebarCounts();
    return state.artists;
  }

  async function loadAllAlbums(type = 'newest') {
    const serverType = type === 'year-desc' || type === 'year-asc' ? 'newest' : type;
    if (!state.albumsByType[serverType]) {
      const all = [];
      const BATCH = 500;
      for (let offset = 0; offset < 20000; offset += BATCH) {
        const batch = await client.getAlbumList2({ type: serverType, size: BATCH, offset });
        all.push(...batch);
        if (batch.length < BATCH) break;
      }
      const merged = window.PlenripDiscovery?.mergeAlbums ? window.PlenripDiscovery.mergeAlbums(all) : all;
      state.albumsByType[serverType] = merged;
      if (serverType === 'newest') {
        state.mergedAlbums = merged;
        updateSidebarCounts();
      }
    }
    const base = [...state.albumsByType[serverType]];
    if (type === 'year-desc') {
      base.sort((a, b) => (b.year || 0) - (a.year || 0) || String(a.name || '').localeCompare(String(b.name || '')));
    } else if (type === 'year-asc') {
      base.sort((a, b) => (a.year || 9999) - (b.year || 9999) || String(a.name || '').localeCompare(String(b.name || '')));
    }
    return base;
  }

  function cjkMatches(text, artist, rawQuery) {
    if (titles.matchesSearchWithTranslation(text, artist, rawQuery)) return true;
    const D = window.PlenripDiscovery;
    if (!D?.buildSearchKeysForText) return false;
    const qKeys = D.buildSearchKeysForText(rawQuery);
    if (qKeys.length === 0) return false;
    const tKeys = D.buildSearchKeysForText(text || '');
    return qKeys.some((qk) => qk && tKeys.some((tk) => tk.includes(qk)));
  }

  function getArtistLetterBucket(name) {
    const D = window.PlenripDiscovery;
    const key = D?.buildSortKey ? D.buildSortKey(name || '') : String(name || '').trim().toUpperCase();
    const first = (key[0] || '').toUpperCase();
    if (first >= 'A' && first <= 'Z') return first;
    if (D?.buildSearchKeysForText) {
      const latinKey = D.buildSearchKeysForText(name || '').find((k) => /^[a-z]/i.test(k));
      if (latinKey) return latinKey[0].toUpperCase();
    }
    return '#';
  }

  // ============================================================================
  // Library Toolbar + Pagination Controller (Artists, Albums, Songs)
  // ============================================================================
  function createLibraryView(cfg) {
    const ui = {
      filterInput: $(`${cfg.prefix}-filter-input`),
      filterClear: $(`${cfg.prefix}-filter-clear`),
      sortBtn: $(`${cfg.prefix}-sort-btn`),
      sortLabel: $(`${cfg.prefix}-sort-label`),
      sortMenu: $(`${cfg.prefix}-sort-menu`),
      starredBtn: $(`${cfg.prefix}-starred-btn`),
      resetBtn: $(`${cfg.prefix}-reset-btn`),
      toolbarCount: $(`${cfg.prefix}-toolbar-count`),
      countLabel: $(`${cfg.prefix}-count-label`),
      container: $(cfg.containerId),
      pagination: $(`${cfg.prefix}-pagination`),
      prev: $(`${cfg.prefix}-prev-page`),
      next: $(`${cfg.prefix}-next-page`),
      indicator: $(`${cfg.prefix}-page-indicator`),
    };
    const view = {
      query: '',
      letter: '',
      sort: cfg.defaultSort,
      starredOnly: false,
      page: 0,
      items: null,
      loading: false,
    };

    function sortLabelFor(key) {
      const btn = ui.sortMenu?.querySelector(`[data-sort="${key}"] span`);
      return btn ? btn.textContent : key;
    }

    function updateControls(filteredCount) {
      if (ui.filterClear) show(ui.filterClear, view.query.length > 0);
      if (ui.sortLabel) ui.sortLabel.textContent = sortLabelFor(view.sort);
      ui.sortMenu?.querySelectorAll('[data-sort]').forEach((btn) => {
        const active = btn.getAttribute('data-sort') === view.sort;
        btn.querySelector('.sort-check')?.classList.toggle('hidden', !active);
        btn.classList.toggle('text-zinc-100', active);
        btn.classList.toggle('text-zinc-300', !active);
      });
      if (ui.starredBtn) {
        ui.starredBtn.setAttribute('aria-pressed', view.starredOnly ? 'true' : 'false');
        ui.starredBtn.classList.toggle('press-toggle-active', view.starredOnly);
        ui.starredBtn.querySelector('svg, i')?.classList.toggle('fill-current', view.starredOnly);
      }
      const dirty = view.query || view.letter || view.starredOnly || view.sort !== cfg.defaultSort;
      show(ui.resetBtn, Boolean(dirty));
      if (ui.toolbarCount) ui.toolbarCount.textContent = `${filteredCount} ${filteredCount === 1 ? cfg.noun : cfg.nounPlural}`;
    }

    function getFiltered() {
      let items = view.items || [];
      if (view.starredOnly) items = items.filter(cfg.isStarred);
      if (view.letter && typeof cfg.matchesLetter === 'function') {
        items = items.filter((it) => cfg.matchesLetter(it, view.letter));
      }
      const q = view.query.trim().toLowerCase();
      if (q) items = items.filter((it) => cfg.matches(it, q));
      return cfg.sorters[view.sort] ? cfg.sorters[view.sort]([...items]) : items;
    }

    function render() {
      if (!ui.container) return;
      if (!view.items) return;
      const filtered = getFiltered();
      const isFiltering = Boolean(view.query.trim() || view.starredOnly || view.letter);
      const pageSize = !isFiltering && cfg.fullListInBrowse
        ? Math.max(1, filtered.length)
        : (isFiltering && cfg.searchPageSize ? cfg.searchPageSize : cfg.pageSize);
      const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (view.page >= pages) view.page = pages - 1;
      const slice = filtered.slice(view.page * pageSize, (view.page + 1) * pageSize);

      updateControls(filtered.length);
      if (ui.countLabel) ui.countLabel.textContent = `${(view.items || []).length} ${cfg.nounPlural} in library`;
      if (typeof cfg.afterFilterRender === 'function') {
        cfg.afterFilterRender(view, view.items || []);
      }

      ui.container.innerHTML = '';
      if (slice.length === 0) {
        ui.container.innerHTML = `<div class="col-span-full p-8 text-center text-xs font-mono text-zinc-400">${isFiltering ? `No matching ${cfg.nounPlural}.` : `No ${cfg.nounPlural} found.`
          }</div>`;
      } else {
        cfg.renderPage(ui.container, slice, view, filtered);
      }

      if (ui.pagination) show(ui.pagination, pages > 1);
      if (ui.prev) ui.prev.disabled = view.page <= 0;
      if (ui.next) ui.next.disabled = view.page >= pages - 1;
      if (ui.indicator) ui.indicator.textContent = `Page ${view.page + 1}`;

      queueTranslations(slice.map(cfg.translationItem));
      refreshIcons();
    }

    async function load(force = false) {
      if (view.items && !force) {
        render();
        return;
      }
      if (view.loading) return;
      view.loading = true;
      if (ui.container && !view.items) {
        ui.container.innerHTML = `<div class="col-span-full p-6 text-xs font-mono text-zinc-400">Loading ${cfg.nounPlural}...</div>`;
      }
      try {
        view.items = await cfg.fetchItems(view);
        setConnectionError(null);
        render();
      } catch (err) {
        setConnectionError(err.message);
      } finally {
        view.loading = false;
      }
    }

    async function reset() {
      view.query = '';
      view.letter = '';
      view.sort = cfg.defaultSort;
      view.starredOnly = false;
      view.page = 0;
      if (ui.filterInput) ui.filterInput.value = '';
      if (cfg.onSortChange) await cfg.onSortChange(view, true);
      render();
    }

    ui.filterInput?.addEventListener('input', () => {
      view.query = ui.filterInput.value;
      view.page = 0;
      render();
    });
    ui.filterClear?.addEventListener('click', () => {
      ui.filterInput.value = '';
      view.query = '';
      view.page = 0;
      render();
    });
    ui.sortBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      ui.sortMenu.classList.toggle('hidden');
    });
    ui.sortMenu?.querySelectorAll('[data-sort]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        view.sort = btn.getAttribute('data-sort');
        view.page = 0;
        ui.sortMenu.classList.add('hidden');
        if (cfg.onSortChange) await cfg.onSortChange(view, false);
        render();
      });
    });
    ui.starredBtn?.addEventListener('click', () => {
      view.starredOnly = !view.starredOnly;
      view.page = 0;
      render();
    });
    ui.resetBtn?.addEventListener('click', reset);
    ui.prev?.addEventListener('click', () => {
      if (view.page > 0) {
        view.page -= 1;
        render();
        $('main-content').scrollTop = 0;
      }
    });
    ui.next?.addEventListener('click', () => {
      view.page += 1;
      render();
      $('main-content').scrollTop = 0;
    });

    return { load, render, view };
  }

  const libraryViews = {};

  const SINGLE_EP_MAX_TRACKS = 6;
  function getSplitAlbumsSingles() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SPLIT_ALBUMS_SINGLES);
      return raw === null ? true : raw === 'true';
    } catch {
      return true;
    }
  }
  function setSplitAlbumsSingles(value) {
    try {
      localStorage.setItem(STORAGE_KEYS.SPLIT_ALBUMS_SINGLES, value ? 'true' : 'false');
    } catch {
      // Ignore
    }
  }
  function isSingleOrEp(album) {
    if (!album) return false;
    if (typeof album.songCount === 'number') return album.songCount <= SINGLE_EP_MAX_TRACKS;
    return false;
  }

  function renderArtistsAzBar(view, allArtists) {
    const bar = $('artists-az-bar');
    if (!bar) return;
    const isAlphaSort = view.sort === 'name-asc' || view.sort === 'name-desc';
    bar.classList.toggle('md:flex', isAlphaSort);
    if (!isAlphaSort) {
      bar.innerHTML = '';
      return;
    }
    const available = new Set((allArtists || []).map((a) => getArtistLetterBucket(a.name)));
    const letters = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];
    bar.innerHTML = '';
    letters.forEach((ltr) => {
      const hasAny = available.has(ltr);
      const active = view.letter === ltr;
      const b = document.createElement('button');
      b.type = 'button';
      b.disabled = !hasAny;
      b.textContent = ltr;
      b.title = active ? `Show all artists` : `Filter by ${ltr}`;
      b.className = `w-7 h-6 flex items-center justify-center text-xs font-sans tracking-[-0.015em] radius-inner transition-colors ${active
        ? 'bg-zinc-800 text-zinc-100 font-medium'
        : hasAny
          ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer'
          : 'text-zinc-600 opacity-30 cursor-not-allowed'
        }`;
      b.addEventListener('click', () => {
        view.letter = view.letter === ltr ? '' : ltr;
        view.page = 0;
        libraryViews.artists.render();
      });
      bar.appendChild(b);
    });
  }

  function initLibraryViews() {
    const byName = (a, b) => String(a || '').localeCompare(String(b || ''), undefined, { sensitivity: 'base' });
    const stats = () => getPlayStats();

    const getArtistSongStats = () => {
      const trackCounts = new Map();
      const newestCreated = new Map();
      for (const s of state.songs || []) {
        if (!s.artistId) continue;
        trackCounts.set(s.artistId, (trackCounts.get(s.artistId) || 0) + 1);
        const cr = String(s.created || '');
        if (cr > (newestCreated.get(s.artistId) || '')) newestCreated.set(s.artistId, cr);
      }
      return { trackCounts, newestCreated };
    };

    libraryViews.artists = createLibraryView({
      prefix: 'artists',
      containerId: 'artists-grid',
      noun: 'artist',
      nounPlural: 'artists',
      defaultSort: 'name-asc',
      pageSize: 48,
      fetchItems: () => loadAllArtists(),
      isStarred: (a) => state.starredArtistIds.has(a.id),
      matchesLetter: (a, ltr) => getArtistLetterBucket(a.name) === ltr,
      matches: (a, q) => cjkMatches(a.name, '', q),
      translationItem: (a) => ({ title: a.name, artist: '' }),
      afterFilterRender: (view, all) => renderArtistsAzBar(view, all),
      onSortChange: async (view) => {
        if ((view.sort === 'track-count' || view.sort === 'recently-added') && !state.songs) {
          await loadAllSongs().catch(() => { });
        }
      },
      sorters: {
        'name-asc': (l) => l.sort((a, b) => byName(a.name, b.name)),
        'name-desc': (l) => l.sort((a, b) => byName(b.name, a.name)),
        'most-played': (l) => {
          const s = stats().byArtist;
          return l.sort((a, b) => (s.get(b.id)?.count || 0) - (s.get(a.id)?.count || 0) || byName(a.name, b.name));
        },
        'recently-played': (l) => {
          const s = stats().byArtist;
          return l.sort((a, b) => (s.get(b.id)?.last || 0) - (s.get(a.id)?.last || 0) || byName(a.name, b.name));
        },
        'album-count': (l) => l.sort((a, b) => (b.albumCount || 0) - (a.albumCount || 0) || byName(a.name, b.name)),
        'track-count': (l) => {
          const { trackCounts } = getArtistSongStats();
          return l.sort(
            (a, b) =>
              (trackCounts.get(b.id) || b.songCount || b.albumCount || 0) -
              (trackCounts.get(a.id) || a.songCount || a.albumCount || 0) ||
              byName(a.name, b.name)
          );
        },
        'recently-added': (l) => {
          const { newestCreated } = getArtistSongStats();
          return l.sort(
            (a, b) =>
              String(newestCreated.get(b.id) || '').localeCompare(String(newestCreated.get(a.id) || '')) ||
              byName(a.name, b.name)
          );
        },
      },
      renderPage: (container, items, view) => {
        const dense = state.appearance.denseRows;
        const isAlpha = (view.sort === 'name-asc' || view.sort === 'name-desc') && !view.query.trim();
        if (dense) {
          container.className = 'flex flex-col divide-y divide-zinc-700/80 border border-zinc-700 bg-zinc-900/40 radius-card overflow-hidden md:mr-6';
          items.forEach((a) => container.appendChild(createDenseArtistRow(a)));
          return;
        }
        if (isAlpha && !view.letter) {
          container.className = 'flex flex-col gap-6 md:pr-6';
          const groups = new Map();
          items.forEach((a) => {
            const bucket = getArtistLetterBucket(a.name);
            if (!groups.has(bucket)) groups.set(bucket, []);
            groups.get(bucket).push(a);
          });
          for (const [ltr, list] of groups.entries()) {
            const sec = document.createElement('div');
            const heading = document.createElement('h2');
            heading.className = 'sticky top-0 z-10 bg-zinc-950 py-2 text-[13px] leading-5 font-medium tracking-[-0.01em] text-zinc-100';
            heading.textContent = ltr;
            const grid = document.createElement('div');
            grid.className = 'mt-3 grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4';
            list.forEach((a) => grid.appendChild(createArtistCard(a)));
            sec.appendChild(heading);
            sec.appendChild(grid);
            container.appendChild(sec);
          }
          return;
        }
        container.className = 'grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4 md:pr-6';
        items.forEach((a) => container.appendChild(createArtistCard(a)));
      },
    });

    libraryViews.albums = createLibraryView({
      prefix: 'albums',
      containerId: 'albums-grid',
      noun: 'album',
      nounPlural: 'albums',
      defaultSort: 'newest',
      pageSize: 48,
      fullListInBrowse: true,
      searchPageSize: 36,
      fetchItems: (view) => loadAllAlbums(view.sort),
      isStarred: (a) => state.starredAlbumIds.has(a.id),
      matches: (a, q) => cjkMatches(a.name, a.artist, q) || cjkMatches(a.artist, '', q),
      translationItem: (a) => ({ title: a.name, artist: a.artist }),
      sorters: {
        newest: (l) => l,
        alphabeticalByName: (l) => l,
        alphabeticalByArtist: (l) => l,
        frequent: (l) => l,
        recent: (l) => l,
        'year-desc': (l) => l,
        'year-asc': (l) => l,
      },
      onSortChange: async (view) => {
        view.items = null;
        try {
          view.items = await loadAllAlbums(view.sort);
        } catch (err) {
          setConnectionError(err.message);
        }
      },
      renderPage: (container, items, view, all) => {
        const dense = state.appearance.denseRows;
        const makeEl = (a) => (dense ? createDenseAlbumRow(a, 'albums') : createAlbumCard(a, 'albums'));
        container.className = dense
          ? 'flex flex-col gap-4'
          : 'grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4';
        if (!getSplitAlbumsSingles()) {
          if (dense) {
            const box = document.createElement('div');
            box.className = 'divide-y divide-zinc-700/80 border border-zinc-700 bg-zinc-900/40 radius-card overflow-hidden';
            items.forEach((a) => box.appendChild(makeEl(a)));
            container.appendChild(box);
          } else {
            items.forEach((a) => container.appendChild(makeEl(a)));
          }
          return;
        }
        const allAlbums = (all || []).filter((a) => !isSingleOrEp(a));
        const allSingles = (all || []).filter((a) => isSingleOrEp(a));
        const pageAlbums = items.filter((a) => !isSingleOrEp(a));
        const pageSingles = items.filter((a) => isSingleOrEp(a));
        const section = (title, count, cards) => {
          if (cards.length === 0) return;
          const head = document.createElement('div');
          head.className = dense
            ? 'flex items-baseline gap-2 pt-2'
            : 'col-span-full flex items-baseline gap-2 pt-2';
          head.innerHTML = `<h3 class="font-sans font-normal text-base text-zinc-100 tracking-tight">${title}</h3><span class="font-mono tabular-nums text-xs text-zinc-400">${count}</span>`;
          container.appendChild(head);
          if (dense) {
            const box = document.createElement('div');
            box.className = 'divide-y divide-zinc-700/80 border border-zinc-700 bg-zinc-900/40 radius-card overflow-hidden';
            cards.forEach((a) => box.appendChild(makeEl(a)));
            container.appendChild(box);
          } else {
            cards.forEach((a) => container.appendChild(makeEl(a)));
          }
        };
        section('Albums', allAlbums.length, pageAlbums);
        section('Singles & EPs', allSingles.length, pageSingles);
      },
    });

    let songsHeaderCollageBuilt = false;
    libraryViews.songs = createLibraryView({
      prefix: 'songs',
      containerId: 'songs-list',
      noun: 'song',
      nounPlural: 'songs',
      defaultSort: 'title-asc',
      pageSize: 50,
      fetchItems: () => loadAllSongs(),
      isStarred: (s) => state.starredSongIds.has(s.id),
      matches: (s, q) =>
        cjkMatches(s.title, s.artist, q) || cjkMatches(s.album, s.artist, q) || cjkMatches(s.artist, '', q),
      translationItem: (s) => ({ title: s.title, artist: s.artist }),
      sorters: {
        'title-asc': (l) => l.sort((a, b) => byName(a.title, b.title)),
        'artist-asc': (l) => l.sort((a, b) => byName(a.artist, b.artist) || byName(a.title, b.title)),
        'most-played': (l) => {
          const s = stats().bySong;
          return l.sort(
            (a, b) =>
              ((s.get(b.id)?.count || 0) + (b.playCount || 0)) -
              ((s.get(a.id)?.count || 0) + (a.playCount || 0)) ||
              byName(a.title, b.title)
          );
        },
        'recently-played': (l) => {
          const s = stats().bySong;
          return l.sort((a, b) => (s.get(b.id)?.last || 0) - (s.get(a.id)?.last || 0) || byName(a.title, b.title));
        },
        'recently-added': (l) => l.sort((a, b) => String(b.created || '').localeCompare(String(a.created || ''))),
      },
      renderPage: (container, items, view, all) => {
        const totalSec = (all || []).reduce((acc, s) => acc + (s.duration || 0), 0);
        const mins = Math.max(1, Math.round(totalSec / 60));
        if ($('songs-count-label')) {
          $('songs-count-label').textContent = `${(all || []).length.toLocaleString()} tracks • ${mins.toLocaleString()} minutes`;
        }
        if (!songsHeaderCollageBuilt && all?.length > 0 && $('songs-header-cover')) {
          songsHeaderCollageBuilt = true;
          const distinctCovers = [];
          const seenAlb = new Set();
          for (const s of all) {
            const key = s.albumId || s.coverArt;
            if (!key || seenAlb.has(key)) continue;
            seenAlb.add(key);
            distinctCovers.push(s);
            if (distinctCovers.length >= 4) break;
          }
          generatePlaylistCollage(distinctCovers, (id, sz) => client.getCoverArtUrl(id, sz)).then((url) => {
            const img = $('songs-header-cover');
            const fb = $('songs-header-cover-fallback');
            if (!url || !img) return;
            img.onload = () => {
              img.classList.remove('hidden');
              if (fb) fb.classList.add('hidden');
            };
            img.src = url;
          }).catch(() => { });
        }
        items.forEach((song, idx) => {
          container.appendChild(
            createTrackRowElement(song, view.page * 50 + idx, all, {
              selectable: true,
              selectScope: 'songs',
              contextName: 'All Songs',
              source: 'other',
            })
          );
        });
      },
    });
  }

  // ============================================================================
  // Home (Greeting, Remote Now Playing, Made For You, Quick Pick 4-Row, Shelves)
  // ============================================================================
  function getTimeGreeting() {
    const h = new Date().getHours();
    let base = 'Good evening';
    if (h < 12) base = 'Good morning';
    else if (h < 18) base = 'Good afternoon';
    const rawUser = String(client?.username || '').trim();
    const displayUser = rawUser
      ? rawUser.charAt(0).toUpperCase() + rawUser.slice(1)
      : 'Plenrip';
    return `${base} ${displayUser}`;
  }

  function createMadeForYouCard(cardDef, songs) {
    const card = document.createElement('div');
    card.className =
      'mfy-card pressable group relative flex min-h-[64px] w-[260px] shrink-0 cursor-pointer items-center gap-3 border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-left md:min-h-[80px] md:w-full md:min-w-0 md:gap-3.5 md:px-3 md:py-2.5 min-[1880px]:!min-h-[64px] min-[1880px]:!gap-2.5 min-[1880px]:!px-2 min-[1880px]:!py-1.5 hover:bg-zinc-800/70 transition-colors';

    const thumb = document.createElement('div');
    thumb.className = 'h-12 w-12 md:h-[60px] md:w-[60px] min-[1880px]:!h-[46px] min-[1880px]:!w-[46px] bg-zinc-950 border border-zinc-700 overflow-hidden shrink-0 flex items-center justify-center relative radius-inner';
    const img = document.createElement('img');
    img.alt = '';
    img.className = 'hidden w-full h-full object-cover';
    const fb = document.createElement('div');
    fb.setAttribute('data-cover-fallback', '');
    fb.className = 'absolute inset-0 text-zinc-500 flex items-center justify-center pointer-events-none';
    fb.innerHTML = '<i data-lucide="disc-3" class="w-4 h-4"></i>';
    thumb.appendChild(img);
    thumb.appendChild(fb);

    generatePlaylistCollage(songs.slice(0, 8), (id, sz) => client.getCoverArtUrl(id, sz))
      .then((url) => {
        if (!url) return;
        img.onload = () => {
          img.classList.remove('hidden');
          fb.classList.add('hidden');
        };
        img.src = url;
        if (img.complete && img.naturalWidth > 0) {
          img.classList.remove('hidden');
          fb.classList.add('hidden');
        }
      })
      .catch(() => { });

    const text = document.createElement('div');
    text.className = 'flex min-w-0 flex-1 flex-col gap-0.5 md:gap-1 min-[1880px]:!gap-0.5';
    text.innerHTML = `
      <div class="truncate text-[13px] font-medium leading-[1.2] tracking-[-0.01em] text-zinc-100 md:text-[14px] min-[1880px]:!text-[13px]">${escapeHtml(cardDef.name)}</div>
      <div class="truncate text-[12px] leading-[1.25] tracking-[-0.015em] text-zinc-400">${escapeHtml(cardDef.blurb)}</div>`;

    card.appendChild(thumb);
    card.appendChild(text);
    card.addEventListener('click', () => openSmartPlaylistDetail(cardDef.nspId));
    return card;
  }

  function renderQuickPickFourRowGrid(quickSongs) {
    const section = $('home-section-quick-pick');
    const grid = $('home-quick-pick-grid');
    if (!section || !grid) return;
    show(section, quickSongs.length > 0);
    grid.innerHTML = '';
    if (quickSongs.length === 0) return;

    if ($('home-quick-pick-meta')) {
      $('home-quick-pick-meta').textContent = `${quickSongs.length} tracks`;
    }

    const COLS = Math.ceil(quickSongs.length / 4);
    for (let c = 0; c < COLS; c += 1) {
      const col = document.createElement('div');
      col.className = 'flex w-[calc(484px*var(--scale))] shrink-0 flex-col gap-[calc(20px*var(--scale))]';
      const slice = quickSongs.slice(c * 4, c * 4 + 4);
      slice.forEach((song, rIdx) => {
        const globalIdx = c * 4 + rIdx;
        const isStarred = state.starredSongIds.has(song.id);
        const row = document.createElement('div');
        row.setAttribute('data-song-id', song.id);
        row.__song = song;
        row.className =
          'quick-pick-row song-row group relative flex w-full cursor-pointer items-center h-[calc(48px*var(--scale))] select-none';

        const hoverBg = document.createElement('span');
        hoverBg.setAttribute('aria-hidden', 'true');
        hoverBg.className =
          'pointer-events-none absolute -left-[calc(16px*var(--scale))] -right-[calc(16px*var(--scale))] -top-[calc(8px*var(--scale))] -bottom-[calc(8px*var(--scale))] bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 radius-inner';
        row.appendChild(hoverBg);

        const numSpan = document.createElement('span');
        numSpan.className = 'relative z-10 shrink-0 font-mono tabular-nums text-zinc-400 w-[calc(28px*var(--scale))] text-[max(10px,calc(14px*var(--scale)))]';
        numSpan.textContent = `${globalIdx + 1}.`;

        const coverBox = document.createElement('div');
        coverBox.className = 'relative z-10 h-[calc(44px*var(--scale))] w-[calc(44px*var(--scale))] bg-zinc-950 border border-zinc-700 overflow-hidden shrink-0 flex items-center justify-center radius-inner';
        const img = document.createElement('img');
        img.alt = '';
        img.className = 'hidden w-full h-full object-cover';
        const fb = document.createElement('div');
        fb.setAttribute('data-cover-fallback', '');
        fb.className = 'absolute inset-0 text-zinc-400 flex items-center justify-center pointer-events-none';
        fb.innerHTML = '<i data-lucide="music" class="w-4 h-4"></i>';
        coverBox.appendChild(img);
        coverBox.appendChild(fb);
        attachCoverImage(img, fb, song.coverArt || song.albumId, song.id, 120);

        const info = document.createElement('div');
        info.className = 'relative z-10 ml-[calc(12px*var(--scale))] flex min-w-0 flex-1 flex-col gap-[calc(4px*var(--scale))]';
        info.innerHTML = `
          <div class="row-title truncate text-[max(10px,calc(13px*var(--scale)))] leading-[normal] font-medium tracking-[-0.01em] text-zinc-100">${titleHtml(song.title || 'Untitled', song.artist)}</div>
          <div class="truncate text-[max(10px,calc(12px*var(--scale)))] leading-[normal] text-zinc-400">${escapeHtml(song.artist || 'Unknown Artist')}</div>`;

        const actions = document.createElement('div');
        actions.className = 'relative z-10 ml-[calc(15px*var(--scale))] flex shrink-0 items-center gap-[calc(10px*var(--scale))]';

        const starBtn = document.createElement('button');
        starBtn.type = 'button';
        starBtn.setAttribute('data-star-song-id', song.id);
        starBtn.setAttribute('aria-label', 'Star track');
        starBtn.className = `h-7 w-7 flex items-center justify-center radius-action transition-colors ${isStarred ? 'press-toggle-active text-primary' : 'text-zinc-400 hover:text-zinc-100'}`;
        starBtn.innerHTML = `<i data-lucide="star" class="w-3.5 h-3.5 ${isStarred ? 'fill-current' : ''}"></i>`;
        starBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleStarTrack(song);
        });

        const menuBtn = document.createElement('button');
        menuBtn.type = 'button';
        menuBtn.setAttribute('aria-label', 'Track options');
        menuBtn.className = 'h-7 w-7 flex items-center justify-center text-zinc-400 hover:text-zinc-100 radius-action';
        menuBtn.innerHTML = '<i data-lucide="more-horizontal" class="w-4 h-4"></i>';
        menuBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openTrackContextMenu(e, song, null);
        });

        actions.appendChild(starBtn);
        actions.appendChild(menuBtn);

        row.appendChild(numSpan);
        row.appendChild(coverBox);
        row.appendChild(info);
        row.appendChild(actions);
        row.addEventListener('click', () => {
          triggerCoverFly(coverBox, '#player-cover-btn');
          playOrToggle(song, quickSongs, globalIdx, { contextName: 'Quick Pick', source: 'shelf' });
        });
        updateRowActiveState(row);
        col.appendChild(row);
      });
      grid.appendChild(col);
    }
  }

  // ============================================================================
  // Dynamic Editorial Home Hero Welcome Banner + Quick-Access Shelf (PASS 2)
  // ============================================================================
  const homeHeroState = {
    currentKey: null,
    currentCandidate: null,
    seenKeys: new Set(),
    avatarReqToken: 0,
  };

  function buildHomeHeroCandidates() {
    const candidates = [];
    const seen = new Set();
    const stats = getPlayStats();
    const allSongs = state.songs || [];
    const allArtists = state.artists || [];
    const recentAlbums = state.homeRecentAlbums || [];
    const playlists = (state.playlists || []).filter((pl) => pl && pl.id);

    const artistPrompts = [
      ['Feeling like listening to', 'rn?'],
      ['In the mood for', 'right now?'],
      ['How about a', 'session?'],
    ];
    const albumPrompts = [
      ['Jump back into', '?'],
      ['Spin', 'from track one?'],
      ['Put', 'back on rotation?'],
    ];
    const playlistPrompts = [
      ['Spinning', 'again?'],
      ['Pick up', 'where you left off?'],
      ['Queue up', 'for right now?'],
    ];

    const pushCand = (cand) => {
      if (!cand || !cand.key || !cand.name || seen.has(cand.key)) return;
      seen.add(cand.key);
      candidates.push(cand);
    };

    // 1. Top played artists from listening history
    const artistById = new Map(allArtists.map((a) => [a.id, a]));
    const songArtistById = new Map();
    for (const s of allSongs) {
      if (s.artistId && !songArtistById.has(s.artistId)) {
        songArtistById.set(s.artistId, { id: s.artistId, name: s.artist, coverArt: s.coverArt });
      }
    }
    const topArtistEntries = [...stats.byArtist.entries()]
      .sort((a, b) => (b[1].count * 3 + (b[1].last > 0 ? 1 : 0)) - (a[1].count * 3 + (a[1].last > 0 ? 1 : 0)) || b[1].last - a[1].last)
      .slice(0, 6);
    topArtistEntries.forEach(([artistId], idx) => {
      const ar = artistById.get(artistId) || songArtistById.get(artistId);
      if (!ar?.name) return;
      const [prefix, suffix] = artistPrompts[idx % artistPrompts.length];
      pushCand({
        key: `artist:${ar.id}`,
        kind: 'artist',
        id: ar.id,
        name: ar.name,
        prefix,
        suffix,
        eyebrow: 'From your top artists',
        artistObj: ar,
      });
    });

    // 2. Top played & recently added albums
    const albumById = new Map();
    for (const alb of recentAlbums) {
      if (alb?.id) albumById.set(alb.id, alb);
    }
    for (const s of allSongs) {
      if (s.albumId && !albumById.has(s.albumId)) {
        albumById.set(s.albumId, { id: s.albumId, name: s.album, artist: s.artist, artistId: s.artistId, coverArt: s.coverArt });
      }
    }
    const topAlbumEntries = [...stats.byAlbum.entries()]
      .sort((a, b) => b[1].count - a[1].count || b[1].last - a[1].last)
      .slice(0, 5);
    topAlbumEntries.forEach(([albumId], idx) => {
      const alb = albumById.get(albumId);
      if (!alb?.name) return;
      const [prefix, suffix] = albumPrompts[idx % albumPrompts.length];
      pushCand({
        key: `album:${alb.id}`,
        kind: 'album',
        id: alb.id,
        name: alb.name,
        subtitle: alb.artist || '',
        prefix,
        suffix,
        eyebrow: 'Jump back into an album',
        coverArt: alb.coverArt || '',
        albumObj: alb,
      });
    });

    // 3. User playlists
    const sortedPlaylists = [...playlists].sort((a, b) => (b.songCount || 0) - (a.songCount || 0)).slice(0, 5);
    sortedPlaylists.forEach((pl, idx) => {
      const [prefix, suffix] = playlistPrompts[idx % playlistPrompts.length];
      pushCand({
        key: `playlist:${pl.id}`,
        kind: 'playlist',
        id: pl.id,
        name: pl.name || 'Playlist',
        prefix,
        suffix,
        eyebrow: 'From your playlists',
        playlistObj: pl,
      });
    });

    // 4. Recent albums fallback (when history is sparse/empty)
    recentAlbums.slice(0, 6).forEach((alb, idx) => {
      if (!alb?.id || !alb?.name) return;
      const [prefix, suffix] = albumPrompts[idx % albumPrompts.length];
      pushCand({
        key: `album:${alb.id}`,
        kind: 'album',
        id: alb.id,
        name: alb.name,
        subtitle: alb.artist || '',
        prefix,
        suffix,
        eyebrow: 'Fresh in your library',
        coverArt: alb.coverArt || '',
        albumObj: alb,
      });
    });

    // 5. Random library artists fallback
    if (candidates.length < 4 && allArtists.length > 0) {
      allArtists.slice(0, 8).forEach((ar, idx) => {
        if (!ar?.id || !ar?.name) return;
        const [prefix, suffix] = artistPrompts[idx % artistPrompts.length];
        pushCand({
          key: `artist:${ar.id}`,
          kind: 'artist',
          id: ar.id,
          name: ar.name,
          prefix,
          suffix,
          eyebrow: 'Discover from your library',
          artistObj: ar,
        });
      });
    }

    return candidates;
  }

  async function resolveHeroArtistAvatar(artistObj) {
    if (!artistObj) return '';
    if (artistObj.id && client.getArtistInfo2) {
      try {
        const info = await client.getArtistInfo2(artistObj.id);
        const infoImg = info?.largeImageUrl || info?.mediumImageUrl || info?.smallImageUrl || '';
        if (infoImg && !String(infoImg).includes(PLACEHOLDER_IMAGE_HASH)) {
          const ok = await probeImage(infoImg);
          if (ok) return ok;
        }
      } catch {
        // Fall through to 5-tier artist image resolver
      }
    }
    return resolveArtistImage(artistObj);
  }

  async function playHomeHeroEntity(cand) {
    if (!cand) return;
    try {
      if (cand.kind === 'artist') {
        const detail = await client.getArtist(cand.id);
        const albums = detail?.album || [];
        const tracks = [];
        for (const alb of albums.slice(0, 5)) {
          const albDetail = await client.getAlbum(alb.id).catch(() => null);
          if (albDetail?.song?.length) tracks.push(...albDetail.song);
        }
        if (tracks.length > 0) {
          playSongs(tracks, { shuffle: true, contextName: cand.name, source: 'artist' });
        } else {
          openArtistDetail(cand.id);
        }
      } else if (cand.kind === 'album') {
        const albDetail = await client.getAlbum(cand.id);
        const tracks = albDetail?.song || [];
        if (tracks.length > 0) {
          playSongs(tracks, { shuffle: false, contextName: cand.name, source: 'album' });
        } else {
          openAlbumDetail(cand.albumObj || cand.id, 'home');
        }
      } else if (cand.kind === 'playlist') {
        const plDetail = await client.getPlaylist(cand.id);
        const tracks = plDetail?.entry || [];
        if (tracks.length > 0) {
          playSongs(tracks, { shuffle: false, contextName: cand.name, source: 'playlist' });
        } else {
          openPlaylistDetail(cand.id);
        }
      }
    } catch {
      if (cand.kind === 'artist') openArtistDetail(cand.id);
      else if (cand.kind === 'album') openAlbumDetail(cand.albumObj || cand.id, 'home');
      else if (cand.kind === 'playlist') openPlaylistDetail(cand.id);
    }
  }

  function renderHomeHeroShelf(excludeKey) {
    const shelf = $('home-hero-shelf');
    if (!shelf) return;
    const items = [];
    const seen = new Set([excludeKey]);

    // Mix up to 2 playlists + recent albums to fill 4 quick-access cards
    const playlists = [...(state.playlists || [])]
      .filter((pl) => pl && pl.id)
      .sort((a, b) => (b.songCount || 0) - (a.songCount || 0));
    for (const pl of playlists) {
      if (items.length >= 2) break;
      const key = `playlist:${pl.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        key,
        kind: 'playlist',
        id: pl.id,
        title: pl.name || 'Playlist',
        subtitle: `Playlist${pl.songCount ? ` · ${pl.songCount} tracks` : ''}`,
        playlistObj: pl,
      });
    }

    for (const alb of (state.homeRecentAlbums || [])) {
      if (items.length >= 4) break;
      if (!alb?.id || !alb?.name) continue;
      const key = `album:${alb.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        key,
        kind: 'album',
        id: alb.id,
        title: alb.name,
        subtitle: alb.artist || 'Album',
        coverArt: alb.coverArt || '',
        albumObj: alb,
      });
    }

    for (const pl of playlists) {
      if (items.length >= 4) break;
      const key = `playlist:${pl.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        key,
        kind: 'playlist',
        id: pl.id,
        title: pl.name || 'Playlist',
        subtitle: `Playlist${pl.songCount ? ` · ${pl.songCount} tracks` : ''}`,
        playlistObj: pl,
      });
    }

    shelf.innerHTML = '';
    show(shelf, items.length > 0);
    if (!items.length) return;

    items.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'home-hero-shelf-card group flex items-center gap-2.5 p-2 radius-inner cursor-pointer min-w-0';
      card.innerHTML = `
        <div class="relative w-11 h-11 shrink-0 bg-zinc-950 border border-zinc-700/70 overflow-hidden flex items-center justify-center radius-inner">
          <img data-hero-card-img src="" alt="" class="hidden w-full h-full object-cover" />
          <i data-hero-card-fb data-lucide="${item.kind === 'playlist' ? 'list-music' : 'disc-3'}" class="absolute inset-0 m-auto w-4 h-4 text-zinc-500 pointer-events-none"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-xs font-medium text-zinc-100 truncate group-hover:text-primary transition-colors">${escapeHtml(item.title)}</div>
          <div class="text-[11px] text-zinc-400 truncate mt-0.5">${escapeHtml(item.subtitle)}</div>
        </div>
        <button type="button" data-hero-card-play aria-label="Play ${escapeHtml(item.title)}" title="Play"
          class="w-7 h-7 shrink-0 rounded-full bg-zinc-950/75 hover:bg-primary hover:text-zinc-950 border border-zinc-700/80 text-zinc-200 flex items-center justify-center opacity-85 group-hover:opacity-100 transition-all">
          <i data-lucide="play" class="w-3 h-3 fill-current ml-0.5"></i>
        </button>`;

      const img = card.querySelector('[data-hero-card-img]');
      const fb = card.querySelector('[data-hero-card-fb]');
      if (item.kind === 'playlist') {
        const custom = getCustomPlaylistCover(item.id);
        const url = custom || state.playlistCollages.get(item.id) || (item.playlistObj?.coverArt ? client.getCoverArtUrl(item.playlistObj.coverArt, 120) : '');
        if (url && img && fb) {
          img.onload = () => { img.classList.remove('hidden'); fb.classList.add('hidden'); };
          img.src = url;
        }
      } else if (item.coverArt) {
        attachCoverImage(img, fb, item.coverArt, null, 120);
      }

      card.addEventListener('click', (e) => {
        if (e.target instanceof Element && e.target.closest('[data-hero-card-play]')) return;
        if (item.kind === 'playlist') openPlaylistDetail(item.id);
        else openAlbumDetail(item.albumObj || item.id, 'home');
      });
      card.querySelector('[data-hero-card-play]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        void playHomeHeroEntity({
          kind: item.kind,
          id: item.id,
          name: item.title,
          albumObj: item.albumObj,
          playlistObj: item.playlistObj,
        });
      });

      shelf.appendChild(card);
    });
  }

  function renderHomeHeroBanner({ forceShuffle = false } = {}) {
    const banner = $('home-hero-banner');
    if (!banner) return;
    if (!state.appearance.homeHeroBanner) {
      show(banner, false);
      return;
    }

    const candidates = buildHomeHeroCandidates();
    if (!candidates.length) {
      show(banner, false);
      return;
    }

    let picked = null;
    if (!forceShuffle && homeHeroState.currentKey) {
      picked = candidates.find((c) => c.key === homeHeroState.currentKey) || null;
    }
    if (!picked) {
      let pool = candidates.filter((c) => c.key !== homeHeroState.currentKey && !homeHeroState.seenKeys.has(c.key));
      if (!pool.length) {
        homeHeroState.seenKeys.clear();
        pool = candidates.filter((c) => c.key !== homeHeroState.currentKey);
      }
      if (!pool.length) pool = candidates;
      picked = pool[Math.floor(Math.random() * pool.length)];
    }

    homeHeroState.currentKey = picked.key;
    homeHeroState.currentCandidate = picked;
    homeHeroState.seenKeys.add(picked.key);

    show(banner, true);
    if ($('home-hero-prefix')) $('home-hero-prefix').textContent = picked.prefix || 'Feeling like listening to';
    if ($('home-hero-suffix')) $('home-hero-suffix').textContent = picked.suffix || 'rn?';
    if ($('home-hero-pill-name')) $('home-hero-pill-name').textContent = picked.name;

    const pill = $('home-hero-entity-pill');
    if (pill) {
      pill.setAttribute('data-entity-kind', picked.kind);
      pill.title = `Open ${picked.kind}: ${picked.name}`;
    }

    const mediaWrap = $('home-hero-pill-media');
    const img = $('home-hero-pill-img');
    const fb = $('home-hero-pill-fallback');
    const reqToken = ++homeHeroState.avatarReqToken;
    if (mediaWrap) {
      show(mediaWrap, picked.kind !== 'playlist');
    }
    if (img && fb && picked.kind !== 'playlist') {
      img.classList.add('hidden');
      fb.classList.remove('hidden');
      setIcon(fb, picked.kind === 'artist' ? 'user' : 'disc-3');

      if (picked.kind === 'artist') {
        void resolveHeroArtistAvatar(picked.artistObj).then((url) => {
          if (reqToken !== homeHeroState.avatarReqToken || !url) return;
          img.onload = () => {
            if (reqToken !== homeHeroState.avatarReqToken) return;
            img.classList.remove('hidden');
            fb.classList.add('hidden');
          };
          img.src = url;
        });
      } else if (picked.kind === 'album' && picked.coverArt) {
        attachCoverImage(img, fb, picked.coverArt, null, 160);
      }
    }

    refreshIcons();
  }

  async function loadHomeView() {
    if ($('home-greeting')) $('home-greeting').textContent = getTimeGreeting();
    const recentGrid = $('home-recent-grid');
    if (!recentGrid) return;
    if (!recentGrid.hasChildNodes()) {
      recentGrid.innerHTML = '<div class="col-span-full py-6 text-xs font-mono text-zinc-400">Loading recently added albums...</div>';
    }

    // Fetch Subsonic bookmarks & remote now-playing in background (non-blocking)
    client.getBookmarks?.().then((bms) => {
      state.serverBookmarks = Array.isArray(bms) ? bms : [];
      renderSidebarContinue();
      if (state.route === 'home') void renderHomeHistorySections();
    }).catch(() => { });

    client.getNowPlaying?.().then((entries) => {
      const banner = $('home-remote-banner');
      if (!banner) return;
      const curId = audioEngine?.currentSong?.id;
      const myUser = String(client?.username || '').trim().toLowerCase();
      const seenKeys = new Set();
      const remote = (Array.isArray(entries) ? entries : []).filter((e) => {
        if (!e?.id) return false;
        const eUser = String(e.username || '').trim().toLowerCase();
        // Exclude only the track currently playing under our own account on this player
        if (curId && e.id === curId && (!eUser || !myUser || eUser === myUser)) {
          return false;
        }
        const dedupeKey = `${eUser}:${e.playerId || e.playerName || ''}:${e.id}`;
        if (seenKeys.has(dedupeKey)) return false;
        seenKeys.add(dedupeKey);
        return true;
      });
      if (remote.length === 0) {
        show(banner, false);
        banner.innerHTML = '';
        return;
      }
      show(banner, true);
      banner.innerHTML = '';

      remote.forEach((entry, idx) => {
        const coverUrl = entry.coverArt ? client.getCoverArtUrl(entry.coverArt, 120) : '';
        const rawUser = String(entry.username || '').trim();
        const isOtherUser = Boolean(rawUser && myUser && rawUser.toLowerCase() !== myUser);
        const headlineHtml = isOtherUser
          ? `<span class="text-primary font-medium">${escapeHtml(rawUser)}</span> <span class="text-zinc-300 font-normal">is listening</span>`
          : rawUser
            ? `<span>Playing on another device</span> <span class="text-zinc-400 font-normal">· ${escapeHtml(rawUser)}</span>`
            : `<span>Playing on another device</span>`;

        const metaParts = [];
        if (entry.playerName) metaParts.push(String(entry.playerName));
        if (typeof entry.minutesAgo === 'number' && Number.isFinite(entry.minutesAgo)) {
          metaParts.push(entry.minutesAgo <= 0 ? 'just now' : `${entry.minutesAgo}m ago`);
        }
        const metaText = metaParts.join(' · ');

        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-[calc(12px*var(--scale))] px-[calc(12px*var(--scale))] py-[calc(12px*var(--scale))]';
        row.innerHTML = `
          <div class="flex items-center gap-[calc(12px*var(--scale))] min-w-0">
            <div class="w-12 h-12 shrink-0 bg-zinc-950 border border-zinc-700 overflow-hidden flex items-center justify-center radius-inner">
              ${coverUrl ? `<img src="${escapeHtml(coverUrl)}" alt="" class="w-full h-full object-cover" />` : '<i data-lucide="disc-3" class="w-5 h-5 text-zinc-500"></i>'}
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2 min-w-0">
                <div class="text-[13px] font-medium leading-5 text-zinc-100 truncate">${headlineHtml}</div>
                ${metaText ? `<span class="hidden sm:inline-block shrink-0 text-[11px] font-mono text-zinc-500">${escapeHtml(metaText)}</span>` : ''}
              </div>
              <div class="text-xs text-zinc-400 truncate mt-0.5">${escapeHtml(entry.title || 'Untitled')} — ${escapeHtml(entry.artist || 'Unknown Artist')}</div>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" data-remote-play class="pressable btn-primary-neutral h-[calc(32px*var(--scale))] px-[calc(12px*var(--scale))] text-[13px] leading-5 radius-action">
              Play here
            </button>
            ${idx === 0 ? `<button type="button" data-remote-dismiss aria-label="Dismiss" class="h-8 w-8 flex items-center justify-center text-zinc-400 hover:text-zinc-100 radius-action">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>` : ''}
          </div>`;

        row.querySelector('[data-remote-play]')?.addEventListener('click', () => {
          const contextLabel = rawUser ? `${rawUser}'s Session` : 'Remote Session';
          playOrToggle(entry, [entry], 0, { contextName: contextLabel, source: 'other' });
        });
        row.querySelector('[data-remote-dismiss]')?.addEventListener('click', () => show(banner, false));
        banner.appendChild(row);
      });
      refreshIcons();
    }).catch(() => { });

    try {
      const D = window.PlenripDiscovery;
      const [rawRecent, notIntSets] = await Promise.all([
        client.getAlbumList2({ type: 'newest', size: 24, offset: 0 }),
        D?.getNotInterestedSets ? D.getNotInterestedSets().catch(() => null) : Promise.resolve(null),
      ]);
      let recent = D?.mergeAlbums ? D.mergeAlbums(rawRecent) : rawRecent;
      if (D?.filterNotInterestedAlbums && notIntSets) {
        recent = D.filterNotInterestedAlbums(recent, notIntSets);
      }
      renderSidebarRecent(recent);
      state.homeRecentAlbums = recent.slice(0, 12);
      renderHomeHeroBanner();
      recent = recent.slice(0, 7);
      setConnectionError(null);
      recentGrid.innerHTML = '';
      if (recent.length === 0) {
        recentGrid.innerHTML = '<div class="col-span-full py-6 text-xs font-mono text-zinc-400">No albums found on server.</div>';
      } else {
        recent.forEach((alb) => recentGrid.appendChild(createAlbumCard(alb, 'home', true)));
        queueTranslations(recent.map((a) => ({ title: a.name, artist: a.artist })));
      }
      refreshIcons();
    } catch (err) {
      setConnectionError(err.message);
      return;
    }

    await renderHomeHistorySections();
    loadAllSongs()
      .then(() => {
        if (state.route === 'home') void renderHomeHistorySections();
      })
      .catch(() => { });
  }

  function fillSection(sectionId, gridId, cards, metaId, metaText) {
    const section = $(sectionId);
    const grid = $(gridId);
    if (!section || !grid) return;
    show(section, cards.length > 0);
    grid.innerHTML = '';
    cards.forEach((c) => grid.appendChild(c));
    if (metaId && metaText && $(metaId)) $(metaId).textContent = metaText;
  }

  let currentQuickPickSongs = [];

  async function renderHomeHistorySections() {
    const allSongs = state.songs || [];
    const songMap = new Map(allSongs.map((s) => [s.id, s]));
    renderHomeHeroBanner();
    const currentId = audioEngine?.currentSong?.id || null;
    const translationItems = [];
    const note = (s) => s && translationItems.push({ title: s.title, artist: s.artist });
    const D = window.PlenripDiscovery;

    // 1. Continue Listening (local in-progress + server getBookmarks, max 7 cards)
    const localCont = historyStore.getContinueListening(currentId, 7);
    const seenCont = new Set(localCont.map((i) => i.song?.id).filter(Boolean));
    const cont = [...localCont];
    for (const bm of state.serverBookmarks || []) {
      if (cont.length >= 7) break;
      if (!bm?.entry?.id || bm.entry.id === currentId || seenCont.has(bm.entry.id)) continue;
      seenCont.add(bm.entry.id);
      cont.push({
        song: bm.entry,
        positionSeconds: Math.round((bm.position || 0) / 1000),
        durationSeconds: bm.entry.duration || 180,
      });
    }
    fillSection(
      'home-section-continue',
      'home-continue-grid',
      cont.map((item) => {
        note(item.song);
        const wrap = document.createElement('div');
        wrap.className = 'w-[calc(221px*var(--scale))] shrink-0 md:w-auto md:min-w-0';
        wrap.appendChild(
          createSongCard(item.song, [item.song], {
            progressPercent: (item.positionSeconds / Math.max(1, item.durationSeconds)) * 100,
            contextName: 'Continue Listening',
            onClick: () =>
              audioEngine.playQueue([item.song], 0, {
                shuffle: false,
                startTime: item.positionSeconds,
                contextName: 'Continue Listening',
                source: 'shelf',
              }),
          })
        );
        return wrap;
      }),
      'home-continue-meta',
      `${cont.length} in progress`
    );
    renderSidebarContinue();

    // Compute Photon Discovery Shelves if library songs are loaded
    let shelves = null;
    let aggregates = null;
    if (D?.getOrComputeHomeShelves && allSongs.length > 0) {
      try {
        aggregates = await D.getAllTrackAggregates();
        const computed = await D.getOrComputeHomeShelves({
          songs: allSongs,
          aggregates,
          starredIdsSet: state.starredSongIds,
          silenceTargetDays: state.discoverySettings.silenceDays,
          newlyStarredCooldownDays: state.discoverySettings.starredCooldownDays,
          quickPickExclusionHours: state.discoverySettings.quickPickExclusionHours,
          maxPerArtistPerShelf: state.discoverySettings.maxPerArtist,
        });
        shelves = computed?.shelves || null;
      } catch {
        shelves = null;
      }
    }

    // 2. Made For You (260x64 Compact Mix Cards)
    const mfySection = $('home-section-mfy');
    const mfyGrid = $('home-mfy-grid');
    if (mfySection && mfyGrid && D?.SMART_PLAYLIST_CARDS && shelves) {
      mfyGrid.innerHTML = '';
      let renderedCards = 0;
      for (const cardDef of D.SMART_PLAYLIST_CARDS) {
        const list = (shelves[cardDef.nspId] || []).map((x) => x.song || x).filter(Boolean);
        if (list.length >= 3) {
          mfyGrid.appendChild(createMadeForYouCard(cardDef, list));
          renderedCards += 1;
        }
      }
      show(mfySection, renderedCards > 0);
    }

    // 3. Quick Pick (4-row × 484px horizontal column grid, target 24 tracks)
    let quickSongs = [];
    if (shelves?.['quick-pick']?.length > 0) {
      quickSongs = shelves['quick-pick'].map((x) => x.song || x).filter(Boolean);
    } else {
      quickSongs = historyStore.getQuickPick(state.favouriteSongs, songMap, 24);
    }
    currentQuickPickSongs = quickSongs;
    quickSongs.forEach(note);
    renderQuickPickFourRowGrid(quickSongs);

    // 4. Listen Again omitted from Home to match Photon HomeView.tsx
    show($('home-section-listen-again'), false);

    // 5. Forgotten Favourite (max 7 fixed 221x267 cards with date below)
    if ($('home-forgotten-meta')) {
      $('home-forgotten-meta').textContent = `Starred & loved · Unplayed for ${state.discoverySettings.silenceDays}+ days`;
    }
    let forgottenItems = [];
    if (shelves?.['forgotten-favourite']?.length > 0) {
      forgottenItems = shelves['forgotten-favourite'].slice(0, 7).map((entry) => {
        const s = entry.song || entry;
        const agg = aggregates?.get?.(s.id) || null;
        const lastMs = D.getLastPlayedMs ? D.getLastPlayedMs(s, agg) : 0;
        const dateLabel = lastMs
          ? `Last played ${new Date(lastMs).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
          : formatRelativeDaysAgo(lastMs);
        return { song: s, badge: dateLabel };
      });
    } else {
      forgottenItems = historyStore.getForgottenFavourites(state.favouriteSongs, 7);
    }
    const forgottenSongs = forgottenItems.map((f) => f.song);
    fillSection(
      'home-section-forgotten',
      'home-forgotten-grid',
      forgottenItems.map((f) => {
        note(f.song);
        const wrap = document.createElement('div');
        wrap.className = 'w-[calc(221px*var(--scale))] shrink-0';
        wrap.appendChild(createSongCard(f.song, forgottenSongs, { layout: 'fixed', contextName: 'Forgotten Favourite' }));
        if (f.badge) {
          const cap = document.createElement('p');
          cap.className = 'mt-[calc(8px*var(--scale))] truncate font-mono text-xs tabular-nums tracking-[-0.015em] text-zinc-400';
          cap.textContent = f.badge;
          wrap.appendChild(cap);
        }
        return wrap;
      })
    );

    queueTranslations(translationItems);
    refreshIcons();
  }

  // ============================================================================
  // Search (BM25 + Frecency + Adaptive History + Top Result Hero + Recent Pills)
  // ============================================================================
  function saveRecentSearch(q) {
    const clean = String(q || '').trim();
    if (clean.length < 2) return;
    state.recentSearches = [clean, ...state.recentSearches.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 10);
    try {
      localStorage.setItem(STORAGE_KEYS.RECENT_SEARCHES, JSON.stringify(state.recentSearches));
    } catch {
      // Ignore
    }
    renderRecentSearches();
  }

  function removeRecentSearch(q) {
    state.recentSearches = state.recentSearches.filter((x) => x !== q);
    try {
      localStorage.setItem(STORAGE_KEYS.RECENT_SEARCHES, JSON.stringify(state.recentSearches));
    } catch {
      // Ignore
    }
    renderRecentSearches();
  }

  function renderRecentSearches() {
    const wrap = $('search-recent-wrap');
    const list = $('search-recent-list');
    if (!wrap || !list) return;
    const shouldShow = !state.searchQuery && state.recentSearches.length > 0;
    show(wrap, shouldShow);
    list.innerHTML = '';
    if (!shouldShow) return;

    state.recentSearches.forEach((term) => {
      const chip = document.createElement('div');
      chip.className = 'flex items-center gap-2 border border-zinc-700 bg-zinc-900 py-1 pl-3 pr-1 radius-inner';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'text-xs font-sans text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer';
      btn.textContent = term;
      btn.addEventListener('click', () => {
        const input = $('search-input');
        if (input) {
          input.value = term;
          input.dispatchEvent(new Event('input'));
          input.focus();
        }
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'min-h-7 min-w-7 p-1.5 flex items-center justify-center text-zinc-400 hover:text-zinc-100 radius-action';
      del.innerHTML = '<i data-lucide="x" class="w-3.5 h-3.5"></i>';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        removeRecentSearch(term);
      });
      chip.appendChild(btn);
      chip.appendChild(del);
      list.appendChild(chip);
    });
    refreshIcons();
  }

  function clearSearchState(clearInput = false) {
    const input = $('search-input');
    if (clearInput && input) input.value = '';
    state.searchQuery = '';
    show($('search-clear-btn'), false);
    state.searchResults = { artist: [], album: [], song: [], top: null };
    state.searchSelectedIndex = -1;
    renderRecentSearches();
    renderSearchResults();
  }

  async function executeSmartSearch(q) {
    const D = window.PlenripDiscovery;
    let localArtists = [];
    let localAlbums = [];
    let localSongs = [];
    let topHit = null;

    if (D?.rankSearch) {
      try {
        const idx = state.searchIndex || (await ensureLocalSearchIndex());
        if (idx) {
          const [frecency, adaptive] = await Promise.all([
            D.getFrecencyMap ? D.getFrecencyMap() : new Map(),
            D.getAdaptivePicks ? D.getAdaptivePicks(q) : [],
          ]);
          const ranked = D.rankSearch(idx, q, {
            frecency,
            adaptive,
            starredIdsSet: state.starredSongIds,
          });
          const songById = new Map((state.songs || []).map((s) => [s.id, s]));
          const albumById = new Map((state.mergedAlbums || state.albumsByType.newest || []).map((a) => [a.id, a]));
          const artistById = new Map((state.artists || []).map((a) => [a.id, a]));

          localArtists = ranked.artists.map((r) => artistById.get(r.doc.rawId)).filter(Boolean);
          localAlbums = ranked.albums.map((r) => albumById.get(r.doc.rawId)).filter(Boolean);
          localSongs = ranked.songs.map((r) => songById.get(r.doc.rawId)).filter(Boolean);
          if (ranked.top) {
            const kd = ranked.top.doc.kind;
            const rid = ranked.top.doc.rawId;
            const entity = kd === 'artist' ? artistById.get(rid) : kd === 'album' ? albumById.get(rid) : songById.get(rid);
            if (entity) topHit = { kind: kd, item: entity };
          }
        }
      } catch {
        // Fallback to server search below
      }
    }

    // Supplement with server + translation search when local index is sparse
    if (localArtists.length + localAlbums.length + localSongs.length < 6) {
      try {
        const srv = await titles.searchLibraryWithTranslation(client, q, { artistCount: 12, albumCount: 18, songCount: 40 });
        const mergeUnique = (a, b) => {
          const seen = new Set(a.map((x) => x.id));
          return [...a, ...(b || []).filter((x) => x?.id && !seen.has(x.id))];
        };
        localArtists = mergeUnique(localArtists, srv.artist);
        localAlbums = mergeUnique(localAlbums, srv.album);
        localSongs = mergeUnique(localSongs, srv.song);
        if (!topHit) {
          if (localArtists[0]) topHit = { kind: 'artist', item: localArtists[0] };
          else if (localAlbums[0]) topHit = { kind: 'album', item: localAlbums[0] };
          else if (localSongs[0]) topHit = { kind: 'song', item: localSongs[0] };
        }
      } catch {
        // Ignore
      }
    }

    return { artist: localArtists, album: localAlbums, song: localSongs, top: topHit };
  }

  function setupSearchHandlers() {
    const input = $('search-input');
    if (!input) return;

    input.addEventListener('focus', () => {
      if (!state.songs) void ensureLocalSearchIndex();
      renderRecentSearches();
    });

    input.addEventListener('input', () => {
      const q = input.value.trim();
      state.searchQuery = q;
      show($('search-clear-btn'), q.length > 0);
      renderRecentSearches();
      if (state.searchTimer) clearTimeout(state.searchTimer);
      if (!q) {
        clearSearchState();
        return;
      }
      state.searchTimer = setTimeout(async () => {
        const res = await executeSmartSearch(q);
        if (state.searchQuery !== q) return;
        state.searchResults = res;
        state.searchSelectedIndex = -1;
        renderSearchResults();
      }, 120);
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (input.value) {
          e.preventDefault();
          e.stopPropagation();
          clearSearchState(true);
        } else {
          e.preventDefault();
          input.blur();
          goBack();
        }
        return;
      }
      if (state.searchNavItems.length === 0) return;
      const n = state.searchNavItems.length;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.searchSelectedIndex = (state.searchSelectedIndex + 1) % n;
        highlightSearchNavItem();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.searchSelectedIndex = (state.searchSelectedIndex - 1 + n) % n;
        highlightSearchNavItem();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const target = state.searchSelectedIndex >= 0 ? state.searchNavItems[state.searchSelectedIndex] : state.searchNavItems[0];
        target?.trigger();
      }
    });

    $('search-clear-btn')?.addEventListener('click', () => {
      clearSearchState(true);
      input.focus();
    });

    $('search-recent-clear-btn')?.addEventListener('click', () => {
      state.recentSearches = [];
      localStorage.removeItem(STORAGE_KEYS.RECENT_SEARCHES);
      renderRecentSearches();
    });

    document.querySelectorAll('[data-search-nav]').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-search-nav')));
    });

    renderRecentSearches();
  }

  function highlightSearchNavItem() {
    state.searchNavItems.forEach((item, idx) => {
      const active = idx === state.searchSelectedIndex;
      item.el.classList.toggle('ring-1', active);
      item.el.classList.toggle('ring-primary', active);
      item.el.classList.toggle('bg-zinc-800', active);
      if (active) item.el.scrollIntoView({ block: 'nearest' });
    });
  }

  function noteSearchPick(kind, id) {
    if (!state.searchQuery || !id) return;
    saveRecentSearch(state.searchQuery);
    window.PlenripDiscovery?.recordAdaptivePick?.(state.searchQuery, id, kind);
  }

  function createTopResultHero(top, songList) {
    if (!top?.item) return null;
    const { kind, item } = top;
    const kindLabel = kind === 'artist' ? 'Artist' : kind === 'album' ? 'Album' : 'Track';
    const card = document.createElement('div');
    card.className =
      'pressable group flex items-center gap-4 border border-zinc-700 bg-zinc-900/60 px-4 py-4 cursor-pointer transition-colors hover:bg-zinc-800/60 radius-card';

    const art = document.createElement('div');
    art.className = 'relative w-16 h-16 sm:w-24 sm:h-24 bg-zinc-950 overflow-hidden shrink-0 flex items-center justify-center radius-inner';
    const img = document.createElement('img');
    img.alt = '';
    img.className = 'hidden w-full h-full object-cover';
    const fb = document.createElement('div');
    fb.setAttribute('data-cover-fallback', '');
    fb.className = 'absolute inset-0 text-zinc-500 flex items-center justify-center pointer-events-none';
    fb.innerHTML = `<i data-lucide="${kind === 'artist' ? 'user' : kind === 'album' ? 'disc-3' : 'music'}" class="w-8 h-8"></i>`;
    art.appendChild(img);
    art.appendChild(fb);

    if (kind === 'artist') attachArtistImage(img, fb, item);
    else attachCoverImage(img, fb, item.coverArt || item.albumId || item.id, kind === 'song' ? item.id : null, 300);

    const titleText = kind === 'song' ? item.title : item.name;
    const subText =
      kind === 'artist'
        ? `${item.albumCount ?? 0} ${item.albumCount === 1 ? 'album' : 'albums'}`
        : `${item.artist || 'Unknown Artist'}${item.year ? ' • ' + item.year : ''}`;

    const meta = document.createElement('div');
    meta.className = 'min-w-0 flex-1';
    meta.innerHTML = `
      <p class="font-sans text-xs text-zinc-400">${escapeHtml(kindLabel)}</p>
      <p class="font-sans text-lg font-medium tracking-[-0.01em] text-zinc-100 truncate mt-1">${titleHtml(titleText || 'Untitled', item.artist || '')}</p>
      <p class="text-xs tracking-[-0.01em] text-zinc-400 line-clamp-2 sm:line-clamp-1 mt-0.5">${escapeHtml(subText)}</p>`;

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.title = 'Play Top Result';
    playBtn.className =
      'pressable btn-primary-neutral h-[calc(32px*var(--scale))] py-0 px-3 pl-2.5 text-[13px] leading-5 inline-flex items-center gap-1 shrink-0 radius-action';
    playBtn.innerHTML = '<i data-lucide="play" class="w-3.5 h-3.5 fill-current"></i><span class="hidden sm:inline">Play</span>';
    playBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      noteSearchPick(kind, item.id);
      triggerCoverFly(art, '#player-cover-btn');
      if (kind === 'song') {
        playOrToggle(item, songList?.length ? songList : [item], 0, { contextName: 'Search', source: 'search' });
      } else if (kind === 'album') {
        const detail = await client.resolveAlbumSongs(item).catch(() => null);
        if (detail?.song?.length) playSongs(detail.song, { contextName: item.name, source: 'album' });
      } else if (kind === 'artist') {
        const detail = await client.getArtist(item.id).catch(() => null);
        const firstAlb = detail?.album?.[0];
        if (firstAlb) {
          const albSongs = await client.resolveAlbumSongs(firstAlb).catch(() => null);
          if (albSongs?.song?.length) playSongs(albSongs.song, { contextName: item.name, source: 'artist' });
        }
      }
    });

    const openPrimary = () => {
      noteSearchPick(kind, item.id);
      if (kind === 'artist') openArtistDetail(item.id);
      else if (kind === 'album') openAlbumDetail(item, 'search');
      else playOrToggle(item, songList?.length ? songList : [item], 0, { contextName: 'Search', source: 'search' });
    };
    card.addEventListener('click', openPrimary);
    card.appendChild(art);
    card.appendChild(meta);
    card.appendChild(playBtn);
    return { el: card, trigger: openPrimary };
  }

  function renderSearchEmptyState(container) {
    container.innerHTML = '';

    // 1. Browse by genre (Photon MediaCard square cover grid)
    const songs = state.songs || [];
    const genreMap = new Map();
    for (const s of songs) {
      const g = String(s.genre || '').trim();
      if (!g) continue;
      const cur = genreMap.get(g) || { count: 0, sampleSong: null };
      cur.count += 1;
      if (!cur.sampleSong && (s.coverArt || s.albumId)) cur.sampleSong = s;
      genreMap.set(g, cur);
    }
    const topGenres = [...genreMap.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 12);

    if (topGenres.length > 0) {
      const wrap = document.createElement('div');
      wrap.id = 'search-empty-genres';
      wrap.innerHTML = `
        <div class="flex items-center justify-between">
          <h2 class="text-[max(10px,calc(24px*var(--scale)))] font-normal leading-[normal] tracking-tight text-zinc-100">Browse by genre</h2>
        </div>`;
      const grid = document.createElement('div');
      grid.id = 'search-genres-list';
      grid.setAttribute('data-dense-gallery', 'true');
      grid.className = 'mt-[calc(12px*var(--scale))] grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4';
      topGenres.forEach(([genre, info]) => {
        const card = createMediaCard({
          coverId: info.sampleSong?.coverArt || info.sampleSong?.albumId || null,
          fallbackSongId: info.sampleSong?.id || null,
          fallbackIcon: 'music',
          title: genre,
          subtitle: `${info.count} ${info.count === 1 ? 'song' : 'songs'}`,
          onClick: () => {
            const inp = $('search-input');
            if (inp) {
              inp.value = genre;
              inp.dispatchEvent(new Event('input', { bubbles: true }));
            }
          },
        });
        grid.appendChild(card);
      });
      wrap.appendChild(grid);
      container.appendChild(wrap);
    }

    // 2. Most played in your library (Photon 6-track flat bordered list + See All)
    const songMap = new Map(songs.map((s) => [s.id, s]));
    const again = historyStore.getListenAgain(songMap, 6);
    if (again.length > 0) {
      const wrap = document.createElement('div');
      wrap.id = 'search-empty-most-played';
      const head = document.createElement('div');
      head.className = 'flex items-center justify-between';
      head.innerHTML = `
        <h2 class="text-[max(10px,calc(24px*var(--scale)))] font-normal leading-[normal] tracking-tight text-zinc-100">Most played in your library</h2>
        <button type="button" class="search-see-all-songs pressable flex cursor-pointer items-center gap-[calc(3px*var(--scale))] text-[max(10px,calc(14px*var(--scale)))] leading-[normal] text-zinc-400 transition-colors hover:text-zinc-100">
          <span>See All</span>
          <i data-lucide="chevron-right" class="h-[calc(15px*var(--scale))] w-[calc(15px*var(--scale))]"></i>
        </button>`;
      head.querySelector('.search-see-all-songs')?.addEventListener('click', () => navigateTo('songs'));
      wrap.appendChild(head);

      const list = document.createElement('div');
      list.id = 'search-most-played-list';
      list.className = 'mt-[calc(12px*var(--scale))] divide-y divide-zinc-700 border border-zinc-700 bg-zinc-900/60 radius-card overflow-hidden';
      const qSongs = again.map((x) => x.song);
      again.forEach(({ song, playCount }, idx) => {
        list.appendChild(
          createTrackRowElement(song, idx, qSongs, {
            showIndex: false,
            showStar: false,
            showEnqueue: false,
            contextName: 'Most Played',
            source: 'search',
            extraRightText: `${playCount} plays`,
          })
        );
      });
      wrap.appendChild(list);
      container.appendChild(wrap);
    }

    if (topGenres.length === 0 && again.length === 0) {
      container.innerHTML = '<div class="py-16 text-center text-[13px] text-zinc-400">Type above to search artists, albums, and tracks across your library.</div>';
    }
    refreshIcons();
  }

  function renderSearchResults() {
    const container = $('search-results');
    if (!container) return;
    state.searchNavItems = [];
    const label = $('search-summary-label');

    if (!state.searchQuery) {
      if (label) show(label, false);
      renderSearchEmptyState(container);
      return;
    }

    const { artist = [], album = [], song = [], top = null } = state.searchResults;
    if (label) {
      show(label, true);
      label.textContent = `${artist.length} artists • ${album.length} albums • ${song.length} songs`;
    }

    if (artist.length + album.length + song.length === 0) {
      container.innerHTML = `<div class="py-12 text-center text-[13px] text-zinc-400">No matches found for "${escapeHtml(state.searchQuery)}".</div>`;
      return;
    }

    container.innerHTML = '';
    const section = (name, count, iconName) => {
      const sec = document.createElement('div');
      sec.className = 'space-y-[calc(12px*var(--scale))]';
      sec.innerHTML = `
        <div class="flex items-baseline gap-2">
          ${iconName ? `<i data-lucide="${iconName}" class="w-4 h-4 text-zinc-100 self-center shrink-0"></i>` : ''}
          <h3 class="font-sans font-normal text-base text-zinc-100 tracking-tight">${name}</h3>
          <span class="font-mono tabular-nums text-xs text-zinc-400">(${count})</span>
        </div>`;
      return sec;
    };

    // 1. Top Result
    if (top?.item) {
      const hero = createTopResultHero(top, song);
      if (hero) {
        const wrap = document.createElement('div');
        wrap.className = 'space-y-3';
        wrap.innerHTML = '<div class="flex items-baseline gap-2"><h3 class="font-sans font-normal text-base text-zinc-100 tracking-tight">Top Result</h3></div>';
        wrap.appendChild(hero.el);
        container.appendChild(wrap);
        state.searchNavItems.push(hero);
      }
    }

    const dense = state.appearance.denseRows;

    // 2. Artists (Photon order: Top Result -> Artists -> Albums -> Tracks)
    if (artist.length > 0) {
      const sec = section('Artists', artist.length, 'mic');
      const grid = document.createElement('div');
      grid.setAttribute('data-dense-gallery', 'true');
      grid.className = dense
        ? 'divide-y divide-zinc-700/80 border border-zinc-700 bg-zinc-900/40 radius-card overflow-hidden'
        : 'grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4';
      artist.forEach((ar) => {
        const card = dense ? createDenseArtistRow(ar) : createArtistCard(ar);
        card.addEventListener('click', () => noteSearchPick('artist', ar.id), true);
        grid.appendChild(card);
        state.searchNavItems.push({
          el: card,
          trigger: () => {
            noteSearchPick('artist', ar.id);
            openArtistDetail(ar.id);
          },
        });
      });
      sec.appendChild(grid);
      container.appendChild(sec);
    }

    // 3. Albums
    if (album.length > 0) {
      const sec = section('Albums', album.length, 'disc-3');
      const grid = document.createElement('div');
      grid.setAttribute('data-dense-gallery', 'true');
      grid.className = dense
        ? 'divide-y divide-zinc-700/80 border border-zinc-700 bg-zinc-900/40 radius-card overflow-hidden'
        : 'grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4';
      album.forEach((al) => {
        const card = dense ? createDenseAlbumRow(al, 'search') : createAlbumCard(al, 'search', true);
        card.addEventListener('click', () => noteSearchPick('album', al.id), true);
        grid.appendChild(card);
        state.searchNavItems.push({
          el: card,
          trigger: () => {
            noteSearchPick('album', al.id);
            openAlbumDetail(al, 'search');
          },
        });
      });
      sec.appendChild(grid);
      container.appendChild(sec);
    }

    // 4. Tracks
    if (song.length > 0) {
      const sec = section('Tracks', song.length, 'music');
      const list = document.createElement('div');
      list.className = 'divide-y divide-zinc-700 border border-zinc-700 bg-zinc-900/60 radius-card overflow-hidden';
      song.forEach((s, idx) => {
        const row = createTrackRowElement(s, idx, song, {
          contextName: 'Search',
          source: 'search',
          onActivated: () => noteSearchPick('song', s.id),
        });
        list.appendChild(row);
        state.searchNavItems.push({
          el: row,
          trigger: () => {
            noteSearchPick('song', s.id);
            playOrToggle(s, song, idx, { contextName: 'Search', source: 'search' });
          },
        });
      });
      sec.appendChild(list);
      container.appendChild(sec);
    }

    queueTranslations([
      ...artist.map((a) => ({ title: a.name, artist: '' })),
      ...album.map((a) => ({ title: a.name, artist: a.artist })),
      ...song.map((s) => ({ title: s.title, artist: s.artist })),
    ]);
    refreshIcons();
  }

  // ============================================================================
  // Artist Detail (Popular Top-10, Bio, Library Similar Artists, Discography)
  // ============================================================================
  function renderArtistStarButton() {
    const btn = $('artist-star-btn');
    if (!btn || !state.currentArtist) return;
    const starred = state.starredArtistIds.has(state.currentArtist.id);
    if ($('artist-star-label')) $('artist-star-label').textContent = starred ? 'Starred' : 'Star';
    btn.classList.toggle('press-toggle-active', starred);
    btn.querySelector('svg, i')?.classList.toggle('fill-current', starred);
  }

  async function fetchWikipediaBio(name) {
    if (!name) return null;
    for (const lang of ['en', 'ja']) {
      try {
        const res = await fetchWithTimeout(
          `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`,
          { timeout: 5000 }
        );
        if (!res.ok) continue;
        const data = await res.json();
        const text = String(data?.extract || '').trim();
        if (text) return { text, lang };
      } catch {
        // Ignore
      }
    }
    return null;
  }

  function renderArtistPopularList() {
    const wrap = $('artist-popular-wrap');
    const list = $('artist-popular-list');
    const toggleBtn = $('artist-popular-toggle-btn');
    if (!wrap || !list) return;
    const songs = state.artistPopularSongs || [];
    show(wrap, songs.length > 0);
    if (songs.length === 0) return;

    const visible = state.artistPopularExpanded ? songs.slice(0, 10) : songs.slice(0, 5);
    if (toggleBtn) {
      show(toggleBtn, songs.length > 5);
      toggleBtn.textContent = state.artistPopularExpanded ? 'Show less' : `Show top ${Math.min(10, songs.length)}`;
    }
    list.innerHTML = '';
    const playStats = getPlayStats().bySong;
    visible.forEach((song, idx) => {
      const plays = (playStats.get(song.id)?.count || 0) + (song.playCount || 0);
      list.appendChild(
        createTrackRowElement(song, idx, songs, {
          contextName: `${state.currentArtist?.name || 'Artist'} · Popular`,
          source: 'artist',
          showStar: false,
          showEnqueue: false,
          subtitleNote: plays > 0 ? `${plays} plays` : '',
        })
      );
    });
    queueTranslations(visible.map((s) => ({ title: s.title, artist: s.artist })));
    refreshIcons();
  }

  function renderArtistAppearsOnList() {
    const wrap = $('artist-appears-on-wrap');
    const list = $('artist-appears-on-list');
    const countEl = $('artist-appears-on-count');
    if (!wrap || !list) return;
    const songs = state.artistAppearsOnSongs || [];
    show(wrap, songs.length > 0);
    if (songs.length === 0) {
      list.innerHTML = '';
      if (countEl) countEl.textContent = '';
      return;
    }

    if (countEl) countEl.textContent = String(songs.length);
    list.innerHTML = '';
    songs.forEach((song, idx) => {
      list.appendChild(
        createTrackRowElement(song, idx, songs, {
          contextName: `${state.currentArtist?.name || 'Artist'} · Appears On`,
          source: 'artist',
          showStar: false,
          showEnqueue: true,
        })
      );
    });
    queueTranslations(songs.map((s) => ({ title: s.title, artist: s.artist })));
    refreshIcons();
  }

  async function openArtistDetail(artistId) {
    if (!artistId) return;
    navigateTo('artist-detail', { animateSameRoute: true });
    const grid = $('artist-albums-grid');
    $('artist-detail-name').textContent = 'Loading...';
    $('artist-detail-meta').textContent = '';
    show($('artist-bio-wrap'), false);
    show($('artist-similar-wrap'), false);
    show($('artist-popular-wrap'), false);
    show($('artist-appears-on-wrap'), false);
    state.artistPopularSongs = [];
    state.artistPopularExpanded = false;
    state.artistAppearsOnSongs = [];
    if (grid) grid.innerHTML = '<div class="col-span-full py-8 text-xs font-mono text-zinc-400">Loading artist catalog...</div>';

    try {
      // If artist name is already known in cache, kick off parallel search3.view alongside getArtist.view
      const cachedArtistName = (state.artists || []).find((a) => String(a.id) === String(artistId))?.name || '';
      const collabPreFetchPromise = cachedArtistName
        ? client.searchArtistCollaborationCandidates(cachedArtistName).catch(() => [])
        : null;

      const artist = await client.getArtist(artistId);
      state.currentArtist = artist;
      const rawAlbums = await client.resolveArtistAlbums(artist);
      const albums = window.PlenripDiscovery?.mergeAlbums ? window.PlenripDiscovery.mergeAlbums(rawAlbums) : rawAlbums;
      state.currentArtistAlbums = albums;

      // Launch / await parallel Appears On search3 queries & filter against main discography albumIds
      (async () => {
        try {
          const candidates =
            collabPreFetchPromise && cachedArtistName.toLowerCase() === String(artist.name || '').trim().toLowerCase()
              ? await collabPreFetchPromise
              : await client.searchArtistCollaborationCandidates(artist.name || '');

          const mainAlbumIds = new Set();
          for (const alb of rawAlbums || []) {
            if (alb?.id) mainAlbumIds.add(String(alb.id));
            if (Array.isArray(alb?._sourceIds)) alb._sourceIds.forEach((sid) => mainAlbumIds.add(String(sid)));
          }
          for (const alb of albums || []) {
            if (alb?.id) mainAlbumIds.add(String(alb.id));
            if (Array.isArray(alb?._sourceIds)) alb._sourceIds.forEach((sid) => mainAlbumIds.add(String(sid)));
          }
          for (const alb of artist?.album || []) {
            if (alb?.id) mainAlbumIds.add(String(alb.id));
          }

          const collabs = client.filterArtistCollaborations(candidates, artist.name || '', [...mainAlbumIds]);
          if (state.currentArtist?.id !== artistId) return;
          state.artistAppearsOnSongs = collabs;
          renderArtistAppearsOnList();
        } catch {
          // Ignore collaboration lookup errors
        }
      })();

      $('artist-detail-name').innerHTML = titleHtml(artist.name, '');
      const singles = albums.find((a) => String(a.id).startsWith('singles-'));
      const regularCount = albums.length - (singles ? 1 : 0);
      $('artist-detail-meta').textContent = `${regularCount} ${regularCount === 1 ? 'album' : 'albums'}${singles ? ` • ${singles.songCount} singles` : ''
        } available`;
      attachArtistImage($('artist-detail-thumb'), $('artist-detail-thumb-fallback'), artist);
      renderArtistStarButton();

      grid.innerHTML = '';
      if (albums.length === 0) {
        grid.innerHTML = '<div class="col-span-full py-8 text-xs font-mono text-zinc-400">No releases found for this artist.</div>';
      } else if (!getSplitAlbumsSingles()) {
        albums.forEach((alb) => grid.appendChild(createAlbumCard(alb, 'artist-detail')));
      } else {
        const isDiscSingle = (a) => String(a.id).startsWith('singles-') || isSingleOrEp(a);
        const discAlbums = albums.filter((a) => !isDiscSingle(a));
        const discSingles = albums.filter((a) => isDiscSingle(a));
        const discSection = (title, count, cards) => {
          if (cards.length === 0) return;
          const head = document.createElement('div');
          head.className = 'col-span-full flex items-baseline gap-2 pt-2';
          head.innerHTML = `<h3 class="font-sans font-normal text-base text-zinc-100 tracking-tight">${title}</h3><span class="font-mono tabular-nums text-xs text-zinc-400">${count}</span>`;
          grid.appendChild(head);
          cards.forEach((alb) => grid.appendChild(createAlbumCard(alb, 'artist-detail')));
        };
        discSection('Albums', discAlbums.length, discAlbums);
        discSection('Singles & EPs', discSingles.length, discSingles);
      }
      queueTranslations([{ title: artist.name, artist: '' }, ...albums.map((a) => ({ title: a.name, artist: a.artist }))]);
      refreshIcons();

      // Load Popular Top-10 Tracks (Subsonic getTopSongs + local play stats + discography)
      (async () => {
        let topSongs = await client.getTopSongs(artist.name, 10).catch(() => []);
        if (!Array.isArray(topSongs) || topSongs.length < 5) {
          const discSongs = await collectArtistSongs();
          const playMap = getPlayStats().bySong;
          const seen = new Set((topSongs || []).map((s) => s.id));
          const ranked = [...discSongs]
            .filter((s) => s?.id && !seen.has(s.id))
            .sort((a, b) => {
              const pa = (playMap.get(a.id)?.count || 0) + (a.playCount || 0) + (state.starredSongIds.has(a.id) ? 2 : 0);
              const pb = (playMap.get(b.id)?.count || 0) + (b.playCount || 0) + (state.starredSongIds.has(b.id) ? 2 : 0);
              return pb - pa;
            });
          topSongs = [...(topSongs || []), ...ranked].slice(0, 10);
        }
        if (state.currentArtist?.id !== artistId) return;
        state.artistPopularSongs = topSongs.slice(0, 10);
        renderArtistPopularList();
      })();

      // Biography + similar artists matched to local library
      client.getArtistInfo2(artistId).then(async (info) => {
        if (state.currentArtist?.id !== artistId) return;
        let bio = String(info.biography || '').replace(/<a [^>]*>.*?<\/a>/gi, '').replace(/<[^>]+>/g, '').trim();
        let bioSource = bio ? 'Server' : '';
        if (!bio) {
          const wiki = await fetchWikipediaBio(artist.name);
          if (wiki) {
            bio = wiki.text;
            bioSource = `Wikipedia (${wiki.lang.toUpperCase()})`;
          }
        }
        if (bio && state.currentArtist?.id === artistId) {
          $('artist-bio-text').textContent = bio.length > 600 ? `${bio.slice(0, 600)}...` : bio;
          const src = $('artist-bio-source');
          if (src) src.textContent = `Biography · ${bioSource}`;
          show($('artist-bio-wrap'), true);
        }

        const libArtists = await loadAllArtists().catch(() => []);
        const byFold = new Map(libArtists.map((a) => [String(a.name || '').toLowerCase(), a]));
        const similar = (info.similarArtist || [])
          .map((s) => byFold.get(String(s.name || '').toLowerCase()) || (s.id ? s : null))
          .filter(Boolean)
          .slice(0, 12);
        if (similar.length > 0 && state.currentArtist?.id === artistId) {
          const list = $('artist-similar-list');
          list.innerHTML = '';
          similar.forEach((a) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pressable px-3 py-2 border border-zinc-700 bg-zinc-900/60 hover:border-zinc-500 text-xs font-sans text-zinc-300 hover:text-zinc-100 radius-action transition-colors cursor-pointer';
            b.textContent = a.name;
            b.addEventListener('click', () => openArtistDetail(a.id));
            list.appendChild(b);
          });
          show($('artist-similar-wrap'), true);
        }
      });
    } catch (err) {
      showToast(`Failed to load artist: ${err.message}`);
    }
  }

  async function collectArtistSongs() {
    const albums = state.currentArtistAlbums || [];
    const details = await Promise.all(albums.map((a) => client.resolveAlbumSongs(a).catch(() => null)));
    return details.flatMap((d) => d?.song || []);
  }

  // ============================================================================
  // Album Detail (Preserving attachAlbumDetailCover + Multi-Disc Headers)
  // ============================================================================
  async function openAlbumDetail(albumOrId, backRoute = 'albums') {
    if (!albumOrId) return;
    state.albumBackRoute = backRoute;
    state.currentAlbum = null;
    navigateTo('album-detail', { animateSameRoute: true });
    $('album-detail-title').textContent = 'Loading...';
    $('album-tracks-list').innerHTML = '<div class="p-6 text-xs font-mono text-zinc-400">Loading tracklist...</div>';
    show($('album-more-menu'), false);

    try {
      const album = await client.resolveAlbumSongs(albumOrId);
      state.currentAlbum = album;
      if (album.starred) state.starredAlbumIds.add(album.id);
      renderAlbumDetailView();
    } catch (err) {
      showToast(`Failed to load album: ${err.message}`);
    }
  }

  function isVirtualAlbum(album) {
    return Boolean(album && String(album.id).startsWith('singles-'));
  }

  function renderAlbumStarButton() {
    const btn = $('album-star-btn');
    if (!btn || !state.currentAlbum) return;
    if (isVirtualAlbum(state.currentAlbum)) {
      show(btn, false);
      return;
    }
    show(btn, true);
    const starred = state.starredAlbumIds.has(state.currentAlbum.id);
    $('album-star-label').textContent = starred ? 'Starred' : 'Star';
    btn.classList.toggle('press-toggle-active', starred);
    btn.querySelector('svg, i')?.classList.toggle('fill-current', starred);
  }

  function renderAlbumDetailView() {
    const album = state.currentAlbum;
    if (!album) return;
    const virtual = isVirtualAlbum(album);

    const backLabels = {
      'artist-detail': album.artist || 'Artist',
      home: 'Home',
      search: 'Search',
    };
    $('album-back-label').textContent = backLabels[state.albumBackRoute] || 'Albums';
    $('album-detail-badge').textContent = virtual ? 'Singles Collection' : 'Album Release';
    $('album-detail-title').innerHTML = titleHtml(album.name || 'Untitled Album', album.artist);

    const artistBtn = $('album-detail-artist-btn');
    artistBtn.textContent = album.artist || 'Unknown Artist';
    artistBtn.onclick = () => album.artistId && openArtistDetail(album.artistId);

    const inlineExtra = $('album-detail-inline-extra');
    if (inlineExtra) {
      const extraParts = [];
      if (album.year) extraParts.push(String(album.year));
      if (album.genre) extraParts.push(album.genre);
      inlineExtra.textContent = extraParts.length ? `• ${extraParts.join(' • ')}` : '';
    }

    const songs = album.song || [];
    const totalSec = album.duration || songs.reduce((acc, s) => acc + (s.duration || 0), 0);
    const mins = Math.max(1, Math.round(totalSec / 60));
    $('album-detail-meta').textContent = `${songs.length} ${songs.length === 1 ? 'track' : 'tracks'} • ${mins} ${mins === 1 ? 'minute' : 'minutes'}`;

    attachAlbumDetailCover(
      $('album-detail-cover'),
      $('album-detail-cover-fallback'),
      album,
      500
    );

    renderAlbumStarButton();
    renderAlbumTracks();
  }

  function renderAlbumTracks() {
    const album = state.currentAlbum;
    const list = $('album-tracks-list');
    if (!album || !list) return;
    const songs = album.song || [];
    const virtual = isVirtualAlbum(album);
    list.innerHTML = '';
    if (songs.length === 0) {
      list.innerHTML = '<div class="p-6 text-xs font-mono text-zinc-400">No tracks found in this album.</div>';
      return;
    }
    const discs = new Set(songs.map((s) => s.discNumber || 1));
    const hasMultiDisc = !virtual && discs.size > 1;
    let currentDisc = null;

    songs.forEach((song, idx) => {
      const disc = song.discNumber || 1;
      if (hasMultiDisc && disc !== currentDisc) {
        currentDisc = disc;
        const discHead = document.createElement('div');
        discHead.className = 'px-4 py-2 bg-zinc-950/60 text-xs font-mono text-zinc-400 border-b border-zinc-700/80';
        discHead.textContent = `Disc ${disc}`;
        list.appendChild(discHead);
      }
      list.appendChild(
        createTrackRowElement(song, idx, songs, {
          showCover: virtual,
          showAlbum: virtual,
          showTrackNumber: !virtual,
          showEnqueue: false,
          selectable: true,
          selectScope: 'album',
          contextName: album.name || 'Album',
          source: 'album',
        })
      );
    });
    queueTranslations(songs.map((s) => ({ title: s.title, artist: s.artist })));
    refreshIcons();
  }

  function enqueueNext(songs) {
    if (!songs || songs.length === 0) return;
    if (!audioEngine.currentSong) {
      playSongs(songs);
      return;
    }
    [...songs].reverse().forEach((s) => audioEngine.playNextInQueue(s));
    showToast(`Playing ${songs.length} tracks next`);
  }

  function enqueueEnd(songs) {
    if (!songs || songs.length === 0) return;
    if (!audioEngine.currentSong) {
      playSongs(songs);
      return;
    }
    songs.forEach((s) => audioEngine.addToQueue(s));
    showToast(`Added ${songs.length} tracks to queue`);
  }

  // ============================================================================
  // Playlists (Smart Playlists .nsp + Custom Cover Picker + Sidebar Drag-Drop)
  // ============================================================================
  async function getPlaylistCollage(pl) {
    const custom = getCustomPlaylistCover(pl.id);
    if (custom) return custom;
    if (state.playlistCollages.has(pl.id)) return state.playlistCollages.get(pl.id);
    const promise = client
      .getPlaylist(pl.id)
      .then((detail) => generatePlaylistCollage(detail.entry || [], (id, sz) => client.getCoverArtUrl(id, sz)))
      .catch(() => null);
    state.playlistCollages.set(pl.id, promise);
    return promise;
  }

  function invalidatePlaylistCollage(id) {
    state.playlistCollages.delete(id);
  }

  async function refreshPlaylistsSidebarAndCache() {
    try {
      state.playlists = await client.getPlaylists();
      updateSidebarCounts();
      renderSidebarPlaylists();
    } catch {
      // Ignore if offline
    }
  }

  function highlightSidebarPlaylists() {
    document.querySelectorAll('.sidebar-playlist-item').forEach((btn) => {
      const active = state.route === 'playlist-detail' && state.currentPlaylist?.id === btn.getAttribute('data-playlist-id');
      btn.classList.toggle('nav-item-active', active);
    });
  }

  function renderSidebarPlaylists() {
    const container = $('sidebar-custom-playlists');
    if (!container) return;
    container.innerHTML = '';
    for (const pl of state.playlists) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-playlist-id', pl.id);
      btn.title = `${pl.name} (drop tracks here to add)`;
      btn.className =
        'sidebar-playlist-item sidebar-playlist-row sidebar-nav-btn pressable flex h-8 w-full shrink-0 items-center gap-2.5 rounded-xl px-2 text-left text-zinc-100 hover:bg-zinc-900 cursor-pointer';
      btn.innerHTML = `
        <span class="w-4 h-4 shrink-0 overflow-hidden flex items-center justify-center radius-inner">
          <img alt="" class="hidden w-full h-full object-cover" />
          <i data-lucide="list-music" class="nav-icon w-4 h-4 text-zinc-500"></i>
        </span>
        <span class="sidebar-label min-w-0 flex-1 text-left truncate text-[13px] leading-5 text-zinc-100">${escapeHtml(pl.name)}</span>
        <span class="sidebar-nav-count shrink-0 font-mono text-xs leading-4 tabular-nums text-zinc-400">${pl.songCount ?? 0}</span>`;
      btn.addEventListener('click', () => openPlaylistDetail(pl.id));

      // HTML5 Drag-and-drop tracks onto sidebar playlist
      btn.addEventListener('dragover', (e) => {
        if (e.dataTransfer?.types?.includes('application/x-plenrip-songs')) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          btn.classList.add('playlist-drop-target');
        }
      });
      btn.addEventListener('dragleave', () => btn.classList.remove('playlist-drop-target'));
      btn.addEventListener('drop', async (e) => {
        btn.classList.remove('playlist-drop-target');
        const raw = e.dataTransfer?.getData('application/x-plenrip-songs');
        if (!raw) return;
        e.preventDefault();
        try {
          const songIds = JSON.parse(raw);
          if (!Array.isArray(songIds) || songIds.length === 0) return;
          await client.updatePlaylist({ playlistId: pl.id, songIdToAdd: songIds });
          invalidatePlaylistCollage(pl.id);
          showToast(`Added ${songIds.length} track${songIds.length === 1 ? '' : 's'} to "${pl.name}"`);
          await refreshPlaylistsSidebarAndCache();
          if (state.route === 'playlist-detail' && state.currentPlaylist?.id === pl.id) {
            await openPlaylistDetail(pl.id);
          }
        } catch (err) {
          showToast(`Drop failed: ${err.message}`);
        }
      });

      container.appendChild(btn);

      const img = btn.querySelector('img');
      const icon = btn.querySelector('[data-lucide]');
      getPlaylistCollage(pl).then((url) => {
        if (!url) return;
        img.onload = () => {
          img.classList.remove('hidden');
          icon.classList.add('hidden');
        };
        img.src = url;
      });
    }
    highlightSidebarPlaylists();
    refreshIcons();
  }

  async function resolveSmartPlaylistsWithTracks() {
    const D = window.PlenripDiscovery;
    if (!D?.loadSmartPlaylistsFromDb) return [];
    const [defs, songs, aggregates] = await Promise.all([
      D.loadSmartPlaylistsFromDb(),
      loadAllSongs().catch(() => []),
      D.getAllTrackAggregates(),
    ]);
    state.smartPlaylists = defs;
    return defs.map((def) => {
      const tracks = D.evaluateNspPlaylist(def, {
        songs,
        aggregates,
        silenceTargetDays: state.discoverySettings.silenceDays,
        starredIdsSet: state.starredSongIds,
      });
      return { def, tracks };
    });
  }

  async function renderSmartPlaylistsSection() {
    const grid = $('smart-playlists-grid');
    const sec = $('smart-playlists-section');
    if (!grid || !sec) return;
    const items = await resolveSmartPlaylistsWithTracks().catch(() => []);
    show(sec, items.length > 0);
    grid.innerHTML = '';
    for (const { def, tracks } of items) {
      const itemWrap = document.createElement('div');
      itemWrap.className = 'min-w-0 flex flex-col gap-2';

      // Photon PlaylistsView: Vertical MediaCard layout="card" for Smart Playlists
      const card = createMediaCard({
        layout: 'card',
        fallbackIcon: 'list-music',
        title: def.name,
        subtitle: def.comment || `${tracks.length} tracks`,
        onClick: () => openSmartPlaylistDetail(def.id),
        onPlay: () => playSongs(tracks, { shuffle: false, contextName: def.name, source: 'playlist' }),
      });

      const img = card.querySelector('img');
      const fb = img?.nextElementSibling;
      const customCover = getCustomPlaylistCover(`smart:${def.id}`);
      if (customCover && img && fb) {
        img.onload = () => {
          img.classList.remove('hidden');
          fb.classList.add('hidden');
        };
        img.src = customCover;
      } else if (img && fb) {
        generatePlaylistCollage(tracks.slice(0, 8), (id, sz) => client.getCoverArtUrl(id, sz)).then((url) => {
          if (!url) return;
          img.onload = () => {
            img.classList.remove('hidden');
            fb.classList.add('hidden');
          };
          img.src = url;
        });
      }

      // Controls row below card: Live / Frozen toggle + .nsp export
      const controls = document.createElement('div');
      controls.className = 'flex items-center justify-between gap-2 px-1';
      const isLive = def.liveUpdating !== false;

      const liveBtn = document.createElement('button');
      liveBtn.type = 'button';
      liveBtn.setAttribute('aria-pressed', isLive ? 'true' : 'false');
      liveBtn.className = `pressable text-xs font-sans tracking-[-0.01em] px-3 py-1.5 border transition-colors radius-action ${isLive
        ? 'border-zinc-500 text-zinc-200 bg-zinc-900 hover:bg-zinc-800'
        : 'border-zinc-700 text-zinc-400 bg-zinc-950 hover:bg-zinc-900'
        }`;
      liveBtn.textContent = isLive ? 'Live' : 'Frozen';
      liveBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const D = window.PlenripDiscovery;
        if (!D?.setSmartPlaylistFrozen) return;
        await D.setSmartPlaylistFrozen(def.id, isLive, tracks.map((t) => t.id));
        void renderSmartPlaylistsSection();
      });

      const nspBtn = document.createElement('button');
      nspBtn.type = 'button';
      nspBtn.title = 'Export Navidrome .nsp';
      nspBtn.className = 'pressable inline-flex items-center gap-1 text-xs font-sans tracking-[-0.01em] text-zinc-400 hover:text-zinc-100 px-3 py-1.5 border border-zinc-700 hover:border-zinc-500 transition-colors radius-action';
      nspBtn.innerHTML = '<i data-lucide="download" class="w-3 h-3"></i><span>.nsp</span>';
      nspBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.PlenripDiscovery?.downloadNspFile?.(def);
        showToast(`Exported ${def.id}.nsp`);
      });

      controls.appendChild(liveBtn);
      controls.appendChild(nspBtn);
      itemWrap.appendChild(card);
      itemWrap.appendChild(controls);
      grid.appendChild(itemWrap);
    }
    refreshIcons();
  }

  async function openSmartPlaylistDetail(smartId) {
    const D = window.PlenripDiscovery;
    if (!D || !smartId) return;
    state.deletePlaylistConfirm = false;
    navigateTo('playlist-detail', { animateSameRoute: true });
    $('playlist-detail-title').textContent = 'Loading...';
    $('playlist-tracks-list').innerHTML = '<div class="p-6 text-xs font-mono text-zinc-400">Evaluating smart rules...</div>';
    show($('playlist-more-menu'), false);

    const items = await resolveSmartPlaylistsWithTracks();
    const match = items.find((x) => x.def.id === smartId);
    if (!match) {
      showToast('Smart playlist not found');
      return;
    }
    state.currentPlaylist = {
      id: `smart:${match.def.id}`,
      isSmart: true,
      smartDef: match.def,
      name: match.def.name,
      entry: match.tracks,
      duration: match.tracks.reduce((acc, s) => acc + (s.duration || 0), 0),
    };
    highlightSidebarPlaylists();
    renderPlaylistDetailView();
  }

  async function loadPlaylistsView() {
    const grid = $('playlists-grid');
    if (!grid) return;
    if (!grid.hasChildNodes()) grid.innerHTML = '<div class="col-span-full py-8 text-xs font-mono text-zinc-400">Loading playlists...</div>';
    void renderSmartPlaylistsSection();
    try {
      state.playlists = await client.getPlaylists();
      updateSidebarCounts();
      renderSidebarPlaylists();
      $('playlists-count-label').textContent = `${state.playlists.length} ${state.playlists.length === 1 ? 'playlist' : 'playlists'}`;
      grid.innerHTML = '';
      if (state.playlists.length === 0) {
        grid.innerHTML = '<div class="col-span-full py-8 text-xs font-sans text-zinc-400">No playlists yet. Create one to get started.</div>';
        return;
      }
      for (const pl of state.playlists) {
        const mins = Math.max(0, Math.round((pl.duration || 0) / 60));
        const card = createMediaCard({
          layout: 'row',
          fallbackIcon: 'list-music',
          title: pl.name,
          meta: `${pl.songCount ?? 0} tracks • ${mins}m`,
          metaHtml: `<span>${pl.songCount ?? 0} tracks</span><span>•</span><span class="font-mono tabular-nums">${mins}m</span>`,
          onClick: () => openPlaylistDetail(pl.id),
          onPlay: async () => {
            const detail = await client.getPlaylist(pl.id).catch(() => null);
            playSongs(detail?.entry || [], { contextName: pl.name, source: 'playlist' });
          },
        });
        const img = card.querySelector('img');
        const fb = img.nextElementSibling;
        getPlaylistCollage(pl).then((url) => {
          if (!url) return;
          img.onload = () => {
            img.classList.remove('hidden');
            fb.classList.add('hidden');
          };
          img.src = url;
        });
        grid.appendChild(card);
      }
      refreshIcons();
    } catch (err) {
      setConnectionError(err.message);
    }
  }

  async function openPlaylistDetail(playlistId) {
    if (!playlistId) return;
    if (String(playlistId).startsWith('smart:')) {
      await openSmartPlaylistDetail(String(playlistId).slice('smart:'.length));
      return;
    }
    state.deletePlaylistConfirm = false;
    navigateTo('playlist-detail', { animateSameRoute: true });
    $('playlist-detail-title').textContent = 'Loading...';
    $('playlist-tracks-list').innerHTML = '<div class="p-6 text-xs font-mono text-zinc-400">Loading playlist...</div>';
    show($('playlist-more-menu'), false);
    try {
      state.currentPlaylist = await client.getPlaylist(playlistId);
      highlightSidebarPlaylists();
      renderPlaylistDetailView();
    } catch (err) {
      showToast(`Failed to load playlist: ${err.message}`);
    }
  }

  function renderPlaylistDetailView() {
    const pl = state.currentPlaylist;
    if (!pl) return;
    const isSmart = Boolean(pl.isSmart);
    if ($('playlist-detail-badge')) {
      $('playlist-detail-badge').textContent = isSmart ? 'Smart Playlist' : 'Playlist';
    }
    $('playlist-detail-title').textContent = pl.name;
    const entries = pl.entry || [];
    const totalSec = pl.duration || entries.reduce((acc, s) => acc + (s.duration || 0), 0);
    const mins = Math.max(0, Math.round(totalSec / 60));
    $('playlist-detail-meta').textContent = `${entries.length} ${entries.length === 1 ? 'track' : 'tracks'} • ${mins} ${mins === 1 ? 'minute' : 'minutes'}`;

    show($('playlist-rename-toggle-btn'), !isSmart);
    show($('playlist-more-btn'), !isSmart);
    show($('playlist-delete-btn'), !isSmart);
    show($('playlist-smart-strip'), isSmart);
    show($('playlist-freeze-toggle-btn'), isSmart);
    show($('playlist-export-nsp-btn'), isSmart);
    if (isSmart && $('playlist-freeze-label')) {
      $('playlist-freeze-label').textContent = pl.smartDef?.liveUpdating !== false ? 'Live updating' : 'Frozen snapshot';
    }
    if ($('playlist-delete-label')) {
      $('playlist-delete-label').textContent = state.deletePlaylistConfirm ? 'Confirm delete?' : 'Delete playlist';
    }

    const img = $('playlist-detail-cover');
    const fb = $('playlist-detail-cover-fallback');
    img.classList.add('hidden');
    fb.classList.remove('hidden');

    const custom = getCustomPlaylistCover(pl.id);
    if (custom) {
      img.onload = () => {
        img.classList.remove('hidden');
        fb.classList.add('hidden');
      };
      img.src = custom;
    } else {
      generatePlaylistCollage(entries, (id, sz) => client.getCoverArtUrl(id, sz)).then((url) => {
        if (!url) return;
        img.onload = () => {
          img.classList.remove('hidden');
          fb.classList.add('hidden');
        };
        img.src = url;
      });
    }
    renderPlaylistDetailTracks();
  }

  function renderPlaylistDetailTracks() {
    const pl = state.currentPlaylist;
    const list = $('playlist-tracks-list');
    if (!pl || !list) return;
    const isSmart = Boolean(pl.isSmart);
    const entries = pl.entry || [];
    list.innerHTML = '';
    if (entries.length === 0) {
      list.innerHTML = `<div class="p-8 text-center text-xs font-mono text-zinc-400">${isSmart
        ? 'No tracks match these smart rules yet. Listen to a few tracks first!'
        : 'This playlist is empty. Drag tracks onto the sidebar playlist or use the 3-dot menu.'
        }</div>`;
      return;
    }
    entries.forEach((song, idx) => {
      list.appendChild(
        createTrackRowElement(song, idx, entries, {
          selectable: true,
          selectScope: 'playlist',
          contextName: pl.name || 'Playlist',
          source: 'playlist',
          onRemoveFromPlaylist: isSmart
            ? undefined
            : async (removeIdx) => {
              try {
                await client.updatePlaylist({ playlistId: pl.id, songIndexToRemove: removeIdx });
                showToast(`Removed "${song.title}" from playlist`);
                invalidatePlaylistCollage(pl.id);
                await openPlaylistDetail(pl.id);
                await refreshPlaylistsSidebarAndCache();
              } catch (err) {
                showToast(`Failed to remove track: ${err.message}`);
              }
            },
          onMoveTrack: isSmart ? undefined : (fromIdx, toIdx) => movePlaylistTrack(fromIdx, toIdx),
        })
      );
    });
    queueTranslations(entries.map((s) => ({ title: s.title, artist: s.artist })));
    refreshIcons();
  }

  async function movePlaylistTrack(fromIdx, toIdx) {
    const pl = state.currentPlaylist;
    if (!pl || pl.isSmart || !Array.isArray(pl.entry)) return;
    const entries = [...pl.entry];
    if (fromIdx < 0 || fromIdx >= entries.length || toIdx < 0 || toIdx >= entries.length) return;
    if (fromIdx === toIdx) return;
    const [moved] = entries.splice(fromIdx, 1);
    entries.splice(toIdx, 0, moved);
    try {
      await client.updatePlaylist({
        playlistId: pl.id,
        songIdToAdd: entries.map((s) => s.id),
        songIndexToRemove: pl.entry.map((_, i) => i),
      });
      invalidatePlaylistCollage(pl.id);
      await openPlaylistDetail(pl.id);
      await refreshPlaylistsSidebarAndCache();
    } catch (err) {
      showToast(`Failed to reorder playlist: ${err.message}`);
    }
  }

  function openPlaylistCoverPicker() {
    const pl = state.currentPlaylist;
    if (!pl) return;
    state.playlistCoverTargetId = pl.id;
    state.playlistCoverStagedDataUrl = getCustomPlaylistCover(pl.id) || null;
    state.playlistCoverOriginalSrc = null;
    const prev = $('playlist-cover-preview');
    const fb = $('playlist-cover-preview-fallback');
    if (prev && fb) {
      if (state.playlistCoverStagedDataUrl) {
        prev.src = state.playlistCoverStagedDataUrl;
        prev.classList.remove('hidden');
        fb.classList.add('hidden');
      } else {
        prev.removeAttribute('src');
        prev.classList.add('hidden');
        fb.classList.remove('hidden');
      }
    }
    show($('playlist-cover-recrop-btn'), Boolean(state.playlistCoverStagedDataUrl));
    void loadCustomBgImageData(`pl_orig:${pl.id}`).then((orig) => {
      if (state.playlistCoverTargetId === pl.id && orig) {
        state.playlistCoverOriginalSrc = orig;
      }
    });
    openModal('playlist-cover-modal');
  }

  function openModal(id) {
    const el = $(id);
    if (window.PlenripAnimations?.openModal) {
      window.PlenripAnimations.openModal(el);
    } else {
      show(el, true);
    }
    refreshIcons();
  }
  function closeModal(id) {
    const el = $(id);
    if (window.PlenripAnimations?.closeModal) {
      window.PlenripAnimations.closeModal(el);
    } else {
      show(el, false);
    }
  }

  async function createPlaylistWithSongs(name, songs) {
    const created = await client.createPlaylist(name, songs.map((s) => s.id));
    await refreshPlaylistsSidebarAndCache();
    if (state.route === 'playlists') loadPlaylistsView();
    return created;
  }

  function openAddToPlaylistModal(songs) {
    const list = (songs || []).filter(Boolean);
    if (list.length === 0) return;
    state.addPlaylistSongs = list;
    $('add-to-playlist-subtitle').textContent =
      list.length === 1 ? `Adding "${list[0].title}"` : `Adding ${list.length} tracks`;

    const container = $('add-to-playlist-list');
    container.innerHTML = '';
    if (state.playlists.length === 0) {
      container.innerHTML = '<div class="px-3 py-3 text-xs font-mono text-zinc-400">No custom playlists yet</div>';
    }
    for (const pl of state.playlists) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'w-full px-3 py-2 text-left hover:bg-zinc-800 flex items-center justify-between gap-2 border-b border-zinc-700 text-xs font-mono';
      btn.innerHTML = `<span class="truncate text-zinc-100">${escapeHtml(pl.name)}</span><span class="text-zinc-400">${pl.songCount ?? 0} trk</span>`;
      btn.addEventListener('click', async () => {
        closeModal('add-to-playlist-modal');
        try {
          await client.updatePlaylist({ playlistId: pl.id, songIdToAdd: state.addPlaylistSongs.map((s) => s.id) });
          invalidatePlaylistCollage(pl.id);
          showToast(`Added ${state.addPlaylistSongs.length} track(s) to ${pl.name}`);
          await refreshPlaylistsSidebarAndCache();
        } catch (err) {
          showToast(`Failed to add to playlist: ${err.message}`);
        }
      });
      container.appendChild(btn);
    }
    openModal('add-to-playlist-modal');
  }

  // ============================================================================
  // Favourites
  // ============================================================================
  const FAVOURITES_PAGE_SIZE = 50;
  let favouritesPage = 0;

  async function loadFavouritesView() {
    const list = $('favourites-list');
    if (!list) return;
    if (!list.hasChildNodes()) list.innerHTML = '<div class="p-6 text-xs font-mono text-zinc-400">Loading starred tracks...</div>';
    try {
      await syncStarredFromServer();
      const songs = state.favouriteSongs;
      const total = songs.reduce((acc, s) => acc + (s.duration || 0), 0);
      $('favourites-count-label').textContent = `${songs.length} starred ${songs.length === 1 ? 'track' : 'tracks'} • ${formatDuration(total)} total`;
      const pages = Math.max(1, Math.ceil(songs.length / FAVOURITES_PAGE_SIZE));
      if (favouritesPage >= pages) favouritesPage = pages - 1;
      const pageSongs = songs.slice(favouritesPage * FAVOURITES_PAGE_SIZE, (favouritesPage + 1) * FAVOURITES_PAGE_SIZE);
      list.innerHTML = '';
      if (songs.length === 0) {
        list.innerHTML = '<div class="p-8 text-center text-xs font-sans text-zinc-400">No favourite songs yet. Click the star on any track to add it.</div>';
        show($('favourites-pagination'), false);
        return;
      }
      pageSongs.forEach((song, idx) =>
        list.appendChild(
          createTrackRowElement(song, favouritesPage * FAVOURITES_PAGE_SIZE + idx, songs, {
            contextName: 'Favourite Songs',
            source: 'playlist',
          })
        )
      );
      queueTranslations(pageSongs.map((s) => ({ title: s.title, artist: s.artist })));
      refreshIcons();
      show($('favourites-pagination'), pages > 1);
      if ($('favourites-prev-page')) $('favourites-prev-page').disabled = favouritesPage <= 0;
      if ($('favourites-next-page')) $('favourites-next-page').disabled = favouritesPage >= pages - 1;
      if ($('favourites-page-indicator')) $('favourites-page-indicator').textContent = `Page ${favouritesPage + 1}`;
    } catch (err) {
      setConnectionError(err.message);
    }
  }

  // ============================================================================
  // Listening History with Summary (Photon HistoryView.tsx + playHistory.ts)
  // ============================================================================
  const HISTORY_PAGE_SIZE = 50;
  const historyViewState = {
    selectedDayKey: '',
    viewYear: new Date().getFullYear(),
    viewMonth: new Date().getMonth(), // 0-indexed
    visibleCount: HISTORY_PAGE_SIZE,
    events: [],
    buckets: new Map(),
    songCache: new Map(), // songId -> song object | null (deleted/missing)
    resolvingIds: new Set(),
    syncStatus: 'idle', // 'idle' | 'synced' | 'offline'
    syncedUser: '',
    syncInFlight: false,
    serverSummary: null,
  };

  function historyOfflineCacheKey(username) {
    const clean = String(username || '').trim().toLowerCase();
    return clean ? `plenrip.history.cache.${clean}` : '';
  }

  function readOfflineHistoryCache(username) {
    const key = historyOfflineCacheKey(username);
    if (!key) return null;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || 'null');
      if (parsed && Array.isArray(parsed.history)) return parsed;
    } catch {
      // Ignore parse error
    }
    return null;
  }

  function writeOfflineHistoryCache(username, history, summary = null) {
    const key = historyOfflineCacheKey(username);
    if (!key || !Array.isArray(history)) return;
    try {
      // Cache up to last 1000 entries for fast offline fallback without blowing localStorage quota
      const trimmed = history.length > 1000 ? history.slice(history.length - 1000) : history;
      localStorage.setItem(key, JSON.stringify({ updatedAt: Date.now(), history: trimmed, summary }));
    } catch {
      // Ignore quota errors
    }
  }

  function hydrateSongCacheFromHistoryEntries(entries) {
    for (const ev of entries || []) {
      const t = ev?.track;
      if (t && t.id && t.title && !historyViewState.songCache.has(t.id)) {
        historyViewState.songCache.set(t.id, {
          id: t.id,
          title: t.title,
          artist: t.artist || 'Unknown Artist',
          album: t.album || '',
          albumId: t.albumId || ev.albumId || '',
          artistId: t.artistId || ev.artistId || '',
          coverArt: t.coverArt || t.albumId || ev.albumId || '',
          duration: Number(t.duration || ev.duration) || 0,
        });
      }
    }
  }

  function buildTrackSnapshotForHistory(song) {
    if (!song?.id) return null;
    return {
      id: String(song.id),
      title: String(song.title || ''),
      artist: String(song.artist || ''),
      album: String(song.album || ''),
      albumId: String(song.albumId || ''),
      artistId: String(song.artistId || ''),
      coverArt: String(song.coverArt || song.albumId || ''),
      duration: Number(song.duration || audioEngine?.duration) || 0,
    };
  }

  async function postServerHistoryPlay(song, { playedAt = Date.now(), listenedSeconds = 30, endReason = 'completed', source = 'web' } = {}) {
    const username = String(client?.username || '').trim();
    const track = buildTrackSnapshotForHistory(song);
    if (!username || !track) return false;

    try {
      const res = await fetch('/api/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          track,
          playedAt,
          listenedSeconds,
          endReason,
          source,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data?.ok) {
        historyViewState.syncStatus = 'synced';
        historyViewState.syncedUser = username;
        if (state.route === 'history') {
          void loadHistoryView({ skipServerSync: false });
        }
        return true;
      }
    } catch {
      // Offline — local IndexedDB / offline cache remains intact
    }
    return false;
  }

  async function fetchServerHistory(username) {
    const cleanUser = String(username || '').trim();
    if (!cleanUser) return null;
    const res = await fetch(`/api/history?username=${encodeURIComponent(cleanUser)}`, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.history)) throw new Error('Invalid history response');
    return data;
  }

  async function syncHistoryWithServer({ pushOnlyEvents = null, silent = true } = {}) {
    const username = String(client?.username || '').trim();
    if (!username) return false;
    if (historyViewState.syncInFlight && !pushOnlyEvents) return false;

    const D = window.PlenripDiscovery;

    // Single newly appended play event -> enrich with track metadata and POST /api/history
    if (Array.isArray(pushOnlyEvents) && pushOnlyEvents.length === 1) {
      const ev = pushOnlyEvents[0];
      const meta = historyLookupSongMeta(ev.songId) || (audioEngine?.currentSong?.id === ev.songId ? audioEngine.currentSong : null);
      const track = buildTrackSnapshotForHistory(
        meta || {
          id: ev.songId,
          title: '',
          artist: '',
          album: '',
          albumId: ev.albumId || '',
          artistId: ev.artistId || '',
          coverArt: ev.albumId || '',
          duration: ev.duration || 0,
        }
      );
      if (track) {
        return await postServerHistoryPlay(track, {
          playedAt: ev.startedAt || Date.now(),
          listenedSeconds: ev.listenedSeconds || 0,
          endReason: ev.endReason || 'completed',
          source: ev.source || 'web',
        });
      }
    }

    let payloadEvents = [];
    if (Array.isArray(pushOnlyEvents) && pushOnlyEvents.length > 0) {
      payloadEvents = pushOnlyEvents;
    } else if (D?.getPlayEventLog) {
      try {
        payloadEvents = await D.getPlayEventLog();
      } catch {
        payloadEvents = [];
      }
      if (payloadEvents.length === 0 && historyStore?.getAll) {
        payloadEvents = historyStore.getAll().map((h) => ({
          id: `${h.song?.id || 'legacy'}:${h.playedAt || Date.now()}`,
          songId: h.song?.id || '',
          startedAt: h.playedAt || Date.now(),
          playedAt: h.playedAt || Date.now(),
          listenedSeconds: h.song?.duration || 180,
          duration: h.song?.duration || 180,
          endReason: 'completed',
          artistId: h.song?.artistId || '',
          albumId: h.song?.albumId || '',
          track: buildTrackSnapshotForHistory(h.song),
        })).filter((e) => e.songId);
      }
    }

    // Attach cached track metadata to local PlayEventRows before merging into server store
    const enrichedEvents = payloadEvents.map((ev) => {
      if (ev.track?.title) return ev;
      const meta = historyLookupSongMeta(ev.songId);
      return meta ? { ...ev, track: buildTrackSnapshotForHistory(meta) } : ev;
    });

    historyViewState.syncInFlight = true;
    try {
      const res = await fetch('/api/history/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, events: enrichedEvents }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const serverEntries = Array.isArray(data?.history) ? data.history : data?.events;
      if (!data?.ok || !Array.isArray(serverEntries)) throw new Error('Invalid sync response');

      historyViewState.syncStatus = 'synced';
      historyViewState.syncedUser = username;
      historyViewState.serverSummary = data.summary || null;
      hydrateSongCacheFromHistoryEntries(serverEntries);
      writeOfflineHistoryCache(username, serverEntries, data.summary || null);

      let mergedResult = { added: 0, updated: 0 };
      if (D?.mergePlayEvents) {
        mergedResult = await D.mergePlayEvents(serverEntries);
      }

      if (state.route === 'history') {
        await loadHistoryView({ skipServerSync: true, preloadedServerEntries: serverEntries });
      } else if (state.route === 'home' && (mergedResult.added > 0 || mergedResult.updated > 0)) {
        void renderHomeHistorySections();
      }
      return true;
    } catch {
      historyViewState.syncStatus = 'offline';
      if (state.route === 'history') renderHistoryView();
      if (!silent) showToast('Server history unavailable — showing offline cache');
      return false;
    } finally {
      historyViewState.syncInFlight = false;
    }
  }

  function historyLocalDayKey(ms) {
    const d = new Date(ms);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function historyParseDayKey(dayKey) {
    const [y, m, d] = String(dayKey || '').split('-').map((n) => parseInt(n, 10));
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return new Date();
    return new Date(y, m - 1, d);
  }

  function historyShiftDayKey(dayKey, deltaDays) {
    const d = historyParseDayKey(dayKey);
    d.setDate(d.getDate() + deltaDays);
    return historyLocalDayKey(d.getTime());
  }

  function historyShiftMonth(year, month, deltaMonths) {
    const d = new Date(year, month + deltaMonths, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  }

  function historyFormatClock(ms) {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function historyIsSkippedPlay(ev) {
    if (!ev) return false;
    const listened = Number(ev.listenedSeconds) || 0;
    const dur = Number(ev.duration) || 0;
    if (ev.endReason === 'completed') return false;
    if (window.PlenripDiscovery?.isThresholdCrossed) {
      if (dur > 30) return !window.PlenripDiscovery.isThresholdCrossed(dur, listened);
    }
    if (dur > 0) return listened < Math.min(dur * 0.5, 30);
    return listened < 15;
  }

  function historyBucketEventsByDay(events) {
    const map = new Map();
    for (const ev of events || []) {
      if (!ev || !Number.isFinite(ev.startedAt)) continue;
      const key = historyLocalDayKey(ev.startedAt);
      let list = map.get(key);
      if (!list) {
        list = [];
        map.set(key, list);
      }
      list.push(ev);
    }
    // Newest first inside each day
    for (const list of map.values()) {
      list.sort((a, b) => b.startedAt - a.startedAt);
    }
    return map;
  }

  function historyBuildMonthGrid(year, month) {
    const first = new Date(year, month, 1);
    // Monday-first offset: Mon=0 .. Sun=6
    const startOffset = (first.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - startOffset);
    const cells = [];
    for (let i = 0; i < 42; i += 1) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      cells.push({
        dayKey: historyLocalDayKey(d.getTime()),
        dayNumber: d.getDate(),
        inMonth: d.getMonth() === month && d.getFullYear() === year,
      });
    }
    // Trim trailing 6th row if completely outside the active month
    const tail = cells.slice(35);
    if (tail.every((c) => !c.inMonth)) return cells.slice(0, 35);
    return cells;
  }

  function historyPlayIntensity(count, maxInMonth) {
    if (!count || count <= 0) return 0;
    if (maxInMonth <= 1) return 3;
    const ratio = count / maxInMonth;
    if (ratio >= 0.66) return 3;
    if (ratio >= 0.33) return 2;
    return 1;
  }

  function historyFormatListened(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }

  function historyFormatListenedTotal(seconds) {
    const totalMin = Math.floor(Math.max(0, Number(seconds) || 0) / 60);
    if (totalMin < 60) return `${totalMin}m`;
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }

  function historyLookupSongMeta(songId) {
    if (!songId) return null;
    if (historyViewState.songCache.has(songId)) return historyViewState.songCache.get(songId);
    const fromSongs = (state.songs || []).find((s) => s.id === songId);
    if (fromSongs) {
      historyViewState.songCache.set(songId, fromSongs);
      return fromSongs;
    }
    const fromLegacy = historyStore?.getAll?.().find((h) => h.song?.id === songId)?.song;
    if (fromLegacy) {
      historyViewState.songCache.set(songId, fromLegacy);
      return fromLegacy;
    }
    return null;
  }

  async function resolveMissingHistorySongs(songIds) {
    const missing = [...new Set(songIds)].filter(
      (id) => id && !historyLookupSongMeta(id) && !historyViewState.resolvingIds.has(id)
    );
    if (missing.length === 0 || !client?.getSong) return;

    missing.forEach((id) => historyViewState.resolvingIds.add(id));
    let resolvedAny = false;
    let cursor = 0;
    const concurrency = Math.min(3, missing.length);
    const workers = Array.from({ length: concurrency }, async () => {
      while (cursor < missing.length) {
        const id = missing[cursor++];
        try {
          const song = await client.getSong(id);
          historyViewState.songCache.set(id, song || null);
          if (song) resolvedAny = true;
        } catch {
          historyViewState.songCache.set(id, null);
        } finally {
          historyViewState.resolvingIds.delete(id);
        }
      }
    });
    await Promise.all(workers);
    if (resolvedAny && state.route === 'history') {
      renderHistoryView();
    }
  }

  function historySummarizeMonth(year, month, buckets) {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    let totalPlays = 0;
    let totalSeconds = 0;
    let activeDays = 0;
    const songTallies = new Map();
    const artistTallies = new Map();

    for (const [dayKey, dayEvents] of buckets.entries()) {
      if (!dayKey.startsWith(prefix) || dayEvents.length === 0) continue;
      activeDays += 1;
      for (const ev of dayEvents) {
        totalPlays += 1;
        const listened = Number(ev.listenedSeconds) || 0;
        totalSeconds += listened;

        const skipped = historyIsSkippedPlay(ev);
        const song = historyLookupSongMeta(ev.songId);

        if (!skipped) {
          const curSong = songTallies.get(ev.songId) || {
            songId: ev.songId,
            song,
            plays: 0,
            seconds: 0,
          };
          curSong.plays += 1;
          curSong.seconds += listened;
          if (!curSong.song && song) curSong.song = song;
          songTallies.set(ev.songId, curSong);
        }

        const artistName = (song?.artist || '').trim();
        const artistId = song?.artistId || ev.artistId || '';
        if (artistName || artistId) {
          const artistKey = artistId || artistName.toLowerCase();
          const curArtist = artistTallies.get(artistKey) || {
            artistId,
            name: artistName || 'Unknown Artist',
            plays: 0,
            seconds: 0,
          };
          curArtist.plays += 1;
          curArtist.seconds += listened;
          if (curArtist.name === 'Unknown Artist' && artistName) curArtist.name = artistName;
          if (!curArtist.artistId && artistId) curArtist.artistId = artistId;
          artistTallies.set(artistKey, curArtist);
        }
      }
    }

    const topSongs = Array.from(songTallies.values())
      .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
      .slice(0, 5);
    const topArtists = Array.from(artistTallies.values())
      .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
      .slice(0, 5);

    return { totalPlays, totalSeconds, activeDays, topSongs, topArtists };
  }

  function selectHistoryDay(dayKey, focusCell = false) {
    if (!dayKey) return;
    const parsed = historyParseDayKey(dayKey);
    historyViewState.selectedDayKey = dayKey;
    historyViewState.viewYear = parsed.getFullYear();
    historyViewState.viewMonth = parsed.getMonth();
    historyViewState.visibleCount = HISTORY_PAGE_SIZE;
    renderHistoryView();
    if (focusCell) {
      requestAnimationFrame(() => {
        const target = $('history-calendar-grid')?.querySelector(`[data-day-key="${dayKey}"]`);
        target?.focus();
      });
    }
  }

  async function loadHistoryView({ skipServerSync = false, preloadedServerEntries = null } = {}) {
    const viewEl = $('view-history');
    if (!viewEl) return;

    const D = window.PlenripDiscovery;
    const username = String(client?.username || '').trim();
    let events = [];

    if (Array.isArray(preloadedServerEntries)) {
      events = preloadedServerEntries;
      hydrateSongCacheFromHistoryEntries(events);
    } else if (!skipServerSync && username) {
      // Primary source of truth: GET /api/history?username=<currentUser>
      try {
        const serverData = await fetchServerHistory(username);
        if (serverData && Array.isArray(serverData.history)) {
          events = serverData.history;
          historyViewState.syncStatus = 'synced';
          historyViewState.syncedUser = username;
          historyViewState.serverSummary = serverData.summary || null;
          hydrateSongCacheFromHistoryEntries(events);
          writeOfflineHistoryCache(username, events, serverData.summary || null);
          if (D?.mergePlayEvents && events.length > 0) {
            void D.mergePlayEvents(events);
          }

          // First-time migration: if server history is empty but this browser has existing local plays, upload once
          if (events.length === 0 && D?.getPlayEventLog) {
            const localLog = await D.getPlayEventLog().catch(() => []);
            if (localLog.length > 0) {
              void syncHistoryWithServer({ silent: true });
              events = localLog;
            }
          }
        }
      } catch {
        // Offline fallback: localStorage cache -> IndexedDB -> legacy historyStore
        historyViewState.syncStatus = 'offline';
        const cached = readOfflineHistoryCache(username);
        if (cached?.history?.length) {
          events = cached.history;
          historyViewState.serverSummary = cached.summary || null;
          hydrateSongCacheFromHistoryEntries(events);
        } else if (D?.getPlayEventLog) {
          events = await D.getPlayEventLog().catch(() => []);
        }
      }
    } else {
      const cached = readOfflineHistoryCache(username);
      if (cached?.history?.length) {
        events = cached.history;
        hydrateSongCacheFromHistoryEntries(events);
      } else if (D?.getPlayEventLog) {
        events = await D.getPlayEventLog().catch(() => []);
      }
    }

    // Last-resort fallback: legacy historyStore
    if ((!events || events.length === 0) && historyStore?.getAll) {
      const legacy = historyStore.getAll();
      events = legacy.map((h) => ({
        id: `${h.song?.id || 'legacy'}:${h.playedAt || Date.now()}`,
        songId: h.song?.id || '',
        startedAt: h.playedAt || Date.now(),
        playedAt: h.playedAt || Date.now(),
        listenedSeconds: h.song?.duration || 180,
        duration: h.song?.duration || 180,
        endReason: 'completed',
        artistId: h.song?.artistId || '',
        albumId: h.song?.albumId || '',
        track: buildTrackSnapshotForHistory(h.song),
      })).filter((e) => e.songId);
      hydrateSongCacheFromHistoryEntries(events);
    }

    historyViewState.events = Array.isArray(events) ? events : [];
    historyViewState.buckets = historyBucketEventsByDay(historyViewState.events);

    if (!historyViewState.selectedDayKey || (historyViewState.events.length > 0 && !historyViewState.buckets.has(historyViewState.selectedDayKey))) {
      const todayKey = historyLocalDayKey(Date.now());
      if (historyViewState.buckets.has(todayKey) || historyViewState.events.length === 0) {
        historyViewState.selectedDayKey = todayKey;
      } else {
        const latest = historyViewState.events[historyViewState.events.length - 1];
        historyViewState.selectedDayKey = latest ? historyLocalDayKey(latest.startedAt || latest.playedAt) : todayKey;
      }
      const d = historyParseDayKey(historyViewState.selectedDayKey);
      historyViewState.viewYear = d.getFullYear();
      historyViewState.viewMonth = d.getMonth();
    }

    renderHistoryView();

    // Background-resolve any uncached song IDs from selected day + active month
    const monthPrefix = `${historyViewState.viewYear}-${String(historyViewState.viewMonth + 1).padStart(2, '0')}-`;
    const neededIds = [];
    const dayEvents = historyViewState.buckets.get(historyViewState.selectedDayKey) || [];
    dayEvents.slice(0, historyViewState.visibleCount).forEach((ev) => neededIds.push(ev.songId));
    for (const [k, list] of historyViewState.buckets.entries()) {
      if (k.startsWith(monthPrefix)) list.forEach((ev) => neededIds.push(ev.songId));
    }
    void resolveMissingHistorySongs(neededIds);
  }

  function renderHistoryView() {
    const emptyAll = $('history-empty-all');
    const contentGrid = $('history-content-grid');
    if (!emptyAll || !contentGrid) return;

    const totalEvents = historyViewState.events.length;
    const subtitle = $('history-header-subtitle');
    if (subtitle) {
      const syncTag = historyViewState.syncStatus === 'synced' && historyViewState.syncedUser
        ? `Synced for @${historyViewState.syncedUser}`
        : historyViewState.syncStatus === 'offline'
          ? 'Local only'
          : (client?.username ? `Account @${client.username}` : 'Local');
      subtitle.textContent = totalEvents > 0
        ? `${syncTag} · ${totalEvents.toLocaleString()} logged ${totalEvents === 1 ? 'play' : 'plays'} across ${historyViewState.buckets.size} ${historyViewState.buckets.size === 1 ? 'day' : 'days'}`
        : `${syncTag} · Daily listening calendar and monthly summary`;
    }

    if (totalEvents === 0) {
      show(emptyAll, true);
      emptyAll.classList.add('flex');
      show(contentGrid, false);
      refreshIcons();
      return;
    }

    show(emptyAll, false);
    emptyAll.classList.remove('flex');
    show(contentGrid, true);

    const { viewYear, viewMonth, selectedDayKey, buckets } = historyViewState;
    const todayKey = historyLocalDayKey(Date.now());
    const monthDate = new Date(viewYear, viewMonth, 1);
    const monthTitle = monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const monthShort = monthDate.toLocaleDateString(undefined, { month: 'long' });

    if ($('history-month-label')) $('history-month-label').textContent = monthTitle;
    if ($('history-summary-heading')) $('history-summary-heading').textContent = `${monthShort} summary`;

    // 1. Render Calendar Grid
    const calGrid = $('history-calendar-grid');
    if (calGrid) {
      const cells = historyBuildMonthGrid(viewYear, viewMonth);
      const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
      let maxInMonth = 0;
      for (const [k, list] of buckets.entries()) {
        if (k.startsWith(monthPrefix) && list.length > maxInMonth) maxInMonth = list.length;
      }

      calGrid.innerHTML = '';
      cells.forEach((cell) => {
        const count = buckets.get(cell.dayKey)?.length || 0;
        const level = cell.inMonth ? historyPlayIntensity(count, maxInMonth) : (count > 0 ? 1 : 0);
        const isSelected = cell.dayKey === selectedDayKey;
        const isToday = cell.dayKey === todayKey;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('role', 'gridcell');
        btn.setAttribute('data-day-key', cell.dayKey);
        btn.setAttribute('aria-selected', String(isSelected));
        btn.tabIndex = isSelected ? 0 : -1;
        btn.title = `${cell.dayKey} · ${count} ${count === 1 ? 'play' : 'plays'}`;
        btn.className = [
          'history-day-cell pressable cursor-pointer',
          `history-day-tint-${level}`,
          cell.inMonth ? '' : 'history-day-outside',
          isToday ? 'history-day-today' : '',
          isSelected ? 'history-day-selected' : '',
        ].filter(Boolean).join(' ');

        btn.innerHTML = `
          <span>${cell.dayNumber}</span>
          ${count > 0 ? `<span class="text-[9px] leading-none text-zinc-400 mt-0.5">${count}</span>` : ''}
        `;

        btn.addEventListener('click', () => selectHistoryDay(cell.dayKey, false));
        btn.addEventListener('keydown', (e) => {
          let nextKey = null;
          if (e.key === 'ArrowLeft') nextKey = historyShiftDayKey(cell.dayKey, -1);
          else if (e.key === 'ArrowRight') nextKey = historyShiftDayKey(cell.dayKey, 1);
          else if (e.key === 'ArrowUp') nextKey = historyShiftDayKey(cell.dayKey, -7);
          else if (e.key === 'ArrowDown') nextKey = historyShiftDayKey(cell.dayKey, 7);
          else if (e.key === 'Home') nextKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-01`;
          else if (e.key === 'End') {
            const lastDay = new Date(viewYear, viewMonth + 1, 0).getDate();
            nextKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
          }
          if (nextKey) {
            e.preventDefault();
            selectHistoryDay(nextKey, true);
          }
        });
        calGrid.appendChild(btn);
      });
    }

    // 2. Render Month Summary
    const summary = historySummarizeMonth(viewYear, viewMonth, buckets);
    if ($('history-stat-plays')) $('history-stat-plays').textContent = summary.totalPlays.toLocaleString();
    if ($('history-stat-time')) $('history-stat-time').textContent = historyFormatListenedTotal(summary.totalSeconds);
    if ($('history-stat-days')) $('history-stat-days').textContent = String(summary.activeDays);
    if ($('history-summary-badge')) {
      $('history-summary-badge').textContent = summary.totalPlays > 0 ? `${monthTitle}` : 'No plays this month';
    }

    const topSongsEl = $('history-top-songs');
    if (topSongsEl) {
      topSongsEl.innerHTML = '';
      if (summary.topSongs.length === 0) {
        topSongsEl.innerHTML = '<li class="text-xs text-zinc-500 py-1">No completed plays this month</li>';
      } else {
        summary.topSongs.forEach((entry, idx) => {
          const song = entry.song;
          const li = document.createElement('li');
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'w-full flex items-center gap-2.5 px-2 py-1.5 text-left hover:bg-zinc-800/80 radius-inner transition-colors';
          btn.innerHTML = `
            <span class="w-4 shrink-0 text-[11px] font-mono tabular-nums text-zinc-500">${idx + 1}</span>
            <div class="min-w-0 flex-1">
              <div class="text-xs font-medium text-zinc-100 truncate">${song ? titleHtml(song.title || 'Untitled', song.artist) : '<span class="text-zinc-500">Unavailable track</span>'}</div>
              <div class="text-[11px] text-zinc-400 truncate">${escapeHtml(song?.artist || 'Unknown Artist')}</div>
            </div>
            <span class="shrink-0 text-[11px] font-mono tabular-nums text-zinc-400">${entry.plays}×</span>
          `;
          if (song) {
            btn.addEventListener('click', () => {
              const queue = summary.topSongs.map((t) => t.song).filter(Boolean);
              const startIdx = Math.max(0, queue.findIndex((s) => s.id === song.id));
              playOrToggle(song, queue, startIdx, { contextName: `${monthShort} Top Songs`, source: 'other' });
            });
          } else {
            btn.disabled = true;
            btn.classList.add('opacity-60', 'cursor-default');
          }
          li.appendChild(btn);
          topSongsEl.appendChild(li);
        });
      }
    }

    const topArtistsEl = $('history-top-artists');
    if (topArtistsEl) {
      topArtistsEl.innerHTML = '';
      if (summary.topArtists.length === 0) {
        topArtistsEl.innerHTML = '<li class="text-xs text-zinc-500 py-1">No artists this month</li>';
      } else {
        summary.topArtists.forEach((entry, idx) => {
          const li = document.createElement('li');
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'w-full flex items-center gap-2.5 px-2 py-1.5 text-left hover:bg-zinc-800/80 radius-inner transition-colors';
          btn.innerHTML = `
            <span class="w-4 shrink-0 text-[11px] font-mono tabular-nums text-zinc-500">${idx + 1}</span>
            <div class="min-w-0 flex-1">
              <div class="text-xs font-medium text-zinc-100 truncate">${escapeHtml(entry.name)}</div>
              <div class="text-[11px] font-mono text-zinc-500">${historyFormatListenedTotal(entry.seconds)}</div>
            </div>
            <span class="shrink-0 text-[11px] font-mono tabular-nums text-zinc-400">${entry.plays}×</span>
          `;
          if (entry.artistId) {
            btn.addEventListener('click', () => openArtistDetail(entry.artistId));
          } else {
            btn.disabled = true;
            btn.classList.add('cursor-default');
          }
          li.appendChild(btn);
          topArtistsEl.appendChild(li);
        });
      }
    }

    // 3. Render Selected Day Play List
    const dayDate = historyParseDayKey(selectedDayKey);
    const dayLabel = dayDate.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: dayDate.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
    });
    const dayEvents = buckets.get(selectedDayKey) || [];
    const dayTotalSec = dayEvents.reduce((acc, ev) => acc + (Number(ev.listenedSeconds) || 0), 0);

    if ($('history-day-label')) $('history-day-label').textContent = selectedDayKey === todayKey ? `Today — ${dayLabel}` : dayLabel;
    if ($('history-day-stats')) {
      $('history-day-stats').textContent = dayEvents.length > 0
        ? `${dayEvents.length} ${dayEvents.length === 1 ? 'play' : 'plays'} · ${historyFormatListenedTotal(dayTotalSec)}`
        : '0 plays';
    }

    const dayList = $('history-day-list');
    const dayEmpty = $('history-day-empty');
    const dayCols = $('history-day-columns');
    const pagination = $('history-day-pagination');
    if (dayList && dayEmpty) {
      dayList.innerHTML = '';
      if (dayEvents.length === 0) {
        show(dayEmpty, true);
        show(dayCols, false);
        show(pagination, false);
      } else {
        show(dayEmpty, false);
        show(dayCols, true);
        const visibleEvents = dayEvents.slice(0, historyViewState.visibleCount);
        const dayPlayableQueue = visibleEvents
          .map((ev) => historyLookupSongMeta(ev.songId))
          .filter(Boolean);

        visibleEvents.forEach((ev) => {
          const song = historyLookupSongMeta(ev.songId);
          const skipped = historyIsSkippedPlay(ev);
          const coverId = song?.coverArt || song?.albumId || ev.albumId || '';
          const coverUrl = coverId ? client.getCoverArtUrl(coverId, 96) : '';
          const isCurrent = Boolean(song && audioEngine?.currentSong?.id === song.id);

          const row = document.createElement('button');
          row.type = 'button';
          row.className = `w-full px-4 sm:px-5 py-2.5 grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-3 text-left transition-colors ${song ? 'hover:bg-zinc-800/70 cursor-pointer' : 'opacity-60 cursor-default'
            } ${isCurrent ? 'bg-zinc-800/60' : ''}`;
          row.innerHTML = `
            <span class="text-xs font-mono tabular-nums text-zinc-400">${historyFormatClock(ev.startedAt)}</span>
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-10 h-10 shrink-0 bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center radius-inner">
                ${coverUrl ? `<img src="${escapeHtml(coverUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />` : '<i data-lucide="music-2" class="w-4 h-4 text-zinc-600"></i>'}
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-[13px] font-medium leading-5 ${isCurrent ? 'text-primary' : 'text-zinc-100'} truncate">
                  ${song ? titleHtml(song.title || 'Untitled', song.artist) : '<span class="text-zinc-500">Removed from library</span>'}
                </div>
                <div class="text-xs text-zinc-400 truncate">
                  ${escapeHtml(song?.artist || 'Unknown Artist')}${song?.album ? ` · ${escapeHtml(song.album)}` : ''}
                </div>
              </div>
            </div>
            <div class="text-right shrink-0">
              ${skipped
              ? '<span class="px-2 py-0.5 bg-zinc-900 border border-zinc-700 text-[11px] font-mono text-zinc-400 radius-action">Skipped</span>'
              : `<span class="text-xs font-mono tabular-nums text-zinc-400">${historyFormatListened(ev.listenedSeconds)}</span>`
            }
            </div>
          `;
          if (song) {
            row.addEventListener('click', () => {
              const qIdx = Math.max(0, dayPlayableQueue.findIndex((s) => s.id === song.id));
              playOrToggle(song, dayPlayableQueue.length > 0 ? dayPlayableQueue : [song], qIdx, {
                contextName: `History · ${selectedDayKey}`,
                source: 'other',
              });
            });
          } else {
            row.disabled = true;
          }
          dayList.appendChild(row);
        });

        const hasMore = dayEvents.length > visibleEvents.length;
        show(pagination, hasMore);
        if (hasMore && $('history-pagination-info')) {
          $('history-pagination-info').textContent = `Showing ${visibleEvents.length} of ${dayEvents.length} plays`;
        }
      }
    }

    refreshIcons();
  }

  // ============================================================================
  // Lightweight File Manager (Local Storage Explorer)
  // ============================================================================
  // Local storage file manager (Lightweight File Bridge on port 3001)
  // ============================================================================
  const filesState = {
    currentPath: '',
    items: [],
    filterQuery: '',
    // Incremental reveal: show 100 rows at a time.
    visibleCount: 100,
    // Recursive search results (when a filter query is set): items from
    // every subdirectory, each with its relative path.
    searchResults: null,
    searchRunning: false,
    bridgeUrl: localStorage.getItem('century.nas_url') || localStorage.getItem('century.file_bridge_url') || '',
    apiKey: localStorage.getItem('century.nas_api_key') || '',
    isOnline: false,
    initialized: false,
  };

  function getFileBridgeBase() {
    const saved = localStorage.getItem('century.nas_url') || localStorage.getItem('century.file_bridge_url');
    if (saved && saved.trim()) {
      const trimmed = saved.trim().replace(/\/+$/, '');
      // On HTTPS, strip plain http://localhost:3001 or 127.0.0.1:3001 to prevent mixed content & macOS IPv6 drops
      if (typeof window !== 'undefined' && window.location?.protocol === 'https:' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(trimmed)) {
        return '/bridge';
      }
      // If explicitly saved as the old default http://localhost:3001, use relative path
      if (/^http:\/\/(localhost|127\.0\.0\.1):3001$/i.test(trimmed)) {
        return '/bridge';
      }
      return trimmed;
    }
    return '/bridge';
  }

  function getFileBridgeApiKey() {
    return (
      localStorage.getItem('century.nas_api_key') ||
      localStorage.getItem('nas_api_key') ||
      filesState.apiKey ||
      ''
    ).trim();
  }

  function getFileBridgeHeaders(customHeaders = {}) {
    const headers = { ...customHeaders };
    const key = getFileBridgeApiKey();
    if (key) {
      headers['x-api-key'] = key;
    }
    return headers;
  }

  function formatFileSize(bytes) {
    if (bytes === undefined || bytes === null || bytes === 0) return '-';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(1)} MB`;
    return `${(bytes / 1073741824).toFixed(2)} GB`;
  }

  function formatFileDate(ms) {
    if (!ms) return '-';
    try {
      const d = new Date(ms);
      return d.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '-';
    }
  }

  function formatLastEdited(ms) {
    if (!ms || isNaN(ms)) return '-';
    const now = Date.now();
    const diff = Math.max(0, now - Number(ms));
    const sec = Math.floor(diff / 1000);
    if (sec < 60) return 'just now';
    const min = Math.floor(sec / 60);
    if (min === 1) return '1 minute ago';
    if (min < 60) return `${min} minutes ago`;
    const hours = Math.floor(min / 60);
    if (hours === 1) return '1 hour ago';
    if (hours < 24) return `${hours} hours ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'yesterday';
    if (days < 30) return `${days} days ago`;
    const months = Math.floor(days / 30);
    if (months === 1) return '1 month ago';
    if (months < 12) return `${months} months ago`;
    const years = Math.floor(days / 365);
    if (years === 1) return '1 year ago';
    return `${years} years ago`;
  }

  function isImageFile(name) {
    if (!name || typeof name !== 'string') return false;
    const ext = name.split('.').pop().toLowerCase();
    return ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'bmp', 'ico', 'avif'].includes(ext);
  }

  function isAudioFile(name) {
    if (!name || typeof name !== 'string') return false;
    const ext = name.split('.').pop().toLowerCase();
    return ['mp3', 'flac', 'm4a', 'mp4', 'wav', 'ogg', 'aac', 'opus', 'aiff'].includes(ext);
  }

  function getFileIcon(name, isDir) {
    if (isDir) return 'folder';
    if (isImageFile(name)) return 'image';
    const ext = name.split('.').pop().toLowerCase();
    if (['mp3', 'flac', 'm4a', 'wav', 'ogg', 'aac', 'opus', 'wma', 'alac', 'aiff'].includes(ext)) return 'music';
    if (['lrc', 'txt', 'cue', 'log'].includes(ext)) return 'file-text';
    return 'file';
  }

  function updateBridgeStatusBadge(online, text) {
    const badge = $('files-bridge-status');
    filesState.isOnline = online;
    if (badge) {
      if (online) {
        badge.textContent = text || 'ONLINE';
        badge.className = 'px-2 py-0.5 text-[10px] font-mono border border-emerald-500/40 bg-emerald-950/30 text-emerald-400';
        $('files-offline-panel')?.classList.add('hidden');
      } else {
        badge.textContent = text || 'OFFLINE';
        badge.className = 'px-2 py-0.5 text-[10px] font-mono border border-[#f0605a]/40 bg-[#f0605a]/10 text-[#f0605a]';
        $('files-offline-panel')?.classList.remove('hidden');
      }
    }
    updateSettingsNasBadge(online, text);
    if (typeof updateYtmAuthVisibility === 'function') {
      try {
        updateYtmAuthVisibility(online);
      } catch (err) {
        console.warn('[YTM] Auth visibility sync failed:', err);
      }
    }
  }

  function updateSettingsNasBadge(online, text) {
    const dot = $('settings-nas-status-dot');
    const tabDot = $('settings-tab-nas-dot');
    const badge = $('settings-nas-ping-badge');
    if (dot) {
      dot.className = `w-2.5 h-2.5 shrink-0 ${online ? 'bg-emerald-400' : 'bg-[#f0605a]'}`;
    }
    if (tabDot) {
      tabDot.className = `w-2 h-2 inline-block ${online ? 'bg-emerald-400' : 'bg-[#f0605a]'}`;
    }
    if (badge) {
      badge.textContent = text || (online ? 'Connected to NAS File Bridge' : 'NAS Bridge Disconnected');
    }
  }

  async function checkFilesBridge() {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      const res = await fetch(`${getFileBridgeBase()}/api/files?path=`, {
        signal: ctrl.signal,
        headers: getFileBridgeHeaders(),
      });
      clearTimeout(timer);
      if (res.ok) {
        updateBridgeStatusBadge(true, 'ONLINE');
        return true;
      }
      if (res.status === 401) {
        updateBridgeStatusBadge(false, '401 UNAUTHORIZED');
        return false;
      }
    } catch (_) { }
    updateBridgeStatusBadge(false, 'OFFLINE');
    return false;
  }

  // Recursive search (Century FilesView): BFS-walk the current folder and
  // every subdirectory, collecting items whose name matches the query.
  // Capped (500 results, 200 directories) so a huge library cannot hammer
  // the bridge. Each result carries relPath (its path from the search root)
  // so open/download/delete work from the results list.
  async function searchFilesRecursive(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) {
      filesState.searchResults = null;
      filesState.visibleCount = 100;
      renderFilesList();
      return;
    }
    // Race guard: each search gets a token; if a newer search starts while
    // this one is still fetching, this one is stale and must not overwrite
    // the newer results when it finishes.
    const token = (filesState.searchToken || 0) + 1;
    filesState.searchToken = token;
    const base = getFileBridgeBase();
    const root = filesState.currentPath || '';
    const results = [];
    const queue = [root];
    const seenDirs = new Set([root]);
    const MAX_RESULTS = 500;
    const MAX_DIRS = 200;
    filesState.searchRunning = true;
    try {
      while (queue.length > 0 && results.length < MAX_RESULTS && seenDirs.size <= MAX_DIRS) {
        // Stop early if a newer search superseded this one.
        if (filesState.searchToken !== token) return;
        const dir = queue.shift();
        let data;
        try {
          const res = await fetch(`${base}/api/files?path=${encodeURIComponent(dir)}`, {
            headers: getFileBridgeHeaders(),
          });
          if (!res.ok) continue;
          data = await res.json();
        } catch {
          continue;
        }
        for (const item of data.items || []) {
          const rel = dir ? `${dir}/${item.name}` : item.name;
          if (item.isDirectory) {
            if (!seenDirs.has(rel)) {
              seenDirs.add(rel);
              queue.push(rel);
            }
          }
          if (item.name.toLowerCase().includes(q)) {
            results.push({ ...item, relPath: rel });
            if (results.length >= MAX_RESULTS) break;
          }
        }
      }
    } finally {
      filesState.searchRunning = false;
    }
    // Only apply the results if no newer search started while we ran.
    if (filesState.searchToken !== token) return;
    filesState.searchResults = results;
    filesState.visibleCount = 100;
    renderFilesList();
  }

  async function loadFilesView(targetPath) {
    initFilesEvents();
    if (typeof targetPath === 'string') {
      filesState.currentPath = targetPath;
    }
    // Reset the search + reveal count on every (re)load, not only on
    // navigation: after an upload / delete / folder-create / refresh the
    // old result list is stale (a new file would stay invisible behind
    // the filter) and the filter text no longer matches the listing.
    filesState.searchResults = null;
    filesState.filterQuery = '';
    filesState.visibleCount = 100;
    const filterInput = $('files-filter-input');
    if (filterInput) filterInput.value = '';
    $('files-filter-clear')?.classList.add('hidden');
    const tbody = $('files-table-body');
    if (tbody && !tbody.hasChildNodes()) {
      tbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-xs font-mono text-zinc-400">Loading files...</td></tr>`;
    }

    const base = getFileBridgeBase();
    try {
      const res = await fetch(`${base}/api/files?path=${encodeURIComponent(filesState.currentPath)}`, {
        headers: getFileBridgeHeaders(),
      });
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('401 Unauthorized: Invalid or missing NAS API Key. Update in Settings.');
        }
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      filesState.currentPath = data.path || '';
      filesState.items = Array.isArray(data.items) ? data.items : [];
      updateBridgeStatusBadge(true, 'ONLINE');
      renderFilesBreadcrumbs();
      renderFilesList();
      if (typeof syncYtmDestinationUI === 'function') syncYtmDestinationUI();
    } catch (err) {
      updateBridgeStatusBadge(false, err.message.includes('401') ? '401 UNAUTHORIZED' : 'OFFLINE');
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" class="py-8 text-center text-xs font-mono text-zinc-400">
              Cannot load directory from <code class="text-emerald-400">${escapeHtml(base)}</code>.<br/>
              ${escapeHtml(err.message)}<br/>
              Ensure the backend bridge is running and your NAS URL/API Key are set in Settings.
            </td>
          </tr>`;
      }
      $('files-empty-state')?.classList.add('hidden');
    }
  }

  function renderFilesBreadcrumbs() {
    const container = $('files-breadcrumbs');
    const upBtn = $('files-up-btn');
    if (upBtn) {
      upBtn.disabled = !filesState.currentPath;
    }
    if (!container) return;
    container.innerHTML = '';

    const rootBtn = document.createElement('button');
    rootBtn.type = 'button';
    rootBtn.className = 'hover:text-emerald-400 font-bold transition-colors inline-flex items-center gap-1';
    rootBtn.innerHTML = `<i data-lucide="hard-drive" class="w-3 h-3 text-emerald-400"></i><span>ROOT</span>`;
    rootBtn.onclick = () => loadFilesView('');
    container.appendChild(rootBtn);

    if (!filesState.currentPath) {
      refreshIcons();
      return;
    }

    const segments = filesState.currentPath.split('/').filter(Boolean);
    let accum = '';
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      accum = accum ? `${accum}/${seg}` : seg;
      const target = accum;

      const sep = document.createElement('span');
      sep.className = 'text-zinc-600 select-none';
      sep.textContent = '/';
      container.appendChild(sep);

      const btn = document.createElement('button');
      btn.type = 'button';
      const isLast = i === segments.length - 1;
      btn.className = isLast ? 'text-zinc-100 font-semibold' : 'hover:text-emerald-400 transition-colors';
      btn.textContent = seg;
      btn.onclick = () => loadFilesView(target);
      container.appendChild(btn);
    }
    refreshIcons();
  }

  function renderFilesList() {
    const tbody = $('files-table-body');
    const emptyState = $('files-empty-state');
    const countLabel = $('files-count-label');
    const showMoreBtn = $('files-show-more-btn');
    if (!tbody) return;
    tbody.innerHTML = '';

    const q = (filesState.filterQuery || '').trim().toLowerCase();
    // Recursive search results (when filtering) carry their own list;
    // otherwise filter the current folder's items.
    const source = filesState.searchResults || filesState.items;
    const filtered = filesState.searchResults
      ? source
      : filesState.items.filter((item) => !q || item.name.toLowerCase().includes(q));

    const foldersCount = filesState.items.filter((i) => i.isDirectory).length;
    const filesCount = filesState.items.length - foldersCount;
    const audioItems = filesState.items.filter((i) => !i.isDirectory && isAudioFile(i.name));

    const folderAlbumBar = $('files-folder-album-bar');
    const folderAlbumName = $('files-folder-album-name');
    const folderAlbumSub = $('files-folder-album-sub');
    const folderAlbumTagBtn = $('files-folder-album-tag-btn');

    if (folderAlbumBar) {
      if (audioItems.length > 0 && filesState.currentPath) {
        const currentFolderName = filesState.currentPath.split('/').filter(Boolean).pop() || 'Album Folder';
        if (folderAlbumName) folderAlbumName.textContent = currentFolderName;
        if (folderAlbumSub) {
          folderAlbumSub.textContent = `${audioItems.length} audio track(s) in this folder · Sync album tags & high-res cover art across all songs`;
        }
        if (folderAlbumTagBtn) {
          folderAlbumTagBtn.onclick = () => {
            openMetadataEditor(
              {
                name: currentFolderName,
                isDirectory: true,
                type: 'folder',
                relPath: filesState.currentPath,
                filePaths: audioItems.map((a) => a.relPath || `${filesState.currentPath}/${a.name}`),
              },
              'album'
            );
          };
        }
        folderAlbumBar.classList.remove('hidden');
      } else {
        folderAlbumBar.classList.add('hidden');
      }
    }

    if (countLabel) {
      countLabel.textContent = filesState.searchResults
        ? `${filtered.length} result${filtered.length === 1 ? '' : 's'} for "${filesState.filterQuery}" (recursive, from /${filesState.currentPath || 'root'})`
        : `${foldersCount} folder${foldersCount === 1 ? '' : 's'}, ${filesCount} file${filesCount === 1 ? '' : 's'}${filesState.currentPath ? ` in /${filesState.currentPath}` : ' (root storage)'
        }`;
    }

    if (filtered.length === 0) {
      if (emptyState) emptyState.classList.remove('hidden');
      if (showMoreBtn) showMoreBtn.classList.add('hidden');
      return;
    }
    if (emptyState) emptyState.classList.add('hidden');

    // Incremental reveal: 100 rows at a time.
    const visible = filtered.slice(0, filesState.visibleCount);
    if (showMoreBtn) {
      const remaining = filtered.length - visible.length;
      showMoreBtn.classList.toggle('hidden', remaining <= 0);
      if (remaining > 0) showMoreBtn.textContent = `Show more (${remaining} remaining)`;
    }

    visible.forEach((item, idx) => {
      const tr = document.createElement('tr');
      tr.className = 'group hover:bg-zinc-800/50 transition-colors';

      const iconName = getFileIcon(item.name, item.isDirectory);
      const iconColor = item.isDirectory ? 'text-emerald-400' : 'text-zinc-400';
      const isImg = !item.isDirectory && isImageFile(item.name);
      const isAudio = !item.isDirectory && isAudioFile(item.name);
      const targetRel = item.relPath || (filesState.currentPath ? `${filesState.currentPath}/${item.name}` : item.name);

      // Timestamps & relative "last edited ... ago" calculations
      const mtime = Number(item.mtime) || 0;
      const latestMtime = Number(item.latestMtime) || mtime;
      const effectiveMtime = item.isDirectory ? latestMtime : mtime;
      const relTime = formatLastEdited(effectiveMtime);
      const exactTime = formatFileDate(effectiveMtime);

      // Folder recent activity badge (e.g. edited within 14 days)
      const now = Date.now();
      const diffMs = Math.max(0, now - effectiveMtime);
      const isRecentFolder = item.isDirectory && effectiveMtime > 0 && diffMs <= 14 * 86400 * 1000;
      const isVeryRecentFolder = isRecentFolder && diffMs <= 24 * 3600 * 1000;

      const folderBadgeHtml = isRecentFolder
        ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9.5px] font-mono font-medium ${isVeryRecentFolder
          ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/40'
          : 'bg-zinc-800 text-zinc-300 border border-zinc-700'
        } shrink-0" title="Recent activity: edited ${relTime} (${exactTime})">
            <i data-lucide="clock" class="w-3 h-3"></i>
            <span>Edited ${relTime}</span>
          </span>`
        : '';

      tr.innerHTML = `
        <td class="py-2.5 px-4 text-center font-mono text-[11px] text-zinc-500">${idx + 1}</td>
        <td class="py-2.5 px-4">
          <div class="flex items-center gap-2.5 min-w-0 flex-wrap">
            <div class="flex items-center gap-2.5 min-w-0">
              <i data-lucide="${iconName}" class="w-4 h-4 shrink-0 ${iconColor}"></i>
              <button
                type="button"
                class="file-item-btn text-left truncate font-sans text-xs ${item.isDirectory || isImg || isAudio
          ? 'font-medium text-zinc-100 hover:text-emerald-400 hover:underline cursor-pointer'
          : 'text-zinc-200 select-text cursor-default'
        }"
                title="${escapeHtml(item.name)}"
              >
                ${escapeHtml(item.name)}
              </button>
            </div>
            ${folderBadgeHtml}
          </div>
        </td>
        <td class="py-2.5 px-4 text-right font-mono text-[11px] text-zinc-400">${formatFileSize(item.size)}</td>
        <td class="py-2.5 px-4 text-right font-mono text-[11px] whitespace-nowrap" title="${exactTime}">
          ${effectiveMtime ? `
            <div class="${isAudio ? 'text-emerald-300 font-medium' : 'text-zinc-300'}">${relTime}</div>
            <div class="text-[10px] text-zinc-400">${exactTime}</div>
          ` : '-'}
        </td>
        <td class="py-2.5 px-4 text-center">
          <div class="inline-flex items-center justify-center gap-1">
            ${item.isDirectory || isAudio ? `
              <button
                type="button"
                title="${item.isDirectory ? 'Edit album folder metadata & cover art' : 'Edit track metadata & cover art'}"
                class="file-meta-btn w-7 h-7 inline-flex items-center justify-center text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800 transition-colors"
              >
                <i data-lucide="tags" class="w-3.5 h-3.5"></i>
              </button>
            ` : ''}
            <button
              type="button"
              title="Rename ${item.isDirectory ? 'folder' : 'file'}"
              class="file-rename-btn w-7 h-7 inline-flex items-center justify-center text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800 transition-colors"
            >
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
            ${isImg ? `
              <button
                type="button"
                title="Preview image ${escapeHtml(item.name)}"
                class="file-view-btn w-7 h-7 inline-flex items-center justify-center text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800 transition-colors"
              >
                <i data-lucide="eye" class="w-3.5 h-3.5"></i>
              </button>
            ` : ''}
            ${!item.isDirectory ? `
              <button
                type="button"
                title="Download ${escapeHtml(item.name)}"
                class="file-download-btn w-7 h-7 inline-flex items-center justify-center text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800 transition-colors"
              >
                <i data-lucide="download" class="w-3.5 h-3.5"></i>
              </button>
            ` : ''}
            <button
              type="button"
              title="Delete ${item.isDirectory ? 'folder' : 'file'}"
              class="file-delete-btn w-7 h-7 inline-flex items-center justify-center text-zinc-500 hover:text-[#f0605a] hover:bg-zinc-800 transition-colors"
            >
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </td>
      `;

      if (item.isDirectory) {
        tr.querySelector('.file-item-btn').onclick = () => {
          const next = item.relPath || (filesState.currentPath ? `${filesState.currentPath}/${item.name}` : item.name);
          loadFilesView(next);
        };
      } else if (isImg) {
        tr.querySelector('.file-item-btn').onclick = () => {
          openImageViewer(item);
        };
      } else if (isAudio) {
        tr.querySelector('.file-item-btn').onclick = () => {
          const targetRel = item.relPath || (filesState.currentPath ? `${filesState.currentPath}/${item.name}` : item.name);
          openMetadataEditor({
            ...item,
            relPath: targetRel,
            type: 'file',
            isDirectory: false,
          }, 'single');
        };
      }

      const metaBtn = tr.querySelector('.file-meta-btn');
      if (metaBtn) {
        metaBtn.onclick = (e) => {
          e.stopPropagation();
          const targetRel = item.relPath || (filesState.currentPath ? `${filesState.currentPath}/${item.name}` : item.name);
          openMetadataEditor({
            ...item,
            relPath: targetRel,
            type: item.isDirectory ? 'folder' : 'file',
            isDirectory: Boolean(item.isDirectory),
          }, item.isDirectory ? 'album' : 'single');
        };
      }

      const renameBtn = tr.querySelector('.file-rename-btn');
      if (renameBtn) {
        renameBtn.onclick = (e) => {
          e.stopPropagation();
          renameFileItem(item);
        };
      }

      const viewBtn = tr.querySelector('.file-view-btn');
      if (viewBtn) {
        viewBtn.onclick = (e) => {
          e.stopPropagation();
          openImageViewer(item);
        };
      }

      const downloadBtn = tr.querySelector('.file-download-btn');
      if (downloadBtn) {
        downloadBtn.onclick = (e) => {
          e.stopPropagation();
          const target = item.relPath || (filesState.currentPath ? `${filesState.currentPath}/${item.name}` : item.name);
          downloadFile(target, item.name);
        };
      }

      tr.querySelector('.file-delete-btn').onclick = (e) => {
        e.stopPropagation();
        deleteFileItem(item);
      };

      tbody.appendChild(tr);
    });

    refreshIcons();
  }

  async function createNewFolderPrompt() {
    const name = window.prompt('Enter new folder name:');
    if (!name || !name.trim()) return;
    const cleanName = name.trim();
    const base = getFileBridgeBase();
    try {
      const res = await fetch(`${base}/api/files/folder`, {
        method: 'POST',
        headers: getFileBridgeHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ path: filesState.currentPath, name: cleanName }),
      });
      if (!res.ok) {
        if (res.status === 401) throw new Error('401 Unauthorized: Invalid or missing NAS API Key.');
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      showToast(`Created folder "${cleanName}"`);
      loadFilesView();
    } catch (err) {
      showToast(`Failed to create folder: ${err.message}`, 'error');
    }
  }

  // Recursive directory crawler for Drag and Drop (FileSystemEntry API).
  // Traverses dropped directories of any depth, preserving the relative path
  // (e.g. "/Artist/Album/Track.mp3") on each file object as `file.preservePath`.
  async function readAllEntriesFromReader(reader) {
    const entries = [];
    while (true) {
      const batch = await new Promise((resolve, reject) => {
        reader.readEntries(resolve, reject);
      });
      if (!batch || batch.length === 0) break;
      entries.push(...batch);
    }
    return entries;
  }

  const CLIENT_IGNORED_UPLOAD_NAMES = new Set([
    '.ds_store',
    '__macosx',
    '.spotlight-v100',
    '.trashes',
    '.fseventsd',
    '.temporaryitems',
    '.volumeicon.icns',
    '.apdisk',
    'thumbs.db',
    'desktop.ini',
    '.directory',
  ]);

  function isClientIgnoredUploadPath(rawPath) {
    if (!rawPath) return false;
    const norm = String(rawPath).normalize('NFC').replace(/\\/g, '/');
    const parts = norm.split('/').filter(Boolean);
    for (const seg of parts) {
      const clean = seg.trim();
      const lower = clean.toLowerCase();
      if (CLIENT_IGNORED_UPLOAD_NAMES.has(lower)) return true;
      if (clean.startsWith('._')) return true;
      if (lower.startsWith('.trash-')) return true;
    }
    return false;
  }

  async function crawlFileSystemEntry(entry) {
    const files = [];
    if (!entry) return files;
    if (isClientIgnoredUploadPath(entry.fullPath || entry.name)) return files;

    if (entry.isFile) {
      try {
        const file = await new Promise((resolve, reject) => {
          entry.file(resolve, reject);
        });
        const relPath = String(entry.fullPath || file.name).replace(/^[/\\]+/, '').normalize('NFC');
        files.push({ file, relativePath: relPath });
      } catch (err) {
        console.warn(`[FileBridge] Could not read file "${entry.fullPath}":`, err);
      }
    } else if (entry.isDirectory) {
      try {
        const reader = entry.createReader();
        const childEntries = await readAllEntriesFromReader(reader);
        for (const child of childEntries) {
          const subFiles = await crawlFileSystemEntry(child);
          files.push(...subFiles);
        }
      } catch (err) {
        console.warn(`[FileBridge] Could not read directory "${entry.fullPath}":`, err);
      }
    }

    return files;
  }

  async function getFilesFromDataTransfer(dataTransfer) {
    const items = dataTransfer?.items;
    if (items && items.length > 0) {
      const entryPromises = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind !== 'file') continue;
        const entry = typeof item.webkitGetAsEntry === 'function'
          ? item.webkitGetAsEntry()
          : (typeof item.getAsEntry === 'function' ? item.getAsEntry() : null);

        if (entry) {
          entryPromises.push(crawlFileSystemEntry(entry));
        } else {
          const file = item.getAsFile();
          if (file) {
            entryPromises.push(Promise.resolve([{ file, relativePath: file.name }]));
          }
        }
      }

      if (entryPromises.length > 0) {
        const nestedArrays = await Promise.all(entryPromises);
        const allFiles = [];
        for (const arr of nestedArrays) {
          allFiles.push(...arr);
        }
        if (allFiles.length > 0) return allFiles;
      }
    }

    // Fallback if dataTransfer.items / webkitGetAsEntry is unavailable
    const fallbackList = [];
    if (dataTransfer?.files?.length) {
      for (let i = 0; i < dataTransfer.files.length; i++) {
        const f = dataTransfer.files[i];
        fallbackList.push({
          file: f,
          relativePath: f.webkitRelativePath || f.name,
        });
      }
    }
    return fallbackList;
  }

  // Upload files and folders in sequential batches (U1 + U2)
  // Max 8 files AND max 40MB per batch (single file > 40MB uploaded alone; > 100MB rejected up front)
  async function uploadFiles(files) {
    if (!files) return;
    const rawList = Array.isArray(files) ? files : Array.from(files);
    if (rawList.length === 0) return;

    const base = getFileBridgeBase();
    let unsafeCount = 0;
    const validItems = [];

    for (const item of rawList) {
      let file = null;
      let relPath = '';

      if (item && item.file instanceof File) {
        file = item.file;
        relPath = item.relativePath || file.webkitRelativePath || file.name || '';
      } else if (item instanceof File) {
        file = item;
        relPath = item.webkitRelativePath || item.preservePath || item.name || '';
      } else {
        continue;
      }

      relPath = String(relPath).replace(/^[/\\]+/, '').normalize('NFC');

      if (isClientIgnoredUploadPath(relPath)) {
        continue;
      }

      const segments = relPath.split(/[/\\]/).map((s) => s.trim());
      const isUnsafe =
        relPath.startsWith('/') ||
        relPath.startsWith('\\') ||
        /^[a-zA-Z]:/.test(relPath) ||
        segments.some((seg) => seg === '..');

      if (isUnsafe) {
        unsafeCount++;
        continue;
      }

      validItems.push({ file, relativePath: relPath });
    }

    if (unsafeCount > 0) {
      showToast(`Skipped ${unsafeCount} file${unsafeCount === 1 ? '' : 's'} with unsafe path(s)`, 'error');
    }

    if (validItems.length === 0) {
      if (unsafeCount === 0) {
        showToast('No uploadable files found (system metadata ignored)', 'error');
      }
      return;
    }

    // U2: Reject single files over 100MB up front (Cloudflare limit)
    const MAX_SINGLE_FILE = 100 * 1024 * 1024;
    for (const item of validItems) {
      if ((item.file.size || 0) > MAX_SINGLE_FILE) {
        showToast(`Cannot upload "${item.file.name}": exceeds Cloudflare 100MB limit (${formatFileSize(item.file.size)})`, 'error');
        return;
      }
    }

    // U2: Split into sequential batches (at most 8 files AND at most 40MB per batch)
    const MAX_BATCH_FILES = 8;
    const MAX_BATCH_BYTES = 40 * 1024 * 1024;

    const batches = [];
    let currentBatch = [];
    let currentBatchBytes = 0;

    for (const item of validItems) {
      const size = item.file.size || 0;

      if (size > MAX_BATCH_BYTES) {
        if (currentBatch.length > 0) {
          batches.push(currentBatch);
          currentBatch = [];
          currentBatchBytes = 0;
        }
        batches.push([item]);
        continue;
      }

      if (currentBatch.length >= MAX_BATCH_FILES || (currentBatchBytes + size) > MAX_BATCH_BYTES) {
        batches.push(currentBatch);
        currentBatch = [];
        currentBatchBytes = 0;
      }

      currentBatch.push(item);
      currentBatchBytes += size;
    }

    if (currentBatch.length > 0) {
      batches.push(currentBatch);
    }

    const totalFiles = validItems.length;
    const totalBytes = validItems.reduce((acc, it) => acc + (it.file.size || 0), 0);
    const isFolder = validItems.some((it) => it.relativePath && it.relativePath.includes('/'));

    let bytesSentSoFar = 0;
    let filesUploadedSoFar = 0;

    const formatBytes = (b) => {
      if (!b || b <= 0) return '0 B';
      return formatFileSize(b);
    };

    const destPath = filesState.currentPath || '';
    let currentBatchIndex = 0;

    try {
      for (let bIndex = 0; bIndex < batches.length; bIndex++) {
        currentBatchIndex = bIndex + 1;
        const batch = batches[bIndex];
        const batchBytes = batch.reduce((acc, it) => acc + (it.file.size || 0), 0);

        // Build FormData: paths field appended BEFORE files field (bridge requires paths-first ordering)
        const formData = new FormData();
        for (const item of batch) {
          const p = item.relativePath || item.file.webkitRelativePath || item.file.name || '';
          formData.append('paths', p);
          formData.append('preservePaths', p);
        }
        for (const item of batch) {
          formData.append('files', item.file);
        }

        const getBatchLabel = (batchLoaded = 0) => {
          const curTotal = bytesSentSoFar + batchLoaded;
          const baseLabel = isFolder
            ? `Uploading folder (${totalFiles} files, batch ${currentBatchIndex} of ${batches.length})...`
            : `Uploading ${totalFiles} file${totalFiles === 1 ? '' : 's'} (batch ${currentBatchIndex} of ${batches.length})...`;
          return `${baseLabel} (${formatBytes(curTotal)} / ${formatBytes(totalBytes)})`;
        };

        const pctStart = totalBytes > 0 ? Math.min(99, Math.round((bytesSentSoFar / totalBytes) * 100)) : 0;
        showUploadProgress(pctStart, getBatchLabel(0));

        await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', `${base}/api/files/upload?path=${encodeURIComponent(destPath)}`);
          const headers = getFileBridgeHeaders();
          for (const [k, v] of Object.entries(headers)) {
            xhr.setRequestHeader(k, v);
          }

          xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
              const curTotal = bytesSentSoFar + e.loaded;
              const pct = totalBytes > 0 ? Math.min(99, Math.round((curTotal / totalBytes) * 100)) : 0;
              showUploadProgress(pct, getBatchLabel(e.loaded));
            }
          });

          xhr.addEventListener('load', () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
            } else if (xhr.status === 401) {
              reject(new Error('401 Unauthorized: Invalid or missing NAS API Key.'));
            } else {
              try {
                const err = JSON.parse(xhr.responseText || '{}');
                reject(new Error(err.error || `HTTP ${xhr.status}`));
              } catch {
                reject(new Error(`HTTP ${xhr.status}`));
              }
            }
          });

          xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
          xhr.addEventListener('abort', () => reject(new Error('Upload cancelled')));
          xhr.send(formData);
        });

        bytesSentSoFar += batchBytes;
        filesUploadedSoFar += batch.length;
      }

      showUploadProgress(100, `Completed ${totalFiles} file${totalFiles === 1 ? '' : 's'}`);
      setTimeout(() => hideUploadProgress(), 1200);
      showToast(`Successfully uploaded ${totalFiles} file${totalFiles === 1 ? '' : 's'}`);
      client.request('startScan').catch(() => { });
      loadFilesView();
    } catch (err) {
      hideUploadProgress();
      showToast(
        `Upload failed at batch ${currentBatchIndex} of ${batches.length} (${filesUploadedSoFar} of ${totalFiles} files uploaded): ${err.message}`,
        'error'
      );
    }
  }

  // Upload progress bar (shown above the files list while uploading).
  function showUploadProgress(percent, label) {
    let bar = $('files-upload-progress');
    if (!bar) return;
    bar.classList.remove('hidden');
    const fill = $('files-upload-progress-fill');
    const text = $('files-upload-progress-text');
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
    if (text) text.textContent = `${label} ${percent}%`;
  }
  function hideUploadProgress() {
    const bar = $('files-upload-progress');
    if (bar) bar.classList.add('hidden');
  }

  async function renameFileItem(item) {
    if (!item || !item.name) return;
    const isDir = Boolean(item.isDirectory);
    const targetRel = item.relPath || (filesState.currentPath ? `${filesState.currentPath}/${item.name}` : item.name);
    const currentName = item.name;
    const promptMsg = isDir ? `Enter new name for folder "${currentName}":` : `Enter new name for file "${currentName}":`;
    const entered = window.prompt(promptMsg, currentName);
    if (!entered) return;
    const newName = entered.trim();
    if (!newName || newName === currentName) return;

    const base = getFileBridgeBase();
    try {
      const res = await fetch(`${base}/api/files/rename`, {
        method: 'POST',
        headers: getFileBridgeHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ path: targetRel, newName }),
      });
      if (!res.ok) {
        if (res.status === 401) throw new Error('401 Unauthorized: Invalid or missing NAS API Key.');
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      showToast(`Renamed to "${data.newName || newName}"`);

      // If a folder that is part of current path was renamed, update currentPath
      if (isDir && filesState.currentPath) {
        const normalizedOld = targetRel.replace(/\\/g, '/');
        const normalizedCurrent = filesState.currentPath.replace(/\\/g, '/');
        if (normalizedCurrent === normalizedOld) {
          filesState.currentPath = data.newPath || normalizedOld;
        } else if (normalizedCurrent.startsWith(normalizedOld + '/')) {
          filesState.currentPath = (data.newPath || normalizedOld) + normalizedCurrent.slice(normalizedOld.length);
        }
      }

      // If metadata editor is active and points to this item, update its paths
      if (metaEditorState.active) {
        const normalizedOld = targetRel.replace(/\\/g, '/');
        const normalizedNew = (data.newPath || '').replace(/\\/g, '/');
        if (normalizedNew) {
          if (metaEditorState.targetPath === normalizedOld) metaEditorState.targetPath = normalizedNew;
          if (metaEditorState.filePath === normalizedOld) metaEditorState.filePath = normalizedNew;
          if (metaEditorState.folderPath === normalizedOld) metaEditorState.folderPath = normalizedNew;
          updateMetaScopeUI();
        }
      }

      client.request('startScan').catch(() => { });
      await loadFilesView();
    } catch (err) {
      showToast(`Failed to rename: ${err.message}`, 'error');
    }
  }

  async function deleteFileItem(item) {
    const isDir = item.isDirectory;
    const confirmed = window.confirm(
      `Are you sure you want to delete ${isDir ? 'folder' : 'file'} "${item.name}"?${isDir ? '\nWarning: All contents inside will be permanently deleted!' : ''
      }`
    );
    if (!confirmed) return;

    const base = getFileBridgeBase();
    const target = item.relPath || (filesState.currentPath ? `${filesState.currentPath}/${item.name}` : item.name);
    try {
      const res = await fetch(`${base}/api/files?path=${encodeURIComponent(target)}`, {
        method: 'DELETE',
        headers: getFileBridgeHeaders(),
      });
      if (!res.ok) {
        if (res.status === 401) throw new Error('401 Unauthorized: Invalid or missing NAS API Key.');
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      showToast(`Deleted "${item.name}"`);
      client.request('startScan').catch(() => { });
      loadFilesView();
    } catch (err) {
      showToast(`Failed to delete: ${err.message}`, 'error');
    }
  }

  function downloadFile(relativeFilePath, fileName) {
    if (!relativeFilePath) return;
    const base = getFileBridgeBase();
    const apiKey = getFileBridgeApiKey();

    if (!apiKey) {
      showToast('NAS API Key is missing. Please set your API key in Settings.', 'error');
      return;
    }

    try {
      const downloadUrl = new URL(`${base}/api/files/download`);
      downloadUrl.searchParams.set('path', relativeFilePath);
      if (apiKey) {
        downloadUrl.searchParams.set('apiKey', apiKey);
      }

      const link = document.createElement('a');
      link.href = downloadUrl.toString();
      if (fileName) {
        link.download = fileName;
      }
      link.style.display = 'none';

      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      showToast(`Failed to download: ${err.message}`, 'error');
    }
  }

  // ============================================================================
  // Image Viewer Modal Lightbox
  // ============================================================================
  const imageViewerState = {
    images: [],
    currentIndex: 0,
    zoom: 1,
    active: false,
    initialized: false,
  };

  function openImageViewer(targetItem) {
    // Use the list the user is actually looking at: the recursive search
    // results when a search is active, otherwise the current folder.
    // Match by relPath first (a search result lives in a subdirectory and
    // may share its name with an image in the current folder), falling
    // back to name for items without one.
    const source = filesState.searchResults || filesState.items;
    const images = source.filter((i) => !i.isDirectory && isImageFile(i.name));
    if (!images.length) return;

    const targetRel = targetItem.relPath || null;
    let idx = targetRel
      ? images.findIndex((i) => (i.relPath || null) === targetRel)
      : -1;
    if (idx === -1) idx = images.findIndex((i) => i.name === targetItem.name);
    if (idx === -1) idx = 0;

    imageViewerState.images = images;
    imageViewerState.currentIndex = idx;
    imageViewerState.zoom = 1;
    imageViewerState.active = true;

    const modal = $('files-image-modal');
    if (modal) {
      modal.classList.remove('hidden');
    }

    renderImageViewer();
    refreshIcons();
  }

  function closeImageViewer() {
    imageViewerState.active = false;
    const modal = $('files-image-modal');
    if (modal) {
      modal.classList.add('hidden');
    }
    const img = $('files-image-element');
    if (img) {
      img.src = '';
    }
  }

  function renderImageViewer() {
    const { images, currentIndex, zoom } = imageViewerState;
    if (!images.length || currentIndex < 0 || currentIndex >= images.length) return;

    const item = images[currentIndex];
    const titleEl = $('files-image-title');
    const metaEl = $('files-image-meta');
    const counterEl = $('files-image-counter');
    const img = $('files-image-element');
    const spinner = $('files-image-spinner');
    const resetBtn = $('files-image-zoom-reset');
    const prevBtn = $('files-image-prev-btn');
    const nextBtn = $('files-image-next-btn');

    if (titleEl) titleEl.textContent = item.name;
    if (counterEl) counterEl.textContent = `${currentIndex + 1} of ${images.length}`;
    if (metaEl) metaEl.textContent = `Loading · ${formatFileSize(item.size)}`;
    if (resetBtn) resetBtn.textContent = `${Math.round(zoom * 100)}%`;

    if (prevBtn) prevBtn.style.visibility = images.length > 1 ? 'visible' : 'hidden';
    if (nextBtn) nextBtn.style.visibility = images.length > 1 ? 'visible' : 'hidden';

    if (spinner) spinner.classList.remove('hidden');

    const relativePath = item.relPath || (filesState.currentPath ? `${filesState.currentPath}/${item.name}` : item.name);
    const base = getFileBridgeBase();

    // Fetch the image as a blob with the x-api-key header (Century
    // downloadEndpointUrl). This keeps the key out of the DOM, unlike an
    // <img> src with ?apiKey. The native download link still uses ?apiKey
    // (an anchor cannot set headers).
    if (img) {
      if (img._blobUrl) {
        URL.revokeObjectURL(img._blobUrl);
        img._blobUrl = null;
      }
      img.onload = () => {
        if (spinner) spinner.classList.add('hidden');
        if (metaEl) {
          metaEl.textContent = `${img.naturalWidth} × ${img.naturalHeight} px · ${formatFileSize(item.size)}`;
        }
      };
      img.onerror = () => {
        if (spinner) spinner.classList.add('hidden');
        if (metaEl) {
          metaEl.textContent = `Failed to load preview · ${formatFileSize(item.size)}`;
        }
      };
      fetch(`${base}/api/files/download?path=${encodeURIComponent(relativePath)}`, {
        headers: getFileBridgeHeaders(),
      })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.blob();
        })
        .then((blob) => {
          img._blobUrl = URL.createObjectURL(blob);
          img.src = img._blobUrl;
        })
        .catch(() => {
          if (spinner) spinner.classList.add('hidden');
          if (metaEl) {
            metaEl.textContent = `Failed to load preview · ${formatFileSize(item.size)}`;
          }
        });
      img.style.transform = `scale(${zoom})`;
    }
  }

  function navigateImageViewer(step) {
    const { images } = imageViewerState;
    if (!images.length) return;
    imageViewerState.currentIndex = (imageViewerState.currentIndex + step + images.length) % images.length;
    imageViewerState.zoom = 1;
    renderImageViewer();
  }

  function setImageViewerZoom(delta, absolute = null) {
    if (absolute !== null) {
      imageViewerState.zoom = absolute;
    } else {
      const next = Math.round((imageViewerState.zoom + delta) * 100) / 100;
      imageViewerState.zoom = Math.max(0.25, Math.min(4.0, next));
    }
    const img = $('files-image-element');
    if (img) {
      img.style.transform = `scale(${imageViewerState.zoom})`;
    }
    const resetBtn = $('files-image-zoom-reset');
    if (resetBtn) {
      resetBtn.textContent = `${Math.round(imageViewerState.zoom * 100)}%`;
    }
  }

  function downloadCurrentViewerImage() {
    const { images, currentIndex } = imageViewerState;
    if (!images.length) return;
    const item = images[currentIndex];
    const target = item.relPath || (filesState.currentPath ? `${filesState.currentPath}/${item.name}` : item.name);
    downloadFile(target, item.name);
  }

  function initImageViewerEvents() {
    if (imageViewerState.initialized) return;
    imageViewerState.initialized = true;

    on('files-image-close-btn', 'click', closeImageViewer);
    on('files-image-prev-btn', 'click', () => navigateImageViewer(-1));
    on('files-image-next-btn', 'click', () => navigateImageViewer(1));
    on('files-image-zoom-in', 'click', () => setImageViewerZoom(0.25));
    on('files-image-zoom-out', 'click', () => setImageViewerZoom(-0.25));
    on('files-image-zoom-reset', 'click', () => setImageViewerZoom(0, 1));
    on('files-image-download-btn', 'click', downloadCurrentViewerImage);

    const modal = $('files-image-modal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.id === 'files-image-viewport') {
          closeImageViewer();
        }
      });
    }

    const viewport = $('files-image-viewport');
    if (viewport) {
      viewport.addEventListener('wheel', (e) => {
        if (!imageViewerState.active) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.2 : -0.2;
        setImageViewerZoom(delta);
      }, { passive: false });
    }

    window.addEventListener('keydown', (e) => {
      if (!imageViewerState.active) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeImageViewer();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateImageViewer(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateImageViewer(1);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setImageViewerZoom(0.25);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setImageViewerZoom(-0.25);
      } else if (e.key === '0') {
        e.preventDefault();
        setImageViewerZoom(0, 1);
      }
    });
  }

  // ============================================================================
  // Full Metadata & Embedded Cover Art Editor (Local + Online JP Auto-Tagging)
  // ============================================================================
  const metaEditorState = {
    active: false,
    isYtmStaging: false,
    ytmStagedJob: null,
    onlineAlbumTracks: [],
    scope: 'single', // 'single' | 'album'
    filePath: '',
    folderPath: '',
    filePaths: [],
    audioTrackCount: null,
    hints: { title: '', artist: '', album: '', year: '', coverUrl: '' },
    selectedCoverFile: null,
    selectedCoverUrl: '',
    previewObjectUrl: null,
    onlineResults: [],
    sourceFilter: 'all',
    selectedResultId: null,
    searchMode: 'album',
    artistMode: localStorage.getItem('century.meta_artist_mode') === 'source' ? 'source' : 'db',
    originalArtist: '',
    sourceArtist: '',
    lockedDbArtist: '',
    matchedDbArtist: '',
    dbArtists: [],
    dbPickerOpen: false,
    busy: false,
    initialized: false,
  };

  function normArtistKey(str) {
    return String(str || '')
      .normalize('NFKC')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  function stripArtistExtras(str) {
    let s = String(str || '').normalize('NFKC').trim();
    s = s.replace(/\s*[\(\[]?\b(feat\.?|ft\.?|featuring)\b.*$/i, '').trim();
    const parts = s.split(/\s*(?:,|、|\/|×|✕|\bwith\b|\b&\b)\s*/i);
    return (parts[0] || s).trim();
  }

  function findExactOrBaseDbArtist(candidate, dbArtists) {
    const clean = String(candidate || '').trim();
    if (!clean || !Array.isArray(dbArtists) || dbArtists.length === 0) return null;

    const exactKey = normArtistKey(clean);
    const exactMatch = dbArtists.find((a) => normArtistKey(a.name) === exactKey);
    if (exactMatch) return exactMatch;

    const baseKey = normArtistKey(stripArtistExtras(clean));
    if (baseKey) {
      const baseMatch = dbArtists.find((a) => normArtistKey(a.name) === baseKey);
      if (baseMatch) return baseMatch;
    }

    const parenMatch = clean.match(/\(([^)]+)\)/);
    if (parenMatch && parenMatch[1]) {
      const parenKey = normArtistKey(parenMatch[1]);
      const m = dbArtists.find((a) => normArtistKey(a.name) === parenKey);
      if (m) return m;
    }

    return null;
  }

  function resolveDbArtistCandidate(sourceArtist = '') {
    const dbArtists = metaEditorState.dbArtists || [];
    if (metaEditorState.lockedDbArtist) {
      return { name: metaEditorState.lockedDbArtist, reason: 'chosen' };
    }

    if (sourceArtist) {
      const mSource = findExactOrBaseDbArtist(sourceArtist, dbArtists);
      if (mSource) return { name: mSource.name, reason: 'source-db' };
    }

    const orig = metaEditorState.originalArtist || metaEditorState.hints?.artist || '';
    if (orig) {
      const mOrig = findExactOrBaseDbArtist(orig, dbArtists);
      if (mOrig) return { name: mOrig.name, reason: 'existing-db' };
    }

    const relPath = metaEditorState.folderPath || metaEditorState.filePath || '';
    const segments = relPath.split('/').filter(Boolean).reverse();
    for (const seg of segments) {
      if (['music', 'storage', 'flac', 'mp3', 'opus'].includes(seg.toLowerCase())) continue;
      const mSeg = findExactOrBaseDbArtist(seg, dbArtists);
      if (mSeg) return { name: mSeg.name, reason: 'folder-db' };
    }

    return null;
  }

  function refreshMatchedDbArtist() {
    const resolved = resolveDbArtistCandidate(metaEditorState.sourceArtist);
    metaEditorState.matchedDbArtist = resolved ? resolved.name : '';
    return resolved;
  }

  function updateMetaArtistModeUI() {
    const isDb = metaEditorState.artistMode !== 'source';
    const dbBtn = $('meta-artist-mode-db-btn');
    const srcBtn = $('meta-artist-mode-source-btn');

    if (dbBtn) {
      dbBtn.className = `px-2 py-0.5 transition-colors ${isDb ? 'bg-emerald-400 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-100'
        }`;
    }
    if (srcBtn) {
      srcBtn.className = `px-2 py-0.5 transition-colors ${!isDb ? 'bg-emerald-400 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-100'
        }`;
    }

    const altBar = $('meta-artist-alt-bar');
    if (!altBar) return;

    const currentInput = $('meta-input-artist')?.value?.trim() || '';
    const dbName = metaEditorState.lockedDbArtist || metaEditorState.matchedDbArtist || '';
    const srcName = metaEditorState.sourceArtist || '';
    const hasAlt = (dbName && dbName !== currentInput) || (srcName && srcName !== currentInput) || Boolean(metaEditorState.lockedDbArtist);

    if (!hasAlt) {
      altBar.classList.add('hidden');
      altBar.innerHTML = '';
      return;
    }

    const parts = [];
    if (dbName && dbName !== currentInput) {
      parts.push(
        `<button type="button" data-meta-pick-artist="${escapeHtml(dbName)}" data-meta-pick-mode="db" class="px-1.5 py-0.5 bg-zinc-900 hover:bg-zinc-800 border border-emerald-500/40 text-emerald-300 transition-colors">Use DB: ${escapeHtml(dbName)}</button>`
      );
    } else if (metaEditorState.lockedDbArtist && metaEditorState.lockedDbArtist === currentInput) {
      parts.push(`<span class="text-emerald-400">Locked DB: ${escapeHtml(metaEditorState.lockedDbArtist)}</span>`);
    } else if (dbName && dbName === currentInput && srcName && srcName !== dbName) {
      parts.push(`<span class="text-emerald-400">Matched DB: ${escapeHtml(dbName)}</span>`);
    }

    if (srcName && srcName !== currentInput) {
      parts.push(
        `<button type="button" data-meta-pick-artist="${escapeHtml(srcName)}" data-meta-pick-mode="source" class="px-1.5 py-0.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-zinc-100 transition-colors">Use Source: ${escapeHtml(srcName)}</button>`
      );
    }

    altBar.innerHTML = parts.join('');
    altBar.classList.toggle('hidden', parts.length === 0);

    altBar.querySelectorAll('[data-meta-pick-artist]').forEach((btn) => {
      btn.onclick = () => {
        const chosenName = btn.getAttribute('data-meta-pick-artist') || '';
        const chosenMode = btn.getAttribute('data-meta-pick-mode') || 'db';
        if ($('meta-input-artist')) $('meta-input-artist').value = chosenName;
        if (chosenMode === 'db') {
          metaEditorState.lockedDbArtist = chosenName;
          setMetaArtistMode('db', { skipApply: true });
        } else {
          metaEditorState.lockedDbArtist = '';
          setMetaArtistMode('source', { skipApply: true });
        }
        updateMetaArtistModeUI();
      };
    });
  }

  function setMetaArtistMode(mode, { skipApply = false } = {}) {
    metaEditorState.artistMode = mode === 'source' ? 'source' : 'db';
    localStorage.setItem('century.meta_artist_mode', metaEditorState.artistMode);

    if (!skipApply) {
      refreshMatchedDbArtist();
      const inputEl = $('meta-input-artist');
      if (metaEditorState.artistMode === 'source') {
        if (inputEl && metaEditorState.sourceArtist) {
          inputEl.value = metaEditorState.sourceArtist;
        }
      } else {
        const targetDb = metaEditorState.lockedDbArtist || metaEditorState.matchedDbArtist;
        if (inputEl && targetDb) {
          inputEl.value = targetDb;
        } else if (inputEl && metaEditorState.sourceArtist) {
          inputEl.value = metaEditorState.sourceArtist;
        }
      }
    }

    updateMetaArtistModeUI();
  }

  function renderMetaDbArtistsList(query = '') {
    const listEl = $('meta-artist-db-list');
    const countEl = $('meta-artist-db-count');
    if (!listEl) return;

    const all = Array.isArray(metaEditorState.dbArtists) ? [...metaEditorState.dbArtists] : [];
    all.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }));

    const qNorm = normArtistKey(query);
    const filtered = qNorm ? all.filter((a) => normArtistKey(a.name).includes(qNorm)) : all;

    if (countEl) {
      countEl.textContent = `${filtered.length}/${all.length}`;
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="p-3 text-center text-[11px] font-mono text-zinc-500">${all.length === 0 ? 'No artists loaded from database' : 'No matching DB artists'
        }</div>`;
      return;
    }

    const currentVal = normArtistKey($('meta-input-artist')?.value || '');
    listEl.innerHTML = '';
    for (const artist of filtered.slice(0, 150)) {
      const isCurrent = normArtistKey(artist.name) === currentVal;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 text-xs transition-colors ${isCurrent ? 'bg-emerald-950/40 text-emerald-300' : 'text-zinc-200 hover:bg-zinc-900'
        }`;
      const albums = typeof artist.albumCount === 'number' ? `${artist.albumCount} alb` : '';
      btn.innerHTML = `
        <span class="truncate">${escapeHtml(artist.name)}</span>
        <span class="text-[10px] font-mono text-zinc-500 shrink-0">${escapeHtml(albums)}</span>
      `;
      btn.onclick = () => {
        metaEditorState.lockedDbArtist = artist.name;
        metaEditorState.matchedDbArtist = artist.name;
        if ($('meta-input-artist')) $('meta-input-artist').value = artist.name;
        setMetaArtistMode('db', { skipApply: true });
        toggleMetaDbDropdown(false);
        setMetaEditorStatus(`Locked artist to existing database entry: "${artist.name}"`);
      };
      listEl.appendChild(btn);
    }
  }

  function toggleMetaDbDropdown(forceOpen = null) {
    const dropdown = $('meta-artist-db-dropdown');
    if (!dropdown) return;
    const nextOpen = forceOpen !== null ? Boolean(forceOpen) : dropdown.classList.contains('hidden');
    metaEditorState.dbPickerOpen = nextOpen;
    dropdown.classList.toggle('hidden', !nextOpen);

    if (nextOpen) {
      const searchInput = $('meta-artist-db-search');
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      if ((!metaEditorState.dbArtists || metaEditorState.dbArtists.length === 0) && typeof loadAllArtists === 'function') {
        const listEl = $('meta-artist-db-list');
        if (listEl) listEl.innerHTML = '<div class="p-3 text-center text-[11px] font-mono text-zinc-400">Loading DB artists...</div>';
        loadAllArtists()
          .then((list) => {
            metaEditorState.dbArtists = Array.isArray(list) ? list : [];
            renderMetaDbArtistsList($('meta-artist-db-search')?.value || '');
          })
          .catch(() => {
            renderMetaDbArtistsList('');
          });
      } else {
        renderMetaDbArtistsList('');
      }
    }
  }

  async function ensureMetaDbArtistsLoaded() {
    if (Array.isArray(state.artists) && state.artists.length > 0) {
      metaEditorState.dbArtists = state.artists;
      refreshMatchedDbArtist();
      updateMetaArtistModeUI();
      return state.artists;
    }
    try {
      const list = await loadAllArtists();
      metaEditorState.dbArtists = Array.isArray(list) ? list : [];
      refreshMatchedDbArtist();
      updateMetaArtistModeUI();
      return metaEditorState.dbArtists;
    } catch {
      return [];
    }
  }

  function normalizeSubsonicPath(rawPath) {
    return String(rawPath || '')
      .replace(/\\/g, '/')
      .replace(/^\/+/, '')
      .trim();
  }

  function setMetaEditorStatus(text, isError = false) {
    const el = $('meta-editor-status');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('text-[#f0605a]', Boolean(isError));
    el.classList.toggle('text-zinc-400', !isError);
  }

  function setMetaCoverPreview(srcUrl, badgeLabel = 'NO CHANGE') {
    const img = $('meta-cover-preview-img');
    const fallback = $('meta-cover-preview-fallback');
    const badge = $('meta-cover-source-badge');

    if (badge) {
      badge.textContent = badgeLabel;
    }

    if (img && fallback) {
      if (srcUrl) {
        img.src = srcUrl;
        img.classList.remove('hidden');
        fallback.classList.add('hidden');
      } else {
        img.src = '';
        img.classList.add('hidden');
        fallback.classList.remove('hidden');
      }
    }
  }

  function setMetaSearchMode(mode) {
    const isAlbumSearch = mode === 'album';
    metaEditorState.searchMode = isAlbumSearch ? 'album' : 'track';

    const albumBtn = $('meta-search-type-album-btn');
    const trackBtn = $('meta-search-type-track-btn');
    const hintEl = $('meta-search-type-hint');
    const searchInput = $('meta-online-search-input');

    if (albumBtn) {
      albumBtn.className = `px-3 py-1 inline-flex items-center gap-1.5 transition-colors ${isAlbumSearch
        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40 font-semibold'
        : 'text-zinc-400 hover:text-zinc-200 border-transparent'
        }`;
    }
    if (trackBtn) {
      trackBtn.className = `px-3 py-1 inline-flex items-center gap-1.5 transition-colors ${!isAlbumSearch
        ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/40 font-semibold'
        : 'text-zinc-400 hover:text-zinc-200 border-transparent'
        }`;
    }
    if (hintEl) {
      hintEl.textContent = isAlbumSearch
        ? 'Queries albums with high-res covers from Deezer, iTunes JP, Spotify JP & MusicBrainz'
        : 'Queries individual song tracks from iTunes JP, Spotify JP, MusicBrainz & Deezer';
    }
    if (searchInput) {
      searchInput.placeholder = isAlbumSearch
        ? 'Search Japanese or global albums (e.g. Alea jacta est, Ave Mujica)...'
        : 'Search song title or artist (e.g. 審美眼, Ave Mujica)...';
    }
  }

  function updateMetaScopeUI() {
    const isAlbum = metaEditorState.scope === 'album';
    const isStaging = Boolean(metaEditorState.isYtmStaging);
    const badge = $('meta-scope-badge');
    const targetLabel = $('meta-editor-target-label');
    const scopeHint = $('meta-scope-hint');
    const saveLabel = $('meta-save-all-label');
    const overrideWrap = $('meta-override-album-titles-wrap');
    const titleInput = $('meta-input-title');
    const singleTabBtn = $('meta-scope-btn-single');
    const albumTabBtn = $('meta-scope-btn-album');
    const coverOnlyBtn = $('meta-apply-cover-only-btn');
    const stagedTracksSection = $('meta-staged-tracks-section');

    const count =
      typeof metaEditorState.audioTrackCount === 'number'
        ? metaEditorState.audioTrackCount
        : isStaging && Array.isArray(metaEditorState.ytmStagedJob?.tracks)
          ? metaEditorState.ytmStagedJob.tracks.length
          : metaEditorState.filePaths?.length || null;

    if (badge) {
      if (isStaging) {
        badge.textContent = isAlbum
          ? 'PRE-DOWNLOAD STAGING · ALBUM'
          : 'PRE-DOWNLOAD STAGING · TRACK';
        badge.className =
          'px-2 py-0.5 text-[10px] font-mono font-semibold shrink-0 bg-emerald-400/20 border border-emerald-400/50 text-emerald-300';
      } else {
        badge.textContent = isAlbum ? 'ALBUM FOLDER' : 'SINGLE TRACK';
        badge.className = `px-2 py-0.5 text-[10px] font-mono font-semibold shrink-0 ${isAlbum
          ? 'bg-amber-400/15 border border-amber-400/40 text-amber-300'
          : 'bg-emerald-400/15 border border-emerald-400/40 text-emerald-300'
          }`;
      }
    }

    const countBadge = $('meta-track-count-badge');
    if (countBadge) {
      if (isStaging || isAlbum) {
        countBadge.classList.remove('hidden');
        if (count !== null) {
          countBadge.textContent = count === 1 ? '1 track found' : `${count} tracks found`;
          countBadge.className =
            'px-2 py-0.5 text-[10px] font-mono font-semibold bg-amber-400/15 border border-amber-400/40 text-amber-300 shrink-0';
        } else {
          countBadge.textContent = 'Scanning tracks...';
          countBadge.className =
            'px-2 py-0.5 text-[10px] font-mono font-semibold bg-zinc-800 border border-zinc-700 text-zinc-400 shrink-0 animate-pulse';
        }
      } else {
        countBadge.classList.add('hidden');
      }
    }

    if (coverOnlyBtn) {
      coverOnlyBtn.classList.toggle('hidden', isStaging);
    }
    if (stagedTracksSection) {
      stagedTracksSection.classList.toggle('hidden', !isStaging);
    }

    if (singleTabBtn) {
      singleTabBtn.disabled = isStaging;
      singleTabBtn.className = `px-2.5 py-1 inline-flex items-center gap-1.5 transition-colors ${!isAlbum
        ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/40 font-semibold'
        : 'text-zinc-400 hover:text-zinc-200 border-transparent'
        } ${isStaging ? 'opacity-50 cursor-not-allowed' : ''}`;
    }
    if (albumTabBtn) {
      albumTabBtn.disabled = isStaging;
      albumTabBtn.className = `px-2.5 py-1 inline-flex items-center gap-1.5 transition-colors ${isAlbum
        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40 font-semibold'
        : 'text-zinc-400 hover:text-zinc-200 border-transparent'
        } ${isStaging ? 'opacity-50 cursor-not-allowed' : ''}`;
    }

    if (targetLabel) {
      if (isStaging && metaEditorState.ytmStagedJob) {
        const sj = metaEditorState.ytmStagedJob;
        targetLabel.textContent = `Pre-Download Staging (.${sj.format || 'opus'}) · ${sj.url || ''}`;
      } else {
        const displayTarget = isAlbum
          ? metaEditorState.folderPath || metaEditorState.targetPath || metaEditorState.hints?.album || '(album folder)'
          : metaEditorState.filePath || metaEditorState.targetPath || metaEditorState.hints?.title || '-';
        targetLabel.textContent = `${isAlbum ? 'Album Folder' : 'Single Track'}: ${displayTarget.startsWith('(') ? displayTarget : `/${displayTarget}`
          }`;
      }
    }

    if (scopeHint) {
      const trackCount = count || 0;
      if (isStaging) {
        scopeHint.textContent =
          trackCount > 1
            ? `Staging ${trackCount} tracks (skipping YT thumbnails)`
            : 'Staging 1 track (skipping YT thumbnail)';
      } else {
        scopeHint.textContent = isAlbum
          ? trackCount > 0
            ? `Batch-updating all ${trackCount} track(s) in album folder`
            : 'Batch-updating all audio tracks in album folder'
          : 'Editing single audio file';
      }
    }

    if (saveLabel) {
      const trackCount = count || 0;
      if (isStaging) {
        saveLabel.textContent =
          trackCount > 1
            ? `CONFIRM & START DOWNLOAD (${trackCount} TRACKS)`
            : 'CONFIRM & START DOWNLOAD';
      } else {
        saveLabel.textContent = isAlbum
          ? trackCount > 0
            ? `SAVE TO ALBUM FOLDER (${trackCount} TRACKS)`
            : 'SAVE TO ALBUM FOLDER'
          : 'SAVE TO TRACK';
      }
    }

    if (overrideWrap) {
      overrideWrap.classList.toggle('hidden', !isAlbum || isStaging);
      overrideWrap.classList.toggle('inline-flex', isAlbum && !isStaging);
    }

    if (titleInput) {
      const overrideChecked = Boolean($('meta-override-album-titles')?.checked);
      titleInput.disabled = isAlbum && !overrideChecked;
      titleInput.classList.toggle('opacity-50', isAlbum && !overrideChecked);
    }
  }

  function setMetaEditorScope(newScope) {
    const isAlbum = newScope === 'album';
    metaEditorState.scope = isAlbum ? 'album' : 'single';
    metaEditorState.targetType = isAlbum ? 'folder' : 'file';

    if (isAlbum) {
      if (!metaEditorState.folderPath && metaEditorState.filePath) {
        const parts = metaEditorState.filePath.split('/').filter(Boolean);
        parts.pop();
        metaEditorState.folderPath = parts.join('/');
      }
      metaEditorState.targetPath = metaEditorState.folderPath || metaEditorState.targetPath;
      setMetaSearchMode('album');

      // If switching to album and we have an album or artist, suggest it in search
      const curAlbum = $('meta-input-album')?.value?.trim() || '';
      const curArtist = $('meta-input-artist')?.value?.trim() || '';
      if ((curAlbum || curArtist) && $('meta-online-search-input')) {
        $('meta-online-search-input').value = [curArtist, curAlbum].filter(Boolean).join(' ');
      }
    } else {
      metaEditorState.targetPath = metaEditorState.filePath || metaEditorState.targetPath;
    }

    updateMetaScopeUI();
  }

  async function openMetadataEditor(item, initialScope = null) {
    // Ensure modal listeners are always bound even if opened before visiting Files tab
    initMetadataEditorEvents();

    metaEditorState.isYtmStaging = false;
    metaEditorState.ytmStagedJob = null;
    metaEditorState.onlineAlbumTracks = [];

    const relPath = normalizeSubsonicPath(
      item?.relPath ?? (filesState.currentPath ? `${filesState.currentPath}/${item?.name || ''}` : item?.name || '')
    );
    const isDir = Boolean(
      item?.isDirectory ||
      item?.type === 'folder' ||
      initialScope === 'album'
    );
    const hints = item?.hints || {};

    metaEditorState.hints = {
      title: String(hints.title || '').trim(),
      artist: String(hints.artist || '').trim(),
      album: String(hints.album || '').trim(),
      year: String(hints.year || '').trim(),
      coverUrl: String(hints.coverUrl || '').trim(),
    };
    metaEditorState.filePaths = Array.isArray(item?.filePaths)
      ? item.filePaths.map(normalizeSubsonicPath).filter(Boolean)
      : [];
    metaEditorState.audioTrackCount = isDir && Array.isArray(item?.filePaths) ? item.filePaths.length : null;

    metaEditorState.scope = isDir ? 'album' : 'single';
    metaEditorState.targetType = isDir ? 'folder' : 'file';
    metaEditorState.targetPath = relPath;
    setMetaSearchMode('album');

    if (isDir) {
      metaEditorState.filePath = normalizeSubsonicPath(item?.firstFilePath || metaEditorState.filePaths[0] || '');
      metaEditorState.folderPath = relPath;
    } else {
      metaEditorState.filePath = relPath;
      const parts = relPath.split('/').filter(Boolean);
      parts.pop();
      metaEditorState.folderPath = normalizeSubsonicPath(item?.folderPath ?? parts.join('/'));
    }

    if (metaEditorState.previewObjectUrl) {
      URL.revokeObjectURL(metaEditorState.previewObjectUrl);
      metaEditorState.previewObjectUrl = null;
    }
    metaEditorState.selectedCoverFile = null;
    metaEditorState.selectedCoverUrl = '';
    metaEditorState.onlineResults = [];
    metaEditorState.selectedResultId = null;
    metaEditorState.sourceFilter = 'all';
    metaEditorState.sourceArtist = '';
    metaEditorState.lockedDbArtist = '';
    metaEditorState.matchedDbArtist = '';
    metaEditorState.dbPickerOpen = false;
    metaEditorState.active = true;

    const dbDropdown = $('meta-artist-db-dropdown');
    if (dbDropdown) dbDropdown.classList.add('hidden');

    const fileInput = $('meta-cover-file-input');
    if (fileInput) fileInput.value = '';
    if ($('meta-override-album-titles')) $('meta-override-album-titles').checked = false;

    const cleanGuess = String(item?.name || '')
      .replace(/\.[^.]+$/, '')
      .replace(/^\d+[\s._-]+/, '')
      .trim();

    const initialTitle = metaEditorState.hints.title || (isDir ? '' : cleanGuess);
    const initialArtist = metaEditorState.hints.artist || '';
    const initialAlbum = metaEditorState.hints.album || (isDir ? item?.name || '' : '');
    const initialYear = metaEditorState.hints.year || '';

    metaEditorState.originalArtist = initialArtist;

    if ($('meta-input-title')) $('meta-input-title').value = initialTitle;
    if ($('meta-input-artist')) $('meta-input-artist').value = initialArtist;
    if ($('meta-input-album')) $('meta-input-album').value = initialAlbum;
    if ($('meta-input-year')) $('meta-input-year').value = initialYear;

    updateMetaArtistModeUI();
    ensureMetaDbArtistsLoaded();

    const initialSearchParts = [
      initialArtist,
      metaEditorState.scope === 'album' ? initialAlbum : initialTitle || initialAlbum || cleanGuess,
    ]
      .map((s) => String(s || '').trim())
      .filter(Boolean);
    if ($('meta-online-search-input')) {
      $('meta-online-search-input').value = initialSearchParts.join(' ') || cleanGuess;
    }
    if ($('meta-search-summary')) $('meta-search-summary').textContent = '';

    if (metaEditorState.hints.coverUrl) {
      setMetaCoverPreview(metaEditorState.hints.coverUrl, 'CURRENT LIBRARY COVER');
    } else {
      setMetaCoverPreview('', 'LOADING...');
    }
    updateMetaScopeUI();
    renderOnlineMetadataResults();

    const modal = $('files-metadata-modal');
    if (modal) modal.classList.remove('hidden');
    refreshIcons();

    // Read current embedded tags & cover art from backend bridge
    const base = getFileBridgeBase();
    const targetToRead =
      metaEditorState.scope === 'album'
        ? metaEditorState.folderPath || metaEditorState.filePath
        : metaEditorState.filePath || metaEditorState.folderPath;

    const queryParams = new URLSearchParams({
      path: targetToRead || '',
      scope: metaEditorState.scope,
      title: initialTitle,
      artist: initialArtist,
      album: initialAlbum,
    });

    setMetaEditorStatus('Reading current embedded tags from file bridge...');
    try {
      const res = await fetch(`${base}/api/metadata/read?${queryParams.toString()}`, {
        headers: getFileBridgeHeaders(),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      const meta = data.metadata || {};

      if (typeof data.audioTrackCount === 'number') {
        metaEditorState.audioTrackCount = data.audioTrackCount;
      }
      if (Array.isArray(data.audioFiles)) {
        metaEditorState.filePaths = data.audioFiles;
      }

      if (data.path) {
        if (metaEditorState.scope === 'album' && !metaEditorState.folderPath) {
          metaEditorState.folderPath = data.path;
        } else if (metaEditorState.scope === 'single' && !metaEditorState.filePath) {
          metaEditorState.filePath = data.path;
        }
        updateMetaScopeUI();
      }

      if ($('meta-input-title') && meta.title) $('meta-input-title').value = meta.title;
      if ($('meta-input-artist') && meta.artist) {
        $('meta-input-artist').value = meta.artist;
        metaEditorState.originalArtist = meta.artist;
      }
      if ($('meta-input-album') && meta.album) $('meta-input-album').value = meta.album;
      if ($('meta-input-year') && meta.year) $('meta-input-year').value = meta.year;
      refreshMatchedDbArtist();
      updateMetaArtistModeUI();

      const smartQueryParts = [
        meta.artist || initialArtist,
        metaEditorState.searchMode === 'album' || metaEditorState.scope === 'album'
          ? meta.album || initialAlbum
          : meta.title || initialTitle || meta.album || initialAlbum,
      ]
        .map((s) => String(s || '').trim())
        .filter(Boolean);
      if (smartQueryParts.length > 0 && $('meta-online-search-input')) {
        $('meta-online-search-input').value = smartQueryParts.join(' ');
      }

      if (meta.coverDataUrl) {
        setMetaCoverPreview(meta.coverDataUrl, 'CURRENT EMBEDDED');
      } else if (metaEditorState.hints.coverUrl) {
        setMetaCoverPreview(metaEditorState.hints.coverUrl, 'CURRENT LIBRARY COVER');
      } else {
        setMetaCoverPreview('', 'NO EMBEDDED COVER');
      }

      const trackCountNote =
        typeof data.audioTrackCount === 'number' ? ` (${data.audioTrackCount} audio tracks in folder)` : '';
      setMetaEditorStatus(`Loaded current metadata${trackCountNote}.`);
    } catch (err) {
      if (!metaEditorState.hints.coverUrl) {
        setMetaCoverPreview('', 'NO COVER');
      }
      setMetaEditorStatus(`Ready (${err.message})`);
    }
  }

  /**
   * Open the Metadata & Cover Art Editor directly for any Subsonic song object
   * in the Music UI (Track Row, Album Detail tracklist, Songs view, Now Playing, etc.).
   */
  async function openMetadataEditorForSong(song, initialScope = 'single') {
    if (!song) {
      showToast('No track selected', 'error');
      return;
    }
    const songPath = normalizeSubsonicPath(song.path || '');
    const folderPath = songPath.includes('/') ? songPath.split('/').slice(0, -1).join('/') : '';
    const coverId = song.coverArt || song.albumId || song.id;
    const coverUrl = coverId ? client.getCoverArtUrl(coverId, 500) : '';

    await openMetadataEditor(
      {
        name: song.title || songPath.split('/').pop() || 'Track',
        isDirectory: initialScope === 'album' && !songPath,
        relPath: songPath,
        folderPath,
        filePaths: songPath ? [songPath] : [],
        hints: {
          title: song.title || '',
          artist: song.artist || '',
          album: song.album || '',
          year: song.year ? String(song.year) : '',
          coverUrl,
        },
      },
      initialScope
    );
  }

  /**
   * Open the Metadata & Cover Art Editor directly for any Subsonic album object
   * in the Album Detail UI or Albums grid.
   */
  async function openMetadataEditorForAlbum(album) {
    if (!album) {
      showToast('No album loaded', 'error');
      return;
    }
    let detail = album;
    if (!Array.isArray(detail.song) || detail.song.length === 0) {
      try {
        detail = await client.resolveAlbumSongs(album);
      } catch (_) {
        detail = album;
      }
    }
    const songs = Array.isArray(detail?.song) ? detail.song : [];
    const filePaths = songs.map((s) => normalizeSubsonicPath(s?.path || '')).filter(Boolean);
    const firstFilePath = filePaths[0] || '';
    const folderPath = firstFilePath.includes('/')
      ? firstFilePath.split('/').slice(0, -1).join('/')
      : '';
    const virtual = isVirtualAlbum(detail);
    const trackCoverId = songs.find((s) => s && s.coverArt && !isPlaceholderCoverValue(s.coverArt))?.coverArt;
    const coverId =
      (!isPlaceholderCoverValue(detail.coverArt) ? detail.coverArt : null) ||
      trackCoverId ||
      (!virtual ? detail.id : null) ||
      songs[0]?.id;
    const coverUrl =
      (detail.id && artistAlbumCoverCache.get(detail.id)) ||
      (coverId ? client.getCoverArtUrl(coverId, 500) : '');

    await openMetadataEditor(
      {
        name: detail.name || album.name || 'Album',
        isDirectory: true,
        relPath: folderPath,
        firstFilePath,
        filePaths,
        hints: {
          title: songs[0]?.title || '',
          artist: detail.artist || album.artist || songs[0]?.artist || '',
          album: detail.name || album.name || '',
          year: detail.year || album.year ? String(detail.year || album.year) : '',
          coverUrl,
        },
      },
      'album'
    );
  }

  function closeMetadataEditor() {
    metaEditorState.active = false;
    metaEditorState.isYtmStaging = false;
    metaEditorState.ytmStagedJob = null;
    metaEditorState.onlineAlbumTracks = [];
    metaEditorState.dbPickerOpen = false;
    const dbDropdown = $('meta-artist-db-dropdown');
    if (dbDropdown) dbDropdown.classList.add('hidden');
    if (metaEditorState.previewObjectUrl) {
      URL.revokeObjectURL(metaEditorState.previewObjectUrl);
      metaEditorState.previewObjectUrl = null;
    }
    const modal = $('files-metadata-modal');
    if (modal) modal.classList.add('hidden');
  }

  /**
   * Render the Pre-Download Staged Tracklist (editable individual track titles + track numbers).
   */
  function renderStagedTracksList() {
    const listEl = $('meta-staged-tracks-list');
    const syncBtn = $('meta-staged-sync-online-titles-btn');
    const resetBtn = $('meta-staged-reset-yt-titles-btn');
    if (!listEl) return;

    const tracks = metaEditorState.ytmStagedJob?.tracks || [];
    const hasOnlineTracks = Array.isArray(metaEditorState.onlineAlbumTracks) && metaEditorState.onlineAlbumTracks.length > 0;
    const hasModifiedTitles = tracks.some((t) => t.title !== t.ytTitle);

    if (syncBtn) {
      syncBtn.classList.toggle('hidden', !hasOnlineTracks);
      if (hasOnlineTracks) {
        syncBtn.textContent = `USE ONLINE TRACKLIST (${metaEditorState.onlineAlbumTracks.length})`;
      }
    }
    if (resetBtn) {
      resetBtn.classList.toggle('hidden', !hasModifiedTitles);
    }

    listEl.innerHTML = '';
    tracks.forEach((trk, idx) => {
      const row = document.createElement('div');
      row.className = 'px-2.5 py-1.5 flex items-center gap-2 bg-zinc-950/80';
      const numStr = String(trk.trackNumber || idx + 1).padStart(2, '0');
      row.innerHTML = `
        <span class="w-6 text-[10px] font-mono text-emerald-400 shrink-0">#${escapeHtml(numStr)}</span>
        <input
          type="text"
          data-staged-track-idx="${idx}"
          value="${escapeHtml(trk.title || '')}"
          placeholder="Track ${idx + 1} title..."
          class="flex-1 min-w-0 h-7 px-2 bg-zinc-900 border border-zinc-800 focus:border-emerald-400 text-xs text-zinc-100 font-sans select-text outline-none"
        />
      `;
      const input = row.querySelector('input');
      if (input) {
        input.addEventListener('input', (e) => {
          trk.title = e.target.value;
          if (tracks.length === 1 && $('meta-input-title')) {
            $('meta-input-title').value = trk.title;
          }
          const anyDiff = tracks.some((t) => t.title !== t.ytTitle);
          if (resetBtn) resetBtn.classList.toggle('hidden', !anyDiff);
        });
      }
      listEl.appendChild(row);
    });
  }

  function applyOnlineAlbumTracksToStaged() {
    const tracks = metaEditorState.ytmStagedJob?.tracks || [];
    const online = metaEditorState.onlineAlbumTracks || [];
    if (!tracks.length || !online.length) return;

    let applied = 0;
    for (let i = 0; i < tracks.length; i++) {
      if (online[i]?.title) {
        tracks[i].title = String(online[i].title).trim();
        applied++;
      }
    }
    if (tracks.length === 1 && tracks[0]?.title && $('meta-input-title')) {
      $('meta-input-title').value = tracks[0].title;
    }
    renderStagedTracksList();
    if (applied > 0) {
      showToast(`Applied ${applied} official track title(s) to staged tracklist`);
    }
  }

  function resetStagedTracksToYoutubeTitles() {
    const tracks = metaEditorState.ytmStagedJob?.tracks || [];
    for (const trk of tracks) {
      if (trk.ytTitle) {
        trk.title = trk.ytTitle;
      }
    }
    if (tracks.length === 1 && tracks[0]?.title && $('meta-input-title')) {
      $('meta-input-title').value = tracks[0].title;
    }
    renderStagedTracksList();
    showToast('Restored YouTube Music track titles');
  }

  async function fetchOnlineAlbumTracksForStaging(albumItem) {
    if (!metaEditorState.isYtmStaging || !albumItem?.sourceId) return;
    try {
      const base = getFileBridgeBase();
      const res = await fetch(
        `${base}/api/metadata/album-tracks?sourceId=${encodeURIComponent(albumItem.sourceId)}`,
        { headers: getFileBridgeHeaders(getSpotifyHeaders()) }
      );
      if (!res.ok) return;
      const data = await res.json();
      const tracks = Array.isArray(data.tracks) ? data.tracks : [];
      if (tracks.length > 0) {
        metaEditorState.onlineAlbumTracks = tracks;
        applyOnlineAlbumTracksToStaged();
      }
    } catch (_) { }
  }

  /**
   * Open the Metadata & Cover Art Editor Modal in "Pre-Download Staging Mode"
   * after fetching link metadata via yt-dlp --dump-single-json --flat-playlist.
   */
  async function openMetadataEditorForYtmStaging(staged, downloadParams = {}) {
    initMetadataEditorEvents();

    const rawTracks = Array.isArray(staged?.tracks) ? staged.tracks : [];
    const isAlbum = Boolean(staged?.isPlaylist || rawTracks.length > 1 || staged?.scope === 'album');

    metaEditorState.isYtmStaging = true;
    metaEditorState.onlineAlbumTracks = [];
    metaEditorState.scope = isAlbum ? 'album' : 'single';
    metaEditorState.targetType = isAlbum ? 'folder' : 'file';
    metaEditorState.audioTrackCount = rawTracks.length || 1;
    metaEditorState.filePaths = [];
    metaEditorState.filePath = '';
    metaEditorState.folderPath = '';
    metaEditorState.targetPath = '';

    metaEditorState.ytmStagedJob = {
      url: staged?.url || downloadParams.url || '',
      format: downloadParams.format || 'opus',
      destMode: downloadParams.destMode || 'auto',
      targetDir: downloadParams.targetDir || '',
      isPlaylist: isAlbum,
      tracks: rawTracks.map((t, idx) => {
        const cleanTitle = String(t.title || `Track ${idx + 1}`).trim();
        return {
          index: idx + 1,
          trackNumber: Number(t.trackNumber) || idx + 1,
          id: String(t.id || ''),
          url: String(t.url || ''),
          title: cleanTitle,
          ytTitle: cleanTitle,
          artist: String(t.artist || staged?.artist || '').trim(),
          album: String(t.album || staged?.album || '').trim(),
          duration: Number(t.duration) || 0,
        };
      }),
    };

    const initialTitle = isAlbum
      ? ''
      : String(staged?.title || rawTracks[0]?.title || '').trim();
    const initialArtist = String(staged?.artist || rawTracks[0]?.artist || '').trim();
    const initialAlbum = String(staged?.album || staged?.collectionTitle || '').trim();
    const initialYear = String(staged?.year || '').trim();

    metaEditorState.hints = {
      title: initialTitle,
      artist: initialArtist,
      album: initialAlbum,
      year: initialYear,
      coverUrl: '',
    };
    metaEditorState.originalArtist = initialArtist;

    if (metaEditorState.previewObjectUrl) {
      URL.revokeObjectURL(metaEditorState.previewObjectUrl);
      metaEditorState.previewObjectUrl = null;
    }
    metaEditorState.selectedCoverFile = null;
    metaEditorState.selectedCoverUrl = '';
    metaEditorState.onlineResults = [];
    metaEditorState.selectedResultId = null;
    metaEditorState.sourceFilter = 'all';
    metaEditorState.sourceArtist = initialArtist;
    metaEditorState.lockedDbArtist = '';
    metaEditorState.matchedDbArtist = '';
    metaEditorState.dbPickerOpen = false;
    metaEditorState.active = true;

    const dbDropdown = $('meta-artist-db-dropdown');
    if (dbDropdown) dbDropdown.classList.add('hidden');
    const fileInput = $('meta-cover-file-input');
    if (fileInput) fileInput.value = '';
    if ($('meta-override-album-titles')) $('meta-override-album-titles').checked = false;

    if ($('meta-input-title')) $('meta-input-title').value = initialTitle;
    if ($('meta-input-artist')) $('meta-input-artist').value = initialArtist;
    if ($('meta-input-album')) $('meta-input-album').value = initialAlbum;
    if ($('meta-input-year')) $('meta-input-year').value = initialYear;

    await ensureMetaDbArtistsLoaded();
    const dbMatch = refreshMatchedDbArtist();
    if (metaEditorState.artistMode !== 'source' && dbMatch?.name && $('meta-input-artist')) {
      $('meta-input-artist').value = dbMatch.name;
    }
    updateMetaArtistModeUI();

    setMetaSearchMode(isAlbum ? 'album' : 'track');
    const searchQuery = [
      initialArtist,
      isAlbum ? initialAlbum || rawTracks[0]?.title : initialTitle || initialAlbum,
    ]
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .join(' ');
    if ($('meta-online-search-input')) {
      $('meta-online-search-input').value = searchQuery;
    }
    if ($('meta-search-summary')) $('meta-search-summary').textContent = '';

    setMetaCoverPreview('', 'NO COVER (SKIPPING YT THUMB)');
    updateMetaScopeUI();
    renderStagedTracksList();
    renderOnlineMetadataResults();

    const modal = $('files-metadata-modal');
    if (modal) modal.classList.remove('hidden');
    refreshIcons();

    setMetaEditorStatus(
      `Staged ${rawTracks.length} track(s) from YouTube Music. Choose online metadata/cover or upload local art, then click Confirm & Start Download.`
    );

    if (searchQuery) {
      runOnlineMetadataSearch();
    }
  }

  function getSpotifyHeaders() {
    const id = localStorage.getItem('century.spotify_client_id') || '';
    const secret = localStorage.getItem('century.spotify_client_secret') || '';
    const extra = {};
    if (id) extra['x-spotify-client-id'] = id;
    if (secret) extra['x-spotify-client-secret'] = secret;
    return extra;
  }

  /**
   * Direct browser-side fallback search (iTunes JP + MusicBrainz) used when the remote
   * File Bridge has not yet been updated/restarted with `/api/metadata/search` (HTTP 404).
   */
  async function searchOnlineMetadataBrowserFallback(query, options = {}) {
    const isAlbum = String(options.scope || metaEditorState.searchMode || metaEditorState.scope || '').toLowerCase() === 'album';

    const itunesTask = (async () => {
      try {
        const entity = isAlbum ? 'album' : 'song';
        const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=jp&media=music&entity=${entity}&limit=12`;
        let res = await fetch(url);
        if (!res.ok) return [];
        let data = await res.json();
        let results = data.results || [];
        if (isAlbum && results.length === 0) {
          const fallbackUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=jp&media=music&entity=song&limit=15`;
          res = await fetch(fallbackUrl);
          if (res.ok) {
            const fbData = await res.json();
            results = fbData.results || [];
          }
        }

        if (isAlbum) {
          const seen = new Set();
          const albums = [];
          for (const item of results) {
            const colId = item.collectionId || item.collectionName;
            if (!colId || seen.has(colId)) continue;
            seen.add(colId);

            const thumb = item.artworkUrl100 || item.artworkUrl60 || '';
            const highRes = thumb ? thumb.replace(/\/\d+x\d+bb\.(jpg|png)$/i, '/1000x1000bb.$1') : '';
            const albTitle = item.collectionName || item.trackName || 'Untitled Album';
            albums.push({
              source: 'iTunes JP',
              sourceId: `itunes-album-${colId}`,
              type: 'album',
              title: albTitle,
              artist: item.artistName || '',
              album: albTitle,
              year: item.releaseDate ? String(item.releaseDate).slice(0, 4) : '',
              trackCount: item.trackCount || 0,
              coverUrl: highRes || thumb,
              thumbnailUrl: thumb ? thumb.replace(/\/\d+x\d+bb\.(jpg|png)$/i, '/300x300bb.$1') : '',
              resolution: highRes ? '1000×1000' : '100×100',
            });
          }
          return albums;
        }

        return results.map((item) => {
          const thumb = item.artworkUrl100 || item.artworkUrl60 || '';
          const highRes = thumb ? thumb.replace(/\/\d+x\d+bb\.(jpg|png)$/i, '/1000x1000bb.$1') : '';
          return {
            source: 'iTunes JP',
            sourceId: `itunes-${item.trackId || item.collectionId || Math.random()}`,
            type: 'track',
            title: item.trackName || item.collectionName || '',
            artist: item.artistName || '',
            album: item.collectionName || '',
            year: item.releaseDate ? String(item.releaseDate).slice(0, 4) : '',
            trackCount: item.trackCount || 0,
            coverUrl: highRes || thumb,
            thumbnailUrl: thumb,
            resolution: highRes ? '1000×1000' : '100×100',
          };
        });
      } catch (_) {
        return [];
      }
    })();

    const mbTask = (async () => {
      try {
        const cleanMbQuery = String(query || '').replace(/[+\-!(){}[\]^"~*?:\\\/]/g, ' ').replace(/\s+/g, ' ').trim();
        if (!cleanMbQuery) return [];

        const endpoint = isAlbum
          ? `https://musicbrainz.org/ws/2/release/?query=${encodeURIComponent(cleanMbQuery)}&fmt=json&limit=12`
          : `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(cleanMbQuery)}&fmt=json&limit=8`;
        const res = await fetch(endpoint, { headers: { Accept: 'application/json' } });
        if (!res.ok) return [];
        const data = await res.json();
        if (isAlbum) {
          const seen = new Set();
          const albums = [];
          for (const rel of (data.releases || [])) {
            const releaseId = rel.id || '';
            const artist = (rel['artist-credit'] || [])
              .map((c) => c.name || c.artist?.name || '')
              .filter(Boolean)
              .join(', ');
            const title = rel.title || '';
            const dedupeKey = `${title.toLowerCase()}|${artist.toLowerCase()}`;
            if (seen.has(dedupeKey)) continue;
            seen.add(dedupeKey);

            const dateStr = rel.date || '';
            albums.push({
              source: 'MusicBrainz',
              sourceId: `mb-rel-${rel.id}`,
              type: 'album',
              title,
              artist,
              album: title,
              year: dateStr ? String(dateStr).slice(0, 4) : '',
              trackCount: rel['track-count'] || 0,
              coverUrl: releaseId ? `https://coverartarchive.org/release/${releaseId}/front-1200` : '',
              thumbnailUrl: releaseId ? `https://coverartarchive.org/release/${releaseId}/front-250` : '',
              resolution: releaseId ? '1200×1200' : '',
            });
          }
          return albums;
        }
        return (data.recordings || []).map((rec) => {
          const artistCredit = Array.isArray(rec['artist-credit'])
            ? rec['artist-credit'].map((c) => c.name || c.artist?.name || '').join('')
            : '';
          const firstRelease = Array.isArray(rec.releases) && rec.releases.length > 0 ? rec.releases[0] : null;
          const releaseId = firstRelease?.id || '';
          const dateStr = firstRelease?.date || rec['first-release-date'] || '';
          return {
            source: 'MusicBrainz',
            sourceId: `mb-${rec.id}`,
            type: 'track',
            title: rec.title || '',
            artist: artistCredit,
            album: firstRelease?.title || '',
            year: dateStr ? String(dateStr).slice(0, 4) : '',
            coverUrl: releaseId ? `https://coverartarchive.org/release/${releaseId}/front-1200` : '',
            thumbnailUrl: releaseId ? `https://coverartarchive.org/release/${releaseId}/front-250` : '',
            resolution: releaseId ? '1200×1200' : '',
          };
        });
      } catch (_) {
        return [];
      }
    })();

    const [itunes, mb] = await Promise.all([itunesTask, mbTask]);
    return [...itunes, ...mb];
  }

  async function runOnlineMetadataSearch() {
    const query = $('meta-online-search-input')?.value?.trim() || '';
    if (!query) {
      showToast('Enter a song, artist, or album to search', 'error');
      return;
    }

    const base = getFileBridgeBase();
    const listEl = $('meta-online-results-list');
    const summaryEl = $('meta-search-summary');
    const searchBtn = $('meta-online-search-btn');
    const scope = metaEditorState.searchMode || metaEditorState.scope || 'single';

    if (searchBtn) searchBtn.disabled = true;
    setMetaEditorStatus(
      scope === 'album'
        ? `Searching Deezer, iTunes JP, Spotify JP & MusicBrainz for album "${query}"...`
        : `Searching Deezer, iTunes JP, Spotify JP & MusicBrainz for "${query}"...`
    );
    if (listEl) {
      listEl.innerHTML = `
        <div class="p-8 flex flex-col items-center justify-center gap-2 text-xs font-mono text-zinc-400">
          <i data-lucide="loader-2" class="w-5 h-5 text-emerald-400 animate-spin"></i>
          <span>Querying Deezer, iTunes JP, Spotify JP &amp; MusicBrainz (${scope === 'album' ? 'ALBUM' : 'TRACK'} mode)...</span>
        </div>
      `;
      refreshIcons();
    }

    try {
      const res = await fetch(`${base}/api/metadata/search?q=${encodeURIComponent(query)}&scope=${encodeURIComponent(scope)}`, {
        headers: getFileBridgeHeaders(getSpotifyHeaders()),
      });
      if (res.status === 404) {
        // Remote File Bridge is still running older code — fall back to direct browser search
        const fallbackResults = await searchOnlineMetadataBrowserFallback(query, { scope });
        metaEditorState.onlineResults = fallbackResults;
        if (summaryEl) {
          summaryEl.textContent = `${fallbackResults.length} results (Direct Browser Fallback)`;
        }
        setMetaEditorStatus(
          `Found ${fallbackResults.length} matches via browser fallback (update & restart file-bridge.js on your server PC to enable full backend search & saving).`
        );
        renderOnlineMetadataResults();
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      metaEditorState.onlineResults = Array.isArray(data.results) ? data.results : [];

      const s = data.sources || {};
      const spotifyNote = s.spotifyJP?.configured === false ? ' · Spotify JP (set key to enable)' : '';
      if (summaryEl) {
        summaryEl.textContent = `${metaEditorState.onlineResults.length} results${spotifyNote}`;
      }

      setMetaEditorStatus(
        scope === 'album'
          ? `Found ${metaEditorState.onlineResults.length} album matches across Deezer, iTunes JP, Spotify JP & MusicBrainz. Click any album to choose its tags & cover.`
          : `Found ${metaEditorState.onlineResults.length} matches across music databases. Click any result to auto-fill.`
      );
      renderOnlineMetadataResults();
    } catch (err) {
      // Also attempt browser fallback on network error
      const fallbackResults = await searchOnlineMetadataBrowserFallback(query, { scope });
      if (fallbackResults.length > 0) {
        metaEditorState.onlineResults = fallbackResults;
        if (summaryEl) {
          summaryEl.textContent = `${fallbackResults.length} results (Direct Browser Fallback)`;
        }
        setMetaEditorStatus(`Found ${fallbackResults.length} matches via direct browser search.`);
        renderOnlineMetadataResults();
        return;
      }
      setMetaEditorStatus(`Online search failed: ${err.message}`, true);
      if (listEl) {
        listEl.innerHTML = `<div class="p-6 text-center text-xs font-mono text-[#f0605a]">Search failed: ${escapeHtml(err.message)}</div>`;
      }
    } finally {
      if (searchBtn) searchBtn.disabled = false;
    }
  }

  function getSourceBadgeClass(source) {
    if (source === 'iTunes JP') return 'border-pink-500/40 bg-pink-950/30 text-pink-300';
    if (source === 'Spotify JP') return 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300';
    if (source === 'MusicBrainz') return 'border-amber-500/40 bg-amber-950/30 text-amber-300';
    if (source === 'Deezer') return 'border-sky-500/40 bg-sky-950/30 text-sky-300';
    return 'border-zinc-700 bg-zinc-900 text-zinc-300';
  }

  function renderOnlineMetadataResults() {
    const listEl = $('meta-online-results-list');
    if (!listEl) return;

    const filter = metaEditorState.sourceFilter || 'all';
    const filtered = metaEditorState.onlineResults.filter(
      (r) => filter === 'all' || r.source === filter
    );

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="p-8 text-center text-xs font-mono text-zinc-500">
          ${metaEditorState.onlineResults.length === 0
          ? 'Click "AUTO-TAG / SEARCH ONLINE" to pull Kanji/Romaji tags and high-res covers from Deezer, iTunes JP, Spotify JP, and MusicBrainz.'
          : `No results from source "${escapeHtml(filter)}".`
        }
        </div>
      `;
      return;
    }

    listEl.innerHTML = '';
    filtered.forEach((item) => {
      const isSelected = metaEditorState.selectedResultId === item.sourceId;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `w-full p-2.5 text-left flex items-center gap-3 transition-colors ${isSelected ? 'bg-emerald-950/30 border-l-2 border-l-emerald-400' : 'hover:bg-zinc-900/80'
        }`;

      const isAlbumItem = item.type === 'album' || metaEditorState.searchMode === 'album' || metaEditorState.scope === 'album';
      const typeBadge = isAlbumItem
        ? `<span class="px-1.5 py-0.2 text-[9.5px] font-mono border border-amber-500/40 bg-amber-950/30 text-amber-300 font-semibold">ALBUM${item.trackCount ? ` · ${item.trackCount} TRK` : ''}</span>`
        : `<span class="px-1.5 py-0.2 text-[9.5px] font-mono border border-zinc-700 bg-zinc-900 text-zinc-400">TRACK</span>`;

      const displayTitle = isAlbumItem ? item.album || item.title || 'Untitled Album' : item.title || 'Untitled';
      const displaySub = isAlbumItem
        ? `${escapeHtml(item.artist || 'Unknown Artist')}${item.year ? ` · ${escapeHtml(String(item.year))}` : ''}`
        : `${escapeHtml(item.artist || 'Unknown Artist')}${item.album ? ` · ${escapeHtml(item.album)}` : ''}`;

      const thumbUrl = item.thumbnailUrl || item.coverUrl || '';
      row.innerHTML = `
        <div class="relative w-12 h-12 bg-zinc-900 border border-zinc-700 shrink-0 overflow-hidden flex items-center justify-center">
          ${thumbUrl
          ? `<img src="${escapeHtml(thumbUrl)}" alt="" class="w-full h-full object-cover" loading="lazy" onerror="this.style.display='none'" />`
          : `<i data-lucide="disc" class="w-4 h-4 text-zinc-500"></i>`
        }
        </div>
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-1.5 py-0.2 text-[9.5px] font-mono border ${getSourceBadgeClass(item.source)}">
              ${escapeHtml(item.source)}
            </span>
            ${typeBadge}
            ${item.resolution
          ? `<span class="px-1.5 py-0.2 text-[9.5px] font-mono border border-zinc-800 bg-zinc-900 text-zinc-400">${escapeHtml(item.resolution)}</span>`
          : ''
        }
            ${item.year
          ? `<span class="text-[10px] font-mono text-zinc-400">${escapeHtml(String(item.year))}</span>`
          : ''
        }
          </div>
          <p class="text-xs font-medium text-zinc-100 truncate">${escapeHtml(displayTitle)}</p>
          <p class="text-[11px] text-zinc-400 truncate">${displaySub}</p>
        </div>
        <div class="shrink-0 text-[10px] font-mono text-emerald-400 px-2 font-semibold">
          ${isSelected ? 'SELECTED' : isAlbumItem ? 'CHOOSE ALBUM' : 'USE'}
        </div>
      `;

      row.onclick = () => {
        metaEditorState.selectedResultId = item.sourceId;

        const chosenAlbum = item.album || item.title || '';
        const chosenYear = item.year ? String(item.year) : '';

        metaEditorState.sourceArtist = String(item.artist || '').trim();
        const dbMatch = refreshMatchedDbArtist();
        let chosenArtist = metaEditorState.sourceArtist;
        let artistNote = '';

        if (metaEditorState.artistMode !== 'source') {
          if (metaEditorState.lockedDbArtist) {
            chosenArtist = metaEditorState.lockedDbArtist;
            artistNote = ` · Kept selected DB artist "${chosenArtist}"`;
          } else if (dbMatch && dbMatch.name) {
            chosenArtist = dbMatch.name;
            if (normArtistKey(chosenArtist) !== normArtistKey(metaEditorState.sourceArtist)) {
              artistNote = ` · Kept DB artist "${chosenArtist}" instead of "${metaEditorState.sourceArtist}"`;
            }
          }
        }

        if (metaEditorState.scope === 'album') {
          // Album Folder Mode: auto-fill Album, Artist, Year, and Cover for the folder batch
          if ($('meta-input-album')) $('meta-input-album').value = chosenAlbum;
          if ($('meta-input-artist') && chosenArtist) $('meta-input-artist').value = chosenArtist;
          if ($('meta-input-year') && chosenYear) $('meta-input-year').value = chosenYear;

          // If overrideAlbumTitles is checked, also fill title
          if ($('meta-input-title') && $('meta-override-album-titles')?.checked) {
            $('meta-input-title').value = item.title || chosenAlbum;
          }

          setMetaEditorStatus(
            `Selected album from ${item.source}: "${chosenAlbum}" by ${chosenArtist || item.artist}${artistNote}. Ready to sync all tracks.`
          );
        } else {
          // Single Track Mode
          if ($('meta-input-title') && item.type !== 'album' && item.title) {
            $('meta-input-title').value = item.title;
            if (
              metaEditorState.isYtmStaging &&
              metaEditorState.ytmStagedJob?.tracks?.length === 1
            ) {
              metaEditorState.ytmStagedJob.tracks[0].title = item.title;
              renderStagedTracksList();
            }
          }
          if ($('meta-input-artist') && chosenArtist) $('meta-input-artist').value = chosenArtist;
          if ($('meta-input-album') && chosenAlbum) $('meta-input-album').value = chosenAlbum;
          if ($('meta-input-year') && chosenYear) $('meta-input-year').value = chosenYear;

          if (isAlbumItem) {
            setMetaEditorStatus(
              `Selected album "${chosenAlbum}" by ${chosenArtist || item.artist}${artistNote}.`
            );
          } else {
            setMetaEditorStatus(
              `Auto-filled tags & cover from ${item.source}: "${item.title}" — ${chosenArtist || item.artist}${artistNote}`
            );
          }
        }

        if (metaEditorState.isYtmStaging && isAlbumItem && item.sourceId) {
          fetchOnlineAlbumTracksForStaging(item);
        }

        updateMetaArtistModeUI();

        // Load high-res cover art preview
        if (item.coverUrl) {
          metaEditorState.selectedCoverFile = null;
          metaEditorState.selectedCoverUrl = item.coverUrl;
          const fileInput = $('meta-cover-file-input');
          if (fileInput) fileInput.value = '';
          setMetaCoverPreview(item.coverUrl, `${item.source} (${item.resolution || 'HIGH-RES'})`);
        }

        renderOnlineMetadataResults();
      };

      listEl.appendChild(row);
    });

    refreshIcons();
  }

  function refreshMusicUIAfterMetadataUpdate(instantCoverUrl = '') {
    // Bust Subsonic cover art cache so newly embedded covers reload immediately
    if (typeof client.bustCoverCache === 'function') {
      client.bustCoverCache();
    }
    artistAlbumCoverCache.clear();

    // Immediately show the newly selected cover in Album Detail if currently viewing an album
    if (instantCoverUrl && state.route === 'album-detail') {
      const albumImg = $('album-detail-cover');
      const albumFb = $('album-detail-cover-fallback');
      if (albumImg) {
        albumImg.src = instantCoverUrl;
        albumImg.classList.remove('hidden');
      }
      if (albumFb) {
        albumFb.classList.add('hidden');
      }
    }

    // Ping Navidrome API to force a scan & refresh UI caches
    client.request('startScan').catch(() => { });
    state.artists = null;
    state.songs = null;
    state.songsPromise = null;
    state.albumsByType = {};

    if (state.route === 'files') {
      loadFilesView();
    }

    // Re-fetch and re-render current route after Navidrome finishes indexing the updated file(s)
    setTimeout(async () => {
      if (typeof client.bustCoverCache === 'function') {
        client.bustCoverCache();
      }
      if (state.route === 'album-detail' && state.currentAlbum?.id) {
        try {
          const updated = await client.resolveAlbumSongs(state.currentAlbum);
          state.currentAlbum = updated;
          renderAlbumDetailView();
        } catch (_) {
          renderAlbumDetailView();
        }
      } else {
        rerenderCurrentRoute();
      }
    }, 1400);
  }

  /**
   * 1. Dedicated Cover-Only Update Flow -> POST /api/update-cover
   * Packages the image file (or selected online coverUrl), target scope ('single' | 'album'),
   * and target identifiers (filePath, folderPath, filePaths, hints) into a FormData payload.
   */
  async function submitUpdateCoverOnly() {
    if (metaEditorState.busy) return;
    if (!metaEditorState.selectedCoverFile && !metaEditorState.selectedCoverUrl) {
      showToast('Choose a local .jpg/.png image or select an online result with cover art first', 'error');
      return;
    }

    const base = getFileBridgeBase();
    const formData = new FormData();
    formData.append('scope', metaEditorState.scope);
    formData.append('type', metaEditorState.scope === 'album' ? 'folder' : 'file');
    formData.append(
      'targetPath',
      metaEditorState.scope === 'album'
        ? (metaEditorState.folderPath || metaEditorState.filePath || '')
        : (metaEditorState.filePath || metaEditorState.folderPath || '')
    );
    formData.append('filePath', metaEditorState.filePath || '');
    formData.append('folderPath', metaEditorState.folderPath || '');
    if (Array.isArray(metaEditorState.filePaths) && metaEditorState.filePaths.length > 0) {
      formData.append('filePaths', JSON.stringify(metaEditorState.filePaths));
    }
    formData.append('hintTitle', $('meta-input-title')?.value?.trim() || metaEditorState.hints?.title || '');
    formData.append('hintArtist', $('meta-input-artist')?.value?.trim() || metaEditorState.hints?.artist || '');
    formData.append('hintAlbum', $('meta-input-album')?.value?.trim() || metaEditorState.hints?.album || '');

    const instantCoverPreview = metaEditorState.previewObjectUrl || metaEditorState.selectedCoverUrl || '';
    if (metaEditorState.selectedCoverFile) {
      formData.append('image', metaEditorState.selectedCoverFile);
    } else if (metaEditorState.selectedCoverUrl) {
      formData.append('coverUrl', metaEditorState.selectedCoverUrl);
    }

    metaEditorState.busy = true;
    setMetaEditorStatus(
      metaEditorState.scope === 'album'
        ? 'Embedding cover art into all audio tracks in album...'
        : 'Embedding cover art into audio track...'
    );

    try {
      const res = await fetch(`${base}/api/update-cover`, {
        method: 'POST',
        headers: getFileBridgeHeaders(),
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error(
            'HTTP 404 — Your home server is still running the old file-bridge.js. Pull the latest repo on your main server PC and restart run-windows.ps1.'
          );
        }
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const targetDesc =
        metaEditorState.filePath.split('/').pop() ||
        metaEditorState.hints?.title ||
        'track';

      if (!data.updatedCount) {
        const detail = data.errors?.[0]?.error ? `: ${data.errors[0].error}` : '';
        throw new Error(`0 tracks were updated${detail}`);
      }

      const msg =
        metaEditorState.scope === 'album'
          ? `Embedded cover art into ${data.updatedCount} track(s) in album`
          : `Updated embedded cover art for "${targetDesc}"`;

      if (data.errors && data.errors.length > 0) {
        showToast(`Updated ${data.updatedCount} track(s) (${data.errors.length} failed: ${data.errors[0].error})`, 'warning');
      } else {
        showToast(msg);
      }
      setMetaEditorStatus(`${msg}. Triggered Navidrome library rescan.`);

      refreshMusicUIAfterMetadataUpdate(instantCoverPreview);
      closeMetadataEditor();
    } catch (err) {
      setMetaEditorStatus(`Cover update failed: ${err.message}`, true);
      showToast(`Cover update failed: ${err.message}`, 'error');
    } finally {
      metaEditorState.busy = false;
    }
  }

  /**
   * Confirm & Start Staged YTM Download -> POST /api/ytm/download
   * Sends confirmed cover art (file or URL), artist, album, year, and individual track titles/numbers.
   */
  async function submitStagedYtmDownload() {
    if (metaEditorState.busy || !metaEditorState.ytmStagedJob) return;

    const sj = metaEditorState.ytmStagedJob;
    const titleVal = $('meta-input-title')?.value?.trim() ?? '';
    const artistVal = $('meta-input-artist')?.value?.trim() ?? '';
    const albumVal = $('meta-input-album')?.value?.trim() ?? '';
    const yearVal = $('meta-input-year')?.value?.trim() ?? '';

    const confirmedTracks = (sj.tracks || []).map((t, idx) => {
      let trkTitle = String(t.title || t.ytTitle || `Track ${idx + 1}`).trim();
      if (sj.tracks.length === 1 && titleVal) {
        trkTitle = titleVal;
      }
      return {
        index: idx + 1,
        trackNumber: Number(t.trackNumber) || idx + 1,
        id: t.id || '',
        url: t.url || '',
        title: trkTitle,
        artist: artistVal || t.artist || '',
        album: albumVal || t.album || '',
      };
    });

    const stagedMetadata = {
      title: titleVal || confirmedTracks[0]?.title || '',
      artist: artistVal,
      album: albumVal,
      year: yearVal,
      coverUrl: metaEditorState.selectedCoverUrl || '',
      isPlaylist: Boolean(sj.isPlaylist || confirmedTracks.length > 1),
      tracks: confirmedTracks,
    };

    const formData = new FormData();
    formData.append('url', sj.url);
    formData.append('format', sj.format || 'opus');
    formData.append('destMode', sj.destMode || 'auto');
    formData.append('targetDir', sj.targetDir || '');
    formData.append('metadataMode', 'manual');
    formData.append('stagedMetadata', JSON.stringify(stagedMetadata));

    if (client && client.username && typeof client.buildUrl === 'function') {
      try {
        formData.append('navidromeScanUrl', client.buildUrl('startScan'));
      } catch (_) { }
    }

    if (metaEditorState.selectedCoverFile) {
      formData.append('image', metaEditorState.selectedCoverFile);
    }

    metaEditorState.busy = true;
    const saveBtn = $('meta-save-all-btn');
    if (saveBtn) saveBtn.disabled = true;
    setMetaEditorStatus('Starting YTM download with staged metadata & cover art...');

    try {
      const res = await fetch(`${getFileBridgeBase()}/api/ytm/download`, {
        method: 'POST',
        headers: getFileBridgeHeaders(),
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const urlInput = $('ytm-url-input');
      if (urlInput) {
        urlInput.value = '';
        autoResizeYtmUrlInput();
      }

      closeMetadataEditor();
      setYtmPanelExpanded(true);
      ensureYtmSseConnected();
      showToast(
        `Started YTM download (${confirmedTracks.length} track${confirmedTracks.length === 1 ? '' : 's'}) with staged tags`
      );
      await refreshYtmStatus();
    } catch (err) {
      setMetaEditorStatus(`Download start failed: ${err.message}`, true);
      showToast(`Download start failed: ${err.message}`, 'error');
    } finally {
      metaEditorState.busy = false;
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  /**
   * 2. Full Metadata & Cover Writer Flow -> POST /api/metadata/apply
   * Sends finalized metadata object (Title, Artist, Album, Year) + Cover Art (file or URL)
   * to be injected into the physical audio file(s).
   */
  async function submitApplyFullMetadata() {
    if (metaEditorState.busy) return;
    if (metaEditorState.isYtmStaging) {
      return await submitStagedYtmDownload();
    }

    const base = getFileBridgeBase();
    const formData = new FormData();
    formData.append('scope', metaEditorState.scope);
    formData.append('type', metaEditorState.scope === 'album' ? 'folder' : 'file');
    formData.append(
      'targetPath',
      metaEditorState.scope === 'album'
        ? (metaEditorState.folderPath || metaEditorState.filePath || '')
        : (metaEditorState.filePath || metaEditorState.folderPath || '')
    );
    formData.append('filePath', metaEditorState.filePath || '');
    formData.append('folderPath', metaEditorState.folderPath || '');
    if (Array.isArray(metaEditorState.filePaths) && metaEditorState.filePaths.length > 0) {
      formData.append('filePaths', JSON.stringify(metaEditorState.filePaths));
    }

    const titleVal = $('meta-input-title')?.value?.trim() ?? '';
    const artistVal = $('meta-input-artist')?.value?.trim() ?? '';
    const albumVal = $('meta-input-album')?.value?.trim() ?? '';
    const yearVal = $('meta-input-year')?.value?.trim() ?? '';
    const overrideAlbumTitles = Boolean($('meta-override-album-titles')?.checked);

    formData.append('title', titleVal);
    formData.append('artist', artistVal);
    formData.append('album', albumVal);
    formData.append('year', yearVal);
    formData.append('overrideAlbumTitles', String(overrideAlbumTitles));
    formData.append('hintTitle', metaEditorState.hints?.title || titleVal);
    formData.append('hintArtist', metaEditorState.hints?.artist || artistVal);
    formData.append('hintAlbum', metaEditorState.hints?.album || albumVal);

    const instantCoverPreview = metaEditorState.previewObjectUrl || metaEditorState.selectedCoverUrl || '';
    if (metaEditorState.selectedCoverFile) {
      formData.append('image', metaEditorState.selectedCoverFile);
    } else if (metaEditorState.selectedCoverUrl) {
      formData.append('coverUrl', metaEditorState.selectedCoverUrl);
    }

    metaEditorState.busy = true;
    const saveBtn = $('meta-save-all-btn');
    if (saveBtn) saveBtn.disabled = true;
    setMetaEditorStatus(
      metaEditorState.scope === 'album'
        ? 'Writing metadata & cover art to all audio tracks in album...'
        : 'Writing metadata & cover art to audio file...'
    );

    try {
      const res = await fetch(`${base}/api/metadata/apply`, {
        method: 'POST',
        headers: getFileBridgeHeaders(),
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error(
            'HTTP 404 — Your home server is still running the old file-bridge.js. Pull the latest repo on your main server PC and restart run-windows.ps1.'
          );
        }
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      if (!data.updatedCount) {
        const detail = data.errors?.[0]?.error ? `: ${data.errors[0].error}` : '';
        throw new Error(`0 audio files were updated${detail}`);
      }

      const targetDesc =
        metaEditorState.filePath.split('/').pop() ||
        titleVal ||
        metaEditorState.hints?.title ||
        'track';
      const msg =
        metaEditorState.scope === 'album'
          ? `Saved metadata & cover to ${data.updatedCount} audio file(s) in album`
          : `Saved metadata & cover to "${targetDesc}"`;

      if (data.errors && data.errors.length > 0) {
        showToast(`Saved to ${data.updatedCount} file(s) (${data.errors.length} failed: ${data.errors[0].error})`, 'warning');
      } else {
        showToast(msg);
      }
      setMetaEditorStatus(msg);

      refreshMusicUIAfterMetadataUpdate(instantCoverPreview);
      closeMetadataEditor();
    } catch (err) {
      setMetaEditorStatus(`Save failed: ${err.message}`, true);
      showToast(`Metadata save failed: ${err.message}`, 'error');
    } finally {
      metaEditorState.busy = false;
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  function initMetadataEditorEvents() {
    if (metaEditorState.initialized) return;
    metaEditorState.initialized = true;

    on('files-edit-folder-meta-btn', 'click', () => {
      const folderName = filesState.currentPath
        ? filesState.currentPath.split('/').filter(Boolean).pop()
        : 'Root Music Folder';
      openMetadataEditor(
        {
          name: folderName,
          isDirectory: true,
          type: 'folder',
          relPath: filesState.currentPath || '',
        },
        'album'
      );
    });

    on('meta-editor-close-btn', 'click', closeMetadataEditor);
    on('meta-editor-cancel-btn', 'click', closeMetadataEditor);

    on('meta-scope-btn-single', 'click', () => setMetaEditorScope('single'));
    on('meta-scope-btn-album', 'click', () => setMetaEditorScope('album'));

    on('meta-search-type-album-btn', 'click', () => {
      setMetaSearchMode('album');
      const q = $('meta-online-search-input')?.value?.trim();
      if (q) runOnlineMetadataSearch();
    });
    on('meta-search-type-track-btn', 'click', () => {
      setMetaSearchMode('track');
      const q = $('meta-online-search-input')?.value?.trim();
      if (q) runOnlineMetadataSearch();
    });

    const modal = $('files-metadata-modal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeMetadataEditor();
      });
    }

    on('meta-override-album-titles', 'change', () => updateMetaScopeUI());
    on('meta-staged-sync-online-titles-btn', 'click', () => applyOnlineAlbumTracksToStaged());
    on('meta-staged-reset-yt-titles-btn', 'click', () => resetStagedTracksToYoutubeTitles());

    on('meta-input-title', 'input', (e) => {
      if (metaEditorState.isYtmStaging && metaEditorState.ytmStagedJob?.tracks?.length === 1) {
        metaEditorState.ytmStagedJob.tracks[0].title = e.target.value;
        renderStagedTracksList();
      }
    });

    // Existing DB Artist Mode & Picker controls
    on('meta-artist-mode-db-btn', 'click', () => setMetaArtistMode('db'));
    on('meta-artist-mode-source-btn', 'click', () => setMetaArtistMode('source'));
    on('meta-artist-db-picker-btn', 'click', () => toggleMetaDbDropdown());
    on('meta-artist-db-search', 'input', (e) => renderMetaDbArtistsList(e.target.value));
    on('meta-input-artist', 'input', () => {
      metaEditorState.lockedDbArtist = '';
      updateMetaArtistModeUI();
    });

    // Local cover art file picker (.jpg, .png, .webp)
    const coverInput = $('meta-cover-file-input');
    if (coverInput) {
      coverInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (metaEditorState.previewObjectUrl) {
          URL.revokeObjectURL(metaEditorState.previewObjectUrl);
        }
        metaEditorState.selectedCoverFile = file;
        metaEditorState.selectedCoverUrl = '';
        metaEditorState.previewObjectUrl = URL.createObjectURL(file);
        setMetaCoverPreview(metaEditorState.previewObjectUrl, `LOCAL FILE (${file.name})`);
        setMetaEditorStatus(`Selected local image "${file.name}" (${formatFileSize(file.size)}).`);
      });
    }

    on('meta-apply-cover-only-btn', 'click', submitUpdateCoverOnly);
    on('meta-save-all-btn', 'click', submitApplyFullMetadata);

    // Online Auto-Tag Search Form
    on('meta-online-search-form', 'submit', (e) => {
      e.preventDefault();
      runOnlineMetadataSearch();
    });

    // Source Filter Pills
    const filterGroup = $('meta-source-filters');
    if (filterGroup) {
      filterGroup.querySelectorAll('[data-meta-source]').forEach((btn) => {
        btn.addEventListener('click', () => {
          metaEditorState.sourceFilter = btn.getAttribute('data-meta-source') || 'all';
          filterGroup.querySelectorAll('[data-meta-source]').forEach((b) => {
            const active = b.getAttribute('data-meta-source') === metaEditorState.sourceFilter;
            b.className = active
              ? 'px-2 py-0.5 border border-emerald-400 bg-emerald-400/15 text-emerald-300'
              : 'px-2 py-0.5 border border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-100';
          });
          renderOnlineMetadataResults();
        });
      });
    }

    // Optional Spotify Client Credentials panel
    const credsPanel = $('meta-spotify-creds-panel');
    const idInput = $('meta-spotify-client-id');
    const secretInput = $('meta-spotify-client-secret');
    if (idInput) idInput.value = localStorage.getItem('century.spotify_client_id') || '';
    if (secretInput) secretInput.value = localStorage.getItem('century.spotify_client_secret') || '';

    on('meta-spotify-creds-btn', 'click', () => {
      if (credsPanel) credsPanel.classList.toggle('hidden');
    });
    on('meta-spotify-save-btn', 'click', () => {
      const id = idInput?.value?.trim() || '';
      const secret = secretInput?.value?.trim() || '';
      localStorage.setItem('century.spotify_client_id', id);
      localStorage.setItem('century.spotify_client_secret', secret);
      if (credsPanel) credsPanel.classList.add('hidden');
      showToast('Saved Spotify API credentials for &market=JP auto-tagging');
    });

    window.addEventListener('keydown', (e) => {
      if (metaEditorState.active && e.key === 'Escape') {
        e.preventDefault();
        if (metaEditorState.dbPickerOpen) {
          toggleMetaDbDropdown(false);
          return;
        }
        closeMetadataEditor();
      }
    });
  }

  function navigateFilesUp() {
    if (!filesState.currentPath) return;
    const parts = filesState.currentPath.split('/').filter(Boolean);
    parts.pop();
    loadFilesView(parts.join('/'));
  }

  function initFilesEvents() {
    if (filesState.initialized) return;
    filesState.initialized = true;

    // Up button
    on('files-up-btn', 'click', navigateFilesUp);

    // New folder button
    on('files-new-folder-btn', 'click', createNewFolderPrompt);

    // Refresh button
    on('files-refresh-btn', 'click', () => loadFilesView());

    // Filter input: recursive search (BFS walk) when a query is set;
    // clearing it returns to the current folder's listing.
    const filterInput = $('files-filter-input');
    const filterClear = $('files-filter-clear');
    let filesSearchTimer = null;
    if (filterInput) {
      filterInput.addEventListener('input', (e) => {
        filesState.filterQuery = e.target.value;
        if (filterClear) filterClear.classList.toggle('hidden', !e.target.value);
        if (filesSearchTimer) clearTimeout(filesSearchTimer);
        const q = filesState.filterQuery;
        if (!q.trim()) {
          filesState.searchResults = null;
          filesState.visibleCount = 100;
          renderFilesList();
          return;
        }
        filesSearchTimer = setTimeout(() => searchFilesRecursive(q), 300);
      });
    }
    if (filterClear) {
      filterClear.addEventListener('click', () => {
        if (filterInput) filterInput.value = '';
        filesState.filterQuery = '';
        filesState.searchResults = null;
        filesState.visibleCount = 100;
        filterClear.classList.add('hidden');
        renderFilesList();
      });
    }

    // Upload input (files)
    const uploadInput = $('files-upload-input');
    if (uploadInput) {
      uploadInput.addEventListener('change', (e) => {
        if (e.target.files?.length) {
          uploadFiles(e.target.files);
          uploadInput.value = '';
        }
      });
    }

    // Upload folder input (webkitdirectory): the files carry
    // webkitRelativePath, which uploadFiles sends as the `paths` field so
    // the bridge recreates the folder structure.
    const uploadFolderInput = $('files-upload-folder-input');
    if (uploadFolderInput) {
      uploadFolderInput.addEventListener('change', (e) => {
        if (e.target.files?.length) {
          uploadFiles(e.target.files);
          uploadFolderInput.value = '';
        }
      });
    }

    // Incremental reveal: show the next 100 rows.
    on('files-show-more-btn', 'click', () => {
      filesState.visibleCount += 100;
      renderFilesList();
    });

    // Bridge recheck & URL save
    on('files-retry-bridge-btn', 'click', () => {
      checkFilesBridge().then((ok) => {
        if (ok) {
          showToast('File Bridge connected');
          loadFilesView();
        } else {
          showToast('Could not reach File Bridge', 'error');
        }
      });
    });

    const bridgeUrlInput = $('files-bridge-url-input');
    if (bridgeUrlInput) {
      bridgeUrlInput.value = filesState.bridgeUrl;
    }
    on('files-save-bridge-url-btn', 'click', () => {
      if (bridgeUrlInput && bridgeUrlInput.value.trim()) {
        filesState.bridgeUrl = bridgeUrlInput.value.trim();
        localStorage.setItem('century.nas_url', filesState.bridgeUrl);
        localStorage.setItem('century.file_bridge_url', filesState.bridgeUrl);
        showToast('Saved File Bridge URL');
        loadFilesView();
      }
    });

    // Drag and drop zone
    const dropzone = $('files-dropzone');
    const dragOverlay = $('files-drag-overlay');
    if (dropzone) {
      let dragCounter = 0;
      dropzone.addEventListener('dragenter', (e) => {
        e.preventDefault();
        dragCounter++;
        if (dragOverlay) dragOverlay.classList.remove('hidden');
      });
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      });
      dropzone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        dragCounter--;
        if (dragCounter <= 0 && dragOverlay) {
          dragCounter = 0;
          dragOverlay.classList.add('hidden');
        }
      });
      dropzone.addEventListener('drop', async (e) => {
        e.preventDefault();
        dragCounter = 0;
        if (dragOverlay) dragOverlay.classList.add('hidden');

        try {
          // Ignore e.dataTransfer.files, iterate through e.dataTransfer.items and crawl via webkitGetAsEntry()
          showToast('Scanning dropped files and folders...');
          const files = await getFilesFromDataTransfer(e.dataTransfer);
          if (files && files.length > 0) {
            uploadFiles(files);
          } else {
            showToast('No files detected in drop', 'error');
          }
        } catch (err) {
          showToast(`Failed to read dropped files: ${err.message}`, 'error');
        }
      });
    }

    initImageViewerEvents();
    initMetadataEditorEvents();
    initYtmDownloaderEvents();
  }

  // ============================================================================
  // YTM Downloader Foundation & Cookie Management (Auth-Gated inside Files UI)
  // ============================================================================
  const ytmState = {
    expanded: localStorage.getItem('century.ytm_panel_expanded') === 'true',
    cookiesDrawerOpen: false,
    ytDlpAvailable: false,
    ytDlpVersion: null,
    cookies: null,
    jobs: [],
    liveLogs: [],
    eventSource: null,
    sseConnected: false,
    defaultMusicRelPath: 'Music',
    destMode: ['current', 'choose', 'auto'].includes(localStorage.getItem('century.ytm_dest_mode'))
      ? localStorage.getItem('century.ytm_dest_mode')
      : 'auto',
    chosenMusicSubPath: localStorage.getItem('century.ytm_chosen_dir') || '',
    format: localStorage.getItem('century.ytm_format') === 'm4a' ? 'm4a' : 'opus',
    metadataMode: localStorage.getItem('century.ytm_metadata_mode') === 'manual' ? 'manual' : 'auto',
    artistScope: ['all', 'albums', 'singles'].includes(localStorage.getItem('century.ytm_artist_scope'))
      ? localStorage.getItem('century.ytm_artist_scope')
      : 'all',
    excludeVariants: localStorage.getItem('century.ytm_exclude_variants') !== 'false',
    folderPicker: {
      open: false,
      browsingSubPath: '',
      parentSubPath: '',
      isRoot: true,
      folders: [],
      newFolderOpen: false,
    },
    pollTimer: null,
    pausedAlertedJobIds: new Set(),
    completedSyncedJobIds: new Set(),
    busy: false,
    initialized: false,
  };

  function isPathInsideMusicRoot(relStoragePath) {
    const clean = normalizeSubsonicPath(relStoragePath || '');
    const musicRoot = normalizeSubsonicPath(ytmState.defaultMusicRelPath || 'Music');
    if (!musicRoot) return true;
    return (
      clean.toLowerCase() === musicRoot.toLowerCase() ||
      clean.toLowerCase().startsWith(`${musicRoot.toLowerCase()}/`)
    );
  }

  function syncYtmDestinationUI() {
    const mode = ytmState.destMode || 'auto';
    const previewEl = $('ytm-dest-preview-text');
    const browseBtn = $('ytm-open-folder-picker-btn');
    const musicRoot = normalizeSubsonicPath(ytmState.defaultMusicRelPath || 'Music') || 'Music';

    const modeButtons = [
      { id: 'ytm-dest-mode-current', key: 'current' },
      { id: 'ytm-dest-mode-choose', key: 'choose' },
      { id: 'ytm-dest-mode-auto', key: 'auto' },
    ];
    for (const item of modeButtons) {
      const btn = $(item.id);
      if (!btn) continue;
      const active = mode === item.key;
      btn.className = `h-8 px-2.5 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors ${active
        ? 'border-emerald-400 bg-emerald-400/15 text-emerald-300 font-semibold'
        : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-zinc-100'
        }`;
    }

    if (browseBtn) {
      browseBtn.classList.toggle('hidden', mode !== 'choose');
    }

    if (previewEl) {
      if (mode === 'current') {
        const cur = normalizeSubsonicPath(filesState.currentPath || '');
        if (!cur) {
          previewEl.textContent = `Current folder is root — navigate into /${musicRoot} above to save here`;
          previewEl.className = 'text-[11px] font-mono text-amber-300 truncate';
        } else if (!isPathInsideMusicRoot(cur)) {
          previewEl.textContent = `/${cur} is outside /${musicRoot} — open /${musicRoot} or switch mode`;
          previewEl.className = 'text-[11px] font-mono text-amber-300 truncate';
        } else {
          previewEl.textContent = `Saving directly into: /${cur}`;
          previewEl.className = 'text-[11px] font-mono text-emerald-300 truncate';
        }
      } else if (mode === 'choose') {
        const chosen = normalizeSubsonicPath(ytmState.chosenMusicSubPath || '');
        const fullDisplay = chosen ? `/${musicRoot}/${chosen}` : `/${musicRoot}`;
        previewEl.textContent = `Selected custom folder: ${fullDisplay}`;
        previewEl.className = 'text-[11px] font-mono text-emerald-300 truncate';
      } else {
        previewEl.textContent = `Auto-Sort → /${musicRoot}/(Artist)/(Album or Single)/(Song) [Windows-safe]`;
        previewEl.className = 'text-[11px] font-mono text-zinc-400 truncate';
      }
    }
  }

  function syncYtmFormatUI() {
    const fmt = ytmState.format === 'm4a' ? 'm4a' : 'opus';
    const opusBtn = $('ytm-format-btn-opus');
    const m4aBtn = $('ytm-format-btn-m4a');
    const hintEl = $('ytm-format-spec-hint');
    const subEl = $('ytm-format-subtext');

    if (opusBtn) {
      opusBtn.className = `h-9 px-2.5 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors ${
        fmt === 'opus'
          ? 'border-emerald-400 bg-emerald-400/15 text-emerald-300 font-semibold'
          : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-zinc-100'
      }`;
    }
    if (m4aBtn) {
      m4aBtn.className = `h-9 px-2.5 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors ${
        fmt === 'm4a'
          ? 'border-emerald-400 bg-emerald-400/15 text-emerald-300 font-semibold'
          : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-zinc-100'
      }`;
    }
    if (hintEl) {
      hintEl.textContent = fmt === 'm4a' ? '-f 141 · 256kbps AAC' : '-f 251 · High-Quality Opus';
    }
    if (subEl) {
      subEl.textContent =
        fmt === 'm4a'
          ? 'Format 141 · Safeguard ≤ 135kbps · Staged tags & cover'
          : 'Format 251 · Safeguard ≤ 70kbps · Staged tags & cover';
    }
  }

function setYtmFormat(fmt) {
  ytmState.format = fmt === 'm4a' ? 'm4a' : 'opus';
  localStorage.setItem('century.ytm_format', ytmState.format);
  syncYtmFormatUI();
}

function syncYtmArtistFilterUI() {
  const scope = ['all', 'albums', 'singles'].includes(ytmState.artistScope) ? ytmState.artistScope : 'all';
  document.querySelectorAll('[data-ytm-artist-scope]').forEach((btn) => {
    const active = btn.getAttribute('data-ytm-artist-scope') === scope;
    btn.classList.toggle('bg-emerald-400/15', active);
    btn.classList.toggle('text-emerald-300', active);
    btn.classList.toggle('font-semibold', active);
    btn.classList.toggle('text-zinc-300', !active);
    btn.classList.toggle('hover:text-zinc-100', !active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const toggle = $('ytm-exclude-variants-toggle');
  if (toggle) {
    toggle.checked = ytmState.excludeVariants !== false;
  }
}

function setYtmArtistScope(scope) {
  const next = ['all', 'albums', 'singles'].includes(scope) ? scope : 'all';
  ytmState.artistScope = next;
  localStorage.setItem('century.ytm_artist_scope', next);
  syncYtmArtistFilterUI();
}

function setYtmExcludeVariants(enabled) {
  ytmState.excludeVariants = Boolean(enabled);
  localStorage.setItem('century.ytm_exclude_variants', ytmState.excludeVariants ? 'true' : 'false');
  syncYtmArtistFilterUI();
}

function parseYtmUrlList(raw) {
  const tokens = String(raw || '')
    .split(/[\r\n\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const tok of tokens) {
    if (!seen.has(tok)) {
      seen.add(tok);
      out.push(tok);
    }
  }
  return out;
}

function autoResizeYtmUrlInput() {
  const el = $('ytm-url-input');
  const countBadge = $('ytm-url-count-badge');
  const submitLabel = $('ytm-submit-label');
  const isAuto = ytmState.metadataMode !== 'manual';

  if (el) {
    el.style.height = 'auto';
    const nextHeight = Math.min(168, Math.max(36, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
  }

  const urls = parseYtmUrlList(el?.value || '');
  if (countBadge) {
    if (urls.length > 1) {
      countBadge.textContent = isAuto
        ? `${urls.length} URLS READY`
        : `${urls.length} URLS (FIRST ONLY IN OG MANUAL)`;
      countBadge.classList.remove('hidden');
    } else {
      countBadge.classList.add('hidden');
    }
  }

  if (submitLabel && !$('ytm-submit-btn')?.disabled) {
    if (isAuto) {
      submitLabel.textContent = urls.length > 1 ? `DOWNLOAD ${urls.length} URLS` : 'DOWNLOAD (AUTO)';
    } else {
      submitLabel.textContent = 'STAGE & DOWNLOAD';
    }
  }
}

function syncYtmMetadataModeUI() {
  const mode = ytmState.metadataMode === 'manual' ? 'manual' : 'auto';
  const autoBtn = $('ytm-meta-mode-auto');
  const manualBtn = $('ytm-meta-mode-manual');
  const hintEl = $('ytm-meta-mode-hint');
  const subEl = $('ytm-meta-mode-subtext');
  const urlLabel = $('ytm-url-label');
  const urlInput = $('ytm-url-input');

  const clsActive =
    'h-8 px-2.5 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors border-emerald-400 bg-emerald-400/15 text-emerald-300 font-semibold';
  const clsIdle =
    'h-8 px-2.5 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-zinc-100';

  if (autoBtn) {
    autoBtn.className = mode === 'auto' ? clsActive : clsIdle;
    autoBtn.setAttribute('aria-checked', String(mode === 'auto'));
  }
  if (manualBtn) {
    manualBtn.className = mode === 'manual' ? clsActive : clsIdle;
    manualBtn.setAttribute('aria-checked', String(mode === 'manual'));
  }
  if (hintEl) {
    hintEl.textContent =
      mode === 'auto'
        ? 'Auto YTM Direct · 1200×1200 Cover · Bulk URLs'
        : 'OG Manual Staging · iTunes / Deezer Search';
  }
  if (subEl) {
    subEl.textContent =
      mode === 'auto'
... [truncated for diff preview]