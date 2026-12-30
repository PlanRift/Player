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
    normalizeArtistMatchTitle,
    scoreDiscographyOverlap,
    readArtistMetaCacheV2,
    writeArtistMetaCacheV2,
    lookupMusicBrainzArtistIdBrowser,
    fetchMusicBrainzArtistRels,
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
      animatedCover: localStorage.getItem('century.settings.animatedCover') === 'true',
      effectsGlow: localStorage.getItem(STORAGE_KEYS.EFFECTS_GLOW) !== 'false',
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
      pillShape: 'rounded', // 'rounded' | 'capsule'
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
          pillShape: raw.pillShape === 'capsule' ? 'capsule' : 'rounded',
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

  function createDefaultGlassConfig() {
    return {
      surface: {
        enabled: false,
        opacity: 45,       // 0..85 (%) -> --glass-bg-alpha (0..0.85)
        blur: 16,          // 0..32 (px) -> --glass-blur
        saturation: 150,   // 100..200 (%) -> --glass-sat
        borderOpacity: 12, // 0..40 (%) -> --glass-border-alpha (0..0.40)
      },
      pill: {
        enabled: false,
        opacity: 52,       // 0..85 (%) -> --pill-glass-bg-alpha (0..0.85)
        blur: 20,          // 0..32 (px) -> --pill-glass-blur
        saturation: 160,   // 100..200 (%) -> --pill-glass-sat
        borderOpacity: 16, // 0..40 (%) -> --pill-glass-border-alpha (0..0.40)
      },
    };
  }

  function clampGlassNum(val, min, max, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  }

  function readSavedGlassConfig() {
    const def = createDefaultGlassConfig();
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.GLASS_CONFIG) || 'null');
      if (raw && typeof raw === 'object') {
        const s = raw.surface && typeof raw.surface === 'object' ? raw.surface : {};
        const p = raw.pill && typeof raw.pill === 'object' ? raw.pill : {};
        return {
          surface: {
            enabled: Boolean(s.enabled),
            opacity: clampGlassNum(s.opacity, 0, 85, def.surface.opacity),
            blur: clampGlassNum(s.blur, 0, 32, def.surface.blur),
            saturation: clampGlassNum(s.saturation, 100, 200, def.surface.saturation),
            borderOpacity: clampGlassNum(s.borderOpacity, 0, 40, def.surface.borderOpacity),
          },
          pill: {
            enabled: Boolean(p.enabled),
            opacity: clampGlassNum(p.opacity, 0, 85, def.pill.opacity),
            blur: clampGlassNum(p.blur, 0, 32, def.pill.blur),
            saturation: clampGlassNum(p.saturation, 100, 200, def.pill.saturation),
            borderOpacity: clampGlassNum(p.borderOpacity, 0, 40, def.pill.borderOpacity),
          },
        };
      }
    } catch {
      // Ignore malformed storage
    }
    return def;
  }

  let glassConfig = readSavedGlassConfig();

  function saveGlassConfig() {
    try {
      localStorage.setItem(STORAGE_KEYS.GLASS_CONFIG, JSON.stringify(glassConfig));
    } catch {
      // Ignore storage quota errors
    }
  }

  function applyGlassConfig() {
    const root = document.documentElement;
    if (!root) return;
    const def = createDefaultGlassConfig();
    const s = glassConfig.surface || def.surface;
    const p = glassConfig.pill || def.pill;

    s.opacity = clampGlassNum(s.opacity, 0, 85, def.surface.opacity);
    s.blur = clampGlassNum(s.blur, 0, 32, def.surface.blur);
    s.saturation = clampGlassNum(s.saturation, 100, 200, def.surface.saturation);
    s.borderOpacity = clampGlassNum(s.borderOpacity, 0, 40, def.surface.borderOpacity);

    p.opacity = clampGlassNum(p.opacity, 0, 85, def.pill.opacity);
    p.blur = clampGlassNum(p.blur, 0, 32, def.pill.blur);
    p.saturation = clampGlassNum(p.saturation, 100, 200, def.pill.saturation);
    p.borderOpacity = clampGlassNum(p.borderOpacity, 0, 40, def.pill.borderOpacity);

    root.style.setProperty('--glass-bg-alpha', (s.opacity / 100).toFixed(3));
    root.style.setProperty('--glass-blur', `${s.blur}px`);
    root.style.setProperty('--glass-sat', `${s.saturation}%`);
    root.style.setProperty('--glass-border-alpha', (s.borderOpacity / 100).toFixed(3));
    if (s.enabled) root.setAttribute('data-glass-surface', 'on');
    else root.removeAttribute('data-glass-surface');

    root.style.setProperty('--pill-glass-bg-alpha', (p.opacity / 100).toFixed(3));
    root.style.setProperty('--pill-glass-blur', `${p.blur}px`);
    root.style.setProperty('--pill-glass-sat', `${p.saturation}%`);
    root.style.setProperty('--pill-glass-border-alpha', (p.borderOpacity / 100).toFixed(3));
    if (p.enabled) root.setAttribute('data-glass-pill', 'on');
    else root.removeAttribute('data-glass-pill');
  }

  function renderGlassControls() {
    const s = glassConfig.surface;
    const p = glassConfig.pill;

    const setToggle = (id, checked) => {
      const el = $(id);
      if (el) el.checked = Boolean(checked);
    };
    const setRange = (id, valId, value, suffix) => {
      const el = $(id);
      const valEl = $(valId);
      if (el) el.value = String(value);
      if (valEl) valEl.textContent = `${value}${suffix}`;
    };

    setToggle('settings-glass-surface-toggle', s.enabled);
    setRange('settings-glass-opacity', 'settings-glass-opacity-val', s.opacity, '%');
    setRange('settings-glass-blur', 'settings-glass-blur-val', s.blur, 'px');
    setRange('settings-glass-sat', 'settings-glass-sat-val', s.saturation, '%');
    setRange('settings-glass-border-opacity', 'settings-glass-border-opacity-val', s.borderOpacity, '%');

    const surfaceControls = $('settings-glass-surface-controls');
    if (surfaceControls) {
      surfaceControls.classList.toggle('opacity-50', !s.enabled);
    }

    setToggle('settings-pill-glass-toggle', p.enabled);
    setRange('settings-pill-glass-opacity', 'settings-pill-glass-opacity-val', p.opacity, '%');
    setRange('settings-pill-glass-blur', 'settings-pill-glass-blur-val', p.blur, 'px');
    setRange('settings-pill-glass-sat', 'settings-pill-glass-sat-val', p.saturation, '%');
    setRange('settings-pill-glass-border-opacity', 'settings-pill-glass-border-opacity-val', p.borderOpacity, '%');

    const pillControls = $('settings-pill-glass-controls');
    if (pillControls) {
      pillControls.classList.toggle('opacity-50', !p.enabled);
    }
  }

  function applyPlayerBarConfig() {
    const root = document.documentElement;
    if (!root) return;
    const mode = playerBarConfig.mode === 'static' ? 'static' : 'floating';
    const pillShape = playerBarConfig.pillShape === 'capsule' ? 'capsule' : 'rounded';
    const staticSpan = playerBarConfig.staticSpan === 'full' ? 'full' : 'content';
    const width = Math.max(640, Math.min(1400, Math.round(Number(playerBarConfig.width) || 800)));
    const height = Math.max(64, Math.min(96, Math.round(Number(playerBarConfig.height) || 76)));
    playerBarConfig.mode = mode;
    playerBarConfig.pillShape = pillShape;
    playerBarConfig.staticSpan = staticSpan;
    playerBarConfig.width = width;
    playerBarConfig.height = height;
    root.setAttribute('data-player-bar-mode', mode);
    root.setAttribute('data-player-bar-shape', pillShape);
    root.setAttribute('data-player-bar-span', staticSpan);
    root.style.setProperty('--player-bar-width', `${width}px`);
    root.style.setProperty('--player-bar-height', `${height}px`);
    if (typeof schedulePillMarqueeRefresh === 'function') schedulePillMarqueeRefresh();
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
    show($('settings-player-bar-shape-row'), !isStatic);
    show($('settings-player-bar-width-row'), !isStatic);

    $('settings-player-bar-shape-group')?.querySelectorAll('[data-player-bar-shape]').forEach((btn) => {
      const active = btn.getAttribute('data-player-bar-shape') === playerBarConfig.pillShape;
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      btn.classList.toggle('is-active', active);
    });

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
  // Floating Pill Apple Music-Style Marquee Engine
  // ============================================================================
  const PILL_MARQUEE_IDS = ['player-title-btn', 'player-artist-btn', 'mobile-mini-title', 'mobile-mini-artist'];
  const PILL_MARQUEE_GAP_PX = 40;
  const PILL_MARQUEE_SPEED_PX_S = 36;
  const PILL_MARQUEE_PAUSE_SEC = 2.75;
  const PILL_MARQUEE_FADE_RAMP_SEC = 0.35;
  const PILL_MARQUEE_LEFT_FADE_PX = 14;
  const pillMarqueeState = new Map();
  let pillMarqueeRafId = 0;
  let pillMarqueeResizeObserver = null;
  let pillMarqueeStyleEl = null;
  let pillMarqueePendingResetIds = new Set();

  function ensurePillMarqueeStructure(el) {
    if (!el) return null;
    let track = el.querySelector(':scope > .pill-marquee-track');
    let item = track?.querySelector(':scope > .pill-marquee-item');
    let clone = track?.querySelector(':scope > .pill-marquee-clone');
    if (!track || !item || !clone) {
      const existingHtml = el.innerHTML;
      el.classList.add('pill-marquee-host');
      el.innerHTML = '';
      track = document.createElement('span');
      track.className = 'pill-marquee-track';
      item = document.createElement('span');
      item.className = 'pill-marquee-item';
      item.innerHTML = existingHtml;
      clone = document.createElement('span');
      clone.className = 'pill-marquee-clone';
      clone.setAttribute('aria-hidden', 'true');
      clone.innerHTML = existingHtml;
      track.append(item, clone);
      el.appendChild(track);
    }
    return { track, item, clone };
  }

  function updatePillMarqueeKeyframesStyle() {
    if (!pillMarqueeStyleEl) {
      pillMarqueeStyleEl = document.getElementById('pill-marquee-keyframes');
      if (!pillMarqueeStyleEl) {
        pillMarqueeStyleEl = document.createElement('style');
        pillMarqueeStyleEl.id = 'pill-marquee-keyframes';
        document.head.appendChild(pillMarqueeStyleEl);
      }
    }
    const rules = [];
    for (const [id, info] of pillMarqueeState.entries()) {
      if (!info || !info.overflow) continue;
      const moveName = `pill-marquee-move-${id}`;
      const fadeName = `pill-marquee-fade-${id}`;
      const pPct = info.pausePct.toFixed(3);
      const fadeInPct = Math.min(99, info.pausePct + info.rampPct).toFixed(3);
      const fadeOutPct = Math.max(info.pausePct + info.rampPct, 100 - info.rampPct).toFixed(3);
      rules.push(
        `@keyframes ${moveName} {` +
        ` 0%, ${pPct}% { transform: translate3d(0, 0, 0); }` +
        ` 100% { transform: translate3d(-${info.distancePx}px, 0, 0); }` +
        ` }`
      );
      rules.push(
        `@keyframes ${fadeName} {` +
        ` 0%, ${pPct}% { --marquee-left-fade: 0px; }` +
        ` ${fadeInPct}%, ${fadeOutPct}% { --marquee-left-fade: ${PILL_MARQUEE_LEFT_FADE_PX}px; }` +
        ` 100% { --marquee-left-fade: 0px; }` +
        ` }`
      );
    }
    const cssText = rules.join('\n');
    if (pillMarqueeStyleEl.textContent !== cssText) {
      pillMarqueeStyleEl.textContent = cssText;
    }
  }

  function measureSinglePillMarquee(el, forceReset = false) {
    if (!el) return;
    const parts = ensurePillMarqueeStructure(el);
    if (!parts) return;
    const containerWidth = el.clientWidth;
    if (containerWidth <= 0) return;

    const cs = window.getComputedStyle(el);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const availableWidth = Math.max(0, containerWidth - padX);
    const textWidth = Math.ceil(parts.item.getBoundingClientRect().width || parts.item.scrollWidth || 0);
    const isOverflow = textWidth > availableWidth + 1;

    if (!isOverflow) {
      const prev = pillMarqueeState.get(el.id);
      if (prev?.overflow || el.classList.contains('is-marquee-overflow')) {
        el.classList.remove('is-marquee-overflow');
        el.style.removeProperty('--marquee-move-anim');
        el.style.removeProperty('--marquee-fade-anim');
        el.style.removeProperty('--marquee-duration');
        el.style.removeProperty('--marquee-gap');
      }
      pillMarqueeState.set(el.id, { overflow: false });
      return;
    }

    const distancePx = textWidth + PILL_MARQUEE_GAP_PX;
    const scrollSec = distancePx / PILL_MARQUEE_SPEED_PX_S;
    const totalSec = PILL_MARQUEE_PAUSE_SEC + scrollSec;
    const pausePct = (PILL_MARQUEE_PAUSE_SEC / totalSec) * 100;
    const rampPct = Math.min(4, (PILL_MARQUEE_FADE_RAMP_SEC / totalSec) * 100);
    const prev = pillMarqueeState.get(el.id);
    const changed = forceReset || !prev || !prev.overflow || Math.abs(prev.distancePx - distancePx) >= 2;

    pillMarqueeState.set(el.id, {
      overflow: true,
      distancePx,
      totalSec,
      pausePct,
      rampPct,
    });

    if (changed) {
      el.classList.remove('is-marquee-overflow');
      el.style.setProperty('--marquee-gap', `${PILL_MARQUEE_GAP_PX}px`);
      el.style.setProperty('--marquee-duration', `${totalSec.toFixed(3)}s`);
      el.style.setProperty('--marquee-move-anim', `pill-marquee-move-${el.id}`);
      el.style.setProperty('--marquee-fade-anim', `pill-marquee-fade-${el.id}`);
      updatePillMarqueeKeyframesStyle();
      void el.offsetWidth;
      el.classList.add('is-marquee-overflow');
    }
  }

  function schedulePillMarqueeRefresh(resetIds = null) {
    if (Array.isArray(resetIds)) {
      resetIds.forEach((id) => { if (id) pillMarqueePendingResetIds.add(id); });
    }
    if (pillMarqueeRafId) return;
    pillMarqueeRafId = requestAnimationFrame(() => {
      pillMarqueeRafId = 0;
      const toReset = pillMarqueePendingResetIds;
      pillMarqueePendingResetIds = new Set();
      PILL_MARQUEE_IDS.forEach((id) => {
        const el = $(id);
        if (el) measureSinglePillMarquee(el, toReset.has(id));
      });
      updatePillMarqueeKeyframesStyle();
    });
  }

  function setPillMarqueeContent(el, value, { html = false, reset = true } = {}) {
    if (!el) return;
    const parts = ensurePillMarqueeStructure(el);
    if (!parts) return;
    if (html) {
      parts.item.innerHTML = value;
      parts.clone.innerHTML = value;
    } else {
      parts.item.textContent = value;
      parts.clone.textContent = value;
    }
    if (reset && el.id) {
      pillMarqueeState.delete(el.id);
    }
    schedulePillMarqueeRefresh(reset && el.id ? [el.id] : null);
  }

  function initPillMarquees() {
    PILL_MARQUEE_IDS.forEach((id) => {
      const el = $(id);
      if (el) ensurePillMarqueeStructure(el);
    });
    if (typeof ResizeObserver === 'function' && !pillMarqueeResizeObserver) {
      pillMarqueeResizeObserver = new ResizeObserver(() => {
        schedulePillMarqueeRefresh();
      });
      const observed = [
        $('player-bar-panel'),
        $('player-center-track-wrap'),
        ...PILL_MARQUEE_IDS.map((id) => $(id)),
      ];
      observed.forEach((el) => {
        if (el) pillMarqueeResizeObserver.observe(el);
      });
    }
    window.addEventListener('resize', () => schedulePillMarqueeRefresh(), { passive: true });
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => schedulePillMarqueeRefresh()).catch(() => {});
    }
    schedulePillMarqueeRefresh(PILL_MARQUEE_IDS);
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
    const cbgSummaryBadge = $('settings-cbg-summary-badge');
    if (cbgSummaryBadge) {
      cbgSummaryBadge.textContent = modeLabels[customBgConfig.main.mode] || 'DEFAULT';
    }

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
    if (typeof schedulePillMarqueeRefresh === 'function') schedulePillMarqueeRefresh();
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
    const fontSummary = $('settings-font-summary-badge');
    if (fontSummary) {
      const customSlots = [cfg.ui, cfg.display, cfg.lyrics].filter((id) => id && id !== 'default');
      fontSummary.textContent = customSlots.length ? getFontName(customSlots[0]) : 'System Default';
    }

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
    const pbgSummary = $('settings-pbg-summary-badge');
    if (pbgSummary) {
      const activeModes = [proceduralBgConfig.main.mode, proceduralBgConfig.fullscreen.mode].filter((m) => m && m !== 'none');
      pbgSummary.textContent = activeModes.length ? (PBG_MODE_LABELS[activeModes[0]] || activeModes[0]).toUpperCase() : 'OFF';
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
    root.setAttribute('data-palette', palKey);
    root.setAttribute('data-radius', radKey);
    root.setAttribute('data-border-strength', bs);
    root.removeAttribute('data-ambient-style');

    const toggleAttr = (attr, offVal, isOff) => {
      if (isOff) root.setAttribute(attr, offVal);
      else root.removeAttribute(attr);
    };
    toggleAttr('data-borders-off', 'true', state.appearance.bordersOff);
    toggleAttr('data-motion-paused', 'true', state.appearance.pauseAnimations);
    toggleAttr('data-ambient-mesh', 'off', !state.appearance.ambientMesh);
    toggleAttr('data-ambient-drift', 'off', !state.appearance.ambientDrift);
    toggleAttr('data-effects-glow', 'off', !state.appearance.effectsGlow);
    toggleAttr('data-cover-hover', 'off', !state.appearance.coverHover);
    toggleAttr('data-karaoke-sweep', 'off', !state.appearance.karaokeSweep);
    root.removeAttribute('data-effects-blur');
    root.removeAttribute('data-lyric-size');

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
    applyGlassConfig();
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

  function collectLocalArtistSignals(artist, detailAlbums = null) {
    const artistId = artist?.id ? String(artist.id) : '';
    const cachedInfo = artistId ? state.artistInfoCache.get(artistId) : null;
    const musicBrainzId = String(
      artist?.musicBrainzId || cachedInfo?.musicBrainzId || ''
    ).trim();

    const albumList = Array.isArray(detailAlbums)
      ? detailAlbums
      : Array.isArray(artist?.album)
        ? artist.album
        : artistId && state.currentArtist?.id === artistId && Array.isArray(state.currentArtistAlbums)
          ? state.currentArtistAlbums
          : [];

    const albumTitles = albumList
      .filter((a) => a?.name && !String(a.id || '').startsWith('singles-'))
      .map((a) => a.name);

    const trackTitles = [];
    if (artistId && Array.isArray(state.songs)) {
      for (const s of state.songs) {
        if (s?.artistId === artistId && s.title) {
          trackTitles.push(s.title);
          if (trackTitles.length >= 40) break;
        }
      }
    }
    if (artistId && state.currentArtist?.id === artistId && Array.isArray(state.artistPopularSongs)) {
      for (const s of state.artistPopularSongs) {
        if (s?.title) trackTitles.push(s.title);
      }
    }

    return { artistId, musicBrainzId, albumTitles, trackTitles };
  }

  function resolveArtistImage(artist) {
    const key = artist.id || artist.name;
    if (artistImageCache.has(key)) return artistImageCache.get(key);
    const promise = (async () => {
      let detail = null;
      let signals = collectLocalArtistSignals(artist);
      if (artist.id && (!signals.musicBrainzId || (signals.albumTitles.length === 0 && signals.trackTitles.length === 0))) {
        try {
          detail = await client.getArtist(artist.id);
          if (detail?.musicBrainzId && !artist.musicBrainzId) {
            artist.musicBrainzId = detail.musicBrainzId;
          }
          signals = collectLocalArtistSignals(artist, detail?.album || []);
        } catch {
          // Ignore detail lookup errors
        }
      }

      const cacheKey = signals.artistId ? `artist:${signals.artistId}` : `name:${String(artist.name || '').toLowerCase()}`;
      const cachedMeta = readArtistMetaCacheV2(cacheKey);
      if (cachedMeta?.avatarUrl) {
        const ok = await probeImage(cachedMeta.avatarUrl);
        if (ok) return ok;
      }

      const remote = artist.artistImageUrl;
      const hasValidRemote = Boolean(remote && !String(remote).includes(PLACEHOLDER_IMAGE_HASH));
      const hasLocalDiscog = signals.albumTitles.length > 0 || signals.trackTitles.length > 0;

      // 1. MBID-backed artist: trust Navidrome's server image (coverArt / artistImageUrl) first,
      //    then MBID-linked Deezer image.
      if (signals.musicBrainzId) {
        if (artist.coverArt) {
          const ok = await probeImage(client.getCoverArtUrl(artist.coverArt, 300));
          if (ok) return ok;
        }
        if (hasValidRemote) {
          const ok = await probeImage(remote);
          if (ok) return ok;
        }
        const deezerByMbid = await fetchDeezerArtistImageJsonp(artist.name, signals);
        if (deezerByMbid) {
          const ok = await probeImage(deezerByMbid);
          if (ok) {
            writeArtistMetaCacheV2(cacheKey, { avatarUrl: ok, mbid: signals.musicBrainzId });
            return ok;
          }
        }
      } else {
        // 2. No musicBrainzId on Navidrome artist: run track/album overlap disambiguator FIRST
        //    so unverified Navidrome Server images (e.g. wrong "Eve") never override the verified match.
        let resolvedMbid = cachedMeta?.mbid || '';
        if (!resolvedMbid && hasLocalDiscog) {
          resolvedMbid = (await lookupMusicBrainzArtistIdBrowser(
            artist.name,
            signals.albumTitles,
            signals.trackTitles
          )) || '';
          if (resolvedMbid) {
            writeArtistMetaCacheV2(cacheKey, { mbid: resolvedMbid });
          }
        }

        const deezer = await fetchDeezerArtistImageJsonp(artist.name, {
          ...signals,
          musicBrainzId: resolvedMbid || signals.musicBrainzId,
        });
        if (deezer) {
          const ok = await probeImage(deezer);
          if (ok) {
            writeArtistMetaCacheV2(cacheKey, { avatarUrl: ok, ...(resolvedMbid ? { mbid: resolvedMbid } : {}) });
            return ok;
          }
        }

        // Only fall back to Navidrome's unverified Server image if disambiguator found no confident match
        if (!hasLocalDiscog) {
          if (artist.coverArt) {
            const ok = await probeImage(client.getCoverArtUrl(artist.coverArt, 300));
            if (ok) return ok;
          }
          if (hasValidRemote) {
            const ok = await probeImage(remote);
            if (ok) return ok;
          }
        }
      }

      // 3. Local album cover fallback (always belongs to this artistId)
      if (artist.id) {
        try {
          if (!detail) detail = await client.getArtist(artist.id);
          const cover = (detail?.album || []).find((a) => a.coverArt)?.coverArt;
          if (cover) {
            const ok = await probeImage(client.getCoverArtUrl(cover, 300));
            if (ok) return ok;
          }
        } catch {
          // fall through
        }
      }

      // 4. Last-resort fallback to Navidrome's server coverArt/artistImageUrl if no album cover existed
      if (artist.coverArt) {
        const ok = await probeImage(client.getCoverArtUrl(artist.coverArt, 300));
        if (ok) return ok;
      }
      if (hasValidRemote) {
        const ok = await probeImage(remote);
        if (ok) return ok;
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

    if (route !== 'home') {
      window.PlenripHomeBuilder?.onRouteLeave?.();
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
            const sec = document.createElement('section');
            sec.className = 'artist-alpha-section radius-card border border-zinc-800/80 bg-zinc-900/35';
            const heading = document.createElement('h2');
            heading.className = 'artist-alpha-header sticky top-0 z-10 px-5 py-2.5 text-[13px] leading-5 font-semibold tracking-[0.02em] text-zinc-100';
            heading.textContent = ltr;
            const grid = document.createElement('div');
            grid.className = 'artist-alpha-grid p-4 sm:p-5 grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4';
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
    window.PlenripHomeBuilder?.refresh?.({ forceFetch: false });
    loadAllSongs()
      .then(() => {
        if (state.route === 'home') {
          void renderHomeHistorySections();
          window.PlenripHomeBuilder?.refresh?.({ forceFetch: false });
        }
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
        const song = item.song;
        note(song);
        const pct = Math.max(2, Math.min(100, (item.positionSeconds / Math.max(1, item.durationSeconds)) * 100));
        const card = document.createElement('div');
        card.className =
          'continue-card pressable group relative flex flex-col gap-2.5 w-[calc(221px*var(--scale))] shrink-0 md:w-auto md:min-w-0 p-3.5 rounded-2xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800/70 text-left select-none cursor-pointer transition-colors';

        const coverWrap = document.createElement('div');
        coverWrap.className =
          'relative aspect-square w-full rounded-xl bg-zinc-950/60 overflow-hidden flex items-center justify-center shrink-0';

        const img = document.createElement('img');
        img.alt = '';
        img.className = 'hidden w-full h-full object-cover rounded-xl';
        const fb = document.createElement('div');
        fb.setAttribute('data-cover-fallback', '');
        fb.className = 'absolute inset-0 flex flex-col items-center justify-center text-zinc-500 pointer-events-none';
        fb.innerHTML = '<i data-lucide="disc-3" class="w-8 h-8 opacity-60"></i>';
        coverWrap.appendChild(img);
        coverWrap.appendChild(fb);
        attachCoverImage(img, fb, song.coverArt || song.albumId, song.id, 300);

        const scrim = document.createElement('span');
        scrim.setAttribute('aria-hidden', 'true');
        scrim.className =
          'absolute inset-0 rounded-xl flex items-center justify-center bg-black/40 text-zinc-100 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none';
        coverWrap.appendChild(scrim);

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.setAttribute('aria-label', `Resume ${song.title || ''}`);
        playBtn.title = `Resume ${song.title || ''}`;
        playBtn.className =
          'pill-round absolute inset-0 m-auto h-11 w-11 flex items-center justify-center bg-black/60 text-zinc-100 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 cursor-pointer';
        playBtn.innerHTML = '<i data-lucide="play" class="w-6 h-6 fill-current"></i>';
        const playAction = () =>
          audioEngine.playQueue([song], 0, {
            shuffle: false,
            startTime: item.positionSeconds,
            contextName: 'Continue Listening',
            source: 'shelf',
          });
        playBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          triggerCoverFly(coverWrap, '#player-cover-btn');
          playAction();
        });
        coverWrap.appendChild(playBtn);

        const barTrack = document.createElement('div');
        barTrack.className = 'absolute bottom-0 left-0 right-0 h-[3px] bg-black/40 z-10';
        const bar = document.createElement('div');
        bar.className = 'h-full bg-primary';
        bar.style.width = `${pct}%`;
        barTrack.appendChild(bar);
        coverWrap.appendChild(barTrack);

        const textBox = document.createElement('div');
        textBox.className = 'min-w-0 w-full';
        const titleEl = document.createElement('div');
        titleEl.className = 'text-[13px] leading-5 font-medium text-zinc-100 truncate';
        titleEl.innerHTML = titleHtml(song.title || 'Untitled', song.artist);
        const subEl = document.createElement('div');
        subEl.className = 'text-xs text-zinc-400 truncate mt-0.5';
        subEl.textContent = song.artist || 'Unknown Artist';
        textBox.appendChild(titleEl);
        textBox.appendChild(subEl);

        card.appendChild(coverWrap);
        card.appendChild(textBox);
        card.addEventListener('click', playAction);
        return card;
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

  async function fetchWikipediaSummary(lang, pageTitle) {
    try {
      const res = await fetchWithTimeout(
        `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`,
        { timeout: 5000 }
      );
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.type === 'disambiguation') return null;
      const text = String(data?.extract || '').trim();
      return text ? { text, lang, title: String(data?.title || pageTitle) } : null;
    } catch {
      return null;
    }
  }

  async function fetchWikipediaBio(name, context = {}) {
    if (!name) return null;
    const mbid = String(context?.musicBrainzId || '').trim();
    const localTitles = [
      ...(Array.isArray(context?.albumTitles) ? context.albumTitles : []),
      ...(Array.isArray(context?.trackTitles) ? context.trackTitles : []),
    ];

    // 1. MBID-first: resolve linked Wikipedia/Wikidata page directly via MusicBrainz
    if (mbid) {
      const rels = await fetchMusicBrainzArtistRels(mbid);
      if (rels?.wikipedia?.title) {
        const exact = await fetchWikipediaSummary(rels.wikipedia.lang, rels.wikipedia.title);
        if (exact) return exact;
      }
      if (rels?.wikidataId) {
        try {
          const wdRes = await fetchWithTimeout(
            `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(rels.wikidataId)}&props=sitelinks&format=json&origin=*`,
            { timeout: 5000 }
          );
          if (wdRes.ok) {
            const wd = await wdRes.json();
            const sitelinks = wd?.entities?.[rels.wikidataId]?.sitelinks || {};
            if (sitelinks.enwiki?.title) {
              const exact = await fetchWikipediaSummary('en', sitelinks.enwiki.title);
              if (exact) return exact;
            }
            if (sitelinks.jawiki?.title) {
              const exact = await fetchWikipediaSummary('ja', sitelinks.jawiki.title);
              if (exact) return exact;
            }
          }
        } catch {
          // Fall through to disambiguated search
        }
      }
    }

    // 2. Disambiguated candidate search scored against local tracks/albums
    const hasJapaneseTracks = localTitles.some((t) => hasJapaneseScript(t));
    const normLocal = localTitles.map(normalizeArtistMatchTitle).filter((s) => s.length >= 3);
    let bestCandidate = null;

    for (const lang of ['en', 'ja']) {
      try {
        const searchQuery = lang === 'ja' ? `${name} 歌手 OR ミュージシャン OR バンド` : `${name} singer OR musician OR band`;
        const sRes = await fetchWithTimeout(
          `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(searchQuery)}&srlimit=5&format=json&origin=*`,
          { timeout: 5000 }
        );
        const searchHits = sRes.ok ? (await sRes.json())?.query?.search || [] : [];
        const titlesToCheck = searchHits.map((h) => h?.title).filter(Boolean);
        if (!titlesToCheck.includes(name)) titlesToCheck.push(name);

        for (const candTitle of titlesToCheck.slice(0, 5)) {
          const summary = await fetchWikipediaSummary(lang, candTitle);
          if (!summary) continue;

          const lowerExtract = summary.text.toLowerCase();
          let score = 0;
          if (normalizeArtistMatchTitle(summary.title).startsWith(normalizeArtistMatchTitle(name))) score += 10;
          if (/\b(singer|musician|singer-songwriter|band|rapper|vocalist|composer|producer|utaite)\b|歌手|シンガー|ミュージシャン|バンド/i.test(summary.text)) {
            score += 10;
          }
          if (hasJapaneseTracks && /\b(japanese|japan|tokyo|vocaloid|utaite|anime)\b|日本/i.test(summary.text)) {
            score += 20;
          }
          for (const lt of normLocal) {
            if (lowerExtract.includes(lt)) score += 25;
          }

          if (!bestCandidate || score > bestCandidate.score) {
            bestCandidate = { summary, score };
          }
          if (score >= 45) return summary;
        }
      } catch {
        // Ignore
      }
    }

    return bestCandidate && bestCandidate.score >= 15 ? bestCandidate.summary : null;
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

      // Load Popular Top-10 Tracks (Subsonic getTopSongs filtered to this artistId + local play stats + discography)
      (async () => {
        const [rawTopSongs, discSongs] = await Promise.all([
          client.getTopSongs(artist.name, 10).catch(() => []),
          collectArtistSongs().catch(() => []),
        ]);
        const discIdSet = new Set((discSongs || []).map((s) => s?.id).filter(Boolean));
        let topSongs = Array.isArray(rawTopSongs)
          ? rawTopSongs.filter((s) => s?.id && (s.artistId === artistId || discIdSet.has(s.id)))
          : [];
        if (topSongs.length < 5) {
          const playMap = getPlayStats().bySong;
          const seen = new Set(topSongs.map((s) => s.id));
          const ranked = [...discSongs]
            .filter((s) => s?.id && !seen.has(s.id))
            .sort((a, b) => {
              const pa = (playMap.get(a.id)?.count || 0) + (a.playCount || 0) + (state.starredSongIds.has(a.id) ? 2 : 0);
              const pb = (playMap.get(b.id)?.count || 0) + (b.playCount || 0) + (state.starredSongIds.has(b.id) ? 2 : 0);
              return pb - pa;
            });
          topSongs = [...topSongs, ...ranked].slice(0, 10);
        }
        if (state.currentArtist?.id !== artistId) return;
        state.artistPopularSongs = topSongs.slice(0, 10);
        renderArtistPopularList();
      })();

      // Biography + similar artists matched to local library (MBID-first, discography-disambiguated)
      client.getArtistInfo2(artistId).then(async (info) => {
        if (state.currentArtist?.id !== artistId) return;
        state.artistInfoCache.set(artistId, info);
        if (info?.musicBrainzId && !artist.musicBrainzId) {
          artist.musicBrainzId = info.musicBrainzId;
        }
        const serverBio = String(info.biography || '').replace(/<a [^>]*>.*?<\/a>/gi, '').replace(/<[^>]+>/g, '').trim();
        const serverMbid = String(info?.musicBrainzId || artist.musicBrainzId || '').trim();
        const cacheKey = `artist:${artistId}`;
        const cachedMeta = readArtistMetaCacheV2(cacheKey);
        let bio = '';
        let bioSource = '';

        if (serverMbid) {
          // 1. Navidrome artist has a musicBrainzId: trust Server bio first, else resolve via MBID
          if (serverBio) {
            bio = serverBio;
            bioSource = 'Server';
          } else {
            const wiki = await fetchWikipediaBio(artist.name, { musicBrainzId: serverMbid });
            if (wiki) {
              bio = wiki.text;
              bioSource = `Wikipedia (${wiki.lang.toUpperCase()})`;
            }
          }
        } else {
          // 2. Navidrome artist has NO musicBrainzId: run track/album overlap disambiguator FIRST
          //    instead of blindly showing Navidrome's unverified Server biography.
          if (cachedMeta?.bio) {
            bio = cachedMeta.bio;
            bioSource = cachedMeta.bioSource || 'Wikipedia';
          } else {
            const discSongs = await collectArtistSongs().catch(() => []);
            const signals = collectLocalArtistSignals(artist, albums);
            const allTracks = [...signals.trackTitles, ...discSongs.map((s) => s?.title).filter(Boolean)];
            let resolvedMbid = cachedMeta?.mbid || '';
            if (!resolvedMbid && (signals.albumTitles.length > 0 || allTracks.length > 0)) {
              resolvedMbid = (await lookupMusicBrainzArtistIdBrowser(
                artist.name,
                signals.albumTitles,
                allTracks
              )) || '';
            }
            const wiki = await fetchWikipediaBio(artist.name, {
              musicBrainzId: resolvedMbid,
              albumTitles: signals.albumTitles,
              trackTitles: allTracks,
            });
            if (wiki) {
              bio = wiki.text;
              bioSource = `Wikipedia (${wiki.lang.toUpperCase()})`;
              writeArtistMetaCacheV2(cacheKey, {
                bio,
                bioSource,
                ...(resolvedMbid ? { mbid: resolvedMbid } : {}),
              });
            }
          }

          // 3. Only fall back to Navidrome's unverified Server bio if disambiguator found no confident match
          if (!bio && serverBio) {
            bio = serverBio;
            bioSource = 'Server';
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
      engine: downloadParams.engine === 'yt-dlp' ? 'yt-dlp' : 'visionos',
      streamAuthMode: downloadParams.streamAuthMode === 'signed' ? 'signed' : 'anonymous',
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
          artists: Array.isArray(t.artists) ? t.artists : [],
          album: String(t.album || staged?.album || '').trim(),
          year: String(t.year || staged?.year || '').trim(),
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
        artists: Array.isArray(t.artists) ? t.artists : [],
        album: albumVal || t.album || '',
        year: yearVal || t.year || '',
        duration: Number(t.duration) || 0,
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
    formData.append('engine', sj.engine === 'yt-dlp' ? 'yt-dlp' : 'visionos');
    formData.append('streamAuthMode', sj.streamAuthMode === 'signed' ? 'signed' : 'anonymous');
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
    engine: localStorage.getItem('century.ytm_engine') === 'yt-dlp' ? 'yt-dlp' : 'visionos',
    streamAuthMode:
      localStorage.getItem('century.ytm_stream_auth_mode') === 'signed' ? 'signed' : 'anonymous',
    visionosSignedAvailable: false,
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
    const visionos = ytmState.engine !== 'yt-dlp';
    if (hintEl) {
      hintEl.textContent =
        fmt === 'm4a'
          ? visionos
            ? 'itag 141/140 · AAC'
            : '-f 141 · 256kbps AAC'
          : visionos
            ? 'itag 251 · High-Quality Opus'
            : '-f 251 · High-Quality Opus';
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

function syncYtmEngineUI() {
  const engine = ytmState.engine === 'yt-dlp' ? 'yt-dlp' : 'visionos';
  const authMode = ytmState.streamAuthMode === 'signed' ? 'signed' : 'anonymous';
  const clsActive =
    'h-8 px-2.5 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors border-emerald-400 bg-emerald-400/15 text-emerald-300 font-semibold';
  const clsIdle =
    'h-8 px-2.5 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-zinc-100';
  const clsDimmed =
    'h-8 px-2.5 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors border-zinc-800 bg-zinc-900/60 text-zinc-500';

  document.querySelectorAll('[data-ytm-engine]').forEach((btn) => {
    const active = btn.getAttribute('data-ytm-engine') === engine;
    btn.className = active ? clsActive : clsIdle;
    btn.setAttribute('aria-checked', String(active));
  });
  document.querySelectorAll('[data-ytm-stream-auth]').forEach((btn) => {
    const active = btn.getAttribute('data-ytm-stream-auth') === authMode;
    // Stream resolves identity only governs the VisionOS head;
    // the yt-dlp head keeps its existing cookies.txt behaviour.
    btn.className = engine !== 'visionos' ? clsDimmed : active ? clsActive : clsIdle;
    btn.setAttribute('aria-checked', String(active));
  });

  const hintEl = $('ytm-engine-hint');
  if (hintEl) {
    hintEl.textContent =
      engine === 'visionos'
        ? `VisionOS · ${authMode === 'signed' ? 'Signed in' : 'Anonymous'} · yt-dlp fallback`
        : 'yt-dlp · cookies.txt as before';
  }
  const subEl = $('ytm-engine-subtext');
  if (subEl) {
    subEl.textContent =
      engine !== 'visionos'
        ? 'Original yt-dlp head, exactly as before. Switch to VisionOS for direct stream resolves with an Anonymous / Signed in choice.'
        : authMode === 'signed'
          ? ytmState.visionosSignedAvailable
            ? 'Signed in: VisionOS resolves ride your cookies.txt session and can unlock Premium formats (141 AAC / 774 Opus), at your account\u2019s standing. A rejected signed leg falls back to anonymous, then yt-dlp.'
            : 'Signed in needs an active cookies.txt above. Until then VisionOS resolves anonymously and says so in the job log.'
          : 'Anonymous: VisionOS resolves never send your cookies, so downloads never touch your account. Anything VisionOS cannot fetch falls back to yt-dlp without cookies.';
  }
  syncYtmFormatUI();
}

function setYtmEngine(engine) {
  ytmState.engine = engine === 'yt-dlp' ? 'yt-dlp' : 'visionos';
  localStorage.setItem('century.ytm_engine', ytmState.engine);
  syncYtmEngineUI();
  syncYtmMetadataModeUI();
}

function setYtmStreamAuthMode(mode) {
  ytmState.streamAuthMode = mode === 'signed' ? 'signed' : 'anonymous';
  localStorage.setItem('century.ytm_stream_auth_mode', ytmState.streamAuthMode);
  syncYtmEngineUI();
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
        ? ytmState.engine === 'yt-dlp'
          ? 'Extracts yt-dlp YTM tags + 1200×1200 square cover directly (pure Node + ffmpeg). Supports tracks, OLAK5uy_ albums & bulk URLs.'
          : 'VisionOS stream resolve + YTM tags + 1200×1200 square cover directly (pure Node + ffmpeg), yt-dlp fallback per track. Supports tracks, OLAK5uy_ albums & bulk URLs.'
        : 'Opens the Metadata & Cover Art staging modal with iTunes / Deezer search before downloading (single URL per stage).';
  }
  if (urlLabel) {
    urlLabel.textContent =
      mode === 'auto'
        ? 'YOUTUBE MUSIC TRACK / ALBUM / BULK URLS (ONE PER LINE OR SPACE-SEPARATED)'
        : 'YOUTUBE MUSIC TRACK / ALBUM / PLAYLIST URL';
  }
  if (urlInput) {
    urlInput.placeholder =
      mode === 'auto'
        ? 'https://music.youtube.com/watch?v=...\nhttps://music.youtube.com/playlist?list=OLAK5uy_...'
        : 'https://music.youtube.com/playlist?list=...';
  }
  autoResizeYtmUrlInput();
}

function setYtmMetadataMode(mode) {
  ytmState.metadataMode = mode === 'manual' ? 'manual' : 'auto';
  localStorage.setItem('century.ytm_metadata_mode', ytmState.metadataMode);
  syncYtmMetadataModeUI();
}

function formatYtmRelativeTime(ms) {
  if (!ms) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ms).toLocaleDateString();
}

function updateYtmSseBadge() {
  const badge = $('ytm-sse-status-badge');
  if (!badge) return;
  if (ytmState.sseConnected) {
    badge.textContent = 'SSE: LIVE';
    badge.className =
      'px-1.5 py-0.2 text-[9.5px] font-mono border border-emerald-500/40 bg-emerald-950/30 text-emerald-300';
  } else {
    badge.textContent = 'SSE: STANDBY';
    badge.className =
      'px-1.5 py-0.2 text-[9.5px] font-mono border border-zinc-700 bg-zinc-900 text-zinc-400';
  }
}

function renderYtmLiveLogs() {
  const outEl = $('ytm-live-log-output');
  if (!outEl) return;

  if (!ytmState.liveLogs || ytmState.liveLogs.length === 0) {
    outEl.innerHTML = `<div class="text-zinc-500">Waiting for download stream logs...</div>`;
    return;
  }

  outEl.innerHTML = ytmState.liveLogs
    .map((item) => {
      const timeStr = item.ts ? new Date(item.ts).toLocaleTimeString() : '';
      const cls =
        item.level === 'error'
          ? 'text-[#f0605a]'
          : item.level === 'warn'
            ? 'text-amber-300'
            : item.text?.startsWith('[AudioTagger]') || item.text?.startsWith('[Saved]') || item.text?.startsWith('[Completed]')
              ? 'text-emerald-300'
              : 'text-zinc-300';
      return `<div class="${cls} break-all"><span class="text-zinc-500">[${escapeHtml(timeStr)}]</span> ${escapeHtml(item.text || '')}</div>`;
    })
    .join('');
  outEl.scrollTop = outEl.scrollHeight;
}

function appendYtmLiveLog(entry) {
  if (!entry || !entry.text) return;
  const last = ytmState.liveLogs[ytmState.liveLogs.length - 1];
  // Update in-place if consecutive [download] % progress line
  if (
    last &&
    last.text?.startsWith('[download]') &&
    entry.text?.startsWith('[download]') &&
    entry.text.includes('%')
  ) {
    ytmState.liveLogs[ytmState.liveLogs.length - 1] = entry;
  } else {
    ytmState.liveLogs.push(entry);
    if (ytmState.liveLogs.length > 150) {
      ytmState.liveLogs.splice(0, ytmState.liveLogs.length - 150);
    }
  }
  renderYtmLiveLogs();
}

function syncNavidromeAfterYtmJob(job) {
  if (!job || !job.id) return;
  if (ytmState.completedSyncedJobIds.has(job.id)) return;
  ytmState.completedSyncedJobIds.add(job.id);

  client.request('startScan').catch(() => { });
  if (typeof client.bustCoverCache === 'function') {
    client.bustCoverCache();
  }
  artistAlbumCoverCache.clear();
  state.artists = null;
  state.songs = null;
  state.songsPromise = null;
  state.albumsByType = {};

  if (state.route === 'files') {
    loadFilesView();
  }
  showToast(
    `YTM download finished: ${job.completedTracks} track(s) saved to /${job.destRelPath} · Navidrome rescan triggered`
  );
}

function closeYtmSse() {
  if (ytmState.eventSource) {
    try {
      ytmState.eventSource.close();
    } catch (_) { }
    ytmState.eventSource = null;
  }
  ytmState.sseConnected = false;
  updateYtmSseBadge();
}

function ensureYtmSseConnected() {
  const apiKey = getFileBridgeApiKey();
  if (!filesState.isOnline || !apiKey || typeof EventSource === 'undefined') return;
  if (ytmState.eventSource && ytmState.eventSource.readyState !== EventSource.CLOSED) {
    return;
  }

  closeYtmSse();
  const sseUrl = `${getFileBridgeBase()}/api/ytm/events?apiKey=${encodeURIComponent(apiKey)}`;
  try {
    const es = new EventSource(sseUrl);
    ytmState.eventSource = es;

    es.onopen = () => {
      ytmState.sseConnected = true;
      updateYtmSseBadge();
    };

    es.onerror = () => {
      ytmState.sseConnected = false;
      updateYtmSseBadge();
    };

    es.addEventListener('init', (ev) => {
      try {
        const data = JSON.parse(ev.data || '{}');
        if (Array.isArray(data.jobs)) {
          ytmState.jobs = data.jobs;
          if (ytmState.liveLogs.length === 0 && data.jobs[0]?.logs?.length) {
            ytmState.liveLogs = [...data.jobs[0].logs];
            renderYtmLiveLogs();
          }
          renderYtmJobs();
        }
      } catch (_) { }
    });

    es.addEventListener('job', (ev) => {
      try {
        const data = JSON.parse(ev.data || '{}');
        const updatedJob = data.job;
        if (!updatedJob || !updatedJob.id) return;
        const idx = ytmState.jobs.findIndex((j) => j.id === updatedJob.id);
        if (idx >= 0) {
          ytmState.jobs[idx] = updatedJob;
        } else {
          ytmState.jobs.unshift(updatedJob);
        }
        renderYtmJobs();
      } catch (_) { }
    });

    es.addEventListener('abort_all', (ev) => {
      try {
        const data = JSON.parse(ev.data || '{}');
        if (Array.isArray(data.jobs)) {
          ytmState.jobs = data.jobs;
        } else {
          ytmState.jobs = ytmState.jobs.filter(
            (j) =>
              j.status !== 'queued' &&
              j.status !== 'inspecting' &&
              j.status !== 'downloading' &&
              j.status !== 'paused_low_bitrate'
          );
        }
        renderYtmJobs();
      } catch (_) { }
    });

    es.addEventListener('log', (ev) => {
      try {
        const data = JSON.parse(ev.data || '{}');
        if (data.log) {
          appendYtmLiveLog(data.log);
        }
        if (data.jobId && typeof data.currentTrackPercent === 'number') {
          const targetJob = ytmState.jobs.find((j) => j.id === data.jobId);
          if (targetJob) {
            targetJob.currentTrackPercent = data.currentTrackPercent;
            if (data.currentProgressLine) {
              targetJob.currentProgressLine = data.currentProgressLine;
            }
            renderYtmJobs();
          }
        }
      } catch (_) { }
    });

    es.addEventListener('completed', (ev) => {
      try {
        const data = JSON.parse(ev.data || '{}');
        if (data.job) {
          const idx = ytmState.jobs.findIndex((j) => j.id === data.job.id);
          if (idx >= 0) ytmState.jobs[idx] = data.job;
          else ytmState.jobs.unshift(data.job);
          renderYtmJobs();
          syncNavidromeAfterYtmJob(data.job);
        }
      } catch (_) { }
    });
  } catch (_) { }
}

function updateYtmAuthVisibility(online) {
  const section = $('ytm-downloader-section');
  if (!section) return;
  if (online && getFileBridgeApiKey()) {
    section.classList.remove('hidden');
    initYtmDownloaderEvents();
    syncYtmPanelCollapsedUI();
    ensureYtmSseConnected();
    refreshYtmStatus();
  } else {
    section.classList.add('hidden');
    closeYtmSse();
    if (ytmState.pollTimer) {
      clearTimeout(ytmState.pollTimer);
      ytmState.pollTimer = null;
    }
  }
}

function syncYtmPanelCollapsedUI() {
  const body = $('ytm-panel-body');
  const toggleBtn = $('ytm-panel-toggle-btn');
  const chevron = $('ytm-panel-chevron');
  const hint = $('ytm-toggle-hint');
  if (body) body.classList.toggle('hidden', !ytmState.expanded);
  if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(ytmState.expanded));
  if (chevron) chevron.style.transform = ytmState.expanded ? 'rotate(180deg)' : 'rotate(0deg)';
  if (hint) hint.textContent = ytmState.expanded ? 'COLLAPSE' : 'EXPAND';
}

function setYtmPanelExpanded(expanded) {
  ytmState.expanded = Boolean(expanded);
  localStorage.setItem('century.ytm_panel_expanded', String(ytmState.expanded));
  syncYtmPanelCollapsedUI();
}

function setYtmCookiesDrawerOpen(open) {
  ytmState.cookiesDrawerOpen = Boolean(open);
  const drawer = $('ytm-cookies-drawer');
  if (drawer) {
    drawer.classList.toggle('hidden', !ytmState.cookiesDrawerOpen);
    if (ytmState.cookiesDrawerOpen) {
      setTimeout(() => $('ytm-cookies-textarea')?.focus(), 50);
    }
  }
}

function renderYtmCookieStatus(cookies) {
  ytmState.cookies = cookies || null;
  const badge = $('ytm-cookies-status-badge');
  const metaText = $('ytm-cookies-meta-text');
  const warnText = $('ytm-cookies-warning-text');

  if (badge) {
    if (cookies?.active) {
      const updated = cookies.lastUpdated ? ` · ${formatYtmRelativeTime(cookies.lastUpdated)}` : '';
      badge.textContent = `Cookies: Active${updated}`;
      badge.className = 'px-2 py-0.5 text-[10px] font-mono border border-emerald-500/40 bg-emerald-950/30 text-emerald-300';
    } else if (cookies?.exists) {
      badge.textContent = 'Cookies: Check / Expired';
      badge.className = 'px-2 py-0.5 text-[10px] font-mono border border-amber-500/40 bg-amber-950/30 text-amber-300';
    } else {
      badge.textContent = 'Cookies: Missing (128kbps)';
      badge.className = 'px-2 py-0.5 text-[10px] font-mono border border-zinc-700 bg-zinc-900 text-zinc-400';
    }
  }

  if (metaText) {
    if (cookies?.exists) {
      const lastStr = cookies.lastUpdated ? new Date(cookies.lastUpdated).toLocaleString() : 'Unknown';
      metaText.textContent = `Last Updated: ${lastStr} (${cookies.youtubeCookieCount || 0} YT cookies)`;
    } else {
      metaText.textContent = 'Not set — server will use free-tier quality unless cookies.txt is uploaded.';
    }
  }

  if (warnText) {
    if (cookies?.warning) {
      warnText.textContent = cookies.warning;
      warnText.classList.remove('hidden');
    } else {
      warnText.textContent = '';
      warnText.classList.add('hidden');
    }
  }
}

function renderYtmSafeguardBanner() {
  const banner = $('ytm-safeguard-banner');
  const titleEl = $('ytm-safeguard-title');
  const details = $('ytm-safeguard-details');
  const cancelBtn = $('ytm-safeguard-cancel-btn');
  const continueBtn = $('ytm-safeguard-continue-btn');
  if (!banner || !details) return;

  const pausedJob = (ytmState.jobs || []).find(
    (j) => j.status === 'paused_low_bitrate' && j.lowBitrateAlert
  );

  if (!pausedJob) {
    banner.classList.add('hidden');
    return;
  }

  // Ensure downloader panel is expanded so user immediately sees the safeguard prompt
  if (!ytmState.expanded) {
    setYtmPanelExpanded(true);
  }

  const alert = pausedJob.lowBitrateAlert;
  const isM4a = pausedJob.format === 'm4a';
  const thresh = alert.thresholdKbps || pausedJob.bitrateThresholdKbps || (isM4a ? 135 : 70);
  if (titleEl) {
    titleEl.textContent = `Low-Bitrate Safeguard Triggered (≤ ${thresh} kbps .${pausedJob.format}) — Queue Paused`;
  }

  const cookieHint = alert.cookiesWereUsed
    ? `Your server cookies.txt appears expired or lacked YouTube Music Premium auth, causing a low-bitrate fallback (≤ ${thresh} kbps for .${pausedJob.format}).`
    : pausedJob.engine !== 'yt-dlp' && pausedJob.streamAuthMode !== 'signed'
      ? `This job resolved anonymously, so YouTube served a low-bitrate stream (≤ ${thresh} kbps for .${pausedJob.format}). Switch Stream Resolves to Signed in (with cookies.txt) for Premium formats, or continue anyway.`
      : `No active cookies.txt was present, so YouTube served a low-bitrate stream (≤ ${thresh} kbps for .${pausedJob.format}).`;

  details.innerHTML = `
      First track <strong class="text-zinc-100">${escapeHtml(alert.trackTitle)}</strong> streamed at
      <span class="px-1.5 py-0.5 font-mono bg-amber-950 border border-amber-500/40 text-amber-300 font-semibold">${escapeHtml(String(alert.bitrateKbps))} kbps</span>
      (≤ ${escapeHtml(String(thresh))} kbps threshold for .${escapeHtml(pausedJob.format)}). ${escapeHtml(cookieHint)}
      Remaining tracks are paused before committing <code class="text-zinc-300">${escapeHtml(alert.plannedFileName)}</code>.
    `;

  banner.classList.remove('hidden');

  if (!ytmState.pausedAlertedJobIds.has(pausedJob.id)) {
    ytmState.pausedAlertedJobIds.add(pausedJob.id);
    showToast(`Bitrate Safeguard: Paused "${alert.trackTitle}" (${alert.bitrateKbps} kbps)`, 'error');
  }

  if (cancelBtn) {
    cancelBtn.onclick = () => cancelYtmJob(pausedJob.id, true, true);
  }
  if (continueBtn) {
    continueBtn.onclick = () => resumeYtmJob(pausedJob.id);
  }
}

function renderYtmJobs() {
  const container = $('ytm-jobs-container');
  const listEl = $('ytm-jobs-list');
  const summaryEl = $('ytm-jobs-summary');
  const queueBadge = $('ytm-queue-badge');
  const jobs = Array.isArray(ytmState.jobs) ? ytmState.jobs : [];

  const activeJobs = jobs.filter((j) =>
    j.status === 'queued' || j.status === 'inspecting' || j.status === 'downloading'
  );
  const pausedJob = jobs.find((j) => j.status === 'paused_low_bitrate');
  const abortableCount = activeJobs.length + (pausedJob ? 1 : 0);

  const abortAllBtn = $('ytm-abort-all-btn');
  if (abortAllBtn) {
    abortAllBtn.classList.toggle('hidden', abortableCount === 0);
  }

  if (queueBadge) {
    if (pausedJob) {
      queueBadge.textContent = 'PAUSED: BITRATE SAFEGUARD';
      queueBadge.className = 'px-2 py-0.5 text-[10px] font-mono font-semibold border border-amber-500/50 bg-amber-950/40 text-amber-300';
      queueBadge.classList.remove('hidden');
    } else if (activeJobs.length > 0) {
      queueBadge.textContent = `${activeJobs.length} ACTIVE`;
      queueBadge.className = 'px-2 py-0.5 text-[10px] font-mono font-semibold border border-emerald-500/40 bg-emerald-950/30 text-emerald-300';
      queueBadge.classList.remove('hidden');
    } else {
      queueBadge.classList.add('hidden');
    }
  }

  renderYtmSafeguardBanner();

  if (!container || !listEl) return;
  if (jobs.length === 0) {
    container.classList.add('hidden');
    return;
  }

  container.classList.remove('hidden');
  if (summaryEl) {
    summaryEl.textContent = `${jobs.length} job(s)`;
  }

  listEl.innerHTML = '';
  for (const job of jobs) {
    const card = document.createElement('div');
    card.className = 'p-3 bg-zinc-950 border border-zinc-800 space-y-2';

    const trackFraction =
      job.status === 'downloading' && typeof job.currentTrackPercent === 'number'
        ? Math.min(0.99, Math.max(0, job.currentTrackPercent / 100))
        : 0;
    const pct =
      job.totalTracks > 0
        ? Math.min(100, Math.round(((job.completedTracks + trackFraction) / job.totalTracks) * 100))
        : job.status === 'completed'
          ? 100
          : 0;

    let statusLabel = String(job.status || '').toUpperCase();
    let statusCls = 'border-zinc-700 text-zinc-400 bg-zinc-900';
    if (job.status === 'downloading' || job.status === 'inspecting' || job.status === 'queued') {
      statusCls = 'border-emerald-500/40 text-emerald-300 bg-emerald-950/30';
      if (job.status === 'inspecting') statusLabel = 'INSPECTING BITRATE...';
      else if (job.status === 'downloading') {
        const trkPctStr =
          typeof job.currentTrackPercent === 'number' && job.currentTrackPercent > 0
            ? ` (${Math.round(job.currentTrackPercent)}%)`
            : '';
        statusLabel = `DOWNLOADING ${job.currentTrackIndex || 0}/${job.totalTracks || '?'}${trkPctStr}`;
      }
    } else if (job.status === 'paused_low_bitrate') {
      statusCls = 'border-amber-500/50 text-amber-300 bg-amber-950/40';
      statusLabel = 'PAUSED (BITRATE SAFEGUARD)';
    } else if (job.status === 'completed') {
      statusCls = 'border-emerald-500/40 text-emerald-400 bg-emerald-950/20';
    } else if (job.status === 'failed' || job.status === 'cancelled') {
      statusCls = 'border-[#f0605a]/40 text-[#f0605a] bg-[#f0605a]/10';
    }

    const brThresh = job.bitrateThresholdKbps || (job.format === 'm4a' ? 135 : 70);
    const brBadge =
      job.detectedBitrateKbps > 0
        ? `<span class="px-1.5 py-0.5 text-[10px] font-mono border ${job.detectedBitrateKbps <= brThresh
          ? 'border-amber-500/40 bg-amber-950/30 text-amber-300'
          : 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300'
        }">${escapeHtml(String(job.detectedBitrateKbps))} kbps</span>`
        : '';

    const engineBadge =
      job.engine === 'yt-dlp'
        ? '<span class="px-1.5 py-0.5 text-[10px] font-mono border border-zinc-700 bg-zinc-900 text-zinc-300">YT-DLP</span>'
        : `<span class="px-1.5 py-0.5 text-[10px] font-mono border border-emerald-500/30 bg-emerald-950/20 text-emerald-300">VISIONOS · ${job.streamAuthMode === 'signed' ? 'SIGNED IN' : 'ANON'}</span>`;

    const stagedBadge =
      job.metadataMode === 'auto'
        ? '<span class="px-1.5 py-0.5 text-[10px] font-mono border border-emerald-500/30 bg-emerald-950/20 text-emerald-300">AUTO YTM · 1200×1200</span>'
        : job.stagedMetadata && (job.stagedMetadata.artist || job.stagedMetadata.album || job.stagedMetadata.hasCover)
          ? `<span class="px-1.5 py-0.5 text-[10px] font-mono border border-emerald-500/30 bg-emerald-950/20 text-emerald-300">STAGED TAGS${job.stagedMetadata.hasCover ? ' + COVER' : ''}</span>`
          : '';

    const titleText =
      job.stagedMetadata?.album ||
      job.collectionTitle ||
      job.currentTrackTitle ||
      job.url;
    const canCancel =
      job.status === 'queued' ||
      job.status === 'inspecting' ||
      job.status === 'downloading' ||
      job.status === 'paused_low_bitrate';

    card.innerHTML = `
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="min-w-0 flex-1 space-y-0.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-1.5 py-0.5 text-[10px] font-mono border ${statusCls}">${escapeHtml(statusLabel)}</span>
              ${brBadge}
              ${engineBadge}
              ${stagedBadge}
              <span class="px-1.5 py-0.5 text-[10px] font-mono border border-zinc-800 bg-zinc-900 text-zinc-400">.${escapeHtml(job.format)}</span>
              <span class="text-[11px] font-mono text-zinc-400 truncate">→ /${escapeHtml(job.destRelPath || 'Music')}</span>
            </div>
            <p class="text-xs font-medium text-zinc-100 truncate">${escapeHtml(titleText)}</p>
            ${job.currentTrackTitle && (job.status === 'downloading' || job.status === 'inspecting')
        ? `<p class="text-[11px] font-mono text-zinc-400 truncate">Track ${job.currentTrackIndex}: ${escapeHtml(job.currentTrackTitle)}</p>`
        : ''
      }
            ${job.error ? `<p class="text-[11px] font-mono text-[#f0605a]">${escapeHtml(job.error)}</p>` : ''}
          </div>
          ${canCancel
        ? `<button type="button" data-ytm-cancel-id="${escapeHtml(job.id)}" class="h-7 px-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10.5px] font-mono text-[#f0605a] shrink-0">ABORT</button>`
        : ''
      }
        </div>
        ${job.totalTracks > 0
        ? `<div class="h-1 bg-zinc-800 overflow-hidden"><div class="h-full ${job.status === 'paused_low_bitrate' ? 'bg-amber-400' : 'bg-emerald-400'
        } transition-all duration-200" style="width:${pct}%"></div></div>`
        : ''
      }
      `;

    const abortBtn = card.querySelector('[data-ytm-cancel-id]');
    if (abortBtn) {
      abortBtn.onclick = () => cancelYtmJob(job.id, job.status === 'paused_low_bitrate', false);
    }

    listEl.appendChild(card);

    // Refresh Files view & Navidrome library once when a job newly finishes
    if (
      job.status === 'completed' &&
      job.completedTracks > 0 &&
      !ytmState.completedSyncedJobIds.has(job.id)
    ) {
      syncNavidromeAfterYtmJob(job);
    }
  }
  renderYtmLiveLogs();
  refreshIcons();
}

async function refreshYtmStatus() {
  if (!filesState.isOnline || !getFileBridgeApiKey()) return;
  if (ytmState.pollTimer) {
    clearTimeout(ytmState.pollTimer);
    ytmState.pollTimer = null;
  }

  try {
    const res = await fetch(`${getFileBridgeBase()}/api/ytm/status`, {
      headers: getFileBridgeHeaders(),
    });
    if (res.status === 401 || res.status === 403) {
      $('ytm-downloader-section')?.classList.add('hidden');
      return;
    }
    if (!res.ok) return;

    const data = await res.json();
    ytmState.ytDlpAvailable = Boolean(data.ytDlp?.available);
    ytmState.ytDlpVersion = data.ytDlp?.version || null;
    ytmState.visionosSignedAvailable = Boolean(data.visionos?.signedAvailable);
    ytmState.defaultMusicRelPath = data.defaultMusicRelPath || 'Music';
    ytmState.jobs = Array.isArray(data.jobs) ? data.jobs : [];
    if (ytmState.liveLogs.length === 0 && ytmState.jobs[0]?.logs?.length) {
      ytmState.liveLogs = [...ytmState.jobs[0].logs];
    }
    ensureYtmSseConnected();
    syncYtmDestinationUI();
    syncYtmEngineUI();

    const engineBadge = $('ytm-engine-badge');
    if (engineBadge) {
      if (ytmState.ytDlpAvailable) {
        engineBadge.textContent = `VisionOS ready · yt-dlp: ${ytmState.ytDlpVersion || 'Ready'}`;
        engineBadge.className = 'px-2 py-0.5 text-[10px] font-mono border border-zinc-700 bg-zinc-900 text-zinc-300';
      } else {
        engineBadge.textContent = 'VisionOS ready · yt-dlp: Not Found';
        engineBadge.className = 'px-2 py-0.5 text-[10px] font-mono border border-amber-500/40 bg-amber-950/20 text-amber-300';
      }
    }

    renderYtmCookieStatus(data.cookies);
    renderYtmJobs();

    // Poll continuously while any job is running or paused
    const hasLiveJobs = ytmState.jobs.some(
      (j) =>
        j.status === 'queued' ||
        j.status === 'inspecting' ||
        j.status === 'downloading'
    );
    if (hasLiveJobs && state.route === 'files') {
      ytmState.pollTimer = setTimeout(refreshYtmStatus, 1800);
    }
  } catch (_) { }
}

async function saveYtmCookiesFromText(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean) {
    showToast('Paste cookies.txt content or upload a cookies.txt file first', 'error');
    return;
  }
  try {
    const res = await fetch(`${getFileBridgeBase()}/api/ytm/cookies`, {
      method: 'POST',
      headers: getFileBridgeHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ content: clean }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    renderYtmCookieStatus(data.cookies);
    const textarea = $('ytm-cookies-textarea');
    if (textarea) textarea.value = '';
    setYtmCookiesDrawerOpen(false);
    showToast('Saved persistent cookies.txt to server');
  } catch (err) {
    showToast(`Cookie save failed: ${err.message}`, 'error');
  }
}

async function saveYtmCookiesFromFile(file) {
  if (!file) return;
  const formData = new FormData();
  formData.append('file', file);
  try {
    const res = await fetch(`${getFileBridgeBase()}/api/ytm/cookies`, {
      method: 'POST',
      headers: getFileBridgeHeaders(),
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    renderYtmCookieStatus(data.cookies);
    const textarea = $('ytm-cookies-textarea');
    if (textarea) textarea.value = '';
    setYtmCookiesDrawerOpen(false);
    showToast(`Uploaded ${file.name} securely to server`);
  } catch (err) {
    showToast(`Cookie upload failed: ${err.message}`, 'error');
  }
}

async function deleteServerYtmCookies() {
  if (!confirm('Delete server/config/cookies.txt from the backend server?')) return;
  try {
    const res = await fetch(`${getFileBridgeBase()}/api/ytm/cookies`, {
      method: 'DELETE',
      headers: getFileBridgeHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    renderYtmCookieStatus(data.cookies);
    showToast('Deleted server cookies.txt');
  } catch (err) {
    showToast(`Delete failed: ${err.message}`, 'error');
  }
}

function closeYtmFolderPicker() {
  ytmState.folderPicker.open = false;
  $('ytm-folder-picker-modal')?.classList.add('hidden');
}

function setYtmPickerNewFolderOpen(open) {
  ytmState.folderPicker.newFolderOpen = Boolean(open);
  const form = $('ytm-fp-new-folder-form');
  if (form) {
    form.classList.toggle('hidden', !ytmState.folderPicker.newFolderOpen);
    if (ytmState.folderPicker.newFolderOpen) {
      setTimeout(() => $('ytm-fp-new-folder-input')?.focus(), 40);
    }
  }
}

async function loadYtmFolderPicker(musicSubPath = '') {
  const listEl = $('ytm-fp-list');
  const pathEl = $('ytm-fp-current-path');
  const upBtn = $('ytm-fp-up-btn');
  const statusEl = $('ytm-fp-status');
  const musicRoot = normalizeSubsonicPath(ytmState.defaultMusicRelPath || 'Music') || 'Music';

  if (listEl) {
    listEl.innerHTML = `
        <div class="p-6 flex items-center justify-center gap-2 text-xs font-mono text-zinc-400">
          <i data-lucide="loader-2" class="w-4 h-4 text-emerald-400 animate-spin"></i>
          <span>Loading folders...</span>
        </div>
      `;
    refreshIcons();
  }

  try {
    const res = await fetch(
      `${getFileBridgeBase()}/api/ytm/folders?path=${encodeURIComponent(musicSubPath || '')}`,
      { headers: getFileBridgeHeaders() }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }

    ytmState.folderPicker.browsingSubPath = data.musicSubPath || '';
    ytmState.folderPicker.parentSubPath = data.parentMusicSubPath || '';
    ytmState.folderPicker.isRoot = Boolean(data.isRoot);
    ytmState.folderPicker.folders = Array.isArray(data.folders) ? data.folders : [];

    if (pathEl) {
      pathEl.textContent = data.musicSubPath ? `/${musicRoot}/${data.musicSubPath}` : `/${musicRoot}`;
    }
    if (upBtn) {
      upBtn.disabled = Boolean(data.isRoot);
    }
    if (statusEl) {
      statusEl.textContent = `${ytmState.folderPicker.folders.length} subfolder(s)`;
    }

    if (!listEl) return;
    if (ytmState.folderPicker.folders.length === 0) {
      listEl.innerHTML = `
          <div class="p-8 text-center text-xs font-mono text-zinc-500">
            No subfolders here. Select this folder or create a new folder above.
          </div>
        `;
      return;
    }

    listEl.innerHTML = '';
    for (const folder of ytmState.folderPicker.folders) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'w-full px-4 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-zinc-900 transition-colors';
      row.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <i data-lucide="folder" class="w-4 h-4 text-emerald-400 shrink-0"></i>
            <span class="text-xs text-zinc-100 truncate">${escapeHtml(folder.name)}</span>
          </div>
          <i data-lucide="chevron-right" class="w-3.5 h-3.5 text-zinc-500 shrink-0"></i>
        `;
      row.onclick = () => loadYtmFolderPicker(folder.musicSubPath);
      listEl.appendChild(row);
    }
    refreshIcons();
  } catch (err) {
    if (listEl) {
      listEl.innerHTML = `<div class="p-6 text-center text-xs font-mono text-[#f0605a]">${escapeHtml(err.message)}</div>`;
    }
    if (statusEl) {
      statusEl.textContent = err.message;
    }
  }
}

async function openYtmFolderPicker(initialSubPath = '') {
  ytmState.folderPicker.open = true;
  setYtmPickerNewFolderOpen(false);
  $('ytm-folder-picker-modal')?.classList.remove('hidden');
  refreshIcons();
  await loadYtmFolderPicker(initialSubPath || ytmState.chosenMusicSubPath || '');
}

async function createYtmPickerSubfolder() {
  const input = $('ytm-fp-new-folder-input');
  const name = input?.value?.trim() || '';
  if (!name) return;

  try {
    const res = await fetch(`${getFileBridgeBase()}/api/ytm/folders`, {
      method: 'POST',
      headers: getFileBridgeHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        path: ytmState.folderPicker.browsingSubPath || '',
        name,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    if (input) input.value = '';
    setYtmPickerNewFolderOpen(false);
    showToast(`Created folder "${data.folder?.name || name}"`);
    await loadYtmFolderPicker(data.folder?.musicSubPath ?? ytmState.folderPicker.browsingSubPath);
  } catch (err) {
    showToast(`Create folder failed: ${err.message}`, 'error');
  }
}

async function submitYtmDownload() {
  const urlInput = $('ytm-url-input');
  const rawValue = urlInput?.value?.trim() || '';
  const urls = parseYtmUrlList(rawValue);
  if (urls.length === 0) return;

  const destMode = ytmState.destMode || 'auto';
  let targetDir = '';
  if (destMode === 'current') {
    const cur = normalizeSubsonicPath(filesState.currentPath || '');
    if (!cur || !isPathInsideMusicRoot(cur)) {
      const musicRoot = normalizeSubsonicPath(ytmState.defaultMusicRelPath || 'Music') || 'Music';
      showToast(
        `Current Open Folder must be inside /${musicRoot}. Navigate into Music above or switch destination mode.`,
        'error'
      );
      return;
    }
    targetDir = cur;
  } else if (destMode === 'choose') {
    targetDir = ytmState.chosenMusicSubPath || '';
  }

  const format = ytmState.format === 'm4a' ? 'm4a' : 'opus';
  const metaMode = ytmState.metadataMode === 'manual' ? 'manual' : 'auto';
  const submitBtn = $('ytm-submit-btn');
  const submitLabel = $('ytm-submit-label');
  if (submitBtn) submitBtn.disabled = true;

  if (metaMode === 'auto') {
    // Mode A — Auto Metadata (YouTube Music Direct): sequential bulk queue with zero manual staging modal
    let navidromeScanUrl = '';
    if (client && client.username && typeof client.buildUrl === 'function') {
      try {
        navidromeScanUrl = client.buildUrl('startScan');
      } catch (_) { }
    }

    const hasArtistUrl = urls.some((u) =>
      /^https?:\/\/music\.youtube\.com\/(?:@[^/?#]+|channel\/UC[A-Za-z0-9_-]+)/i.test(u)
    );
    if (submitLabel) {
      submitLabel.textContent = hasArtistUrl
        ? 'RESOLVING ARTIST RELEASES...'
        : urls.length > 1
          ? `QUEUING ${urls.length} URLS...`
          : 'QUEUING...';
    }

    try {
      const res = await fetch(`${getFileBridgeBase()}/api/ytm/download`, {
        method: 'POST',
        headers: getFileBridgeHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          urls,
          format,
          engine: ytmState.engine === 'yt-dlp' ? 'yt-dlp' : 'visionos',
          streamAuthMode: ytmState.streamAuthMode === 'signed' ? 'signed' : 'anonymous',
          destMode,
          targetDir,
          metadataMode: 'auto',
          navidromeScanUrl,
          artistScope: ytmState.artistScope || 'all',
          excludeVariants: ytmState.excludeVariants !== false,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const queuedCount = Array.isArray(data.jobs) ? data.jobs.length : data.job ? 1 : 0;
      const failedUrls = Array.isArray(data.failedUrls) ? data.failedUrls : [];
      const expandedArtists = Array.isArray(data.expandedArtists) ? data.expandedArtists : [];

      if (queuedCount > 0) {
        if (urlInput) {
          urlInput.value = '';
        }
        setYtmPanelExpanded(true);
        ensureYtmSseConnected();
        await refreshYtmStatus();
      }

      if (failedUrls.length > 0 && queuedCount === 0) {
        showToast(`Auto YTM download failed: ${failedUrls[0]}`, 'error');
      } else if (failedUrls.length > 0) {
        showToast(
          `Queued ${queuedCount} URL${queuedCount === 1 ? '' : 's'} in Auto Metadata mode (${failedUrls.length} failed)`,
          'error'
        );
      } else if (expandedArtists.length > 0) {
        const artistCount = expandedArtists.length;
        showToast(
          `Expanded ${artistCount} artist${artistCount === 1 ? '' : 's'} → queued ${queuedCount} release${queuedCount === 1 ? '' : 's'} (Auto YTM Metadata)`
        );
      } else {
        showToast(
          `Queued ${queuedCount} URL${queuedCount === 1 ? '' : 's'} (Auto YTM Metadata + 1200×1200 cover)`
        );
      }
    } catch (err) {
      showToast(`Auto YTM download failed: ${err.message}`, 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      autoResizeYtmUrlInput();
    }
    return;
  }

  // Mode B — OG Manual Metadata Changer (exact existing staging workflow)
  const url = urls[0];
  if (urls.length > 1) {
    showToast('OG Manual stages one URL at a time — staging first URL (use Auto Metadata for bulk URLs)');
  }
  if (submitLabel) submitLabel.textContent = 'FETCHING METADATA...';

  try {
    showToast('Fetching YouTube Music link metadata for staging...');
    const res = await fetch(`${getFileBridgeBase()}/api/ytm/prepare`, {
      method: 'POST',
      headers: getFileBridgeHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        url,
        engine: ytmState.engine === 'yt-dlp' ? 'yt-dlp' : 'visionos',
        streamAuthMode: ytmState.streamAuthMode === 'signed' ? 'signed' : 'anonymous',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }

    await openMetadataEditorForYtmStaging(data.staged, {
      url,
      destMode,
      targetDir,
      format,
      engine: ytmState.engine === 'yt-dlp' ? 'yt-dlp' : 'visionos',
      streamAuthMode: ytmState.streamAuthMode === 'signed' ? 'signed' : 'anonymous',
    });
  } catch (err) {
    showToast(`Metadata staging failed: ${err.message}`, 'error');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
    autoResizeYtmUrlInput();
  }
}

async function resumeYtmJob(jobId) {
  try {
    const res = await fetch(`${getFileBridgeBase()}/api/ytm/jobs/${encodeURIComponent(jobId)}/resume`, {
      method: 'POST',
      headers: getFileBridgeHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    showToast('Resuming queue at available stream quality...');
    await refreshYtmStatus();
  } catch (err) {
    showToast(`Resume failed: ${err.message}`, 'error');
  }
}

async function cancelYtmJob(jobId, deleteLowBitrateFile = true, openCookiesUpdater = false) {
  try {
    const res = await fetch(`${getFileBridgeBase()}/api/ytm/jobs/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
      headers: getFileBridgeHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ deleteLowBitrateFile }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    const deletedCount = Array.isArray(data.deletedFiles) ? data.deletedFiles.length : 0;
    if (openCookiesUpdater) {
      setYtmCookiesDrawerOpen(true);
      showToast(
        deletedCount > 0
          ? `Aborted & deleted low-bitrate file. Upload or paste fresh cookies.txt below.`
          : 'Aborted queue. Upload or paste fresh cookies.txt below.'
      );
    } else {
      showToast('Download job aborted');
    }
    await refreshYtmStatus();
  } catch (err) {
    showToast(`Cancel failed: ${err.message}`, 'error');
  }
}

async function abortAllYtmJobs() {
  const btn = $('ytm-abort-all-btn');
  if (btn) btn.disabled = true;
  try {
    const res = await fetch(`${getFileBridgeBase()}/api/ytm/jobs/abort-all`, {
      method: 'POST',
      headers: getFileBridgeHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    if (Array.isArray(data.jobs)) {
      ytmState.jobs = data.jobs;
    } else {
      ytmState.jobs = ytmState.jobs.filter(
        (j) =>
          j.status !== 'queued' &&
          j.status !== 'inspecting' &&
          j.status !== 'downloading' &&
          j.status !== 'paused_low_bitrate'
      );
    }
    renderYtmJobs();
    const abortedCount = Number(data.abortedCount) || 0;
    showToast(
      abortedCount > 0
        ? `Aborted ${abortedCount} active/queued download job${abortedCount === 1 ? '' : 's'}`
        : 'No active download jobs to abort'
    );
  } catch (err) {
    showToast(`Abort All failed: ${err.message}`, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function initYtmDownloaderEvents() {
  if (ytmState.initialized) return;
  ytmState.initialized = true;

  syncYtmPanelCollapsedUI();
  syncYtmDestinationUI();
  syncYtmFormatUI();
  syncYtmEngineUI();
  syncYtmMetadataModeUI();
  syncYtmArtistFilterUI();

  // Download engine & stream resolves identity selectors
  on('ytm-engine-visionos', 'click', () => setYtmEngine('visionos'));
  on('ytm-engine-ytdlp', 'click', () => setYtmEngine('yt-dlp'));
  on('ytm-auth-anonymous', 'click', () => setYtmStreamAuthMode('anonymous'));
  on('ytm-auth-signed', 'click', () => setYtmStreamAuthMode('signed'));

  // Artist release scope & variant filter controls
  on('ytm-artist-scope-all', 'click', () => setYtmArtistScope('all'));
  on('ytm-artist-scope-albums', 'click', () => setYtmArtistScope('albums'));
  on('ytm-artist-scope-singles', 'click', () => setYtmArtistScope('singles'));
  const excludeVariantsToggle = $('ytm-exclude-variants-toggle');
  if (excludeVariantsToggle) {
    excludeVariantsToggle.addEventListener('change', (e) => {
      setYtmExcludeVariants(Boolean(e.target?.checked));
    });
  }
  on('ytm-abort-all-btn', 'click', () => abortAllYtmJobs());

  // Metadata mode selector & auto-sizing bulk URL textarea
  on('ytm-meta-mode-auto', 'click', () => setYtmMetadataMode('auto'));
  on('ytm-meta-mode-manual', 'click', () => setYtmMetadataMode('manual'));
  const ytmUrlTextarea = $('ytm-url-input');
  if (ytmUrlTextarea) {
    ytmUrlTextarea.addEventListener('input', autoResizeYtmUrlInput);
    ytmUrlTextarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        submitYtmDownload();
      } else if (e.key === 'Enter' && !e.shiftKey && ytmState.metadataMode === 'manual') {
        e.preventDefault();
        submitYtmDownload();
      }
    });
  }

  on('ytm-panel-toggle-btn', 'click', () => {
    setYtmPanelExpanded(!ytmState.expanded);
  });

  on('ytm-cookies-toggle-btn', 'click', () => {
    setYtmCookiesDrawerOpen(!ytmState.cookiesDrawerOpen);
  });
  on('ytm-cookies-close-btn', 'click', () => setYtmCookiesDrawerOpen(false));
  on('ytm-cookies-save-btn', 'click', () => {
    saveYtmCookiesFromText($('ytm-cookies-textarea')?.value || '');
  });
  on('ytm-cookies-clear-btn', 'click', deleteServerYtmCookies);

  const cookieFileInput = $('ytm-cookies-file-input');
  if (cookieFileInput) {
    cookieFileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      await saveYtmCookiesFromFile(file);
      cookieFileInput.value = '';
    });
  }

  // Destination routing mode selector
  on('ytm-dest-mode-current', 'click', () => setYtmDestMode('current'));
  on('ytm-dest-mode-choose', 'click', () => setYtmDestMode('choose', { openPickerIfChoose: true }));
  on('ytm-dest-mode-auto', 'click', () => setYtmDestMode('auto'));
  on('ytm-open-folder-picker-btn', 'click', () => openYtmFolderPicker(ytmState.chosenMusicSubPath || ''));

  // Format toggle selector
  on('ytm-format-btn-opus', 'click', () => setYtmFormat('opus'));
  on('ytm-format-btn-m4a', 'click', () => setYtmFormat('m4a'));
  on('ytm-clear-logs-btn', 'click', () => {
    ytmState.liveLogs = [];
    renderYtmLiveLogs();
  });

  // Choose Folder modal events
  on('ytm-fp-close-btn', 'click', closeYtmFolderPicker);
  on('ytm-fp-cancel-btn', 'click', closeYtmFolderPicker);
  on('ytm-fp-up-btn', 'click', () => {
    if (!ytmState.folderPicker.isRoot) {
      loadYtmFolderPicker(ytmState.folderPicker.parentSubPath || '');
    }
  });
  on('ytm-fp-new-folder-toggle-btn', 'click', () => {
    setYtmPickerNewFolderOpen(!ytmState.folderPicker.newFolderOpen);
  });
  on('ytm-fp-new-folder-form', 'submit', (e) => {
    e.preventDefault();
    createYtmPickerSubfolder();
  });
  on('ytm-fp-select-btn', 'click', () => {
    ytmState.chosenMusicSubPath = ytmState.folderPicker.browsingSubPath || '';
    localStorage.setItem('century.ytm_chosen_dir', ytmState.chosenMusicSubPath);
    ytmState.destMode = 'choose';
    localStorage.setItem('century.ytm_dest_mode', 'choose');
    closeYtmFolderPicker();
    syncYtmDestinationUI();
  });

  const fpModal = $('ytm-folder-picker-modal');
  if (fpModal) {
    fpModal.addEventListener('click', (e) => {
      if (e.target === fpModal) closeYtmFolderPicker();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (ytmState.folderPicker.open && e.key === 'Escape') {
      e.preventDefault();
      closeYtmFolderPicker();
    }
  });

  on('ytm-download-form', 'submit', (e) => {
    e.preventDefault();
    submitYtmDownload();
  });
}

// ============================================================================
// 3-Section Queue (Queue / Continue Playing / Autoplay) + Drag Reorder
// ============================================================================
let draggedQueueIdx = null;
let lastQueueSignature = '';

function queueSignature() {
  const q = audioEngine?.queue || [];
  const m = audioEngine?.queueMeta || [];
  return `${q.length}:${audioEngine?.currentIndex}:${audioEngine?.autoplay}:${audioEngine?.getBalancedShuffleEnabled?.()}:${q
    .map((s, i) => `${s.id}@${m[i]?.origin || 'c'}`)
    .join(',')}:${audioEngine?.currentSong?.id}`;
}

function createQueueRowElement(entry, totalLength) {
  const { song, index: idx, meta } = entry;
  const isCurrent = idx === audioEngine.currentIndex;
  const item = document.createElement('div');
  item.draggable = true;
  item.setAttribute('data-active', isCurrent ? 'true' : 'false');
  item.__song = song;
  item.__queueIdx = idx;
  item.className = `queue-row group flex items-center justify-between gap-2 px-3 py-2 text-xs border-b border-zinc-800/70 transition-colors ${isCurrent ? 'bg-zinc-800' : 'hover:bg-zinc-800/60'
    }`;

  item.addEventListener('dragstart', (e) => {
    draggedQueueIdx = idx;
    e.dataTransfer.effectAllowed = 'move';
  });
  item.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  });
  item.addEventListener('drop', (e) => {
    e.preventDefault();
    if (draggedQueueIdx !== null && draggedQueueIdx !== idx) {
      audioEngine.moveQueueItem(draggedQueueIdx, idx);
      renderQueueViews(true);
    }
    draggedQueueIdx = null;
  });

  const whyBadge =
    meta?.origin === 'autoplay' && meta?.why
      ? `<div class="mt-0.5 flex items-center gap-1 text-[10px] font-mono text-emerald-400/90 truncate"><i data-lucide="sparkles" class="w-2.5 h-2.5 shrink-0"></i><span class="truncate">${escapeHtml(meta.why)}</span></div>`
      : '';

  const left = document.createElement('button');
  left.type = 'button';
  left.className = 'flex items-center gap-2.5 min-w-0 flex-1 text-left';
  left.innerHTML = `
      <span class="w-5 text-[10px] font-mono shrink-0 ${isCurrent ? 'text-emerald-400 font-semibold' : 'text-zinc-500'}">${isCurrent ? '▶' : idx + 1
    }</span>
      <div class="min-w-0 flex-1">
        <div class="truncate font-medium ${isCurrent ? 'text-emerald-400' : 'text-zinc-100'}">${titleHtml(song.title || 'Untitled', song.artist)}</div>
        <div class="truncate text-[11px] text-zinc-400">${escapeHtml(song.artist || 'Unknown Artist')}</div>
        ${whyBadge}
      </div>`;
  left.addEventListener('click', () => audioEngine.loadAndPlayOnActiveDeck(song, idx));

  const right = document.createElement('div');
  right.className = 'flex items-center gap-0.5 shrink-0 opacity-80 group-hover:opacity-100';
  const mk = (icon, label, onClick, disabled, extra = '') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    b.disabled = Boolean(disabled);
    b.className = `p-1 text-zinc-400 hover:text-zinc-100 ${extra}`;
    b.innerHTML = `<i data-lucide="${icon}" class="w-3.5 h-3.5"></i>`;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick(e);
    });
    return b;
  };
  right.appendChild(mk('chevron-up', 'Move up', () => { audioEngine.moveQueueItem(idx, idx - 1); renderQueueViews(true); }, idx === 0));
  right.appendChild(mk('chevron-down', 'Move down', () => { audioEngine.moveQueueItem(idx, idx + 1); renderQueueViews(true); }, idx === totalLength - 1));
  right.appendChild(mk('more-vertical', 'Track options', (e) => openTrackContextMenu(e, song, idx)));
  right.appendChild(mk('x', 'Remove from queue', () => { audioEngine.removeFromQueue(idx); renderQueueViews(true); }, false, 'hover:!text-[#f0605a]'));

  item.appendChild(left);
  item.appendChild(right);
  return item;
}

function buildQueueList(container) {
  if (!container || !audioEngine) return;
  const q = audioEngine.queue || [];
  container.innerHTML = '';
  if (q.length === 0) {
    container.innerHTML =
      '<div class="p-6 text-center text-xs font-mono text-zinc-400">Queue is empty. Play any track, album, or start Personal Radio.</div>';
    return;
  }

  const sections = audioEngine.getQueueSections();
  const appendHeader = (title, subtitle = '', actionLabel = '', onAction = null) => {
    const head = document.createElement('div');
    head.className =
      'sticky top-0 z-10 px-3 py-1.5 bg-zinc-950/95 backdrop-blur-sm border-b border-zinc-800 flex items-center justify-between gap-2';
    const left = document.createElement('div');
    left.className = 'min-w-0';
    left.innerHTML = `
        <span class="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-semibold">${escapeHtml(title)}</span>
        ${subtitle ? `<span class="ml-1.5 text-[10px] font-mono text-zinc-500 truncate">${escapeHtml(subtitle)}</span>` : ''}`;
    head.appendChild(left);
    if (actionLabel && typeof onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'text-[10px] font-mono text-zinc-400 hover:text-emerald-400 shrink-0';
      btn.textContent = actionLabel;
      btn.addEventListener('click', onAction);
      head.appendChild(btn);
    }
    container.appendChild(head);
  };

  if (sections.current) {
    appendHeader('Now Playing');
    container.appendChild(createQueueRowElement(sections.current, q.length));
  }

  if (sections.upNext.length > 0) {
    appendHeader('Queue', `${sections.upNext.length} added`, 'Clear', () => {
      audioEngine.clearUserQueue();
      renderQueueViews(true);
    });
    sections.upNext.forEach((entry) => container.appendChild(createQueueRowElement(entry, q.length)));
  }

  if (sections.continuePlaying.length > 0) {
    appendHeader(
      'Continue Playing',
      sections.contextName ? `From ${sections.contextName}` : `${sections.continuePlaying.length} tracks`
    );
    sections.continuePlaying.forEach((entry) => container.appendChild(createQueueRowElement(entry, q.length)));
  }

  if (sections.autoplay.length > 0) {
    appendHeader('Autoplay', 'Radio recommendations', 'Refresh', async () => {
      const seed = audioEngine.currentSong;
      if (!seed) return;
      const fresh = await generateRadioTracks(seed, 25, q.filter((_, i) => sections.autoplay.every((a) => a.index !== i)).map((s) => s.id));
      if (fresh.length > 0) {
        audioEngine.appendAutoplayTracks(fresh);
        renderQueueViews(true);
        showToast('Refreshed Autoplay tracks');
      }
    });
    sections.autoplay.forEach((entry) => container.appendChild(createQueueRowElement(entry, q.length)));
  } else if (audioEngine.autoplay && audioEngine.repeatMode === 'off' && sections.current) {
    const hint = document.createElement('div');
    hint.className = 'px-3 py-3 text-[11px] font-mono text-zinc-500 flex items-center justify-between gap-2';
    hint.innerHTML = '<span>Autoplay will continue with similar tracks when this queue ends.</span>';
    container.appendChild(hint);
  }

  queueTranslations(q.slice(0, 80).map((s) => ({ title: s.title, artist: s.artist })));
  refreshIcons();
  const currentRow = container.querySelector('[data-active="true"]');
  if (currentRow && typeof currentRow.scrollIntoView === 'function') {
    currentRow.scrollIntoView({ block: 'nearest' });
  }
}

function renderQueueViews(force = false) {
  if (!audioEngine) return;
  const q = audioEngine.queue || [];
  const count = String(q.length);
  ['player-queue-count', 'queue-count-badge'].forEach((id) => $(id) && ($(id).textContent = count));
  if ($('np-tab-queue-label')) $('np-tab-queue-label').textContent = `Queue (${q.length})`;
  if ($('np-mobile-queue-label')) $('np-mobile-queue-label').textContent = `Queue (${q.length})`;
  setPressed($('queue-autoplay-btn'), Boolean(audioEngine.autoplay));
  setPressed($('queue-balanced-btn'), Boolean(audioEngine.getBalancedShuffleEnabled?.()));
  if ($('queue-context-label')) {
    $('queue-context-label').textContent = audioEngine.contextName ? `From ${audioEngine.contextName}` : '';
  }

  const sig = queueSignature();
  if (!force && sig === lastQueueSignature) return;
  lastQueueSignature = sig;

  if (state.queueOpen) {
    const total = q.reduce((acc, s) => acc + (s.duration || 0), 0);
    $('queue-total-duration').textContent = `${formatDuration(total)} total`;
    $('queue-footer-pos').textContent = q.length > 0 ? `Track ${audioEngine.currentIndex + 1} of ${q.length}` : 'Track 0 of 0';
    buildQueueList($('queue-items-list'));
  }
  if (state.route === 'now-playing') {
    if (state.npTab === 'queue') buildQueueList($('np-panel-queue'));
    if (state.npMobileOverlay === 'queue') buildQueueList($('np-mobile-overlay-body'));
  }
  if (state.signatureOpen) {
    renderFullscreenQueue();
    renderFullscreenCarousel();
  }
}

function toggleQueueDrawer(force) {
  const nextOpen = typeof force === 'boolean' ? force : !state.queueOpen;
  if (nextOpen === state.queueOpen) return;
  state.queueOpen = nextOpen;
  if (state.queueOpen && state.lyricsDrawerOpen) {
    state.lyricsDrawerOpen = false;
    if (window.PlenripAnimations?.closeDrawer) {
      window.PlenripAnimations.closeDrawer($('lyrics-drawer'), { keepBackdrop: true });
    } else {
      show($('lyrics-drawer'), false);
    }
    setPressed($('btn-lyrics-drawer'), false);
    updateLyricsVisibilityDependents();
  }
  const drawer = $('queue-drawer');
  if (drawer) drawer.style.transform = '';
  if (window.PlenripAnimations?.openDrawer && window.PlenripAnimations?.closeDrawer) {
    if (state.queueOpen) window.PlenripAnimations.openDrawer(drawer);
    else window.PlenripAnimations.closeDrawer(drawer, { keepBackdrop: state.lyricsDrawerOpen });
  } else {
    show(drawer, state.queueOpen);
  }
  setPressed($('btn-queue'), state.queueOpen);
  if (state.queueOpen) renderQueueViews(true);
}

function toggleLyricsDrawer(force) {
  const nextOpen = typeof force === 'boolean' ? force : !state.lyricsDrawerOpen;
  if (nextOpen === state.lyricsDrawerOpen) return;
  state.lyricsDrawerOpen = nextOpen;
  if (state.lyricsDrawerOpen && state.queueOpen) {
    state.queueOpen = false;
    if (window.PlenripAnimations?.closeDrawer) {
      window.PlenripAnimations.closeDrawer($('queue-drawer'), { keepBackdrop: true });
    } else {
      show($('queue-drawer'), false);
    }
    setPressed($('btn-queue'), false);
  }
  const drawer = $('lyrics-drawer');
  if (window.PlenripAnimations?.openDrawer && window.PlenripAnimations?.closeDrawer) {
    if (state.lyricsDrawerOpen) window.PlenripAnimations.openDrawer(drawer);
    else window.PlenripAnimations.closeDrawer(drawer, { keepBackdrop: state.queueOpen });
  } else {
    show(drawer, state.lyricsDrawerOpen);
  }
  setPressed($('btn-lyrics-drawer'), state.lyricsDrawerOpen);
  updateDrawerMeta();
  updateLyricsVisibilityDependents();
}

function updateDrawerMeta() {
  const song = audioEngine?.currentSong;
  $('ld-title').innerHTML = song ? titleHtml(song.title, song.artist) : 'No track selected';
  $('ld-artist').textContent = song ? song.artist || 'Unknown Artist' : '-';
  if (song) attachCoverImage($('ld-cover-img'), $('ld-cover-fallback'), song.coverArt || song.albumId, song.id, 120);
}

// ============================================================================
// Track Context Menu
// ============================================================================
function openTrackContextMenu(event, song, queueIdx = null) {
  state.ctxSong = song;
  state.ctxQueueIndex = queueIdx;
  const menu = $('track-context-menu');
  if (!menu || !song) return;

  const starred = state.starredSongIds.has(song.id);
  $('ctx-star-label').textContent = starred ? 'Unstar Track' : 'Star Track';
  show($('ctx-remove-queue'), queueIdx !== null && queueIdx !== undefined);

  menu.classList.remove('hidden');
  const rect = menu.getBoundingClientRect();
  const srcRect = event.currentTarget?.getBoundingClientRect?.();
  let x = event.clientX || (srcRect ? srcRect.left : 20);
  let y = event.clientY || (srcRect ? srcRect.bottom : 20);
  if (x + rect.width > window.innerWidth - 12) x = window.innerWidth - rect.width - 12;
  if (y + rect.height > window.innerHeight - 12) y = Math.max(12, window.innerHeight - rect.height - 12);
  menu.style.left = `${Math.max(12, x)}px`;
  menu.style.top = `${y}px`;
  window.PlenripAnimations?.openContextMenu?.(menu);
  refreshIcons();
}

function closeTrackContextMenu() {
  const menu = $('track-context-menu');
  if (window.PlenripAnimations?.closeContextMenu) {
    window.PlenripAnimations.closeContextMenu(menu);
  } else {
    show(menu, false);
  }
  state.ctxSong = null;
  state.ctxQueueIndex = null;
}

// ============================================================================
// Photon Ambient Backdrop (Vela OKLCH Blobs + Apple Music Cover Layers)
// ============================================================================
const AMBIENT_BLOB_LAYOUTS = [
  [
    { left: '-12%', top: '-18%', right: 'auto', bottom: 'auto', width: '72%', height: '78%' },
    { left: 'auto', top: '18%', right: '-14%', bottom: 'auto', width: '66%', height: '72%' },
    { left: '12%', top: 'auto', right: 'auto', bottom: '-22%', width: '76%', height: '72%' },
  ],
  [
    { left: 'auto', top: '-18%', right: '-12%', bottom: 'auto', width: '72%', height: '78%' },
    { left: '-14%', top: '18%', right: 'auto', bottom: 'auto', width: '66%', height: '72%' },
    { left: 'auto', top: 'auto', right: '12%', bottom: '-22%', width: '76%', height: '72%' },
  ],
  [
    { left: '22%', top: '-18%', right: 'auto', bottom: 'auto', width: '72%', height: '78%' },
    { left: 'auto', top: '18%', right: '-14%', bottom: 'auto', width: '66%', height: '72%' },
    { left: '12%', top: 'auto', right: 'auto', bottom: '-22%', width: '76%', height: '72%' },
  ],
];

function syncAmbientPausedState() {
  const paused = !audioEngine?.isPlaying || (typeof document !== 'undefined' && document.hidden);
  ['np-ambient-root', 'sig-ambient-root'].forEach((id) => {
    const el = $(id);
    if (el) el.classList.toggle('ambient-paused', paused);
  });
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', syncAmbientPausedState);
}

async function applyAmbientMeshForSong(song, prefix) {
  syncAmbientPausedState();
  if (!state.appearance.ambientMesh) return;
  const layerA = $(`${prefix}-ambient-mesh-a`);
  const layerB = $(`${prefix}-ambient-mesh-b`);
  if (!layerA || !layerB || !song) return;
  const D = window.PlenripDiscovery;
  if (!D?.getAmbientPalette) return;

  const coverId = song.coverArt || song.albumId || song.id;
  if (!coverId) return;
  const url = client.getCoverArtUrl(coverId, 300);
  const pal = await D.getAmbientPalette(coverId, url).catch(() => null);
  if (!pal || audioEngine?.currentSong?.id !== song.id) return;

  const backdrop = $(`${prefix}-backdrop-art`);
  const dim = typeof D.brightCoverDim === 'function' ? D.brightCoverDim(pal.coverLuma) : 1;
  const useApple = false;

  const stateKey = prefix === 'sig' ? 'sigMeshUseB' : 'npMeshUseB';
  const nextUseB = !state[stateKey];
  state[stateKey] = nextUseB;
  const incoming = nextUseB ? layerB : layerA;
  const outgoing = nextUseB ? layerA : layerB;

  const baseEl = incoming.querySelector('.ambient-base');
  if (baseEl && pal.base) {
    baseEl.style.backgroundColor = pal.base.hex || '';
    const darker = pal.darkerBase?.oklch || pal.base.oklch;
    baseEl.style.background = pal.base.oklch
      ? `linear-gradient(in oklch, ${pal.base.oklch}, ${darker})`
      : pal.base.hex || '';
  }

  const blobsWrap = incoming.querySelector('.ambient-blobs');
  const coverWrap = incoming.querySelector('.ambient-cover-layers');
  const vignetteEl = incoming.querySelector('.ambient-vignette');

  if (useApple) {
    blobsWrap?.classList.add('hidden');
    coverWrap?.classList.remove('hidden');
    vignetteEl?.classList.remove('hidden');
    const coverOpacity = Math.min(0.74, 0.51) * dim;
    incoming.querySelectorAll('[data-ambient-cover]').forEach((el) => {
      el.style.backgroundImage = `url("${pal.texture}")`;
      el.style.opacity = coverOpacity.toFixed(4);
    });
  } else {
    coverWrap?.classList.add('hidden');
    vignetteEl?.classList.add('hidden');
    blobsWrap?.classList.remove('hidden');
    const baseHue = pal.base?.h;
    const layoutIdx = Number.isFinite(baseHue) ? Math.abs(Math.floor(baseHue)) % 3 : 0;
    const layout = AMBIENT_BLOB_LAYOUTS[layoutIdx];
    const roles = [pal.vibrant, pal.secondary, pal.muted || pal.base];
    const blobOpacity = 0.74 * dim;
    const blobs = incoming.querySelectorAll('.ambient-blob');
    blobs.forEach((blob, i) => {
      const pos = layout[i];
      const role = roles[i];
      if (pos) {
        blob.style.left = pos.left;
        blob.style.top = pos.top;
        blob.style.right = pos.right;
        blob.style.bottom = pos.bottom;
        blob.style.width = pos.width;
        blob.style.height = pos.height;
      }
      if (role) {
        blob.style.backgroundColor = role.hex || 'var(--primary)';
        blob.style.background = role.oklch
          ? `radial-gradient(in oklch, ${role.oklch}, transparent)`
          : role.hex || 'var(--primary)';
      }
      blob.style.opacity = blobOpacity.toFixed(4);
      blob.style.setProperty('--cover-dim', dim.toFixed(4));
    });
  }

  incoming.style.opacity = '1';
  outgoing.style.opacity = '0';
  if (backdrop) backdrop.style.opacity = '0';
}

// ============================================================================
// Lyrics (Shared Renderer + Manual-Scroll "Back to current line" Pill)
// ============================================================================
const JP_REGEX = /[\u3040-\u30ff\u4e00-\u9fff]/;

const lyricViews = [
  {
    key: 'drawer', container: 'ld-lyrics-scroll', modeGroup: 'ld-lyrics-mode-group',
    preparing: 'ld-lyrics-preparing', searchBtn: 'ld-lyrics-search-btn', backPill: 'ld-lyrics-back-pill', size: '',
    visible: () => state.lyricsDrawerOpen, lastIdx: -2, manualScrollUntil: 0,
    _wrapEl: null, _topSpacer: null, _bottomSpacer: null, _dotsEl: null, _lineEls: null,
    _totalListHeight: 0, _winStart: 0, _winEnd: -1, _isFullList: true, _measured: false,
    _lastNextIdx: -1, _collapseTimer: null,
  },
  {
    key: 'np', container: 'np-lyrics-scroll', modeGroup: 'np-lyrics-mode-group',
    preparing: 'np-lyrics-preparing', searchBtn: 'np-lyrics-search-btn', backPill: 'np-lyrics-back-pill', size: '',
    visible: () => state.route === 'now-playing' && state.npTab === 'lyrics' && window.innerWidth >= 1024, lastIdx: -2, manualScrollUntil: 0,
    _wrapEl: null, _topSpacer: null, _bottomSpacer: null, _dotsEl: null, _lineEls: null,
    _totalListHeight: 0, _winStart: 0, _winEnd: -1, _isFullList: true, _measured: false,
    _lastNextIdx: -1, _collapseTimer: null,
  },
  {
    key: 'npm', container: 'np-mobile-overlay-body', modeGroup: 'np-mobile-lyrics-mode-group',
    size: '',
    visible: () => state.route === 'now-playing' && state.npMobileOverlay === 'lyrics' && window.innerWidth < 1024, lastIdx: -2, manualScrollUntil: 0,
    _wrapEl: null, _topSpacer: null, _bottomSpacer: null, _dotsEl: null, _lineEls: null,
    _totalListHeight: 0, _winStart: 0, _winEnd: -1, _isFullList: true, _measured: false,
    _lastNextIdx: -1, _collapseTimer: null,
  },
  {
    key: 'sig', container: 'signature-lyrics-container', modeGroup: 'sig-lyrics-mode-group',
    preparing: 'sig-lyrics-preparing', backPill: 'sig-lyrics-back-pill', size: '',
    visible: () => {
      if (!state.signatureOpen) return false;
      const lay = fullscreenStudioConfig.layout;
      if (lay === '2') return state.sigFocusMode !== 'cover-only';
      if (lay === '1') return fullscreenStudioConfig.l1Tab === 'lyrics';
      if (lay === '3') return true;
      return false;
    },
    lastIdx: -2, manualScrollUntil: 0,
    _wrapEl: null, _topSpacer: null, _bottomSpacer: null, _dotsEl: null, _lineEls: null,
    _totalListHeight: 0, _winStart: 0, _winEnd: -1, _isFullList: true, _measured: false,
    _lastNextIdx: -1, _collapseTimer: null,
  },
];

const LYRICS_WINDOW_BUFFER = 2;

function updateBackPillVisibility(view) {
  if (!view?.backPill) return;
  const pill = $(view.backPill);
  if (!pill) return;
  const paused = lyricsManager.getManualScrollPause() && Date.now() < view.manualScrollUntil && view.visible();
  pill.classList.toggle('hidden', !paused);
  pill.classList.toggle('inline-flex', paused);
}

function findNextLeadIdx(els, idx) {
  if (idx < 0) return -1;
  for (let j = idx + 1; j < els.length; j++) {
    const isBg = els[j]._isBg !== undefined ? els[j]._isBg : els[j].classList.contains('lyric-line-bg');
    if (!isBg) return j;
  }
  return -1;
}

function applyLineStateAttrs(el, i, idx, nextLeadIdx, hidePlayed, hideUpcoming) {
  const active = i === idx;
  const isNext = i === nextLeadIdx;
  const isHidden = (hidePlayed && i < idx) || (hideUpcoming && i > idx);
  const isBg = el._isBg !== undefined ? el._isBg : el.classList.contains('lyric-line-bg');
  const isBgOpen = isBg && (el._parentIdx !== undefined ? el._parentIdx : parseInt(el.getAttribute('data-parent') || '-1', 10)) === idx;

  if ((el.dataset.active === 'true') !== active) {
    if (active) el.dataset.active = 'true';
    else delete el.dataset.active;
  }
  if ((el.dataset.next === 'true') !== isNext) {
    if (isNext) el.dataset.next = 'true';
    else delete el.dataset.next;
  }
  if (el.hidden !== isHidden) el.hidden = isHidden;
  if (isBg && (el.dataset.bgOpen === 'true') !== isBgOpen) {
    if (isBgOpen) el.dataset.bgOpen = 'true';
    else delete el.dataset.bgOpen;
  }

  if (active || isBgOpen) {
    if (el._wordState === 'revealed') setLineWordState(el, 'unrevealed');
    el._wordState = 'active';
  } else {
    setLineWordState(el, i < idx ? 'revealed' : 'unrevealed');
  }
}

function getDotsAnchorIndex(view) {
  const dots = view._dotsEl;
  const els = view._lineEls;
  if (!dots || !els || els.length === 0 || dots.classList.contains('hidden') || !dots.isConnected) {
    return -2;
  }
  const next = dots.nextElementSibling;
  if (next && (next === els[0] || next === els[0]._partEl)) return -1;
  const prev = dots.previousElementSibling;
  if (prev && prev.classList.contains('lyric-line')) {
    const pIdx = parseInt(prev.getAttribute('data-idx') || '-1', 10);
    if (pIdx >= 0) return pIdx;
  }
  return -2;
}

function measureLyricsViewLayout(view, container) {
  const els = view?._lineEls;
  if (!els || els.length === 0 || !container || container.clientHeight <= 0) {
    if (view) view._measured = false;
    return false;
  }
  const firstNode = els[0]._partEl || els[0];
  const firstTop = firstNode.offsetTop;
  const n = els.length;
  for (let i = 0; i < n; i++) {
    const el = els[i];
    const slotNode = el._partEl || el;
    el._offsetFromFirst = slotNode.offsetTop - firstTop;
    el._bottomFromFirst = (el.offsetTop + el.offsetHeight) - firstTop;
  }
  const totalHeight = Math.max(0, els[n - 1]._bottomFromFirst);
  for (let i = 0; i < n; i++) {
    const el = els[i];
    el._stride = i < n - 1
      ? Math.max(0, els[i + 1]._offsetFromFirst - el._offsetFromFirst)
      : Math.max(0, totalHeight - el._offsetFromFirst);
  }
  view._totalListHeight = totalHeight;
  view._measured = totalHeight > 0;
  return view._measured;
}

function expandLyricsFullList(view) {
  const els = view?._lineEls;
  const wrap = view?._wrapEl;
  const topSpacer = view?._topSpacer;
  const bottomSpacer = view?._bottomSpacer;
  if (!els || els.length === 0 || !wrap || !topSpacer || !bottomSpacer) return;
  if (view._isFullList) {
    if (topSpacer.style.height !== '0px') topSpacer.style.height = '0px';
    if (bottomSpacer.style.height !== '0px') bottomSpacer.style.height = '0px';
    return;
  }

  const idx = state.lyrics.activeIdx;
  const nextLeadIdx = findNextLeadIdx(els, idx);
  const hidePlayed = lyricsManager.getHidePlayed();
  const hideUpcoming = lyricsManager.getHideUpcoming();

  const dots = view._dotsEl;
  const dotsAnchorIdx = getDotsAnchorIndex(view);

  const frag = document.createDocumentFragment();
  let dotsInFrag = false;
  for (let i = 0; i < els.length; i++) {
    const el = els[i];
    applyLineStateAttrs(el, i, idx, nextLeadIdx, hidePlayed, hideUpcoming);
    if (el.dataset.coactive === 'true') delete el.dataset.coactive;
    if (i === 0 && dots && dotsAnchorIdx === -1) {
      frag.appendChild(dots);
      dotsInFrag = true;
    }
    if (el._partEl) frag.appendChild(el._partEl);
    frag.appendChild(el);
    if (dots && dotsAnchorIdx === i) {
      frag.appendChild(dots);
      dotsInFrag = true;
    }
  }

  topSpacer.style.height = '0px';
  bottomSpacer.style.height = '0px';

  if (dots && !dotsInFrag) {
    wrap.replaceChildren(topSpacer, frag, bottomSpacer, dots);
  } else {
    wrap.replaceChildren(topSpacer, frag, bottomSpacer);
  }

  view._winStart = 0;
  view._winEnd = els.length - 1;
  view._isFullList = true;
}

function applyLyricsWindow(view, centerIdx, container) {
  const els = view?._lineEls;
  const wrap = view?._wrapEl;
  const topSpacer = view?._topSpacer;
  const bottomSpacer = view?._bottomSpacer;
  if (!els || els.length === 0 || !wrap || !topSpacer || !bottomSpacer || !container) return false;

  // Keep full list mounted when hidePlayed or hideUpcoming filtering is enabled
  if (lyricsManager.getHidePlayed() || lyricsManager.getHideUpcoming()) {
    expandLyricsFullList(view);
    return false;
  }

  const viewportH = container.clientHeight;
  if (viewportH <= 0 || !view._measured) return false;

  const n = els.length;
  const safeCenter = Math.max(0, Math.min(n - 1, centerIdx < 0 ? 0 : centerIdx));
  const centerEl = els[safeCenter];
  const centerOffset = centerEl._offsetFromFirst || 0;
  const centerBottom = centerEl._bottomFromFirst || (centerOffset + (centerEl._stride || 0));

  // Visible range using the 0.38 optical anchor (~42% above, ~66% below centerIdx)
  const topBound = centerOffset - viewportH * 0.42;
  const bottomBound = centerBottom + viewportH * 0.66;

  let visStart = safeCenter;
  while (visStart > 0 && els[visStart - 1]._bottomFromFirst > topBound) {
    visStart--;
  }

  let visEnd = safeCenter;
  while (visEnd < n - 1 && els[visEnd + 1]._offsetFromFirst < bottomBound) {
    visEnd++;
  }

  // Add 2 offscreen buffer lines above and 2 below
  let start = visStart;
  let bufAbove = 0;
  while (start > 0 && bufAbove < LYRICS_WINDOW_BUFFER) {
    start--;
    if (!els[start]._isBg) bufAbove++;
  }
  // Never split a background vocal line off from its parent lead line
  if (els[start]._isBg && els[start]._parentIdx >= 0) {
    start = els[start]._parentIdx;
  }

  let end = visEnd;
  let bufBelow = 0;
  while (end < n - 1 && bufBelow < LYRICS_WINDOW_BUFFER) {
    end++;
    if (!els[end]._isBg) bufBelow++;
  }
  // Keep any trailing background vocal lines grouped with their parent lead line
  while (end < n - 1 && els[end + 1]._isBg && els[end + 1]._parentIdx <= end) {
    end++;
  }

  if (!view._isFullList && view._winStart === start && view._winEnd === end) {
    return false;
  }

  if (view._isFullList && start === 0 && end === n - 1) {
    view._isFullList = false;
    view._winStart = 0;
    view._winEnd = n - 1;
    topSpacer.style.height = '0px';
    bottomSpacer.style.height = '0px';
    return false;
  }

  // Top spacer equals exact offset of slot[start] (slot[start] still receives space-y-2.5 10px gap);
  // bottom spacer covers everything below slot[end] including the 10px space-y-2.5 gap to slot[end + 1].
  const topH = start > 0 ? Math.max(0, els[start]._offsetFromFirst) : 0;
  const bottomH = end < n - 1 ? Math.max(0, view._totalListHeight - els[end]._bottomFromFirst) : 0;

  const dots = view._dotsEl;
  const dotsAnchorIdx = getDotsAnchorIndex(view);

  const frag = document.createDocumentFragment();
  let dotsInFrag = false;
  for (let i = start; i <= end; i++) {
    const el = els[i];
    if (i === 0 && dots && dotsAnchorIdx === -1) {
      frag.appendChild(dots);
      dotsInFrag = true;
    }
    if (el._partEl) frag.appendChild(el._partEl);
    frag.appendChild(el);
    if (dots && dotsAnchorIdx === i) {
      frag.appendChild(dots);
      dotsInFrag = true;
    }
  }

  topSpacer.style.height = `${topH}px`;
  bottomSpacer.style.height = `${bottomH}px`;

  if (dots && !dotsInFrag) {
    wrap.replaceChildren(topSpacer, frag, bottomSpacer, dots);
  } else {
    wrap.replaceChildren(topSpacer, frag, bottomSpacer);
  }

  view._winStart = start;
  view._winEnd = end;
  view._isFullList = false;
  return true;
}

function scheduleLyricsWindowCollapse(view, delayMs = 380) {
  if (!view) return;
  if (view._collapseTimer) {
    clearTimeout(view._collapseTimer);
    view._collapseTimer = null;
  }
  view._collapseTimer = setTimeout(() => {
    view._collapseTimer = null;
    if (!view.visible()) return;
    if (lyricsManager.getManualScrollPause() && Date.now() < view.manualScrollUntil) return;
    if (lyricsManager.getHidePlayed() || lyricsManager.getHideUpcoming()) return;
    const container = $(view.container);
    if (!container || !view._lineEls?.length) return;
    applyLyricsWindow(view, state.lyrics.activeIdx, container);
  }, delayMs);
}

function enterManualLyricsScroll(view) {
  if (!view) return;
  if (view._collapseTimer) {
    clearTimeout(view._collapseTimer);
    view._collapseTimer = null;
  }
  expandLyricsFullList(view);
  if (lyricsManager.getManualScrollPause()) {
    view.manualScrollUntil = Date.now() + 5000;
    updateBackPillVisibility(view);
  }
}

function resumeLyricsAutoScroll(viewKey) {
  const view = lyricViews.find((v) => v.key === viewKey);
  if (!view) return;
  if (view._collapseTimer) {
    clearTimeout(view._collapseTimer);
    view._collapseTimer = null;
  }
  view.manualScrollUntil = 0;
  updateBackPillVisibility(view);
  const container = $(view.container);
  const activeIdx = state.lyrics.activeIdx;
  const activeEl =
    (activeIdx >= 0 && view._lineEls?.[activeIdx]?.isConnected ? view._lineEls[activeIdx] : null) ||
    container?.querySelector('.lyric-line-active, .lyric-line[data-active="true"]') ||
    (activeIdx < 0 && view._lineEls?.[0]?.isConnected ? view._lineEls[0] : null);
  if (container && activeEl) scrollLineIntoCenter(container, activeEl);
  scheduleLyricsWindowCollapse(view, 380);
}

function remeasureVisibleLyricViews() {
  for (const view of lyricViews) {
    if (!view.visible() || !view._lineEls?.length) continue;
    const container = $(view.container);
    if (!container || container.clientHeight <= 0) continue;
    const wasWindowed = !view._isFullList;
    if (wasWindowed) expandLyricsFullList(view);
    measureLyricsViewLayout(view, container);
    const paused = lyricsManager.getManualScrollPause() && Date.now() < view.manualScrollUntil;
    if (!paused && !view._collapseTimer && !lyricsManager.getHidePlayed() && !lyricsManager.getHideUpcoming()) {
      applyLyricsWindow(view, state.lyrics.activeIdx, container);
    }
  }
}

let lyricsResizeTimer = null;
window.addEventListener('resize', () => {
  if (!anyLyricsVisible()) return;
  if (lyricsResizeTimer) clearTimeout(lyricsResizeTimer);
  lyricsResizeTimer = setTimeout(() => {
    lyricsResizeTimer = null;
    if (!anyLyricsVisible()) return;
    remeasureVisibleLyricViews();
    syncLyrics(true);
  }, 150);
}, { passive: true });

document.addEventListener('wheel', (e) => {
  const target = e.target instanceof HTMLElement ? e.target : null;
  if (!target) return;
  const view = lyricViews.find((v) => target.closest(`#${v.container}`));
  if (view) enterManualLyricsScroll(view);
}, { passive: true });

document.addEventListener('touchmove', (e) => {
  const target = e.target instanceof HTMLElement ? e.target : null;
  if (!target) return;
  const view = lyricViews.find((v) => target.closest(`#${v.container}`));
  if (view) enterManualLyricsScroll(view);
}, { passive: true });

function anyLyricsVisible() {
  return lyricViews.some((v) => v.visible());
}

function getDisplayLines() {
  const L = state.lyrics;
  const res = L.result;
  if (!res || !Array.isArray(res.lines)) return [];
  return res.lines;
}

function buildWordSegments(line, nextLineStart) {
  const words = Array.isArray(line.words) ? line.words : [];
  const segments = [];
  if (words.length === 0) return segments;
  if (words.length === 1 && words[0].text && [...words[0].text].length > 1) {
    const chars = [...words[0].text];
    const w = words[0];
    const start = w.t;
    const end = w.end ?? nextLineStart ?? w.t + 2;
    const dur = Math.max(0.08, end - start);
    chars.forEach((ch, i) => {
      const segStart = start + (dur * i) / chars.length;
      const segEnd = start + (dur * (i + 1)) / chars.length;
      segments.push({ text: ch, t: segStart, end: segEnd, trailingSpace: '' });
    });
    return segments;
  }
  words.forEach((w, i) => {
    const next = words[i + 1];
    const end = w.end ?? (next ? next.t : nextLineStart) ?? w.t + 0.2;
    segments.push({
      text: w.text,
      t: w.t,
      end: Math.max(w.t + 0.08, end),
      trailingSpace: JP_REGEX.test(w.text) ? '' : ' ',
    });
  });
  return segments;
}

function buildProportionalSegments(text, start, end) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const tokens = raw.split(/\s+/).filter(Boolean);
  const totalChars = tokens.reduce((sum, t) => sum + Math.max(1, [...t].length), 0) || 1;
  const dur = Math.max(0.2, (end > start ? end : start + 2) - start);
  let cursor = start;
  return tokens.map((tok, i) => {
    const weight = Math.max(1, [...tok].length) / totalChars;
    const segDur = Math.max(0.06, dur * weight);
    const segStart = cursor;
    const segEnd = i === tokens.length - 1 ? Math.max(segStart + 0.06, start + dur) : segStart + segDur;
    cursor = segEnd;
    return {
      text: tok,
      t: segStart,
      end: segEnd,
      trailingSpace: i < tokens.length - 1 ? ' ' : '',
    };
  });
}

function appendWordSweepSpans(parentEl, segments) {
  segments.forEach((seg) => {
    const wrapEl = document.createElement('span');
    wrapEl.className = 'lyric-word-wrap';
    wrapEl.setAttribute('data-word-span', 'true');
    wrapEl.setAttribute('data-sweep-fx', 'true');
    wrapEl.setAttribute('data-t', String(seg.t));
    wrapEl.setAttribute('data-end', String(seg.end));
    const base = document.createElement('span');
    base.className = 'lyric-word-base';
    base.textContent = seg.text;
    const fill = document.createElement('span');
    fill.className = 'lyric-word-fill';
    fill.setAttribute('data-word-fill', 'true');
    fill.setAttribute('aria-hidden', 'true');
    fill.textContent = seg.text;
    wrapEl.appendChild(base);
    wrapEl.appendChild(fill);
    parentEl.appendChild(wrapEl);
    if (seg.trailingSpace) parentEl.appendChild(document.createTextNode(seg.trailingSpace));
  });
}

function normalizeLyricsText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\p{P}]/gu, '');
}

function canRomanizeLine(text) {
  return JP_REGEX.test(String(text || ''));
}

const NON_LATIN_REGEX = /[\u3040-\u30ff\u4e00-\u9fff\u3400-\u4dbf\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff\u0900-\u097f]/;
function canTranslateLine(text) {
  return NON_LATIN_REGEX.test(String(text || ''));
}

function getRomajiSubline(lineIdx) {
  const L = state.lyrics;
  if (!lyricsManager.getShowRomaji()) return null;
  if (!L.romaji || L.romaji.length !== L.result?.lines?.length) return null;
  const line = L.result.lines[lineIdx];
  const romaji = L.romaji[lineIdx]?.text ?? '';
  if (!romaji || !canRomanizeLine(line?.text || '')) return null;
  if (normalizeLyricsText(romaji) === normalizeLyricsText(line.text)) return null;
  return romaji;
}

function getTranslatedSubline(lineIdx) {
  const L = state.lyrics;
  if (!lyricsManager.getShowTranslated()) return null;
  if (!L.en || L.en.length !== L.result?.lines?.length) return null;
  const line = L.result.lines[lineIdx];
  const en = L.en[lineIdx]?.text ?? '';
  if (!en || !canTranslateLine(line?.text || '')) return null;
  if (normalizeLyricsText(en) === normalizeLyricsText(line.text)) return null;
  return en;
}

async function ensureLyrics(force = false) {
  const song = audioEngine?.currentSong;
  const L = state.lyrics;
  if (!song) {
    L.trackId = null;
    L.result = null;
    renderAllLyrics();
    return;
  }
  if (!force && L.trackId === song.id && (L.result || L.loading)) {
    renderAllLyrics();
    return;
  }

  L.trackId = song.id;
  L.loading = true;
  L.result = null;
  L.romaji = null;
  L.en = null;
  L.preparing = false;
  L.activeIdx = -1;
  renderAllLyrics();

  const res = await lyricsManager.resolveLyrics({
    trackId: song.id,
    title: song.title || '',
    artist: song.artist || '',
    album: song.album || '',
    durationSeconds: song.duration || 0,
  });
  if (audioEngine?.currentSong?.id !== song.id) return;
  L.loading = false;
  L.result = res;
  renderAllLyrics();
  if (res.status === 'ok' && res.lines && hasJapaneseScript(res.lines)) {
    lyricsManager.migrateLegacyTrackMode(song.id);
    if (lyricsManager.getShowRomaji() || lyricsManager.getShowTranslated()) {
      prepareReadings();
    }
  }
}

async function prepareReadings() {
  const L = state.lyrics;
  const song = audioEngine?.currentSong;
  if (!song || !L.result?.lines || L.preparing) return;
  if (L.romaji && L.en) return;
  const res = L.result;
  if (!L.romaji && Array.isArray(res.romajiLines) && res.romajiLines.length === res.lines.length) {
    L.romaji = res.lines.map((l, i) => ({ t: l.t, timeSeconds: l.timeSeconds ?? l.t, text: res.romajiLines[i] ?? '' }));
  }
  if (!L.en && Array.isArray(res.translationLines) && res.translationLines.length === res.lines.length) {
    L.en = res.lines.map((l, i) => ({ t: l.t, timeSeconds: l.timeSeconds ?? l.t, text: res.translationLines[i] ?? '' }));
  }
  if (L.romaji && L.en) {
    renderAllLyrics();
    return;
  }
  L.preparing = true;
  renderAllLyrics();
  let { romaji, en } = await lyricsManager.deriveReadings(L.result.lines, song.id);
  if (!romaji || !en) {
    const fallback = await processJapaneseLyrics(L.result.lines, song.id);
    romaji = romaji || fallback.romaji;
    en = en || fallback.en;
  }
  if (audioEngine?.currentSong?.id !== song.id) return;
  L.romaji = romaji || L.romaji;
  L.en = en || L.en;
  L.preparing = false;
  renderAllLyrics();
}

function toggleLyricsPref(kind) {
  const song = audioEngine?.currentSong;
  if (!song) return;
  if (kind === 'romaji') {
    const next = !lyricsManager.getShowRomaji();
    lyricsManager.setShowRomaji(next);
    if (next) prepareReadings();
  } else if (kind === 'translated') {
    const next = !lyricsManager.getShowTranslated();
    lyricsManager.setShowTranslated(next);
    if (next) prepareReadings();
  }
  renderAllLyrics();
}

function renderAllLyrics() {
  lyricViews.forEach((v) => {
    v.lastIdx = -2;
    if (v.visible()) renderLyricsInto(v);
    updateBackPillVisibility(v);
  });
  updateSignatureLyricsChrome();
  updateFullscreenL5LyricPill();
  syncLyrics(true);
}

function updateLyricsVisibilityDependents() {
  if (anyLyricsVisible()) ensureLyrics(false);
  updateDrawerMeta();
}

function renderLyricsInto(view) {
  const container = $(view.container);
  if (!container) return;
  if (view._collapseTimer) {
    clearTimeout(view._collapseTimer);
    view._collapseTimer = null;
  }
  view._lineEls = null;
  view._wrapEl = null;
  view._topSpacer = null;
  view._bottomSpacer = null;
  view._dotsEl = null;
  view._totalListHeight = 0;
  view._winStart = 0;
  view._winEnd = -1;
  view._isFullList = true;
  view._measured = false;
  view._lastNextIdx = -1;
  const L = state.lyrics;
  const song = audioEngine?.currentSong;
  const res = L.result;
  const synced = res?.status === 'ok' && res.kind === 'synced' && Array.isArray(res.lines) && res.lines.length > 0;

  const group = $(view.modeGroup);
  if (group) {
    const showToggles = synced && hasJapaneseScript(res.lines);
    group.classList.toggle('hidden', !showToggles);
    group.querySelectorAll('[data-lyrics-toggle]').forEach((b) => {
      const kind = b.getAttribute('data-lyrics-toggle');
      const on = kind === 'romaji' ? lyricsManager.getShowRomaji() : lyricsManager.getShowTranslated();
      setModeButton(b, on);
    });
  }
  if (view.preparing) show($(view.preparing), L.preparing);

  const message = (text, extra = '') => {
    container.innerHTML = `<div class="h-full min-h-[8rem] flex flex-col items-center justify-center text-center gap-3 p-6 text-sm font-mono text-zinc-400">${text}${extra}</div>`;
  };

  if (!song) return message('Play a track to load synchronized lyrics.');
  if (L.loading) return message('Searching lyrics providers...');

  if (!res || res.status !== 'ok' || (!res.lines?.length && !res.plainText)) {
    message(
      res?.status === 'unreachable'
        ? 'Lyrics providers could not be reached.'
        : `No lyrics found for "${escapeHtml(song.title)}".`,
      '<button type="button" data-open-lyrics-source class="px-3 py-1.5 bg-zinc-800 border border-zinc-600 hover:border-emerald-400 text-xs font-mono text-zinc-100">Lyric search</button>'
    );
    container.querySelector('[data-open-lyrics-source]')?.addEventListener('click', openLyricsSourceModal);
    return;
  }

  if (!synced) {
    const plainAlign = view.key === 'sig' && state.sigFocusMode === 'lyrics-only' ? 'text-center max-w-3xl mx-auto text-xl md:text-2xl leading-relaxed' : 'text-sm leading-relaxed';
    container.innerHTML = `<div class="whitespace-pre-wrap ${plainAlign} text-zinc-200 p-6">${escapeHtml(res.plainText || '')}</div>`;
    return;
  }

  const lines = getDisplayLines();
  const wordSweep = lyricsManager.getWordSweep();
  const splitBg = lyricsManager.getSplitBackground();
  container.innerHTML = '<div class="pt-[38%] pb-[62%] space-y-2.5"></div>';
  const wrap = container.firstElementChild;

  const topSpacer = document.createElement('div');
  topSpacer.className = 'lyric-window-spacer';
  topSpacer.setAttribute('aria-hidden', 'true');
  topSpacer.style.height = '0px';

  const bottomSpacer = document.createElement('div');
  bottomSpacer.className = 'lyric-window-spacer';
  bottomSpacer.setAttribute('aria-hidden', 'true');
  bottomSpacer.style.height = '0px';

  const initFrag = document.createDocumentFragment();
  initFrag.appendChild(topSpacer);

  const lineEls = new Array(lines.length);
  let lastPart = '';
  lines.forEach((line, idx) => {
    const isBg = Boolean(line.isBG) && splitBg;
    const parentIdx = isBg ? findBgParentIndex(lines, idx) : -1;
    const renderAsBg = isBg && parentIdx >= 0;

    let partEl = null;
    if (!renderAsBg && line.part && line.part !== lastPart) {
      lastPart = line.part;
      partEl = document.createElement('div');
      partEl.className = 'lyric-part-label px-4 pt-3 pb-0.5 text-xs font-sans text-zinc-400/75 tracking-wide';
      partEl.textContent = line.part;
      initFrag.appendChild(partEl);
    }

    const el = document.createElement('div');
    el.setAttribute('data-idx', String(idx));
    const nextNonBg = lines.slice(idx + 1).find((l) => !(Boolean(l.isBG) && splitBg));
    const lineStart = line.t ?? line.timeSeconds ?? 0;
    const wordsArr = Array.isArray(line.words) ? line.words : [];
    const lastWordEnd = wordsArr.length > 0 ? (wordsArr[wordsArr.length - 1].end ?? wordsArr[wordsArr.length - 1].t + 0.5) : 0;
    const lineEnd = Math.max(
      lineStart + 0.25,
      line.end ?? (lastWordEnd > lineStart ? lastWordEnd : (nextNonBg?.t ?? nextNonBg?.timeSeconds ?? lineStart + 4)),
    );
    el.setAttribute('data-line-start', String(lineStart));
    el.setAttribute('data-line-end', String(lineEnd));

    const agent = line.agent || '';
    const agentClass =
      agent === 'duet' || agent === 'v2'
        ? 'lyric-agent-duet'
        : agent === 'center' || agent === 'v1000' || agent === 'v2000'
          ? 'lyric-agent-center'
          : '';

    if (renderAsBg) {
      el.setAttribute('data-parent', String(parentIdx));
      el.className = `lyric-line lyric-line-bg cursor-pointer px-4 leading-snug ${agentClass}`.trim();
    } else {
      el.className = `lyric-line cursor-pointer px-4 py-2 leading-snug ${view.size || ''} ${agentClass}`.trim();
    }

    const hasWords = wordSweep && wordsArr.length > 0;
    if (hasWords) {
      const primary = document.createElement('span');
      primary.className = 'block';
      primary.setAttribute('data-lyrics-primary', 'original');
      appendWordSweepSpans(primary, buildWordSegments(line, lines[idx + 1]?.t ?? lineEnd));
      el.appendChild(primary);
    } else {
      const primary = document.createElement('span');
      primary.className = 'block';
      primary.setAttribute('data-lyrics-primary', 'original');
      primary.textContent = line.text || '♪';
      el.appendChild(primary);
    }
    const romajiText = getRomajiSubline(idx);
    if (romajiText !== null) {
      const sub = document.createElement('span');
      sub.className = 'lyric-subline lyric-subline-romaji';
      sub.setAttribute('data-lyrics-subline', 'romaji');
      if (hasWords) {
        appendWordSweepSpans(sub, buildProportionalSegments(romajiText, lineStart, lineEnd));
      } else {
        sub.textContent = romajiText;
      }
      el.appendChild(sub);
    }
    const enText = getTranslatedSubline(idx);
    if (enText !== null) {
      const sub = document.createElement('span');
      sub.className = 'lyric-subline lyric-subline-translated';
      sub.setAttribute('data-lyrics-subline', 'translated');
      if (hasWords) {
        appendWordSweepSpans(sub, buildProportionalSegments(enText, lineStart, lineEnd));
      } else {
        sub.textContent = enText;
      }
      el.appendChild(sub);
    }
    el.addEventListener('click', () => {
      const offset = lyricsManager.getTrackOffset(L.trackId);
      const seekTo = renderAsBg ? (lines[parentIdx].timeSeconds ?? lines[parentIdx].t ?? line.timeSeconds) : line.timeSeconds;
      view.manualScrollUntil = 0;
      if (view._collapseTimer) {
        clearTimeout(view._collapseTimer);
        view._collapseTimer = null;
      }
      updateBackPillVisibility(view);
      audioEngine.seek(Math.max(0, seekTo - offset));
    });

    el._wordState = 'unrevealed';
    el._isBg = renderAsBg;
    el._parentIdx = renderAsBg ? parentIdx : -1;
    el._partEl = partEl;
    el._lineStart = lineStart;
    el._lineEnd = lineEnd;
    el._wordSpans = hasWords
      ? Array.from(el.querySelectorAll('[data-word-span]')).map((wrapEl) => ({
          wrapEl,
          fill: wrapEl.querySelector('[data-word-fill]'),
          start: parseFloat(wrapEl.getAttribute('data-t') || '0'),
          end: parseFloat(wrapEl.getAttribute('data-end') || '0'),
        }))
      : [];

    lineEls[idx] = el;
    initFrag.appendChild(el);
  });

  const dots = document.createElement('div');
  dots.className = 'lyric-dots hidden px-4 py-2';
  dots.setAttribute('role', 'status');
  dots.innerHTML = '<span class="lyric-dot"></span><span class="lyric-dot"></span><span class="lyric-dot"></span>';
  dots._dotNodes = Array.from(dots.querySelectorAll('.lyric-dot'));

  initFrag.appendChild(bottomSpacer);
  initFrag.appendChild(dots);
  wrap.appendChild(initFrag);

  view._wrapEl = wrap;
  view._topSpacer = topSpacer;
  view._bottomSpacer = bottomSpacer;
  view._dotsEl = dots;
  view._lineEls = lineEls;
  view._winStart = 0;
  view._winEnd = lineEls.length - 1;
  view._isFullList = true;

  // Measure every line's vertical offset and stride once while all lines are mounted
  const measured = measureLyricsViewLayout(view, container);

  // Immediately collapse to the windowed slice around the active index if not in manual scroll mode
  const paused = lyricsManager.getManualScrollPause() && Date.now() < view.manualScrollUntil;
  if (measured && !paused && !lyricsManager.getHidePlayed() && !lyricsManager.getHideUpcoming()) {
    const deck = audioEngine?.getActiveDeck?.();
    const time = (deck?.currentTime || audioEngine?.currentTime || 0) + lyricsManager.getTrackOffset(song.id);
    const initialIdx = findActiveLeadIndex(lines, time);
    applyLyricsWindow(view, initialIdx, container);
  }
}

function computeLineCenterTop(container, el) {
  const cRect = container.getBoundingClientRect();
  const eRect = el.getBoundingClientRect();
  // Using eRect.height / 2 stays accurate even while inactive lines are transform-scaled around center
  const top = container.scrollTop + (eRect.top - cRect.top) - container.clientHeight * 0.38 + eRect.height / 2;
  return Math.max(0, top);
}

function scrollLineIntoCenter(container, el) {
  container.scrollTo({ top: computeLineCenterTop(container, el), behavior: 'smooth' });
}

function setLineWordState(el, targetState) {
  if (el._wordState === targetState) return;
  el._wordState = targetState;
  if (targetState === 'active') return;
  const spans = el._wordSpans || (el._wordSpans = Array.from(el.querySelectorAll('[data-word-span]')).map((wrapEl) => ({
    wrapEl,
    fill: wrapEl.querySelector('[data-word-fill]'),
  })));
  if (spans.length === 0) return;
  const revealed = targetState === 'revealed';
  const maskPos = revealed ? '0% 0' : '100% 0';
  const clipPath = revealed ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)';
  for (let k = 0; k < spans.length; k++) {
    const { wrapEl, fill } = spans[k];
    if (wrapEl.hasAttribute('data-sung')) wrapEl.removeAttribute('data-sung');
    if (fill) {
      fill.style.webkitMaskPosition = maskPos;
      fill.style.maskPosition = maskPos;
      fill.style.clipPath = clipPath;
    }
  }
}

function syncLyrics(force = false) {
  const L = state.lyrics;
  const res = L.result;
  const song = audioEngine?.currentSong;
  if (!song || !res || res.kind !== 'synced' || !Array.isArray(res.lines) || L.trackId !== song.id) return;

  const lines = getDisplayLines();
  const deck = audioEngine.getActiveDeck();
  const time = (deck.currentTime || audioEngine.currentTime || 0) + lyricsManager.getTrackOffset(song.id);
  const idx = findActiveLeadIndex(lines, time);
  L.activeIdx = idx;
  if (state.signatureOpen && fullscreenStudioConfig.layout === '3') {
    updateFullscreenL5LyricPill(idx);
  }
  if (L._gapsTrackId !== song.id || L._gapsLines !== lines) {
    L._gaps = findInstrumentalGaps(lines, song.duration || 0);
    L._gapsTrackId = song.id;
    L._gapsLines = lines;
  }
  const gaps = L._gaps;
  const gap = gaps.find((g) => time >= g.start && time < g.end) || null;

  const now = Date.now();
  const manualScrollPause = lyricsManager.getManualScrollPause();
  const hidePlayed = lyricsManager.getHidePlayed();
  const hideUpcoming = lyricsManager.getHideUpcoming();

  for (const view of lyricViews) {
    if (!view.visible()) continue;

    const manualJustExpired = view.manualScrollUntil > 0 && now >= view.manualScrollUntil;
    if (manualJustExpired) {
      view.manualScrollUntil = 0;
    }
    updateBackPillVisibility(view);

    const container = $(view.container);
    if (!container) continue;
    const els = view._lineEls || container.querySelectorAll('.lyric-line');
    if (els.length === 0) continue;

    // Late measurement if container was hidden (0px) during renderLyricsInto
    if (view._lineEls && !view._measured && view._isFullList && container.clientHeight > 0) {
      measureLyricsViewLayout(view, container);
    }

    const paused = manualScrollPause && now < view.manualScrollUntil;

    if (manualJustExpired) {
      scheduleLyricsWindowCollapse(view, 380);
    }

    const needsLineUpdate = view.lastIdx !== idx || force;
    const shouldWindow = !paused && !hidePlayed && !hideUpcoming && !view._collapseTimer && view._measured;
    const needsCollapseOnly = !needsLineUpdate && view._isFullList && shouldWindow;

    if (needsLineUpdate || manualJustExpired || needsCollapseOnly) {
      const targetScrollEl = idx >= 0 ? els[idx] : (manualJustExpired ? els[0] : null);
      const canPreMeasure =
        !paused &&
        !hidePlayed &&
        !hideUpcoming &&
        Boolean(targetScrollEl?.isConnected) &&
        (needsLineUpdate || manualJustExpired);

      // Read geometry BEFORE mutating DOM/attributes/styles to avoid forced synchronous layout
      const preMeasuredTop = canPreMeasure ? computeLineCenterTop(container, targetScrollEl) : -1;

      if (view._lineEls) {
        if (hidePlayed || hideUpcoming) {
          expandLyricsFullList(view);
        } else if (shouldWindow) {
          applyLyricsWindow(view, idx, container);
        }
      }

      if (needsLineUpdate) {
        const nextLeadIdx = findNextLeadIdx(els, idx);
        const n = els.length;
        const loopStart = view._isFullList ? 0 : Math.max(0, view._winStart - 1);
        const loopEnd = view._isFullList ? n - 1 : Math.min(n - 1, view._winEnd + 1);

        // Clean up previously active/next/BG lines if a seek jumped the window away from them
        const prevIdx = view.lastIdx;
        if (!view._isFullList) {
          if (prevIdx >= 0 && prevIdx < n && (prevIdx < loopStart || prevIdx > loopEnd)) {
            applyLineStateAttrs(els[prevIdx], prevIdx, idx, nextLeadIdx, hidePlayed, hideUpcoming);
            for (let b = prevIdx + 1; b < n && els[b]._isBg && els[b]._parentIdx === prevIdx; b++) {
              if (b < loopStart || b > loopEnd) {
                applyLineStateAttrs(els[b], b, idx, nextLeadIdx, hidePlayed, hideUpcoming);
              }
            }
          }
          const prevNext = view._lastNextIdx;
          if (prevNext >= 0 && prevNext < n && (prevNext < loopStart || prevNext > loopEnd)) {
            applyLineStateAttrs(els[prevNext], prevNext, idx, nextLeadIdx, hidePlayed, hideUpcoming);
          }
        }

        for (let i = loopStart; i <= loopEnd; i++) {
          applyLineStateAttrs(els[i], i, idx, nextLeadIdx, hidePlayed, hideUpcoming);
        }

        view._lastNextIdx = nextLeadIdx;
        view.lastIdx = idx;
      }

      if ((needsLineUpdate || manualJustExpired) && targetScrollEl && !paused) {
        if (preMeasuredTop >= 0) {
          container.scrollTo({ top: preMeasuredTop, behavior: 'smooth' });
        } else {
          requestAnimationFrame(() => {
            if (targetScrollEl.isConnected) scrollLineIntoCenter(container, targetScrollEl);
          });
        }
      }
    }

    const dots = view._dotsEl || container.querySelector('.lyric-dots');
    if (dots) {
      const isIntroGap = gap && gap.afterLineIndex === -1;
      if (gap && ((idx >= 0 && els[idx]) || isIntroGap)) {
        const progress = Math.max(0, Math.min(1, (time - gap.start) / Math.max(0.01, gap.end - gap.start)));
        const filled = Math.min(3, Math.round(progress * 3));
        if (dots.classList.contains('hidden')) dots.classList.remove('hidden');
        const label = `Instrumental break, ${filled} of 3`;
        if (dots.getAttribute('aria-label') !== label) dots.setAttribute('aria-label', label);
        const dotNodes = dots._dotNodes || (dots._dotNodes = Array.from(dots.querySelectorAll('.lyric-dot')));
        for (let di = 0; di < dotNodes.length; di++) {
          const shouldFill = di < filled;
          if (dotNodes[di].classList.contains('lyric-dot-filled') !== shouldFill) {
            dotNodes[di].classList.toggle('lyric-dot-filled', shouldFill);
          }
        }
        if (isIntroGap) {
          if (els[0]?.isConnected) {
            const firstTarget = els[0]._partEl || els[0];
            if (firstTarget.previousElementSibling !== dots) firstTarget.before(dots);
          }
        } else if (els[idx]?.isConnected && els[idx].nextElementSibling !== dots) {
          els[idx].after(dots);
        }
      } else {
        if (!dots.classList.contains('hidden')) dots.classList.add('hidden');
        if (dots.hasAttribute('aria-label')) dots.removeAttribute('aria-label');
      }
    }

    const sweepLineWords = (lineEl) => {
      const isBgRow = lineEl._isBg !== undefined ? lineEl._isBg : lineEl.classList.contains('lyric-line-bg');
      const spans = lineEl._wordSpans;
      if (Array.isArray(spans)) {
        if (spans.length === 0) return;
        for (let k = 0; k < spans.length; k++) {
          const { wrapEl, fill, start, end } = spans[k];
          if (!fill) continue;
          const progress = Math.max(0, Math.min(1, (time - start) / Math.max(0.04, end - start)));
          const maskPos = `${((1 - progress) * 100).toFixed(2)}% 0`;
          fill.style.webkitMaskPosition = maskPos;
          fill.style.maskPosition = maskPos;
          fill.style.clipPath = `inset(0 ${(1 - progress) * 100}% 0 0)`;
          const sung = !isBgRow && progress > 0.05;
          if ((wrapEl.dataset.sung === 'true') !== sung) {
            if (sung) wrapEl.dataset.sung = 'true';
            else delete wrapEl.dataset.sung;
          }
        }
        return;
      }
      lineEl.querySelectorAll('[data-word-span]').forEach((wrapEl) => {
        const fill = wrapEl.querySelector('[data-word-fill]');
        if (!fill) return;
        const start = parseFloat(wrapEl.getAttribute('data-t') || '0');
        const end = parseFloat(wrapEl.getAttribute('data-end') || '0');
        const progress = Math.max(0, Math.min(1, (time - start) / Math.max(0.04, end - start)));
        const maskPos = `${((1 - progress) * 100).toFixed(2)}% 0`;
        fill.style.webkitMaskPosition = maskPos;
        fill.style.maskPosition = maskPos;
        fill.style.clipPath = `inset(0 ${(1 - progress) * 100}% 0 0)`;
        if (!isBgRow && progress > 0.05) wrapEl.setAttribute('data-sung', 'true');
        else wrapEl.removeAttribute('data-sung');
      });
    };

    const activeEl = idx >= 0 ? els[idx] : null;
    if (activeEl) sweepLineWords(activeEl);

    // Also sweep open background vocal lines and any simultaneously overlapping
    // duet/vocal-split lines whose active time window contains `time`.
    const sweepStart = view._isFullList ? 0 : Math.max(0, view._winStart);
    const sweepEnd = view._isFullList ? els.length - 1 : Math.min(els.length - 1, view._winEnd);
    for (let i = sweepStart; i <= sweepEnd; i++) {
      const el = els[i];
      if (i === idx) {
        if (el.dataset.coactive === 'true') delete el.dataset.coactive;
        continue;
      }
      const isBg = el._isBg !== undefined ? el._isBg : el.classList.contains('lyric-line-bg');
      const isBgOpen = el.dataset.bgOpen === 'true' || el.classList.contains('lyric-line-bg-open');
      const lineStart = el._lineStart !== undefined ? el._lineStart : parseFloat(el.getAttribute('data-line-start') || '0');
      const lineEnd = el._lineEnd !== undefined ? el._lineEnd : parseFloat(el.getAttribute('data-line-end') || '0');
      const isOverlappingLead =
        !isBg &&
        lineEnd > lineStart &&
        time >= lineStart &&
        time <= lineEnd + 0.15;
      if ((el.dataset.coactive === 'true') !== isOverlappingLead) {
        if (isOverlappingLead) el.dataset.coactive = 'true';
        else delete el.dataset.coactive;
      }
      if (isBgOpen || isOverlappingLead) {
        sweepLineWords(el);
      }
    }
  }
}

function lyricsFrameLoop() {
  if (audioEngine?.isPlaying && anyLyricsVisible()) syncLyrics(false);
  requestAnimationFrame(lyricsFrameLoop);
}

// ============================================================================
// Listening Room (Fullscreen Signature View + OKLCH Ambient Mesh)
// ============================================================================
let sigIdleTimer = null;

function wakeSignatureChrome() {
  const modal = $('signature-modal');
  if (!modal) return;
  modal.classList.remove('signature-idle');
  if (sigIdleTimer) clearTimeout(sigIdleTimer);
  const idleSec = Number(fullscreenStudioConfig.hudIdleSec);
  if (idleSec > 0 && state.signatureOpen && audioEngine?.isPlaying && !state.lyricsSourceModalOpen && !state.settingsOpen) {
    sigIdleTimer = setTimeout(() => {
      if (state.signatureOpen && audioEngine?.isPlaying && !state.lyricsSourceModalOpen && !state.settingsOpen) {
        modal.classList.add('signature-idle');
      }
    }, idleSec * 1000);
  }
}

function setSignatureFocusMode(mode = 'split') {
  const valid = mode === 'lyrics-only' || mode === 'cover-only' ? mode : 'split';
  state.sigFocusMode = valid;
  const modal = $('signature-modal');
  if (modal) modal.setAttribute('data-sig-focus', valid);
  $('sig-restore-split-btn')?.setAttribute('aria-pressed', String(valid === 'split'));
  $('sig-toggle-cover-btn')?.setAttribute('aria-pressed', String(valid === 'lyrics-only'));
  $('sig-toggle-lyrics-btn')?.setAttribute('aria-pressed', String(valid === 'cover-only'));
  wakeSignatureChrome();
  window.MotionCover?.mount($('sig-artwork-state'), {
    song: audioEngine?.currentSong || null,
    isPlaying: Boolean(audioEngine?.isPlaying),
    suspended: !state.signatureOpen || valid === 'lyrics-only',
  });
  if (state.signatureOpen && valid !== 'cover-only') {
    ensureLyrics(false);
    renderAllLyrics();
    requestAnimationFrame(() => syncLyrics(true));
  }
}

function openSignatureView(initialFocus = null) {
  const modal = $('signature-modal');
  if (!modal) return;
  state.signatureOpen = true;
  if (initialFocus === 'lyrics-only' && fullscreenStudioConfig.layout !== '2') {
    fullscreenStudioConfig.layout = '2';
    saveFullscreenStudioConfig();
  }
  applyFullscreenStudioConfig();
  const focusMode = typeof initialFocus === 'string' && initialFocus ? initialFocus : (state.sigFocusMode || 'split');
  setSignatureFocusMode(focusMode);
  modal.classList.remove('hidden');
  if (window.PlenripAnimations?.openSignatureModal) {
    try {
      window.PlenripAnimations.openSignatureModal(modal);
    } catch {
      show(modal, true);
    }
  } else {
    show(modal, true);
  }
  updateSignatureMetadataUI(true);
  renderFullscreenQueue();
  renderFullscreenCarousel();
  updateFullscreenL5LyricPill();
  const sigVol = $('sig-volume-slider');
  if (sigVol) {
    sigVol.value = String(audioEngine.volume);
    updateSliderFill(sigVol);
  }
  setIcon($('sig-icon-volume'), audioEngine.volume === 0 ? 'volume-x' : audioEngine.volume < 0.5 ? 'volume-1' : 'volume-2');
  wakeSignatureChrome();
  syncFullscreenMotionLoop();
  if (typeof syncProceduralBackgrounds === 'function') syncProceduralBackgrounds();
  if (fullscreenStudioConfig.layout === '2' || fullscreenStudioConfig.layout === '3' || (fullscreenStudioConfig.layout === '1' && fullscreenStudioConfig.l1Tab === 'lyrics')) {
    ensureLyrics(false);
    renderAllLyrics();
  }
  refreshIcons();
}

function closeSignatureView() {
  if (!state.signatureOpen && $('signature-modal')?.classList.contains('hidden')) return;
  state.signatureOpen = false;
  const modal = $('signature-modal');
  modal?.classList.remove('signature-idle');
  if (sigIdleTimer) clearTimeout(sigIdleTimer);
  syncFullscreenMotionLoop();
  if (typeof syncProceduralBackgrounds === 'function') syncProceduralBackgrounds();
  if (window.PlenripAnimations?.closeSignatureModal) {
    window.PlenripAnimations.closeSignatureModal(modal);
  } else {
    show(modal, false);
  }
  closeLyricsSourceModal();
  window.MotionCover?.mount($('sig-artwork-state'), {
    song: audioEngine?.currentSong || null,
    isPlaying: Boolean(audioEngine?.isPlaying),
    suspended: true,
  });
}

let lastSigCoverId = null;

function updateLyricsOffsetDisplays() {
  const song = audioEngine?.currentSong;
  const offset = song ? lyricsManager.getTrackOffset(song.id) : 0;
  const text = `${offset >= 0 ? '+' : ''}${offset.toFixed(1)}s`;
  const sig = $('sig-offset-value');
  if (sig) sig.textContent = text;
  const np = $('np-offset-value');
  if (np) np.textContent = text;
  const npControls = $('np-offset-controls');
  if (npControls) {
    const showNp = Boolean(song) && state.route === 'now-playing' && state.npTab === 'lyrics';
    npControls.classList.toggle('hidden', !showNp);
    npControls.classList.toggle('flex', showNp);
  }
}

function updateSignatureMetadataUI(force = false) {
  const song = audioEngine?.currentSong;
  if (!$('sig-title')) return;
  if (!song) {
    $('sig-title').textContent = 'No Track Playing';
    $('sig-artist').textContent = '-';
    $('sig-album').textContent = '';
    if ($('sig-compact-title')) $('sig-compact-title').textContent = 'No Track Playing';
    if ($('sig-compact-artist')) $('sig-compact-artist').textContent = '-';
    if ($('sig-float-title')) $('sig-float-title').textContent = 'No Track Playing';
    if ($('sig-float-artist')) $('sig-float-artist').textContent = '-';
    if ($('sig-dock-title')) $('sig-dock-title').textContent = 'No Track Playing';
    if ($('sig-dock-artist')) $('sig-dock-artist').textContent = '-';
    if ($('sig-dock-cover-img')) {
      $('sig-dock-cover-img').classList.add('hidden');
      $('sig-dock-cover-img').removeAttribute('src');
    }
    if ($('sig-dock-cover-fb')) $('sig-dock-cover-fb').classList.remove('hidden');
    if ($('sig-l3-title')) $('sig-l3-title').textContent = 'No Track Playing';
    if ($('sig-l3-artist')) $('sig-l3-artist').textContent = '-';
    if ($('sig-l3-cover-img')) {
      $('sig-l3-cover-img').classList.add('hidden');
      $('sig-l3-cover-img').removeAttribute('src');
    }
    if ($('sig-l3-cover-fb')) $('sig-l3-cover-fb').classList.remove('hidden');
    updateFullscreenBackdropLayers(null);
    renderFullscreenCarousel();
    updateFullscreenL5LyricPill();
    return;
  }
  $('sig-title').innerHTML = titleHtml(song.title || 'Untitled Track', song.artist);
  $('sig-artist').textContent = song.artist || 'Unknown Artist';
  $('sig-album').textContent = song.album || '';
  if ($('sig-compact-title')) $('sig-compact-title').innerHTML = titleHtml(song.title || 'Untitled Track', song.artist);
  if ($('sig-compact-artist')) $('sig-compact-artist').textContent = song.artist || 'Unknown Artist';
  if ($('sig-float-title')) $('sig-float-title').innerHTML = titleHtml(song.title || 'Untitled Track', song.artist);
  if ($('sig-float-artist')) $('sig-float-artist').textContent = song.artist || 'Unknown Artist';
  if ($('sig-dock-title')) $('sig-dock-title').innerHTML = titleHtml(song.title || 'Untitled Track', song.artist);
  if ($('sig-dock-artist')) $('sig-dock-artist').textContent = song.artist || 'Unknown Artist';
  if ($('sig-l3-title')) $('sig-l3-title').innerHTML = titleHtml(song.title || 'Untitled Track', song.artist);
  if ($('sig-l3-artist')) $('sig-l3-artist').textContent = song.artist || 'Unknown Artist';
  const offset = lyricsManager.getTrackOffset(song.id);
  if ($('sig-offset-value')) $('sig-offset-value').textContent = `${offset >= 0 ? '+' : ''}${offset.toFixed(1)}s`;

  if (force || lastSigCoverId !== song.id) {
    const shouldFade = !force && lastSigCoverId !== null && lastSigCoverId !== song.id;
    lastSigCoverId = song.id;
    attachCoverImage($('sig-cover-img'), $('sig-cover-fallback'), song.coverArt || song.albumId, song.id, 1200, {
      animateFade: shouldFade,
    });
    attachCoverImage($('sig-compact-cover-img'), $('sig-compact-cover-fallback'), song.coverArt || song.albumId, song.id, 96);
    attachCoverImage($('sig-float-cover-img'), $('sig-float-cover-fb'), song.coverArt || song.albumId, song.id, 120);
    attachCoverImage($('sig-dock-cover-img'), $('sig-dock-cover-fb'), song.coverArt || song.albumId, song.id, 120);
    attachCoverImage($('sig-l3-cover-img'), $('sig-l3-cover-fb'), song.coverArt || song.albumId, song.id, 1200, {
      animateFade: shouldFade,
    });
    updateFullscreenBackdropLayers(song);
    const backdrop = $('sig-backdrop-art');
    const coverId = song.coverArt || song.albumId;
    if (backdrop && coverId) {
      backdrop.style.backgroundImage = `url("${client.getCoverArtUrl(coverId, 1200)}")`;
      backdrop.style.backgroundSize = 'cover';
      backdrop.style.backgroundPosition = 'center';
      if (!$('sig-ambient-mesh-a')?.style.opacity && !$('sig-ambient-mesh-b')?.style.opacity) {
        backdrop.style.opacity = '';
      }
    }
    void applyAmbientMeshForSong(song, 'sig');
  }
  if (state.signatureOpen) {
    renderFullscreenQueue();
    renderFullscreenCarousel();
    updateFullscreenL5LyricPill();
  }
  window.MotionCover?.mount($('sig-artwork-state'), {
    song,
    isPlaying: Boolean(audioEngine?.isPlaying),
    suspended: !state.signatureOpen || state.sigFocusMode === 'lyrics-only',
  });
}

function updateSignatureLyricsChrome() {
  const badge = $('sig-provider-badge');
  const offsetControls = $('sig-offset-controls');
  if (!badge) return;
  const L = state.lyrics;
  const res = L.result;
  if (L.loading) badge.textContent = 'LOADING...';
  else if (!res || res.status !== 'ok') badge.textContent = res ? `${(res.providerName || 'AUTO').toUpperCase()} · NOT FOUND` : 'AUTO';
  else {
    const kind = res.hasWordSync ? 'WORD SYNC' : res.kind === 'synced' ? 'SYNCED' : 'PLAIN';
    badge.textContent = `${res.providerName.toUpperCase()} · ${kind}`;
  }
  const synced = res?.status === 'ok' && res.kind === 'synced';
  if (offsetControls) {
    offsetControls.classList.toggle('hidden', !synced);
    if (synced) offsetControls.classList.add('flex');
  }
}

// ============================================================================
// Lyrics Source Modal (7 Providers + Manual LRCLIB Search)
// ============================================================================
function currentLyricsRequest(song) {
  return {
    trackId: song.id,
    title: song.title || '',
    artist: song.artist || '',
    album: song.album || '',
    durationSeconds: song.duration || 0,
  };
}

function openLyricsSourceModal() {
  const song = audioEngine?.currentSong;
  if (!song) {
    showToast('Play a track first to configure its lyrics source.');
    return;
  }
  state.lyricsSourceModalOpen = true;
  const modal = $('lyrics-source-modal');
  if (window.PlenripAnimations?.openModal) {
    window.PlenripAnimations.openModal(modal);
  } else {
    show(modal, true);
  }
  $('lyrics-manual-title').value = song.title || '';
  $('lyrics-manual-artist').value = song.artist || '';
  $('lyrics-manual-results-list').innerHTML = '';
  probeProviders(song, false);
}

function closeLyricsSourceModal() {
  state.lyricsSourceModalOpen = false;
  const modal = $('lyrics-source-modal');
  if (window.PlenripAnimations?.closeModal) {
    window.PlenripAnimations.closeModal(modal);
  } else {
    show(modal, false);
  }
}

function probeProviders(song, force) {
  state.providerProbes = {};
  LYRICS_PROVIDERS_META.forEach((p) => (state.providerProbes[p.id] = { status: 'checking' }));
  renderProviderList(song);
  lyricsManager.probeAll(
    currentLyricsRequest(song),
    (id, res) => {
      state.providerProbes[id] = res;
      if (state.lyricsSourceModalOpen) renderProviderList(song);
    },
    { force }
  );
}

function renderProviderList(song) {
  const list = $('lyrics-providers-status-list');
  if (!list || !song) return;
  const override = lyricsManager.getTrackProviderOverride(song.id);
  list.innerHTML = '';

  const choose = (id) => {
    lyricsManager.setTrackProviderOverride(song.id, id);
    closeLyricsSourceModal();
    ensureLyrics(true);
  };

  const auto = document.createElement('button');
  auto.type = 'button';
  auto.className = `w-full px-3 py-2.5 border text-left flex items-center justify-between text-xs transition-colors ${override === 'auto' ? 'bg-zinc-800 border-emerald-400' : 'bg-zinc-950 border-zinc-700 hover:border-zinc-500'
    }`;
  auto.innerHTML = `
      <div>
        <div class="font-semibold text-zinc-100">Automatic</div>
        <div class="text-[11px] font-mono text-zinc-400">Best match: word sync, then line sync, then plain (priority order)</div>
      </div>
      <span class="px-2 py-0.5 border border-zinc-700 text-[10px] font-mono text-emerald-400">AUTO</span>`;
  auto.addEventListener('click', () => choose('auto'));
  list.appendChild(auto);

  for (const meta of LYRICS_PROVIDERS_META) {
    const probe = state.providerProbes[meta.id] || { status: 'checking' };
    let badge;
    if (probe.status === 'checking') badge = '<span class="text-[11px] font-mono text-zinc-400">Checking...</span>';
    else if (probe.status === 'ok') {
      const kind = probe.hasWordSync ? 'Word sync' : probe.kind === 'synced' ? 'Synced' : 'Plain';
      badge = `<span class="px-2 py-0.5 border border-emerald-400 text-[10px] font-mono text-emerald-400">Available (${kind})</span>`;
    } else if (probe.status === 'not_found') badge = '<span class="text-[11px] font-mono text-zinc-400">Not found</span>';
    else badge = '<span class="text-[11px] font-mono text-[#f0605a]">Unreachable</span>';

    const row = document.createElement('div');
    row.className = `w-full px-3 py-2.5 border flex items-center justify-between gap-2 text-xs transition-colors ${override === meta.id ? 'bg-zinc-800 border-emerald-400' : 'bg-zinc-950 border-zinc-700'
      }`;
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'flex-1 text-left flex items-center justify-between gap-2';
    pick.innerHTML = `<span class="font-medium text-zinc-100">${escapeHtml(meta.name)}</span>${badge}`;
    pick.addEventListener('click', () => choose(meta.id));
    row.appendChild(pick);

    if (probe.status === 'unreachable') {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'px-2 py-1 border border-zinc-600 text-[10px] font-mono text-zinc-100 hover:border-emerald-400';
      retry.textContent = 'RETRY';
      retry.addEventListener('click', async (e) => {
        e.stopPropagation();
        state.providerProbes[meta.id] = { status: 'checking' };
        renderProviderList(song);
        state.providerProbes[meta.id] = await lyricsManager.fetchFromProvider(meta.id, currentLyricsRequest(song), { force: true });
        renderProviderList(song);
      });
      row.appendChild(retry);
    }
    list.appendChild(row);
  }
}

async function runManualLyricsSearch() {
  const song = audioEngine?.currentSong;
  if (!song) return;
  const title = $('lyrics-manual-title').value.trim();
  const artist = $('lyrics-manual-artist').value.trim();
  const results = $('lyrics-manual-results-list');
  results.innerHTML = '<div class="py-2 text-xs font-mono text-zinc-400">Searching LRCLIB...</div>';
  const candidates = await lyricsManager.searchLrcLibManual(`${title} ${artist}`);
  results.innerHTML = '';
  if (candidates.length === 0) {
    results.innerHTML = '<div class="py-2 text-xs font-mono text-zinc-400">No results.</div>';
    return;
  }
  candidates.forEach((c) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'w-full px-3 py-2 border border-zinc-700 bg-zinc-950 hover:border-emerald-400 text-left flex items-center justify-between gap-2 text-xs mt-1.5';
    btn.innerHTML = `
        <span class="min-w-0">
          <span class="block truncate text-zinc-100">${escapeHtml(c.trackName || '')} - ${escapeHtml(c.artistName || '')}</span>
          <span class="block text-[11px] font-mono text-zinc-400">${escapeHtml(c.albumName || '')} · ${formatDuration(c.duration)}</span>
        </span>
        <span class="shrink-0 text-[10px] font-mono ${c.syncedLyrics ? 'text-emerald-400' : 'text-zinc-400'}">${c.syncedLyrics ? 'SYNCED' : 'PLAIN'}</span>`;
    btn.addEventListener('click', () => {
      const L = state.lyrics;
      L.trackId = song.id;
      L.loading = false;
      L.result = lyricsManager.applyManualLrcLibCandidate(c);
      L.romaji = null;
      L.en = null;
      closeLyricsSourceModal();
      renderAllLyrics();
      if (L.result.lines && hasJapaneseScript(L.result.lines) && (lyricsManager.getShowRomaji() || lyricsManager.getShowTranslated())) prepareReadings();
    });
    results.appendChild(btn);
  });
}

// ============================================================================
// Now Playing View (Resizable Split Rail + OKLCH 3-Blob Ambient Mesh)
// ============================================================================
function applyNpRailWidth() {
  const rail = $('np-right-rail');
  if (rail && window.innerWidth >= 1024) {
    rail.style.width = `${state.npRailWidth}px`;
  }
}

function setNpTab(tab) {
  state.npTab = tab;
  if (tab === 'queue' || tab === 'lyrics') {
    state.npLastActiveTab = tab;
  }
  const collapsed = tab === 'none';
  const rail = $('np-right-rail');
  if (rail) {
    rail.classList.toggle('hidden', collapsed);
    rail.classList.toggle('flex', !collapsed);
  }
  const toggleRailBtn = $('np-toggle-rail-btn');
  const restoreRailBtn = $('np-restore-rail-btn');
  if (toggleRailBtn) {
    toggleRailBtn.classList.toggle('hidden', collapsed);
    toggleRailBtn.classList.toggle('inline-flex', !collapsed);
  }
  if (restoreRailBtn) {
    restoreRailBtn.classList.toggle('hidden', !collapsed);
    restoreRailBtn.classList.toggle('inline-flex', collapsed);
  }

  const queueActive = tab === 'queue';
  const lyricsActive = tab === 'lyrics';
  show($('np-panel-queue'), queueActive);
  const lyricsPanel = $('np-panel-lyrics');
  if (lyricsPanel) {
    lyricsPanel.classList.toggle('hidden', !lyricsActive);
    lyricsPanel.classList.toggle('flex', lyricsActive);
  }
  const style = (btn, active) => {
    if (!btn) return;
    btn.classList.toggle('bg-zinc-800', active);
    btn.classList.toggle('text-zinc-100', active);
    btn.classList.toggle('border-zinc-600', active);
    btn.classList.toggle('text-zinc-400', !active);
    btn.classList.toggle('border-transparent', !active);
  };
  style($('np-tab-queue'), queueActive);
  style($('np-tab-lyrics'), lyricsActive);
  show($('np-clear-queue-btn'), queueActive);
  updateLyricsOffsetDisplays();
  renderQueueViews(true);
  updateLyricsVisibilityDependents();
  if (lyricsActive) renderAllLyrics();
}

function setNpMobileOverlay(kind) {
  state.npMobileOverlay = state.npMobileOverlay === kind ? null : kind;
  const panel = $('np-mobile-overlay-panel');
  const open = Boolean(state.npMobileOverlay);
  panel.classList.toggle('hidden', !open);
  panel.classList.toggle('flex', open);
  const styleMobileTab = (id, active) => {
    const el = $(id);
    if (!el) return;
    el.classList.toggle('text-zinc-100', active);
    el.classList.toggle('font-medium', active);
    el.classList.toggle('border-zinc-100', active);
    el.classList.toggle('text-zinc-400', !active);
    el.classList.toggle('border-transparent', !active);
  };
  styleMobileTab('np-mobile-btn-queue', state.npMobileOverlay === 'queue');
  styleMobileTab('np-mobile-btn-lyrics', state.npMobileOverlay === 'lyrics');
  $('np-mobile-overlay-title').textContent = state.npMobileOverlay === 'queue' ? 'Queue' : 'Lyrics';
  if (state.npMobileOverlay === 'queue') {
    show($('np-mobile-lyrics-mode-group'), false);
    renderQueueViews(true);
  } else if (state.npMobileOverlay === 'lyrics') {
    updateLyricsVisibilityDependents();
    renderAllLyrics();
  }
}

let lastNpTrackId = null;

function renderNowPlaying() {
  if (!$('view-now-playing')) return;
  applyNpRailWidth();
  const song = audioEngine?.currentSong;
  show($('np-empty-state'), !song);
  $('np-empty-state')?.classList.toggle('flex', !song);
  show($('np-active-state'), Boolean(song));
  if (!song) return;

  $('np-title').innerHTML = titleHtml(song.title || 'Untitled', song.artist);
  $('np-artist-btn').textContent = song.artist || 'Unknown Artist';
  $('np-album-btn').textContent = song.album || '';
  $('np-mobile-title').innerHTML = titleHtml(song.title || 'Untitled', song.artist);
  $('np-mobile-artist').textContent = song.artist || 'Unknown Artist';

  if (lastNpTrackId !== song.id) {
    const shouldFade = lastNpTrackId !== null && lastNpTrackId !== song.id;
    lastNpTrackId = song.id;
    attachCoverImage($('np-cover-img'), $('np-cover-fallback'), song.coverArt || song.albumId, song.id, 700, {
      animateFade: shouldFade,
    });
    attachCoverImage($('np-mobile-cover-img'), $('np-mobile-cover-fallback'), song.coverArt || song.albumId, song.id, 700, {
      animateFade: shouldFade,
    });
    const backdrop = $('np-backdrop-art');
    const coverId = song.coverArt || song.albumId;
    if (backdrop && coverId) {
      backdrop.style.backgroundImage = `url("${client.getCoverArtUrl(coverId, 300)}")`;
      backdrop.style.backgroundSize = 'cover';
      backdrop.style.backgroundPosition = 'center';
    } else if (backdrop) {
      backdrop.style.backgroundImage = '';
    }
    void applyAmbientMeshForSong(song, 'np');
  }
  window.MotionCover?.mount($('np-artwork-state'), {
    song,
    isPlaying: Boolean(audioEngine?.isPlaying),
    suspended: state.route !== 'now-playing',
  });
  window.MotionCover?.mount($('np-mobile-artwork-state'), {
    song,
    isPlaying: Boolean(audioEngine?.isPlaying),
    suspended: state.route !== 'now-playing' || Boolean(state.npMobileOverlay),
  });
  setNpTab(state.npTab);
}

// ============================================================================
// Player bar + engine state synchronization
// ============================================================================
let lastPlayerTrackId = null;
let lastTranslationStamp = '';

function updateSliderFill(el) {
  if (!el) return;
  const min = parseFloat(el.min) || 0;
  const max = parseFloat(el.max) || (el.id?.includes('volume') ? 1 : 100);
  const val = parseFloat(el.value) || 0;
  const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
  el.style.setProperty('--range-progress', `${pct}%`);
}

let lastProceduralAudioPlaying = null;

function updatePlayerBarUI() {
  if (!audioEngine) return;
  const song = audioEngine.currentSong;
  const playing = audioEngine.isPlaying;
  syncCustomBgMotionLoops();
  if (lastProceduralAudioPlaying !== playing) {
    lastProceduralAudioPlaying = playing;
    window.ProceduralBgEngine?.notifyPlaybackStateChanged?.();
  }
  if ($('signature-modal')) {
    $('signature-modal').setAttribute('data-fs-playing', playing ? 'true' : 'false');
  }
  syncFullscreenMotionLoop();

  ['icon-play', 'sig-icon-play', 'mobile-mini-play-icon', 'np-mobile-play-icon'].forEach((id) => setIcon($(id), playing ? 'pause' : 'play'));

  const cur = audioEngine.currentTime || 0;
  const dur = audioEngine.duration || song?.duration || 0;
  ['time-current', 'sig-time-current', 'np-mobile-time-current'].forEach((id) => $(id) && ($(id).textContent = formatDuration(cur)));
  ['time-total', 'sig-time-total', 'np-mobile-time-total'].forEach((id) => $(id) && ($(id).textContent = formatDuration(dur)));

  if (!state.scrubbing && !audioEngine.isSeeking) {
    ['seek-slider', 'sig-seek-slider', 'np-mobile-seek'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.max = String(dur > 0 ? dur : 100);
      el.value = String(cur);
      updateSliderFill(el);
    });
  }
  const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
  if ($('mobile-mini-progress')) $('mobile-mini-progress').style.width = `${pct}%`;
  document.querySelectorAll('.song-row[data-active="true"]').forEach((r) => {
    r.style.setProperty('--track-progress', `${pct.toFixed(1)}%`);
  });
  if (typeof maybeSyncDiscordRpc === 'function') maybeSyncDiscordRpc();

  ['btn-shuffle', 'sig-btn-shuffle', 'np-mobile-shuffle'].forEach((id) => {
    const b = $(id);
    if (b) {
      b.classList.toggle('text-emerald-400', audioEngine.shuffle);
      b.classList.toggle('text-zinc-400', !audioEngine.shuffle);
    }
  });
  ['btn-repeat', 'sig-btn-repeat', 'np-mobile-repeat'].forEach((id) => {
    const b = $(id);
    if (b) {
      b.classList.toggle('text-emerald-400', audioEngine.repeatMode !== 'off');
      b.classList.toggle('text-zinc-400', audioEngine.repeatMode === 'off');
    }
  });
  const one = $('repeat-one-badge');
  if (one) {
    one.classList.toggle('hidden', audioEngine.repeatMode !== 'one');
    one.classList.toggle('flex', audioEngine.repeatMode === 'one');
  }

  const vol = $('volume-slider');
  if (vol && document.activeElement !== vol) {
    vol.value = String(audioEngine.volume);
    updateSliderFill(vol);
  }
  setIcon($('icon-volume'), audioEngine.volume === 0 ? 'volume-x' : audioEngine.volume < 0.5 ? 'volume-1' : 'volume-2');

  const sigVol = $('sig-volume-slider');
  if (sigVol && document.activeElement !== sigVol) {
    sigVol.value = String(audioEngine.volume);
    updateSliderFill(sigVol);
  }
  setIcon($('sig-icon-volume'), audioEngine.volume === 0 ? 'volume-x' : audioEngine.volume < 0.5 ? 'volume-1' : 'volume-2');

  renderQueueViews();

  const stamp = `${song?.id}|${titles.isEnabled()}|${song ? titles.getTranslatedTitle(song.title, song.artist) : ''}`;
  if (!song) {
    setPillMarqueeContent($('player-title-btn'), 'No track selected');
    const artistBtn = $('player-artist-btn');
    if (artistBtn) {
      artistBtn.classList.remove('max-w-[45%]');
      artistBtn.classList.add('max-w-full');
      setPillMarqueeContent(artistBtn, 'Select any song or album to begin playback');
    }
    $('player-album-btn')?.classList.add('hidden');
    $('player-album-sep')?.classList.add('hidden');
    const bitrateEl = $('player-bitrate-indicator');
    if (bitrateEl) {
      bitrateEl.textContent = '--';
      bitrateEl.title = 'No track selected';
      bitrateEl.classList.add('opacity-40');
    }
    setPillMarqueeContent($('mobile-mini-title'), 'No track selected');
    setPillMarqueeContent($('mobile-mini-artist'), 'Select a track to play');
    lastPlayerTrackId = null;
    lastTranslationStamp = stamp;
    syncAmbientPausedState();
    window.MotionCover?.unmount($('np-artwork-state'));
    window.MotionCover?.unmount($('np-mobile-artwork-state'));
    window.MotionCover?.unmount($('sig-artwork-state'));
    if (state.route === 'now-playing') renderNowPlaying();
    return;
  }

  const trackChanged = lastPlayerTrackId !== song.id;
  if (trackChanged || stamp !== lastTranslationStamp) {
    lastTranslationStamp = stamp;
    setPillMarqueeContent($('player-title-btn'), titleHtml(song.title || 'Untitled Track', song.artist), { html: true, reset: true });
    const hasAlbum = Boolean(song.album);
    const artistBtn = $('player-artist-btn');
    if (artistBtn) {
      artistBtn.classList.toggle('max-w-[45%]', hasAlbum);
      artistBtn.classList.toggle('max-w-full', !hasAlbum);
      setPillMarqueeContent(artistBtn, song.artist || 'Unknown Artist', { reset: true });
    }
    // Album button (bottom bar): shows the album name and opens the album
    // detail when clicked. Hidden when the song has no album.
    const albumBtn = $('player-album-btn');
    const albumSep = $('player-album-sep');
    if (albumBtn) {
      albumBtn.textContent = song.album || '';
      albumBtn.classList.toggle('hidden', !hasAlbum);
      albumSep?.classList.toggle('hidden', !hasAlbum);
    }
    const bitrateEl = $('player-bitrate-indicator');
    if (bitrateEl) {
      const br = song.bitRate || song.bitrate;
      if (br) {
        bitrateEl.textContent = String(br);
        bitrateEl.title = `Bitrate: ${br} kbps`;
        bitrateEl.classList.remove('opacity-40');
      } else if (song.suffix) {
        bitrateEl.textContent = song.suffix.toUpperCase();
        bitrateEl.title = `Format: ${song.suffix.toUpperCase()}`;
        bitrateEl.classList.remove('opacity-40');
      } else {
        bitrateEl.textContent = '320';
        bitrateEl.title = 'Bitrate: 320 kbps';
        bitrateEl.classList.remove('opacity-40');
      }
    }
    setPillMarqueeContent($('mobile-mini-title'), titleHtml(song.title || 'Untitled Track', song.artist), { html: true, reset: true });
    setPillMarqueeContent($('mobile-mini-artist'), song.artist || 'Unknown Artist', { reset: true });
    queueTranslations([{ title: song.title, artist: song.artist }]);
  }

  const starred = state.starredSongIds.has(song.id);
  // No star in the bottom player bar (Century has none there; the star
  // lives in Now Playing & Listening Room).
  ['np-star-btn', 'np-mobile-star-btn', 'sig-star-btn'].forEach((id) => {
    const b = $(id);
    if (!b) return;
    b.classList.toggle('text-emerald-400', starred);
    b.querySelector('svg, i')?.classList.toggle('fill-current', starred);
  });

  // Subtle artwork pause-scale feedback (Photon SignatureView & NowPlayingView)
  ['np-artwork-state', 'sig-artwork-state'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.classList.toggle('scale-[0.96]', !playing);
    el.classList.toggle('opacity-90', !playing);
  });
  if (state.signatureOpen && !playing) {
    $('signature-modal')?.classList.remove('signature-idle');
  }

  if (trackChanged) {
    lastPlayerTrackId = song.id;
    attachCoverImage($('player-cover-img'), $('player-cover-fallback'), song.coverArt || song.albumId, song.id, 120);
    attachCoverImage($('mobile-mini-cover'), $('mobile-mini-fallback'), song.coverArt || song.albumId, song.id, 120);
    updateSignatureMetadataUI();
    updateDrawerMeta();
    refreshRowHighlights();
    if (anyLyricsVisible()) ensureLyrics(false);
    else {
      state.lyrics.trackId = null;
      state.lyrics.result = null;
    }
    if (state.route === 'now-playing') renderNowPlaying();
  } else {
    // Play / pause state changes only need the row indicators refreshed
    if (lastRowPlayingState !== playing) {
      refreshRowHighlights();
      syncAmbientPausedState();
      window.MotionCover?.mount($('np-artwork-state'), {
        song,
        isPlaying: playing,
        suspended: state.route !== 'now-playing',
      });
      window.MotionCover?.mount($('np-mobile-artwork-state'), {
        song,
        isPlaying: playing,
        suspended: state.route !== 'now-playing' || Boolean(state.npMobileOverlay),
      });
      window.MotionCover?.mount($('sig-artwork-state'), {
        song,
        isPlaying: playing,
        suspended: !state.signatureOpen || state.sigFocusMode === 'lyrics-only',
      });
    }
  }
  lastRowPlayingState = playing;

  if (anyLyricsVisible()) syncLyrics(false);
}

let lastRowPlayingState = null;

// ============================================================================
// Connection banner & Typed Verification
// ============================================================================
function setConnectionError(msg) {
  state.connected = !msg;
  const banner = $('error-banner');
  if (banner) {
    show(banner, Boolean(msg) && state.route !== 'welcome');
    if (msg) $('error-banner-msg').textContent = `${msg}. Verify server URL and credentials in Settings.`;
  }
  const ok = !msg;
  ['settings-server-status-dot', 'settings-tab-server-dot'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.classList.toggle('bg-emerald-400', ok);
    el.classList.toggle('bg-[#f0605a]', !ok);
  });
  const badge = $('settings-ping-badge');
  if (badge) {
    badge.textContent = ok ? 'Connected to Navidrome (Subsonic API v1.16.1)' : `Cannot reach server: ${msg}`;
  }
  if (ok) {
    show($('settings-server-error-box'), false);
  }
}

function classifySubsonicError(err, serverUrl) {
  if (err instanceof SubsonicApiError && err.code === 40) {
    return {
      errorKind: 'auth_failed',
      title: 'Incorrect Username or Password',
      message: 'Check your username and password and try again.',
      focusField: 'pass',
    };
  }
  if (err instanceof SubsonicApiError) {
    return {
      errorKind: 'unknown',
      title: 'Server Error',
      message: err.message || 'The Navidrome server returned an error.',
      focusField: null,
    };
  }
  if (err instanceof SubsonicRequestTimeoutError) {
    return {
      errorKind: 'timeout',
      title: 'Navidrome Server Timed Out',
      message: `No response from ${formatServerHost(serverUrl)} within 15 seconds.`,
      focusField: 'url',
    };
  }
  if (isMixedContentRisk(serverUrl)) {
    return {
      errorKind: 'unreachable',
      title: 'Blocked by Browser Security',
      message: 'This page is loaded over HTTPS, which blocks plain HTTP server URLs. Use https:// for your Navidrome server.',
      focusField: 'url',
    };
  }
  return {
    errorKind: 'unreachable',
    title: 'Navidrome Server Unreachable',
    message: `Could not reach ${formatServerHost(serverUrl)}. Verify the URL and that Navidrome is running.`,
    focusField: 'url',
  };
}

function clearLibraryCachesForReconnect() {
  artistAlbumCoverCache.clear();
  artistImageCache.clear();
  state.artists = null;
  state.songs = null;
  state.songsPromise = null;
  state.albumsByType = {};
  state.mergedAlbums = null;
  state.searchIndex = null;
  state.currentArtist = null;
  state.currentAlbum = null;
  state.currentPlaylist = null;
  state.playlists = [];
  state.favouriteSongs = [];
  state.starredSongIds.clear();
  state.starredAlbumIds.clear();
  state.starredArtistIds.clear();
  Object.values(libraryViews).forEach((v) => {
    if (v?.view) v.view.items = null;
  });
  updateSidebarCounts();
}

async function verifyAndSaveNavidromeConfig({ serverUrl, username, password }) {
  const prevUrl = client.baseUrl;
  const prevUser = client.username;
  const prevPass = client.password;

  const cleanUrl = normalizeServerUrlInput(serverUrl);
  const cleanUser = String(username || '').trim();
  const rawPass = typeof password === 'string' ? password : '';

  if (!cleanUrl || !cleanUser) {
    return {
      ok: false,
      errorKind: 'missing_fields',
      title: 'Missing Required Fields',
      message: 'Server URL and Username are required.',
      focusField: !cleanUrl ? 'url' : 'user',
    };
  }
  if (!isValidHttpUrl(cleanUrl)) {
    return {
      ok: false,
      errorKind: 'invalid_url',
      title: 'Invalid Server URL',
      message: 'Server URL must start with http:// or https://.',
      focusField: 'url',
    };
  }

  const serverOrUserChanged = cleanUrl !== prevUrl || cleanUser !== prevUser;
  const hasNewPass = rawPass.length > 0;
  if ((serverOrUserChanged || !prevPass) && !hasNewPass) {
    if (serverOrUserChanged) {
      try {
        localStorage.removeItem(STORAGE_KEYS.NAVIDROME_PASS);
      } catch {
        // Ignore storage errors
      }
      client.password = '';
    }
    return {
      ok: false,
      errorKind: 'password_required',
      title: 'Password Required',
      message: serverOrUserChanged
        ? 'Enter your password for the updated server or username.'
        : 'Enter your Navidrome password.',
      focusField: 'pass',
    };
  }

  const effectivePass = hasNewPass ? rawPass : prevPass;
  client.baseUrl = cleanUrl;
  client.username = cleanUser;
  client.password = effectivePass;

  try {
    const pingOk = await client.ping({ throwOnError: true, timeoutMs: 15000 });
    if (!pingOk) {
      throw new Error('Ping returned non-ok status');
    }
    client.saveConfig(cleanUrl, cleanUser, effectivePass);
    void ensureServerFeatures(client).catch(() => { });
    if (serverOrUserChanged) {
      clearLibraryCachesForReconnect();
    }
    setConnectionError(null);
    return { ok: true, serverOrUserChanged };
  } catch (err) {
    client.baseUrl = prevUrl;
    client.username = prevUser;
    client.password = prevPass;
    const mapped = classifySubsonicError(err, cleanUrl);
    return { ok: false, ...mapped };
  }
}

async function retryConnection() {
  try {
    const ok = await client.ping({ throwOnError: true, timeoutMs: 15000 });
    if (ok) {
      setConnectionError(null);
      showToast('Connected to Navidrome');
      await Promise.all([syncStarredFromServer(), refreshPlaylistsSidebarAndCache()]);
      state.artists = null;
      state.songs = null;
      state.songsPromise = null;
      state.albumsByType = {};
      state.mergedAlbums = null;
      Object.values(libraryViews).forEach((v) => (v.view.items = null));
      if (state.route !== 'welcome') navigateTo(state.route);
      return true;
    }
  } catch (err) {
    const mapped = classifySubsonicError(err, client.baseUrl);
    setConnectionError(mapped.title);
    showToast(mapped.title);
    return false;
  }
  setConnectionError('Ping failed');
  showToast('Could not connect to server');
  return false;
}

// ============================================================================
// Discord Rich Presence (Zero-App Direct OAuth2 Gateway + Companion Bridge)
// ============================================================================
const DEFAULT_DISCORD_CLIENT_ID = '1577673754211913919';
const DEFAULT_DIRECT_DISCORD_APP_ID = window.PlenripDiscordDirect?.DEFAULT_SOCIAL_SDK_APP_ID || '1577673754211913919';
const LEGACY_DISCORD_CLIENT_IDS = new Set(['1577671121069940807']);
// Retired Social SDK app ID (split so repo searches for the old ID stay clean).
const LEGACY_DIRECT_DISCORD_APP_IDS = new Set(window.PlenripDiscordDirect?.LEGACY_SOCIAL_SDK_APP_IDS || ['13060825' + '44055484426']);

function normalizeDiscordClientId(raw) {
  const clean = String(raw || '').trim();
  if (!clean || LEGACY_DISCORD_CLIENT_IDS.has(clean)) return DEFAULT_DISCORD_CLIENT_ID;
  return clean;
}

function normalizeDirectDiscordAppId(raw) {
  const clean = String(raw || '').trim();
  if (LEGACY_DIRECT_DISCORD_APP_IDS.has(clean)) return DEFAULT_DIRECT_DISCORD_APP_ID;
  return /^\d{17,22}$/.test(clean) ? clean : DEFAULT_DIRECT_DISCORD_APP_ID;
}

function normalizeStatusDisplayType(raw) {
  const n = Number(raw);
  return n === 1 || n === 2 ? n : 0;
}

const DISCORD_RPC_DEFAULTS = {
  enabled: false,
  connectionMode: 'direct', // 'direct' (zero standalone app) | 'bridge' (local IPC companion)
  directAppId: DEFAULT_DIRECT_DISCORD_APP_ID,
  bridgeUrl: 'http://127.0.0.1:6463',
  clientId: DEFAULT_DISCORD_CLIENT_ID,
  activityType: 'listening',
  statusDisplayType: 0,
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
};

function readSavedDiscordRpcConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.DISCORD_RPC) || 'null');
    if (raw && typeof raw === 'object') {
      const rawClientId = String(raw.clientId || '').trim();
      const migratedClientId = normalizeDiscordClientId(rawClientId);
      const merged = {
        ...DISCORD_RPC_DEFAULTS,
        ...raw,
        connectionMode: raw.connectionMode === 'bridge' ? 'bridge' : 'direct',
        directAppId: normalizeDirectDiscordAppId(raw.directAppId),
        clientId: migratedClientId,
        statusDisplayType: normalizeStatusDisplayType(raw.statusDisplayType),
        enabled: raw.enabled === true,
      };
      const rawDirectAppId = String(raw.directAppId || '').trim();
      if (!rawClientId || LEGACY_DISCORD_CLIENT_IDS.has(rawClientId) || rawDirectAppId !== merged.directAppId) {
        try {
          localStorage.setItem(STORAGE_KEYS.DISCORD_RPC, JSON.stringify(merged));
        } catch {
          // Ignore storage write errors
        }
      }
      return merged;
    }
  } catch {
    // Ignore parse error
  }
  return { ...DISCORD_RPC_DEFAULTS };
}

function saveDiscordRpcConfig() {
  const cfg = state.discordRpc;
  try {
    localStorage.setItem(STORAGE_KEYS.DISCORD_RPC, JSON.stringify({
      enabled: Boolean(cfg.enabled),
      connectionMode: cfg.connectionMode === 'bridge' ? 'bridge' : 'direct',
      directAppId: normalizeDirectDiscordAppId(cfg.directAppId),
      bridgeUrl: cfg.bridgeUrl || DISCORD_RPC_DEFAULTS.bridgeUrl,
      clientId: normalizeDiscordClientId(cfg.clientId),
      activityType: cfg.activityType === 'playing' ? 'playing' : 'listening',
      statusDisplayType: normalizeStatusDisplayType(cfg.statusDisplayType),
      detailsTemplate: cfg.detailsTemplate ?? '{title}',
      stateTemplate: cfg.stateTemplate ?? 'by {artist}',
      appName: cfg.appName || 'Plenrip Audio',
      username: cfg.username || '',
      showArtist: cfg.showArtist !== false,
      showAlbum: cfg.showAlbum !== false,
      showAppName: cfg.showAppName !== false,
      showUsername: cfg.showUsername !== false,
      showCover: cfg.showCover !== false,
      showTimestamps: cfg.showTimestamps !== false,
      pauseBehavior: cfg.pauseBehavior === 'show' ? 'show' : 'clear',
    }));
  } catch {
    // Ignore
  }
}

// Hydrate initial persisted Discord RPC settings (always defaults to enabled: false on first run)
Object.assign(state.discordRpc, readSavedDiscordRpcConfig());

function formatDiscordTemplate(tpl, ctx) {
  let out = String(tpl || '');
  const tokens = {
    '{title}': ctx.title || '',
    '{artist}': ctx.showArtist && ctx.artist ? ctx.artist : '',
    '{album}': ctx.showAlbum && ctx.album ? ctx.album : '',
    '{username}': ctx.showUsername && ctx.username ? ctx.username : '',
  };
  for (const [k, v] of Object.entries(tokens)) {
    out = out.split(k).join(v);
  }
  // Strip dangling separators if an optional token evaluated empty
  out = out
    .replace(/^\s*(?:by|on|at|—|-|·|\|)\s+/i, '')
    .replace(/\s+(?:by|on|at|—|-|·|\|)\s*$/i, '')
    .replace(/\s+(?:—|-|·|\|)\s+(?:—|-|·|\|)\s+/g, ' · ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return out;
}

let discordLastSyncKey = '';
let discordLastSyncAt = 0;
let discordLastStartSec = 0;

function buildCurrentDiscordPayload() {
  const cfg = state.discordRpc;
  const song = audioEngine?.currentSong;
  if (!song) return null;

  const paused = !audioEngine.isPlaying;
  const username = (cfg.username || client?.username || 'Listener').trim();
  const ctx = {
    title: song.title || 'Untitled',
    artist: song.artist || '',
    album: song.album || '',
    username,
    showArtist: cfg.showArtist !== false,
    showAlbum: cfg.showAlbum !== false,
    showUsername: cfg.showUsername !== false,
  };

  let details = formatDiscordTemplate(cfg.detailsTemplate || '{title}', ctx) || (song.title || 'Plenrip Audio');
  const stateLine = formatDiscordTemplate(cfg.stateTemplate || '', ctx);
  if (paused && cfg.pauseBehavior === 'show' && !details.startsWith('⏸')) {
    details = `⏸ ${details}`;
  }

  const dur = audioEngine.duration || song.duration || 0;
  const cur = audioEngine.currentTime || 0;
  const nowSec = Math.floor(Date.now() / 1000);
  const startSec = Math.max(0, Math.round(nowSec - cur));
  const endSec = dur > 0 ? Math.round(startSec + dur) : undefined;
  const appLabel = cfg.showAppName !== false ? (cfg.appName || 'Plenrip Audio') : '';
  const coverId = song.coverArt || song.albumId || '';
  const fallbackCoverUrl = coverId && client?.getCoverArtUrl ? client.getCoverArtUrl(coverId, 512) : '';

  return {
    clientId: normalizeDiscordClientId(cfg.clientId),
    activityType: cfg.activityType === 'playing' ? 'playing' : 'listening',
    statusDisplayType: normalizeStatusDisplayType(cfg.statusDisplayType),
    details,
    state: stateLine,
    largeText: cfg.showAlbum !== false ? (song.album || '') : '',
    smallText: appLabel,
    trackTitle: song.title || '',
    artist: song.artist || '',
    album: song.album || '',
    coverUrl: '',
    fallbackCoverUrl,
    showCover: cfg.showCover !== false,
    showTimestamps: cfg.showTimestamps !== false,
    startTimestamp: cfg.showTimestamps !== false && !paused ? startSec : undefined,
    endTimestamp: cfg.showTimestamps !== false && !paused ? endSec : undefined,
    paused,
    pauseBehavior: cfg.pauseBehavior === 'show' ? 'show' : 'clear',
  };
}

function renderDiscordPreview() {
  const cfg = state.discordRpc;
  const song = audioEngine?.currentSong || {
    title: 'Midnight City',
    artist: 'M83',
    album: "Hurry Up, We're Dreaming",
    duration: 243,
    id: '__sample__',
  };
  const usingSample = !audioEngine?.currentSong;
  const isPaused = !usingSample && !audioEngine?.isPlaying;
  const clearedWhilePaused = isPaused && cfg.pauseBehavior === 'clear';

  const username = (cfg.username || client?.username || 'Listener').trim();
  const ctx = {
    title: song.title || 'Untitled',
    artist: song.artist || '',
    album: song.album || '',
    username,
    showArtist: cfg.showArtist !== false,
    showAlbum: cfg.showAlbum !== false,
    showUsername: cfg.showUsername !== false,
  };

  const line1 = formatDiscordTemplate(cfg.detailsTemplate || '{title}', ctx) || song.title || 'Plenrip Audio';
  const line2 = formatDiscordTemplate(cfg.stateTemplate || '', ctx);
  const line3 = cfg.showAlbum !== false ? (song.album || '') : '';

  const appDisplay = cfg.showAppName !== false && (cfg.appName || '').trim()
    ? cfg.appName.trim()
    : 'Music';
  const displayType = normalizeStatusDisplayType(cfg.statusDisplayType);
  const headerSubject = displayType === 1
    ? (line2 || song.artist || appDisplay)
    : displayType === 2
      ? (line1 || song.title || appDisplay)
      : appDisplay;
  const headerEl = $('discord-preview-header');
  if (headerEl) {
    headerEl.textContent = cfg.activityType === 'playing'
      ? `Playing ${headerSubject}`
      : `Listening to ${headerSubject}`;
  }

  const pauseBadge = $('discord-preview-pause-badge');
  if (pauseBadge) show(pauseBadge, isPaused && cfg.pauseBehavior === 'show');

  const bodyEl = $('discord-preview-body');
  const tsEl = $('discord-preview-timestamps');
  const clearedEl = $('discord-preview-cleared-note');
  if (bodyEl) show(bodyEl, !clearedWhilePaused);
  if (clearedEl) show(clearedEl, clearedWhilePaused);
  if (tsEl) show(tsEl, !clearedWhilePaused && cfg.showTimestamps !== false && (!isPaused || usingSample));

  if (clearedWhilePaused) return;

  if ($('discord-preview-line1')) $('discord-preview-line1').textContent = (isPaused && cfg.pauseBehavior === 'show' ? '⏸ ' : '') + line1;
  if ($('discord-preview-line2')) {
    $('discord-preview-line2').textContent = line2;
    show($('discord-preview-line2'), Boolean(line2));
  }
  if ($('discord-preview-line3')) {
    $('discord-preview-line3').textContent = line3;
    show($('discord-preview-line3'), Boolean(line3) && line2 !== line3);
  }

  const dur = usingSample ? 243 : (audioEngine?.duration || song.duration || 0);
  const cur = usingSample ? 78 : (audioEngine?.currentTime || 0);
  if ($('discord-preview-elapsed')) $('discord-preview-elapsed').textContent = formatDuration(cur);
  if ($('discord-preview-total')) $('discord-preview-total').textContent = formatDuration(dur);

  const img = $('discord-preview-cover');
  const fb = $('discord-preview-cover-fb');
  if (img && fb) {
    if (cfg.showCover === false || usingSample) {
      img.classList.add('hidden');
      fb.classList.remove('hidden');
    } else {
      attachCoverImage(img, fb, song.coverArt || song.albumId, song.id, 160);
    }
  }
}

function updateDiscordStatusUi() {
  const cfg = state.discordRpc;
  const isDirect = cfg.connectionMode !== 'bridge';
  const direct = window.PlenripDiscordDirect;
  const directStatus = direct?.getStatus?.() || { state: 'disconnected', signedIn: false, user: null, lastError: '' };
  const st = cfg.status || {};
  const dot = $('settings-discord-status-dot');
  const tabDot = $('settings-tab-discord-dot');
  const title = $('settings-discord-status-title');
  const detail = $('settings-discord-status-detail');
  const recheckBtn = $('settings-discord-recheck-btn');

  let colorClass = 'bg-zinc-500';
  let titleText = 'Disabled';
  let detailText = isDirect
    ? 'Enable Discord Rich Presence above and sign in with Discord (no companion app needed).'
    : 'Enable Discord Rich Presence above to sync playback with Discord Desktop.';

  if (isDirect) {
    if (recheckBtn) recheckBtn.textContent = 'Reconnect';
    if (cfg.enabled) {
      if (!directStatus.signedIn) {
        colorClass = 'bg-amber-400';
        titleText = 'Sign In Required';
        detailText = 'Click Connect Discord below to authorize browser Rich Presence.';
      } else if (directStatus.state === 'connected') {
        colorClass = 'bg-emerald-400';
        titleText = 'Connected Directly to Discord';
        const handle = directStatus.user?.username ? `@${directStatus.user.username}` : 'Discord Gateway v10';
        detailText = `Zero-app mode active · Signed in as ${handle}`;
      } else if (directStatus.state === 'connecting') {
        colorClass = 'bg-amber-400';
        titleText = 'Connecting to Discord Gateway...';
        detailText = directStatus.lastError || 'Establishing live presence session...';
      } else if (directStatus.state === 'auth_failed') {
        colorClass = 'bg-[#f0605a]';
        titleText = 'Discord Session Expired';
        detailText = directStatus.lastError || 'Click Connect Discord below to refresh your session.';
      } else {
        colorClass = 'bg-amber-400';
        titleText = 'Signed In (Idle)';
        detailText = directStatus.lastError || 'Ready — press Play or click Reconnect to publish presence.';
      }
    }
  } else {
    if (recheckBtn) recheckBtn.textContent = 'Test Connection';
    if (cfg.enabled) {
      if (st.reachable && st.discordConnected) {
        colorClass = 'bg-emerald-400';
        titleText = 'Connected & Working';
        detailText = `Bridge active on 127.0.0.1:${st.port || 6463} · Discord Desktop linked`;
      } else if (st.reachable) {
        colorClass = 'bg-amber-400';
        titleText = 'Bridge Running (Waiting for Discord Desktop)';
        detailText = st.lastError || 'Make sure the Discord Desktop app is open on this computer.';
      } else {
        colorClass = 'bg-[#f0605a]';
        titleText = 'Bridge Not Connected';
        detailText = 'Download & start the companion app on 127.0.0.1:6463, then click Test Connection.';
      }
    }
  }

  [dot, tabDot].forEach((el) => {
    if (!el) return;
    el.classList.remove('bg-zinc-500', 'bg-zinc-600', 'bg-emerald-400', 'bg-amber-400', 'bg-[#f0605a]');
    el.classList.add(colorClass);
  });
  if (title) title.textContent = titleText;
  if (detail) detail.textContent = detailText;

  // Update Direct Account Card
  const accountName = $('settings-discord-account-name');
  const accountHandle = $('settings-discord-account-handle');
  const avatarImg = $('settings-discord-user-avatar');
  const avatarFb = $('settings-discord-user-fallback');
  const connectBtn = $('settings-discord-connect-btn');
  const disconnectBtn = $('settings-discord-disconnect-btn');
  if (accountName && accountHandle) {
    if (directStatus.signedIn && directStatus.user) {
      accountName.textContent = directStatus.user.globalName || directStatus.user.username || 'Discord Account';
      accountHandle.textContent = `@${directStatus.user.username || 'connected'} · Direct Gateway v10`;
      if (avatarImg && directStatus.user.avatarUrl) {
        avatarImg.src = directStatus.user.avatarUrl;
        avatarImg.classList.remove('hidden');
        avatarFb?.classList.add('hidden');
      }
      if (connectBtn) {
        connectBtn.innerHTML = '<i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i><span>Switch Account</span>';
      }
      show(disconnectBtn, true);
    } else {
      accountName.textContent = 'Not connected to Discord';
      accountHandle.textContent = 'Connect your Discord account via OAuth2 PKCE (no desktop bridge needed)';
      if (avatarImg) {
        avatarImg.src = '';
        avatarImg.classList.add('hidden');
      }
      avatarFb?.classList.remove('hidden');
      if (connectBtn) {
        connectBtn.innerHTML = '<i data-lucide="log-in" class="w-3.5 h-3.5"></i><span>Connect Discord</span>';
      }
      show(disconnectBtn, false);
    }
    refreshIcons();
  }
}

function renderDiscordRpcControls() {
  const cfg = state.discordRpc;
  const isDirect = cfg.connectionMode !== 'bridge';
  const setVal = (id, v) => {
    const el = $(id);
    if (el && document.activeElement !== el) el.value = v ?? '';
  };
  const setChk = (id, b) => {
    const el = $(id);
    if (el) el.checked = Boolean(b);
  };

  setChk('settings-discord-enabled-toggle', cfg.enabled);
  setVal('settings-discord-direct-app-id', normalizeDirectDiscordAppId(cfg.directAppId));
  setVal('settings-discord-redirect-uri', window.PlenripDiscordDirect?.getRedirectUri?.() || `${window.location.origin}/discord/callback`);
  setVal('settings-discord-bridge-url', cfg.bridgeUrl || 'http://127.0.0.1:6463');
  setVal('settings-discord-client-id', normalizeDiscordClientId(cfg.clientId));
  setVal('settings-discord-app-name', cfg.appName || 'Plenrip Audio');
  setVal('settings-discord-username', cfg.username || '');
  setVal('settings-discord-details-tpl', cfg.detailsTemplate ?? '{title}');
  setVal('settings-discord-state-tpl', cfg.stateTemplate ?? 'by {artist}');
  setChk('settings-discord-show-artist', cfg.showArtist !== false);
  setChk('settings-discord-show-album', cfg.showAlbum !== false);
  setChk('settings-discord-show-appname', cfg.showAppName !== false);
  setChk('settings-discord-show-username', cfg.showUsername !== false);
  setChk('settings-discord-show-cover', cfg.showCover !== false);
  setChk('settings-discord-show-timestamps', cfg.showTimestamps !== false);

  show($('settings-discord-direct-section'), isDirect);
  show($('settings-discord-bridge-section'), !isDirect);

  $('settings-discord-mode-group')?.querySelectorAll('[data-discord-mode]').forEach((btn) => {
    const active = btn.getAttribute('data-discord-mode') === (isDirect ? 'direct' : 'bridge');
    btn.classList.toggle('border-emerald-400', active);
    btn.classList.toggle('bg-zinc-800', active);
    btn.classList.toggle('border-zinc-700', !active);
  });

  $('settings-discord-activity-group')?.querySelectorAll('[data-discord-activity]').forEach((btn) => {
    const active = btn.getAttribute('data-discord-activity') === cfg.activityType;
    btn.classList.toggle('border-emerald-400', active);
    btn.classList.toggle('bg-zinc-800', active);
    btn.classList.toggle('text-zinc-100', active);
    btn.classList.toggle('border-zinc-700', !active);
  });
  const activeDisplayType = String(normalizeStatusDisplayType(cfg.statusDisplayType));
  $('settings-discord-display-type-group')?.querySelectorAll('[data-discord-display-type]').forEach((btn) => {
    const active = btn.getAttribute('data-discord-display-type') === activeDisplayType;
    btn.classList.toggle('border-emerald-400', active);
    btn.classList.toggle('bg-zinc-800', active);
    btn.classList.toggle('text-zinc-100', active);
    btn.classList.toggle('border-zinc-700', !active);
  });
  $('settings-discord-pause-group')?.querySelectorAll('[data-discord-pause]').forEach((btn) => {
    const active = btn.getAttribute('data-discord-pause') === cfg.pauseBehavior;
    btn.classList.toggle('border-emerald-400', active);
    btn.classList.toggle('bg-zinc-800', active);
    btn.classList.toggle('text-zinc-100', active);
    btn.classList.toggle('border-zinc-700', !active);
  });

  updateDiscordStatusUi();
  renderDiscordPreview();
}

function getDiscordProbeUrls() {
  const configured = String(state.discordRpc.bridgeUrl || 'http://127.0.0.1:6463').trim().replace(/\/+$/, '');
  const list = [configured];
  if (configured === 'http://127.0.0.1:6463' || configured === 'http://localhost:6463') {
    list.push('http://127.0.0.1:6473', 'http://127.0.0.1:6474');
  }
  return [...new Set(list)];
}

async function checkDiscordRpcStatus() {
  const urls = getDiscordProbeUrls();
  for (const base of urls) {
    try {
      const res = await fetch(`${base}/status`, {
        method: 'GET',
        signal: AbortSignal.timeout(1800),
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.bridge !== 'plenrip-discord-rpc') continue;
      state.discordRpc.resolvedBridgeUrl = base;
      state.discordRpc.status = {
        checked: true,
        reachable: true,
        discordConnected: Boolean(data.discordConnected),
        clientIdSet: Boolean(data.clientIdSet),
        port: data.port || 6463,
        lastError: data.lastError || '',
      };
      updateDiscordStatusUi();
      return true;
    } catch {
      // Try next port
    }
  }
  state.discordRpc.resolvedBridgeUrl = '';
  state.discordRpc.status = {
    checked: true,
    reachable: false,
    discordConnected: false,
    clientIdSet: false,
    port: 6463,
    lastError: '',
  };
  updateDiscordStatusUi();
  return false;
}

async function postDiscordBridge(endpoint, bodyObj = {}) {
  const base = state.discordRpc.resolvedBridgeUrl || String(state.discordRpc.bridgeUrl || 'http://127.0.0.1:6463').trim().replace(/\/+$/, '');
  try {
    const res = await fetch(`${base}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyObj),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.bridge === 'plenrip-discord-rpc') {
      state.discordRpc.resolvedBridgeUrl = base;
      state.discordRpc.status = {
        checked: true,
        reachable: true,
        discordConnected: Boolean(data.discordConnected),
        clientIdSet: Boolean(data.clientIdSet),
        port: data.port || 6463,
        lastError: data.lastError || '',
      };
      if (state.settingsOpen) updateDiscordStatusUi();
    }
    return data;
  } catch {
    return null;
  }
}

function maybeSyncDiscordRpc(force = false) {
  if (!state.discordRpc.enabled) return;
  const isDirect = state.discordRpc.connectionMode !== 'bridge';
  const direct = window.PlenripDiscordDirect;
  const song = audioEngine?.currentSong;
  if (!song) {
    if (isDirect) direct?.clearPresence?.();
    return;
  }

  const payload = buildCurrentDiscordPayload();
  if (!payload) return;

  const key = [
    state.discordRpc.connectionMode,
    song.id,
    payload.paused ? 'P' : 'R',
    payload.details,
    payload.state,
    payload.activityType,
    payload.statusDisplayType,
    payload.pauseBehavior,
    payload.showCover,
    payload.showTimestamps,
    payload.clientId,
  ].join('|');

  const startSec = payload.startTimestamp || 0;
  const seeked = !payload.paused && startSec > 0 && discordLastStartSec > 0 && Math.abs(startSec - discordLastStartSec) > 3;
  const now = Date.now();
  if (!force && !seeked && key === discordLastSyncKey && now - discordLastSyncAt < 60000) {
    return;
  }
  discordLastSyncKey = key;
  discordLastSyncAt = now;
  if (startSec > 0) discordLastStartSec = startSec;

  if (isDirect) {
    if (!direct?.getSession?.()) return;
    if (payload.paused && payload.pauseBehavior === 'clear') {
      direct.clearPresence();
    } else {
      void direct.updatePresence(payload);
    }
    return;
  }

  if (payload.paused && payload.pauseBehavior === 'clear') {
    void postDiscordBridge('/clear', {});
  } else {
    void postDiscordBridge('/presence', payload);
  }
}

// Minimal CRC32 + Uncompressed ZIP Store packager (for browser bundle download)
const ZIP_CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32Bytes(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = ZIP_CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZipStoreBlob(entries) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const item of entries) {
    const nameBytes = enc.encode(item.name);
    const dataBytes = item.bytes;
    const crc = crc32Bytes(dataBytes);
    const size = dataBytes.length;

    const lf = new Uint8Array(30 + nameBytes.length);
    const dv = new DataView(lf.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    dv.setUint16(8, 0, true);      // Store (no compression)
    dv.setUint16(10, 0, true);
    dv.setUint16(12, 0x5421, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, size, true);
    dv.setUint32(22, size, true);
    dv.setUint16(26, nameBytes.length, true);
    dv.setUint16(28, 0, true);
    lf.set(nameBytes, 30);

    localParts.push(lf, dataBytes);

    const cf = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cf.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cf.set(nameBytes, 46);
    centralParts.push(cf);

    offset += lf.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
}

async function downloadDiscordRpcZip() {
  const files = ['discord-rpc.js', 'start-rpc-windows.bat', 'start-rpc-mac-linux.sh', 'README.md'];
  try {
    const entries = await Promise.all(
      files.map(async (f) => {
        const res = await fetch(`./downloads/discord-rpc/${f}`, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`Missing ${f}`);
        const buf = await res.arrayBuffer();
        return { name: `plenrip-discord-rpc/${f}`, bytes: new Uint8Array(buf) };
      })
    );
    const blob = createZipStoreBlob(entries);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plenrip-discord-rpc.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Downloaded plenrip-discord-rpc.zip');
  } catch (err) {
    showToast(`Download failed: ${err.message}`);
  }
}

// ============================================================================
// Settings Modal (Appearance, Discovery & Radio, Playback, Audio, Lyrics, Library, Discord, Server, NAS)
// ============================================================================
function updateSettingsTabScrollArrows() {
  const tablist = $('settings-tablist');
  const leftBtn = $('settings-tabs-scroll-left');
  const rightBtn = $('settings-tabs-scroll-right');
  if (!tablist || !leftBtn || !rightBtn) return;
  const isHorizontal = state.settingsPip || (window.innerWidth || 1280) < 768;
  const maxScroll = Math.max(0, tablist.scrollWidth - tablist.clientWidth);
  const canScroll = isHorizontal && maxScroll > 4;
  show(leftBtn, canScroll && tablist.scrollLeft > 4);
  show(rightBtn, canScroll && tablist.scrollLeft < maxScroll - 4);
}

function setSettingsTab(tab) {
  const tabs = ['appearance', 'fullscreen', 'discovery', 'playback', 'audio', 'lyrics', 'library', 'discord', 'server', 'nas'];
  const activeTab = tabs.includes(tab) ? tab : 'appearance';

  tabs.forEach((t) => {
    show($(`settings-tab-${t}`), t === activeTab);
    const btn = $(`settings-tab-btn-${t}`);
    const active = t === activeTab;
    if (btn) {
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('tabindex', active ? '0' : '-1');
    }
  });

  const activeBtn = $(`settings-tab-btn-${activeTab}`);
  if (activeBtn && (state.settingsPip || (window.innerWidth || 1280) < 768)) {
    activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }
  requestAnimationFrame(updateSettingsTabScrollArrows);

  const scrollBody = $('settings-scroll-body');
  if (scrollBody) scrollBody.scrollTop = 0;

  if (activeTab === 'nas') {
    checkFilesBridge();
  } else if (activeTab === 'fullscreen') {
    renderFullscreenStudioControls();
  } else if (activeTab === 'discovery') {
    void renderDiscoverySettings();
  } else if (activeTab === 'discord') {
    if (typeof renderDiscordRpcControls === 'function') renderDiscordRpcControls();
    if (typeof checkDiscordRpcStatus === 'function') void checkDiscordRpcStatus();
  }
}

async function renderDiscoverySettings() {
  const D = window.PlenripDiscovery;
  if (!D) return;

  // 1. Radio & Co-occurrence readiness
  try {
    const [status, totalEvents] = await Promise.all([
      D.checkRadioReadiness(client),
      D.getPlayEventCount(),
    ]);
    const badge = $('settings-radio-status-badge');
    const detail = $('settings-radio-status-detail');
    if (badge) {
      badge.textContent = status.ready ? 'READY' : 'WARMING UP';
      badge.classList.toggle('text-emerald-300', status.ready);
      badge.classList.toggle('text-zinc-300', !status.ready);
    }
    if (detail) {
      detail.textContent = `${totalEvents} events · ${status.completedPlays || 0} completed plays · ${status.hasEdges ? 'Co-occurrence graph active' : 'Collecting session pairs'
        }`;
    }
  } catch {
    // Ignore
  }

  // 2. Adventurousness visual cards & Shelf sliders
  const ds = state.discoverySettings;
  $('settings-adventurousness-group')?.querySelectorAll('[data-adventurousness]').forEach((btn) => {
    const active = btn.getAttribute('data-adventurousness') === ds.adventurousness;
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.classList.toggle('is-active', active);
  });

  const bindSliderVal = (sliderId, labelId, val, suffix = '') => {
    const s = $(sliderId);
    const l = $(labelId);
    if (s) {
      s.value = String(val);
      updateSliderFill(s);
    }
    if (l) l.textContent = `${val}${suffix}`;
  };
  bindSliderVal('settings-silence-days', 'settings-silence-days-val', ds.silenceDays, 'd');
  bindSliderVal('settings-starred-cooldown', 'settings-starred-cooldown-val', ds.starredCooldownDays, 'd');
  bindSliderVal('settings-quickpick-hours', 'settings-quickpick-hours-val', ds.quickPickExclusionHours, 'h');
  bindSliderVal('settings-max-per-artist', 'settings-max-per-artist-val', ds.maxPerArtist, '');

  // 3. Recent Listening Sessions exclusion list
  const sessBox = $('settings-sessions-list');
  if (sessBox && D.getPlayEventLog && D.splitSessions) {
    const [events, excludedSet] = await Promise.all([
      D.getPlayEventLog(),
      D.getExcludedSessionIds(),
    ]);
    const sessions = D.splitSessions(events).slice(-15).reverse();
    sessBox.innerHTML = '';
    if (sessions.length === 0) {
      sessBox.innerHTML = '<div class="p-3 text-zinc-500 text-center">No listening sessions recorded yet.</div>';
    } else {
      const songMap = new Map((state.songs || []).map((s) => [s.id, s]));
      sessions.forEach((sess) => {
        const isEx = excludedSet.has(sess.id);
        const dateStr = new Date(sess.startedAt).toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const sampleSong = songMap.get(sess.events?.[0]?.songId);
        const sampleLabel = sampleSong ? ` · ${sampleSong.artist || sampleSong.title}` : '';
        const row = document.createElement('div');
        row.className = 'px-3 py-2 flex items-center justify-between gap-2';
        row.innerHTML = `
            <div class="min-w-0">
              <div class="text-zinc-200 truncate ${isEx ? 'line-through opacity-50' : ''}">${escapeHtml(dateStr)}${escapeHtml(sampleLabel)}</div>
              <div class="text-[10px] text-zinc-500">${sess.events.length} tracks</div>
            </div>`;
        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = `px-2 py-0.5 text-[10px] border ${isEx
            ? 'bg-[#f0605a]/15 border-[#f0605a]/50 text-[#f0605a]'
            : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500'
          }`;
        toggleBtn.textContent = isEx ? 'EXCLUDED' : 'INCLUDE';
        toggleBtn.addEventListener('click', async () => {
          await D.setSessionExcluded(sess.id, !isEx);
          D.clearShelfCache?.();
          await renderDiscoverySettings();
          if (state.route === 'home') void renderHomeHistorySections();
        });
        row.appendChild(toggleBtn);
        sessBox.appendChild(row);
      });
    }
  }

  // 4. Hidden / Not Interested list (Cluster D)
  const hideBox = $('settings-not-interested-list');
  if (hideBox && D.getNotInterestedEntries) {
    const entries = await D.getNotInterestedEntries().catch(() => []);
    hideBox.innerHTML = '';
    if (!entries || entries.length === 0) {
      hideBox.innerHTML = '<div class="p-3 text-zinc-500 text-center">No hidden tracks or albums.</div>';
    } else {
      entries.forEach((entry) => {
        const row = document.createElement('div');
        row.className = 'px-3 py-2 flex items-center justify-between gap-2';
        row.innerHTML = `
            <div class="min-w-0">
              <div class="text-zinc-200 truncate">${escapeHtml(entry.name || entry.id)}</div>
              <div class="text-[10px] text-zinc-500 uppercase">${escapeHtml(entry.kind || 'song')}</div>
            </div>`;
        const restoreBtn = document.createElement('button');
        restoreBtn.type = 'button';
        restoreBtn.className = 'px-2 py-0.5 text-[10px] bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-zinc-100 hover:border-zinc-500 shrink-0';
        restoreBtn.textContent = 'Restore';
        restoreBtn.addEventListener('click', async () => {
          await D.removeNotInterested?.(entry.kind || 'song', entry.id);
          D.clearShelfCache?.();
          await renderDiscoverySettings();
          if (state.route === 'home') void renderHomeHistorySections();
        });
        row.appendChild(restoreBtn);
        hideBox.appendChild(row);
      });
    }
  }
}

async function populateOutputDevices() {
  const select = $('settings-output-device');
  if (!select || !navigator.mediaDevices?.enumerateDevices) return;
  try {
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput');
    select.innerHTML = '<option value="">System Default Output</option>';
    devices.forEach((d, i) => {
      if (d.deviceId === 'default') return;
      const opt = document.createElement('option');
      opt.value = d.deviceId;
      opt.textContent = d.label || `Output device ${i + 1}`;
      select.appendChild(opt);
    });
    select.value = audioEngine.outputDeviceId === 'default' ? '' : audioEngine.outputDeviceId;
  } catch {
    // Ignore enumeration failures
  }
}

function renderAppearanceControls() {
  const isCustom = state.appearance.palette === 'custom';
  document.querySelectorAll('[data-palette-option]').forEach((card) => {
    const active = !isCustom && card.getAttribute('data-palette-option') === state.appearance.palette;
    card.classList.toggle('border-emerald-400', active);
    card.classList.toggle('ring-1', active);
    card.classList.toggle('ring-emerald-400', active);
    card.classList.toggle('border-zinc-700', !active);
  });
  const customBadge = $('settings-palette-active-badge');
  if (customBadge) show(customBadge, isCustom);

  const cc = state.appearance.customColors || getPresetBaseColors('vela-blue');
  CUSTOM_COLOR_KEYS.forEach((key) => {
    const val = isValidHexColor(cc[key]) ? cc[key].toUpperCase() : '#000000';
    const picker = $(`settings-custom-color-${key}`);
    const hexInp = $(`settings-custom-hex-${key}`);
    if (picker && picker.value.toUpperCase() !== val) picker.value = val;
    if (hexInp && document.activeElement !== hexInp) hexInp.value = val;
  });

  document.querySelectorAll('[data-radius-option]').forEach((btn) => {
    const active = btn.getAttribute('data-radius-option') === state.appearance.radius;
    btn.classList.toggle('border-emerald-400', active);
    btn.classList.toggle('ring-1', active);
    btn.classList.toggle('ring-emerald-400', active);
    btn.classList.toggle('border-zinc-700', !active);
  });

  document.querySelectorAll('[data-border-strength-option]').forEach((btn) => {
    const active = btn.getAttribute('data-border-strength-option') === state.appearance.borderStrength;
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.classList.toggle('is-active', active);
  });

  document.querySelectorAll('[data-dense-option]').forEach((card) => {
    const wantDense = card.getAttribute('data-dense-option') === 'dense';
    const active = wantDense === Boolean(state.appearance.denseRows);
    card.setAttribute('aria-checked', active ? 'true' : 'false');
    card.classList.toggle('is-active', active);
  });

  const setChecked = (id, val) => {
    const el = $(id);
    if (el) el.checked = Boolean(val);
  };
  setChecked('settings-borders-off-toggle', state.appearance.bordersOff);
  setChecked('settings-home-hero-toggle', state.appearance.homeHeroBanner);
  setChecked('settings-ambient-mesh-toggle', state.appearance.ambientMesh);
  setChecked('settings-ambient-drift-toggle', state.appearance.ambientDrift);
  setChecked('settings-effects-glow-toggle', state.appearance.effectsGlow);
  setChecked('settings-ui-animations-toggle', !state.appearance.pauseAnimations);
  setChecked('settings-cover-hover-toggle', state.appearance.coverHover);
  setChecked('settings-animated-cover-toggle', window.MotionCover ? window.MotionCover.isEnabled() : state.appearance.animatedCover);

  ensureTypographyPreviewFontsLoaded();
  renderTypographyStudio();
  renderCustomBgControls();
  renderProceduralBgControls();
  renderPlayerBarControls();
  renderGlassControls();
  renderFullscreenStudioControls();
}

function updateCrossfadeDiagram(sec) {
  const v = Math.max(0, Math.min(12, Math.round(Number(sec) || 0)));
  const ratio = v / 12;
  const barWidth = 50 + ratio * 50;
  const overlapLeft = 50 - ratio * 50;
  const overlapWidth = ratio * 100;
  const barA = $('settings-crossfade-bar-a');
  const barB = $('settings-crossfade-bar-b');
  const overlap = $('settings-crossfade-overlap');
  const cut = $('settings-crossfade-cut');
  const txt = $('settings-crossfade-overlap-text');
  if (barA) barA.style.width = `${barWidth.toFixed(1)}%`;
  if (barB) barB.style.width = `${barWidth.toFixed(1)}%`;
  if (overlap) {
    overlap.style.left = `${overlapLeft.toFixed(1)}%`;
    overlap.style.width = `${overlapWidth.toFixed(1)}%`;
  }
  if (cut) cut.style.display = v === 0 ? 'block' : 'none';
  if (txt) txt.textContent = v === 0 ? 'Gapless cut' : `${v}s overlap`;
}

function renderSettings() {
  renderAppearanceControls();
  renderDiscordRpcControls();

  const fade = Math.round(audioEngine.crossfadeSeconds);
  const fadeSlider = $('settings-crossfade-slider');
  fadeSlider.value = String(fade);
  updateSliderFill(fadeSlider);
  $('settings-crossfade-label').textContent = fade === 0 ? '0s (Gapless cut)' : `${fade}s`;
  updateCrossfadeDiagram(fade);

  $('settings-norm-group').querySelectorAll('[data-norm]').forEach((b) => setModeButton(b, b.getAttribute('data-norm') === audioEngine.normalization));
  const preampSlider = $('settings-preamp-slider');
  preampSlider.value = String(audioEngine.preampDb);
  updateSliderFill(preampSlider);
  $('settings-preamp-label').textContent = `${audioEngine.preampDb > 0 ? '+' : ''}${audioEngine.preampDb} dB`;
  $('settings-stream-quality').value = audioEngine.streamQuality;
  $('settings-translated-titles-toggle').checked = titles.isEnabled();
  $('settings-history-count').textContent = `${historyStore.entries.length} plays recorded locally`;

  const sideLyricSize = (() => {
    const raw = localStorage.getItem(STORAGE_KEYS.SIDE_LYRICS_TEXT_SIZE);
    return raw === 'small' || raw === 'large' || raw === 'xlarge' ? raw : 'medium';
  })();
  document.querySelectorAll('[data-side-lyric-size-option]').forEach((btn) => {
    const active = btn.getAttribute('data-side-lyric-size-option') === sideLyricSize;
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
  });

  const wordSweepToggle = $('settings-word-sweep-toggle');
  if (wordSweepToggle) wordSweepToggle.checked = lyricsManager.getWordSweep();
  const splitBgToggle = $('settings-split-bg-toggle');
  if (splitBgToggle) splitBgToggle.checked = lyricsManager.getSplitBackground();
  const manualScrollToggle = $('settings-manual-scroll-pause-toggle');
  if (manualScrollToggle) manualScrollToggle.checked = lyricsManager.getManualScrollPause();
  const hidePlayedToggle = $('settings-hide-played-toggle');
  if (hidePlayedToggle) hidePlayedToggle.checked = lyricsManager.getHidePlayed();
  const hideUpcomingToggle = $('settings-hide-upcoming-toggle');
  if (hideUpcomingToggle) hideUpcomingToggle.checked = lyricsManager.getHideUpcoming();
  const splitAlbumsToggle = $('settings-split-albums-toggle');
  if (splitAlbumsToggle) splitAlbumsToggle.checked = getSplitAlbumsSingles();
  const autoplayToggle = $('settings-autoplay-toggle');
  if (autoplayToggle) autoplayToggle.checked = audioEngine.autoplay;
  const balancedToggle = $('settings-balanced-shuffle-toggle');
  if (balancedToggle) balancedToggle.checked = Boolean(audioEngine.getBalancedShuffleEnabled?.());

  $('settings-server-url').value = client.baseUrl;
  $('settings-server-user').value = client.username;
  $('settings-server-pass').value = '';
  $('settings-server-pass').placeholder = client.password ? 'Leave blank to keep existing' : 'Enter password';
  show($('settings-server-error-box'), false);

  const nasUrlInput = $('settings-nas-url');
  if (nasUrlInput) {
    const savedNas = (localStorage.getItem('century.nas_url') || localStorage.getItem('century.file_bridge_url') || '').trim();
    nasUrlInput.value = /^http:\/\/(localhost|127\.0\.0\.1):3001$/i.test(savedNas) ? '' : savedNas;
  }
  const nasKeyInput = $('settings-nas-key');
  if (nasKeyInput) {
    nasKeyInput.value = getFileBridgeApiKey();
  }

  populateOutputDevices();
  refreshIcons();
}

function clampSettingsPipBounds() {
  const shell = $('settings-modal-shell');
  if (!shell || !state.settingsPip) return;
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const rect = shell.getBoundingClientRect();
  const w = Math.max(300, Math.min(rect.width || 380, vw - 16));
  const h = Math.max(360, Math.min(rect.height || 520, vh - 16));
  let left = parseFloat(shell.style.left);
  let top = parseFloat(shell.style.top);
  if (!Number.isFinite(left)) left = Math.max(8, vw - w - 24);
  if (!Number.isFinite(top)) top = 24;
  left = Math.max(8, Math.min(left, Math.max(8, vw - w - 8)));
  top = Math.max(8, Math.min(top, Math.max(8, vh - 56)));
  shell.style.width = `${Math.round(w)}px`;
  shell.style.height = `${Math.round(h)}px`;
  shell.style.left = `${Math.round(left)}px`;
  shell.style.top = `${Math.round(top)}px`;
  state.settingsPipPos = { left: Math.round(left), top: Math.round(top), width: Math.round(w), height: Math.round(h) };
}

function setSettingsPipMode(enabled) {
  const modal = $('settings-modal');
  const shell = $('settings-modal-shell');
  const btn = $('settings-pip-toggle-btn');
  const icon = $('settings-pip-toggle-icon');
  if (!modal || !shell) return;

  const next = Boolean(enabled);
  if (!next && state.settingsPip) {
    const rect = shell.getBoundingClientRect();
    if (rect.width >= 280 && rect.height >= 280) {
      state.settingsPipPos = {
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    }
  }

  state.settingsPip = next;
  modal.classList.toggle('is-pip', next);
  modal.classList.remove('is-dragging');
  modal.setAttribute('aria-modal', next ? 'false' : 'true');

  if (btn) {
    btn.setAttribute('aria-pressed', next ? 'true' : 'false');
    btn.title = next ? 'Restore standard Settings modal' : 'Pop out into floating window';
  }
  if (icon) {
    setIcon(icon, next ? 'maximize-2' : 'picture-in-picture-2');
  }

  if (window.gsap) {
    window.gsap.killTweensOf(modal);
    window.gsap.killTweensOf(shell);
    window.gsap.set(modal, { clearProps: 'opacity,pointerEvents' });
    window.gsap.set(shell, { clearProps: 'transform,opacity,willChange' });
  }

  if (next) {
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const saved = state.settingsPipPos;
    const w = Math.max(300, Math.min(saved?.width || 380, vw - 16));
    const h = Math.max(360, Math.min(saved?.height || 520, vh - 16));
    const left = Number.isFinite(saved?.left)
      ? Math.max(8, Math.min(saved.left, Math.max(8, vw - w - 8)))
      : Math.max(8, vw - w - 24);
    const top = Number.isFinite(saved?.top)
      ? Math.max(8, Math.min(saved.top, Math.max(8, vh - 56)))
      : 24;
    shell.style.width = `${Math.round(w)}px`;
    shell.style.height = `${Math.round(h)}px`;
    shell.style.left = `${Math.round(left)}px`;
    shell.style.top = `${Math.round(top)}px`;
    state.settingsPipPos = { left: Math.round(left), top: Math.round(top), width: Math.round(w), height: Math.round(h) };
  } else {
    shell.style.left = '';
    shell.style.top = '';
    shell.style.width = '';
    shell.style.height = '';
  }
  refreshIcons();
  requestAnimationFrame(updateSettingsTabScrollArrows);
}

function openSettings(tab = 'appearance') {
  const wasOpenInPip = state.settingsOpen && state.settingsPip;
  state.settingsOpen = true;
  const modal = $('settings-modal');
  if (wasOpenInPip) {
    modal?.classList.remove('hidden');
    clampSettingsPipBounds();
  } else if (state.settingsPip) {
    modal?.classList.remove('hidden');
    setSettingsPipMode(true);
  } else if (window.PlenripAnimations?.openModal) {
    window.PlenripAnimations.openModal(modal);
  } else {
    show(modal, true);
  }
  renderSettings();
  setSettingsTab(tab);
  requestAnimationFrame(updateSettingsTabScrollArrows);
}

function closeSettings() {
  state.settingsOpen = false;
  const modal = $('settings-modal');
  if (state.settingsPip) {
    setSettingsPipMode(false);
    show(modal, false);
    return;
  }
  if (window.PlenripAnimations?.closeModal) {
    window.PlenripAnimations.closeModal(modal);
  } else {
    show(modal, false);
  }
}

// ============================================================================
// Event Bindings & Keyboard Shortcuts
// ============================================================================
function on(id, event, handler) {
  const el = $(id);
  if (el) el.addEventListener(event, handler);
}

function seekFromSlider(e) {
  audioEngine.seek(parseFloat(e.target.value) || 0);
}

async function allArtistSongsThen(fn) {
  if (!state.currentArtist) return;
  const songs = await collectArtistSongs();
  fn(songs);
}

function downscaleImageFileToDataUrl(file, maxEdge = 420) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function bindAllEvents() {
  // Multi-select action bar
  on('multi-select-play-btn', 'click', multiSelectPlay);
  on('multi-select-queue-btn', 'click', multiSelectAddToQueue);
  on('multi-select-playlist-btn', 'click', multiSelectAddToPlaylist);
  on('multi-select-star-btn', 'click', multiSelectStar);
  on('multi-select-clear-btn', 'click', clearMultiSelect);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.multiSelect.size > 0) {
      clearMultiSelect();
      e.stopPropagation();
    }
  }, true);

  // Sidebar + mobile chrome + inline playlist creation
  on('sidebar-toggle-btn', 'click', () => {
    toggleSidebar();
    renderSidebarContinue();
  });
  on('sidebar-brand-wrap', 'click', () => navigateTo('home'));
  on('mobile-menu-btn', 'click', () => setMobileSidebar(true));
  on('mobile-sidebar-backdrop', 'click', () => setMobileSidebar(false));
  on('mobile-back-btn', 'click', goBack);
  on('mobile-search-btn', 'click', () => navigateTo('search'));
  document.querySelectorAll('.sidebar-nav-btn[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-route')));
  });
  document.querySelectorAll('.mobile-tab-btn[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-route')));
  });
  on('nav-settings', 'click', () => openSettings('appearance'));

  const inlineForm = $('sidebar-inline-create-form');
  const inlineInput = $('sidebar-inline-create-input');
  on('sidebar-new-playlist-btn', 'click', () => {
    if (state.sidebarCollapsed || !inlineForm || !inlineInput) {
      openModal('create-playlist-modal');
      return;
    }
    const willOpen = inlineForm.classList.contains('hidden');
    show(inlineForm, willOpen);
    if (willOpen) {
      inlineInput.value = '';
      inlineInput.focus();
    }
  });
  inlineInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      show(inlineForm, false);
    }
  });
  inlineForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = inlineInput?.value?.trim();
    if (!name) return;
    try {
      await createPlaylistWithSongs(name, []);
      inlineInput.value = '';
      show(inlineForm, false);
      showToast(`Created playlist "${name}"`);
    } catch (err) {
      showToast(`Create failed: ${err.message}`);
    }
  });

  // Connection banner
  on('error-retry-btn', 'click', retryConnection);
  on('error-settings-btn', 'click', () => openSettings('server'));
  on('error-dismiss-btn', 'click', () => show($('error-banner'), false));

  // Home
  on('home-radio-btn', 'click', startPersonalRadio);
  on('home-refresh-btn', 'click', async () => {
    window.PlenripDiscovery?.clearShelfCache?.();
    await syncStarredFromServer();
    window.PlenripHomeBuilder?.refresh?.({ forceFetch: true });
    loadHomeView();
  });
  on('home-see-all-albums-btn', 'click', () => navigateTo('albums'));
  on('home-hero-shuffle-btn', 'click', () => {
    renderHomeHeroBanner({ forceShuffle: true });
  });
  on('home-hero-entity-pill', 'click', () => {
    const cand = homeHeroState.currentCandidate;
    if (!cand) return;
    if (cand.kind === 'artist') openArtistDetail(cand.id);
    else if (cand.kind === 'album') openAlbumDetail(cand.albumObj || cand.id, 'home');
    else if (cand.kind === 'playlist') openPlaylistDetail(cand.id);
  });
  on('home-hero-play-btn', 'click', () => {
    if (homeHeroState.currentCandidate) void playHomeHeroEntity(homeHeroState.currentCandidate);
  });
  on('sidebar-recent-view-all', 'click', () => navigateTo('albums'));
  on('home-quick-pick-play-all', 'click', () => {
    playSongs(currentQuickPickSongs, { shuffle: false, contextName: 'Quick Pick', source: 'shelf' });
  });
  on('home-quick-pick-prev', 'click', () => {
    const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale')) || 1;
    $('home-quick-pick-grid')?.scrollBy({ left: -Math.round(513 * scale), behavior: 'smooth' });
  });
  on('home-quick-pick-next', 'click', () => {
    const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale')) || 1;
    $('home-quick-pick-grid')?.scrollBy({ left: Math.round(513 * scale), behavior: 'smooth' });
  });

  // Artist detail
  on('back-to-artists-btn', 'click', () => navigateTo('artists', { preserveScroll: true }));
  on('artist-play-all-btn', 'click', () =>
    allArtistSongsThen((songs) => playSongs(songs, { contextName: state.currentArtist?.name || 'Artist', source: 'artist' }))
  );
  on('artist-shuffle-btn', 'click', () =>
    allArtistSongsThen((songs) => playSongs(songs, { shuffle: true, contextName: state.currentArtist?.name || 'Artist', source: 'artist' }))
  );
  on('artist-radio-btn', 'click', () =>
    allArtistSongsThen((songs) => {
      const seed = state.artistPopularSongs?.[0] || songs[0];
      if (seed) startRadio(seed, state.currentArtist?.name || 'Artist');
    })
  );
  on('artist-popular-toggle-btn', 'click', () => {
    state.artistPopularExpanded = !state.artistPopularExpanded;
    renderArtistPopularList();
  });
  on('artist-star-btn', 'click', () => toggleStarArtist(state.currentArtist));

  // Album detail
  on('album-back-btn', 'click', () => navigateTo(state.albumBackRoute || 'albums', { preserveScroll: true }));
  on('album-play-btn', 'click', () =>
    playSongs(state.currentAlbum?.song || [], { shuffle: false, contextName: state.currentAlbum?.name || 'Album', source: 'album' })
  );
  on('album-shuffle-btn', 'click', () =>
    playSongs(state.currentAlbum?.song || [], { shuffle: true, contextName: state.currentAlbum?.name || 'Album', source: 'album' })
  );
  on('album-radio-btn', 'click', () => {
    const seed = state.currentAlbum?.song?.[0];
    if (seed) startRadio(seed, state.currentAlbum?.name || 'Album');
  });
  on('album-star-btn', 'click', () => toggleStarAlbum(state.currentAlbum));
  on('album-more-btn', 'click', (e) => {
    e.stopPropagation();
    $('album-more-menu').classList.toggle('hidden');
  });
  on('album-menu-shuffle', 'click', () =>
    playSongs(state.currentAlbum?.song || [], { shuffle: true, contextName: state.currentAlbum?.name || 'Album', source: 'album' })
  );
  on('album-menu-play-next', 'click', () => enqueueNext(state.currentAlbum?.song || []));
  on('album-menu-add-queue', 'click', () => enqueueEnd(state.currentAlbum?.song || []));
  on('album-menu-add-playlist', 'click', () => openAddToPlaylistModal(state.currentAlbum?.song || []));

  // Songs + favourites
  on('songs-play-all-btn', 'click', async () => {
    const all = libraryViews.songs.view.items || (await loadAllSongs());
    playSongs(all, { shuffle: false, contextName: 'Songs', source: 'other' });
  });
  on('songs-shuffle-btn', 'click', async () => {
    const all = libraryViews.songs.view.items || (await loadAllSongs());
    playSongs(all, { shuffle: true, contextName: 'Songs', source: 'other' });
  });
  on('favourites-play-btn', 'click', () =>
    playSongs(state.favouriteSongs, { shuffle: false, contextName: 'Favourite Songs', source: 'playlist' })
  );
  on('favourites-shuffle-btn', 'click', () =>
    playSongs(state.favouriteSongs, { shuffle: true, contextName: 'Favourite Songs', source: 'playlist' })
  );
  on('favourites-prev-page', 'click', () => { favouritesPage = Math.max(0, favouritesPage - 1); loadFavouritesView(); });
  on('favourites-next-page', 'click', () => { favouritesPage += 1; loadFavouritesView(); });

  // Playlists + Smart Playlist Freeze/.nsp + Custom Cover Picker
  on('playlists-open-create-modal-btn', 'click', () => openModal('create-playlist-modal'));
  on('playlist-back-btn', 'click', () => navigateTo('playlists', { preserveScroll: true }));
  on('playlist-play-btn', 'click', () =>
    playSongs(state.currentPlaylist?.entry || [], { shuffle: false, contextName: state.currentPlaylist?.name || 'Playlist', source: 'playlist' })
  );
  on('playlist-shuffle-btn', 'click', () =>
    playSongs(state.currentPlaylist?.entry || [], { shuffle: true, contextName: state.currentPlaylist?.name || 'Playlist', source: 'playlist' })
  );
  on('playlist-freeze-toggle-btn', 'click', async () => {
    const pl = state.currentPlaylist;
    if (!pl?.isSmart || !pl.smartDef) return;
    const nextLive = pl.smartDef.liveUpdating === false;
    pl.smartDef.liveUpdating = nextLive;
    pl.smartDef.frozenSongIds = nextLive ? undefined : (pl.entry || []).map((s) => s.id);
    await window.PlenripDiscovery?.saveSmartPlaylistToDb?.(pl.smartDef);
    showToast(nextLive ? 'Smart playlist set to Live Updating' : 'Smart playlist frozen to current tracks');
    renderPlaylistDetailView();
  });
  on('playlist-export-nsp-btn', 'click', () => {
    const def = state.currentPlaylist?.smartDef;
    if (!def) return;
    window.PlenripDiscovery?.downloadNspFile?.(def);
    showToast(`Exported ${def.id}.nsp`);
  });
  on('playlist-change-cover-btn', 'click', openPlaylistCoverPicker);
  on('playlist-cover-file-input', 'change', async (e) => {
    const file = e.target?.files?.[0];
    if (!file) return;
    try {
      const rawSrc = await readFileAsDataUrl(file);
      openImageCropper({
        src: rawSrc,
        aspectRatio: 1,
        title: 'Crop Playlist Cover (1:1)',
        subtitle: 'Drag to frame · Scroll or slide to zoom (exports crisp 1:1 square)',
        maxOutputWidth: 600,
        maxOutputHeight: 600,
        quality: 0.9,
        onConfirm: (croppedDataUrl) => {
          state.playlistCoverOriginalSrc = rawSrc;
          state.playlistCoverStagedDataUrl = croppedDataUrl;
          const prev = $('playlist-cover-preview');
          const fb = $('playlist-cover-preview-fallback');
          if (prev && fb) {
            prev.src = croppedDataUrl;
            prev.classList.remove('hidden');
            fb.classList.add('hidden');
          }
          show($('playlist-cover-recrop-btn'), true);
          refreshIcons();
        },
      });
    } catch (err) {
      showToast(err.message);
    } finally {
      e.target.value = '';
    }
  });
  on('playlist-cover-recrop-btn', 'click', async () => {
    const plId = state.playlistCoverTargetId;
    const src = state.playlistCoverOriginalSrc
      || (plId ? await loadCustomBgImageData(`pl_orig:${plId}`) : '')
      || state.playlistCoverStagedDataUrl;
    if (!src) return;
    openImageCropper({
      src,
      aspectRatio: 1,
      title: 'Adjust Playlist Cover Crop (1:1)',
      subtitle: 'Drag to reposition · Scroll or slide to zoom',
      maxOutputWidth: 600,
      maxOutputHeight: 600,
      quality: 0.9,
      onConfirm: (croppedDataUrl) => {
        state.playlistCoverStagedDataUrl = croppedDataUrl;
        const prev = $('playlist-cover-preview');
        const fb = $('playlist-cover-preview-fallback');
        if (prev && fb) {
          prev.src = croppedDataUrl;
          prev.classList.remove('hidden');
          fb.classList.add('hidden');
        }
      },
    });
  });
  on('playlist-cover-reset-btn', 'click', () => {
    state.playlistCoverStagedDataUrl = '';
    state.playlistCoverOriginalSrc = '';
    show($('playlist-cover-recrop-btn'), false);
    const prev = $('playlist-cover-preview');
    const fb = $('playlist-cover-preview-fallback');
    if (prev && fb) {
      prev.removeAttribute('src');
      prev.classList.add('hidden');
      fb.classList.remove('hidden');
    }
  });
  on('playlist-cover-save-btn', 'click', async () => {
    if (!state.playlistCoverTargetId) return;
    const targetId = state.playlistCoverTargetId;
    setCustomPlaylistCover(targetId, state.playlistCoverStagedDataUrl || '');
    if (state.playlistCoverStagedDataUrl && state.playlistCoverOriginalSrc) {
      void saveCustomBgImageData(`pl_orig:${targetId}`, state.playlistCoverOriginalSrc);
    } else if (!state.playlistCoverStagedDataUrl) {
      void saveCustomBgImageData(`pl_orig:${targetId}`, '');
    }
    invalidatePlaylistCollage(targetId);
    closeModal('playlist-cover-modal');
    renderSidebarPlaylists();
    if (state.route === 'playlist-detail') renderPlaylistDetailView();
    if (state.route === 'playlists') loadPlaylistsView();
    if (state.route === 'home') renderHomeHeroBanner();
    showToast(state.playlistCoverStagedDataUrl ? 'Saved custom playlist cover' : 'Restored automatic collage cover');
  });

  on('playlist-more-btn', 'click', (e) => {
    e.stopPropagation();
    $('playlist-more-menu').classList.toggle('hidden');
  });
  on('playlist-menu-shuffle', 'click', () =>
    playSongs(state.currentPlaylist?.entry || [], { shuffle: true, contextName: state.currentPlaylist?.name || 'Playlist', source: 'playlist' })
  );
  on('playlist-menu-play-next', 'click', () => enqueueNext(state.currentPlaylist?.entry || []));
  on('playlist-menu-add-queue', 'click', () => enqueueEnd(state.currentPlaylist?.entry || []));
  on('playlist-menu-add-playlist', 'click', () => openAddToPlaylistModal(state.currentPlaylist?.entry || []));

  const renameForm = $('playlist-rename-form');
  const renameInput = $('playlist-rename-input');
  on('playlist-rename-toggle-btn', 'click', () => {
    if (!state.currentPlaylist || state.currentPlaylist.isSmart) return;
    renameInput.value = state.currentPlaylist.name;
    renameForm.classList.remove('hidden');
    renameForm.classList.add('flex');
    renameInput.focus();
  });
  on('playlist-rename-cancel-btn', 'click', () => {
    renameForm.classList.add('hidden');
    renameForm.classList.remove('flex');
  });
  renameForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = renameInput.value.trim();
    if (!name || !state.currentPlaylist || state.currentPlaylist.isSmart) return;
    try {
      await client.updatePlaylist({ playlistId: state.currentPlaylist.id, name });
      renameForm.classList.add('hidden');
      renameForm.classList.remove('flex');
      showToast(`Renamed playlist to "${name}"`);
      await openPlaylistDetail(state.currentPlaylist.id);
      await refreshPlaylistsSidebarAndCache();
    } catch (err) {
      showToast(`Rename failed: ${err.message}`);
    }
  });

  on('playlist-delete-btn', 'click', async (e) => {
    e.stopPropagation();
    if (!state.currentPlaylist || state.currentPlaylist.isSmart) return;
    if (!state.deletePlaylistConfirm) {
      state.deletePlaylistConfirm = true;
      $('playlist-delete-label').textContent = 'Confirm delete?';
      return;
    }
    try {
      const name = state.currentPlaylist.name;
      await client.deletePlaylist(state.currentPlaylist.id);
      showToast(`Deleted playlist "${name}"`);
      state.currentPlaylist = null;
      await refreshPlaylistsSidebarAndCache();
      navigateTo('playlists');
    } catch (err) {
      showToast(`Delete failed: ${err.message}`);
    }
  });

  // Playlist & Shortcuts Modals
  const modalClosers = [
    ['create-playlist-close-btn', 'create-playlist-modal'],
    ['create-playlist-cancel-btn', 'create-playlist-modal'],
    ['save-queue-close-btn', 'save-queue-playlist-modal'],
    ['save-queue-cancel-btn', 'save-queue-playlist-modal'],
    ['add-to-playlist-close-btn', 'add-to-playlist-modal'],
    ['playlist-cover-close-btn', 'playlist-cover-modal'],
    ['playlist-cover-cancel-btn', 'playlist-cover-modal'],
    ['shortcuts-close-btn', 'shortcuts-modal'],
  ];
  modalClosers.forEach(([btnId, modalId]) => on(btnId, 'click', () => closeModal(modalId)));
  ['create-playlist-modal', 'save-queue-playlist-modal', 'add-to-playlist-modal', 'playlist-cover-modal', 'shortcuts-modal'].forEach((id) => {
    $(id)?.addEventListener('click', (e) => {
      if (e.target === $(id)) closeModal(id);
    });
  });

  on('create-playlist-modal-form', 'submit', async (e) => {
    e.preventDefault();
    const input = $('create-playlist-modal-input');
    const name = input.value.trim();
    if (!name) return;
    try {
      await createPlaylistWithSongs(name, []);
      input.value = '';
      closeModal('create-playlist-modal');
      showToast(`Created playlist "${name}"`);
    } catch (err) {
      showToast(`Failed to create playlist: ${err.message}`);
    }
  });

  on('queue-save-playlist-form', 'submit', async (e) => {
    e.preventDefault();
    const input = $('queue-save-playlist-input');
    const name = input.value.trim();
    if (!name || audioEngine.queue.length === 0) return;
    try {
      await createPlaylistWithSongs(name, audioEngine.queue);
      input.value = '';
      closeModal('save-queue-playlist-modal');
      showToast(`Saved queue as playlist "${name}"`);
    } catch (err) {
      showToast(`Failed to save queue: ${err.message}`);
    }
  });

  on('add-to-playlist-new-form', 'submit', async (e) => {
    e.preventDefault();
    const input = $('add-to-playlist-new-input');
    const name = input.value.trim();
    if (!name) return;
    try {
      await createPlaylistWithSongs(name, state.addPlaylistSongs);
      input.value = '';
      closeModal('add-to-playlist-modal');
      showToast(`Created "${name}" with ${state.addPlaylistSongs.length} track(s)`);
    } catch (err) {
      showToast(`Failed to create playlist: ${err.message}`);
    }
  });

  // Queue Drawer + Swipe Handle + Lyrics Drawer
  on('btn-queue', 'click', () => toggleQueueDrawer());
  on('queue-close-btn', 'click', () => toggleQueueDrawer(false));
  on('queue-start-radio-btn', 'click', () => {
    if (audioEngine?.currentSong) startRadio(audioEngine.currentSong);
    else startPersonalRadio();
  });
  on('queue-autoplay-btn', 'click', () => {
    audioEngine.setAutoplay(!audioEngine.autoplay);
    if (state.settingsOpen && $('settings-autoplay-toggle')) {
      $('settings-autoplay-toggle').checked = audioEngine.autoplay;
    }
    renderQueueViews(true);
  });
  on('queue-balanced-btn', 'click', () => {
    const next = !audioEngine.getBalancedShuffleEnabled();
    audioEngine.setBalancedShuffleEnabled(next);
    if (state.settingsOpen && $('settings-balanced-shuffle-toggle')) {
      $('settings-balanced-shuffle-toggle').checked = next;
    }
    renderQueueViews(true);
  });
  on('queue-clear-btn', 'click', () => {
    audioEngine.clearQueue();
    renderQueueViews(true);
  });
  on('queue-open-save-modal-btn', 'click', () => {
    if (audioEngine.queue.length === 0) return showToast('Queue is empty');
    openModal('save-queue-playlist-modal');
  });

  // Left-edge drag/swipe to dismiss #queue-drawer (GPU quickTo, zero per-frame tween allocation)
  const qHandle = $('queue-drag-handle');
  if (qHandle) {
    let startX = null;
    const drawer = $('queue-drawer');
    const dragCtrl = window.PlenripAnimations?.createDrawerDragController?.(drawer);
    qHandle.addEventListener('pointerdown', (e) => {
      startX = e.clientX;
      qHandle.setPointerCapture?.(e.pointerId);
    });
    qHandle.addEventListener('pointermove', (e) => {
      if (startX === null) return;
      const dx = Math.max(0, e.clientX - startX);
      if (dragCtrl) {
        dragCtrl.move(dx);
      } else if (drawer) {
        drawer.style.transform = `translate3d(${dx}px, 0, 0)`;
      }
    });
    const finishQDrag = (e) => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      startX = null;
      dragCtrl?.reset();
      if (dx > 85) {
        toggleQueueDrawer(false);
      } else if (drawer) {
        if (window.PlenripAnimations?.snapBackDrawer) {
          window.PlenripAnimations.snapBackDrawer(drawer);
        } else {
          drawer.style.transform = '';
        }
      }
    };
    qHandle.addEventListener('pointerup', finishQDrag);
    qHandle.addEventListener('pointercancel', finishQDrag);
  }

  on('drawer-backdrop', 'click', () => {
    if (state.queueOpen) toggleQueueDrawer(false);
    if (state.lyricsDrawerOpen) toggleLyricsDrawer(false);
  });

  on('btn-lyrics-drawer', 'click', () => toggleLyricsDrawer());
  on('lyrics-drawer-close-btn', 'click', () => toggleLyricsDrawer(false));

  // Bottom Player Bar (untouched structure, bound cleanly — title/cover triggers normal fade-in)
  const openNowPlaying = () => navigateTo('now-playing', { trigger: 'player-title' });
  on('player-cover-btn', 'click', openNowPlaying);
  on('player-title-btn', 'click', openNowPlaying);
  on('mobile-mini-track-btn', 'click', openNowPlaying);
  on('player-artist-btn', 'click', () => {
    const id = audioEngine?.currentSong?.artistId;
    if (id) openArtistDetail(id);
  });
  on('player-album-btn', 'click', () => {
    const id = audioEngine?.currentSong?.albumId;
    if (id) openAlbumDetail(id);
  });
  const starCurrent = () => audioEngine?.currentSong && toggleStarTrack(audioEngine.currentSong);
  ['np-star-btn', 'np-mobile-star-btn'].forEach((id) => on(id, 'click', starCurrent));
  ['player-more-btn', 'np-more-btn', 'np-mobile-more-btn'].forEach((id) =>
    on(id, 'click', (e) => {
      e.stopPropagation();
      if (audioEngine?.currentSong) openTrackContextMenu(e, audioEngine.currentSong, null);
    })
  );

  ['btn-play', 'sig-btn-play', 'mobile-mini-play', 'np-mobile-play'].forEach((id) => on(id, 'click', () => audioEngine.togglePlayPause()));
  ['btn-prev', 'sig-btn-prev', 'mobile-mini-prev', 'np-mobile-prev'].forEach((id) => on(id, 'click', () => audioEngine.previous()));
  ['btn-next', 'sig-btn-next', 'mobile-mini-next', 'np-mobile-next'].forEach((id) => on(id, 'click', () => audioEngine.next()));
  ['btn-shuffle', 'sig-btn-shuffle', 'np-mobile-shuffle'].forEach((id) =>
    on(id, 'click', () => {
      audioEngine.toggleShuffle();
      renderQueueViews(true);
    })
  );
  ['btn-repeat', 'sig-btn-repeat', 'np-mobile-repeat'].forEach((id) => on(id, 'click', () => audioEngine.cycleRepeatMode()));
  on('btn-signature', 'click', (e) => {
    e.stopPropagation();
    if (state.signatureOpen) closeSignatureView();
    else openSignatureView();
  });

  ['seek-slider', 'sig-seek-slider', 'np-mobile-seek'].forEach((id) => {
    on(id, 'input', seekFromSlider);
    on(id, 'pointerdown', () => (state.scrubbing = true));
  });
  window.addEventListener('pointerup', () => {
    state.scrubbing = false;
    if (!seekRowHovered) $('player-center-track-wrap')?.classList.remove('opacity-0');
  });

  let seekRowHovered = false;
  on('player-seek-row', 'mouseenter', () => {
    seekRowHovered = true;
    $('player-center-track-wrap')?.classList.add('opacity-0');
  });
  on('player-seek-row', 'mouseleave', () => {
    seekRowHovered = false;
    if (!state.scrubbing) $('player-center-track-wrap')?.classList.remove('opacity-0');
  });

  on('volume-slider', 'input', (e) => {
    const v = parseFloat(e.target.value);
    if (v > 0) state.lastNonZeroVolume = v;
    audioEngine.setVolume(v);
  });

  on('sig-volume-slider', 'input', (e) => {
    const v = parseFloat(e.target.value);
    if (v > 0) state.lastNonZeroVolume = v;
    audioEngine.setVolume(v);
  });

  const toggleMute = () => {
    if (audioEngine.volume > 0) {
      state.lastNonZeroVolume = audioEngine.volume;
      audioEngine.setVolume(0);
    } else {
      audioEngine.setVolume(state.lastNonZeroVolume || 0.85);
    }
  };
  on('btn-mute', 'click', toggleMute);
  on('sig-btn-volume', 'click', (e) => {
    e.stopPropagation();
    const popout = $('sig-volume-popout');
    if (!popout) {
      toggleMute();
      return;
    }
    if (popout.matches(':hover') || popout.classList.contains('is-open')) {
      toggleMute();
    } else {
      popout.classList.add('is-open');
    }
  });

  const sigVolumeSlider = $('sig-volume-slider');
  let isSigVolumeDragging = false;
  if (sigVolumeSlider) {
    sigVolumeSlider.addEventListener('pointerdown', () => {
      isSigVolumeDragging = true;
      $('sig-volume-popout')?.classList.add('is-open');
    });
  }

  on('btn-volume', 'click', (e) => {
    e.stopPropagation();
    const toggle = $('volume-toggle');
    const wrap = document.querySelector('.volume-popout-wrap');
    if (!toggle) {
      toggleMute();
      return;
    }
    if (toggle.checked || wrap?.matches(':hover')) {
      toggleMute();
    } else {
      toggle.checked = true;
    }
  });

  let isVolumeDragging = false;
  let pendingCloseVolume = false;

  const volumeSlider = $('volume-slider');
  if (volumeSlider) {
    volumeSlider.addEventListener('pointerdown', () => {
      isVolumeDragging = true;
    });
  }

  window.addEventListener('pointerup', () => {
    if (isSigVolumeDragging) {
      isSigVolumeDragging = false;
      const popout = $('sig-volume-popout');
      if (popout && !popout.matches(':hover')) popout.classList.remove('is-open');
    }
    if (isVolumeDragging) {
      isVolumeDragging = false;
      if (pendingCloseVolume) {
        pendingCloseVolume = false;
        const toggle = $('volume-toggle');
        if (toggle) toggle.checked = false;
      }
    }
  });

  const playerBarPanel = $('player-bar-panel');
  if (playerBarPanel) {
    playerBarPanel.addEventListener('mouseleave', () => {
      const toggle = $('volume-toggle');
      if (!toggle || !toggle.checked) return;
      if (isVolumeDragging) {
        pendingCloseVolume = true;
        return;
      }
      toggle.checked = false;
    });
    playerBarPanel.addEventListener('mouseenter', () => {
      pendingCloseVolume = false;
    });
  }

  document.addEventListener('pointerdown', (e) => {
    const panel = $('player-bar-panel');
    const toggle = $('volume-toggle');
    if (panel && toggle && toggle.checked && !panel.contains(e.target)) {
      toggle.checked = false;
    }
    const sigPopout = $('sig-volume-popout');
    if (sigPopout && sigPopout.classList.contains('is-open') && !sigPopout.contains(e.target)) {
      sigPopout.classList.remove('is-open');
    }
  });

  // Now Playing + Resizable Split Rail (280px - 720px)
  on('np-browse-btn', 'click', () => navigateTo('albums'));
  on('np-artist-btn', 'click', () => audioEngine?.currentSong?.artistId && openArtistDetail(audioEngine.currentSong.artistId));
  on('np-album-btn', 'click', () => audioEngine?.currentSong?.albumId && openAlbumDetail(audioEngine.currentSong.albumId, 'now-playing'));
  on('np-tab-queue', 'click', () => setNpTab('queue'));
  on('np-tab-lyrics', 'click', () => setNpTab('lyrics'));
  on('np-open-fullscreen-lyrics-btn', 'click', () => openSignatureView('lyrics-only'));
  on('np-toggle-rail-btn', 'click', () => setNpTab('none'));
  on('np-restore-rail-btn', 'click', () => setNpTab(state.npLastActiveTab || 'queue'));
  on('np-clear-queue-btn', 'click', () => {
    audioEngine.clearQueue();
    renderQueueViews(true);
    renderNowPlaying();
  });
  on('np-mobile-back-btn', 'click', goBack);
  on('np-mobile-btn-queue', 'click', () => setNpMobileOverlay('queue'));
  on('np-mobile-btn-lyrics', 'click', () => setNpMobileOverlay('lyrics'));
  on('np-mobile-overlay-close', 'click', () => {
    const current = state.npMobileOverlay;
    if (current) setNpMobileOverlay(current);
  });

  const npResizer = $('np-rail-resizer');
  if (npResizer) {
    let resizingRail = false;
    npResizer.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      resizingRail = true;
      npResizer.setPointerCapture?.(e.pointerId);
    });
    npResizer.addEventListener('pointermove', (e) => {
      if (!resizingRail) return;
      const width = Math.max(280, Math.min(720, Math.round(window.innerWidth - e.clientX)));
      state.npRailWidth = width;
      applyNpRailWidth();
    });
    const stopRailResize = () => {
      if (!resizingRail) return;
      resizingRail = false;
      localStorage.setItem(STORAGE_KEYS.NP_PANEL_WIDTH, String(state.npRailWidth));
    };
    npResizer.addEventListener('pointerup', stopRailResize);
    npResizer.addEventListener('pointercancel', stopRailResize);
  }

  // Lyrics toggles + Back-to-current-line pills + Source search
  document.querySelectorAll('[data-lyrics-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => toggleLyricsPref(btn.getAttribute('data-lyrics-toggle')));
  });
  on('ld-lyrics-back-pill', 'click', () => resumeLyricsAutoScroll('drawer'));
  on('np-lyrics-back-pill', 'click', () => resumeLyricsAutoScroll('np'));
  on('sig-lyrics-back-pill', 'click', () => resumeLyricsAutoScroll('sig'));
  ['ld-lyrics-search-btn', 'np-lyrics-search-btn'].forEach((id) => on(id, 'click', openLyricsSourceModal));
  on('btn-lyrics-source', 'click', (e) => {
    e.stopPropagation();
    openLyricsSourceModal();
  });
  on('lyrics-source-close-btn', 'click', closeLyricsSourceModal);
  on('lyrics-manual-search-form', 'submit', (e) => {
    e.preventDefault();
    runManualLyricsSearch();
  });

  // Listening Room & Fullscreen Studio HUD Controls (PASS 3)
  on('btn-close-signature', 'click', closeSignatureView);
  on('btn-sig-studio-settings', 'click', (e) => {
    e.stopPropagation();
    openSettings('fullscreen');
    setSettingsPipMode(true);
  });
  $('sig-layout-switcher')?.querySelectorAll('[data-fs-layout-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setFullscreenLayout(btn.getAttribute('data-fs-layout-btn') || '2');
    });
  });
  on('sig-l1-tab-queue', 'click', () => setFullscreenL1Tab('queue'));
  on('sig-l1-tab-lyrics', 'click', () => setFullscreenL1Tab('lyrics'));
  on('sig-cf-prev', 'click', () => audioEngine.previous());
  on('sig-cf-next', 'click', () => audioEngine.next());
  on('sig-l5-lyric-pill', 'click', () => setFullscreenLayout('2'));

  // Listening History view controls
  on('history-today-btn', 'click', () => selectHistoryDay(historyLocalDayKey(Date.now()), false));
  on('history-prev-month-btn', 'click', () => {
    const next = historyShiftMonth(historyViewState.viewYear, historyViewState.viewMonth, -1);
    historyViewState.viewYear = next.year;
    historyViewState.viewMonth = next.month;
    renderHistoryView();
    const monthPrefix = `${next.year}-${String(next.month + 1).padStart(2, '0')}-`;
    const ids = [];
    for (const [k, list] of historyViewState.buckets.entries()) {
      if (k.startsWith(monthPrefix)) list.forEach((ev) => ids.push(ev.songId));
    }
    void resolveMissingHistorySongs(ids);
  });
  on('history-next-month-btn', 'click', () => {
    const next = historyShiftMonth(historyViewState.viewYear, historyViewState.viewMonth, 1);
    historyViewState.viewYear = next.year;
    historyViewState.viewMonth = next.month;
    renderHistoryView();
    const monthPrefix = `${next.year}-${String(next.month + 1).padStart(2, '0')}-`;
    const ids = [];
    for (const [k, list] of historyViewState.buckets.entries()) {
      if (k.startsWith(monthPrefix)) list.forEach((ev) => ids.push(ev.songId));
    }
    void resolveMissingHistorySongs(ids);
  });
  on('history-prev-day-btn', 'click', () => selectHistoryDay(historyShiftDayKey(historyViewState.selectedDayKey || historyLocalDayKey(Date.now()), -1), false));
  on('history-next-day-btn', 'click', () => selectHistoryDay(historyShiftDayKey(historyViewState.selectedDayKey || historyLocalDayKey(Date.now()), 1), false));
  on('history-load-more-btn', 'click', () => {
    historyViewState.visibleCount += HISTORY_PAGE_SIZE;
    renderHistoryView();
    const dayEvents = historyViewState.buckets.get(historyViewState.selectedDayKey) || [];
    void resolveMissingHistorySongs(dayEvents.slice(0, historyViewState.visibleCount).map((e) => e.songId));
  });
  on('history-refresh-btn', 'click', async () => {
    const ok = await syncHistoryWithServer({ silent: false });
    await loadHistoryView({ skipServerSync: true });
    if (ok) showToast('History synced with account');
  });
  on('history-recap-btn', 'click', () => {
    if (!window.PlenripRecap?.open) return;
    const initialYear = Number.isFinite(historyViewState.viewYear) ? historyViewState.viewYear : undefined;
    const initialMonth = Number.isFinite(historyViewState.viewMonth) ? historyViewState.viewMonth : undefined;
    window.PlenripRecap.open({
      initialYear,
      initialMonth,
      getEvents: async () => {
        const username = String(client?.username || '').trim();
        if (username) {
          try {
            const serverData = await fetchServerHistory(username);
            if (serverData && Array.isArray(serverData.history)) {
              hydrateSongCacheFromHistoryEntries(serverData.history);
              writeOfflineHistoryCache(username, serverData.history, serverData.summary || null);
              return serverData.history;
            }
          } catch {
            // Fall back to already loaded or local events when offline
          }
        }
        if (Array.isArray(historyViewState.events) && historyViewState.events.length > 0) {
          return historyViewState.events;
        }
        return (await window.PlenripDiscovery?.getPlayEventLog?.()) || [];
      },
      lookupSong: (id) =>
        historyViewState.songCache.get(id) ||
        (state.songs || []).find((s) => s.id === id) ||
        null,
      lookupAlbum: (id) => (state.albums || []).find((a) => a.id === id) || null,
      lookupArtist: (id) => (state.artists || []).find((a) => a.id === id) || null,
      getCoverUrl: (coverId, size) => (coverId && client ? client.getCoverArtUrl(coverId, size || 300) : ''),
    });
  });
  on('history-empty-browse-btn', 'click', () => navigateTo('home'));
  on('sig-restore-split-btn', 'click', () => setSignatureFocusMode('split'));
  on('sig-toggle-cover-btn', 'click', () => setSignatureFocusMode(state.sigFocusMode === 'lyrics-only' ? 'split' : 'lyrics-only'));
  on('sig-toggle-lyrics-btn', 'click', () => setSignatureFocusMode(state.sigFocusMode === 'cover-only' ? 'split' : 'cover-only'));
  on('sig-star-btn', 'click', () => audioEngine?.currentSong && toggleStar(audioEngine.currentSong));
  const nudgeOffset = (delta) => {
    const song = audioEngine?.currentSong;
    if (!song) return;
    lyricsManager.setTrackOffset(song.id, delta === null ? 0 : lyricsManager.getTrackOffset(song.id) + delta);
    updateLyricsOffsetDisplays();
    syncLyrics(true);
  };
  on('sig-offset-minus', 'click', () => nudgeOffset(-0.2));
  on('sig-offset-plus', 'click', () => nudgeOffset(0.2));
  on('sig-offset-reset', 'click', () => nudgeOffset(null));
  on('np-offset-minus', 'click', () => nudgeOffset(-0.2));
  on('np-offset-plus', 'click', () => nudgeOffset(0.2));
  on('np-offset-reset', 'click', () => nudgeOffset(null));
  ['mousemove', 'mousedown', 'pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
    $('signature-modal')?.addEventListener(evt, wakeSignatureChrome, { passive: true });
  });

  // Context menu
  on('ctx-play-now', 'click', () => {
    const s = state.ctxSong;
    closeTrackContextMenu();
    if (s) audioEngine.playQueue([s], 0, { shuffle: false, contextName: s.title, source: 'other' });
  });
  on('ctx-start-radio', 'click', () => {
    const s = state.ctxSong;
    closeTrackContextMenu();
    if (s) startRadio(s);
  });
  on('ctx-play-next', 'click', () => {
    if (state.ctxSong) {
      audioEngine.playNextInQueue(state.ctxSong);
      showToast(`Playing "${state.ctxSong.title}" next`);
    }
    closeTrackContextMenu();
  });
  on('ctx-add-queue', 'click', () => {
    if (state.ctxSong) {
      audioEngine.addToQueue(state.ctxSong);
      showToast(`Added "${state.ctxSong.title}" to queue`);
    }
    closeTrackContextMenu();
  });
  on('ctx-remove-queue', 'click', () => {
    if (state.ctxQueueIndex !== null) {
      audioEngine.removeFromQueue(state.ctxQueueIndex);
      renderQueueViews(true);
    }
    closeTrackContextMenu();
  });
  on('ctx-open-add-playlist', 'click', () => {
    const s = state.ctxSong;
    closeTrackContextMenu();
    if (s) openAddToPlaylistModal([s]);
  });
  on('ctx-goto-artist', 'click', () => {
    const id = state.ctxSong?.artistId;
    closeTrackContextMenu();
    if (id) {
      closeSignatureView();
      openArtistDetail(id);
    }
  });
  on('ctx-goto-album', 'click', () => {
    const id = state.ctxSong?.albumId;
    closeTrackContextMenu();
    if (id) {
      closeSignatureView();
      openAlbumDetail(id, state.route === 'now-playing' ? 'albums' : state.route);
    }
  });
  on('ctx-star-track', 'click', async () => {
    const s = state.ctxSong;
    closeTrackContextMenu();
    if (s) await toggleStarTrack(s);
  });
  on('ctx-not-interested', 'click', async () => {
    const s = state.ctxSong;
    closeTrackContextMenu();
    const D = window.PlenripDiscovery;
    if (!s || !D?.addNotInterested) return;
    await D.addNotInterested({ id: s.id, name: s.title || 'Untitled', kind: 'song', source: 'track-menu' });
    D.clearShelfCache?.();
    showToast(`Hidden "${s.title || 'track'}" from recommendations`);
    if (state.route === 'home') void renderHomeHistorySections();
    if (state.settingsOpen) void renderDiscoverySettings();
  });

  // Initialize global Metadata & Cover Art Editor modal events (untouched)
  initMetadataEditorEvents();

  // Click-away for floating menus
  document.addEventListener('click', (e) => {
    const menu = $('track-context-menu');
    if (menu && !menu.classList.contains('hidden') && !menu.contains(e.target)) closeTrackContextMenu();
    document.querySelectorAll('[id$="-sort-menu"], #album-more-menu, #playlist-more-menu').forEach((m) => {
      if (!m.classList.contains('hidden') && !m.contains(e.target)) m.classList.add('hidden');
    });
  });

  document.addEventListener('contextmenu', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
    e.preventDefault();

    const row = target.closest('[data-song-id], .queue-row');
    const song = row?.__song;
    if (song) {
      const queueIdx = typeof row.__queueIdx === 'number' ? row.__queueIdx : null;
      openTrackContextMenu(e, song, queueIdx);
      return;
    }

    if (target.closest('#bottom-player-bar, #view-now-playing, #signature-modal')) {
      if (audioEngine?.currentSong) openTrackContextMenu(e, audioEngine.currentSong, null);
      return;
    }
  });

  // Settings Tabs, Floating PiP Window & Controls
  on('settings-modal-close-btn', 'click', closeSettings);
  on('settings-pip-toggle-btn', 'click', () => {
    setSettingsPipMode(!state.settingsPip);
  });
  $('settings-modal')?.addEventListener('click', (e) => {
    if (e.target === $('settings-modal') && !state.settingsPip) closeSettings();
  });

  // Draggable header for Floating PiP Settings Window
  (() => {
    const header = $('settings-modal-header');
    const modal = $('settings-modal');
    const shell = $('settings-modal-shell');
    if (!header || !modal || !shell) return;
    let dragState = null;

    header.addEventListener('pointerdown', (e) => {
      if (!state.settingsPip) return;
      if (e.button !== 0) return;
      if (e.target instanceof Element && e.target.closest('button, a, input, select')) return;
      const rect = shell.getBoundingClientRect();
      dragState = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originLeft: rect.left,
        originTop: rect.top,
        width: rect.width,
        height: rect.height,
      };
      modal.classList.add('is-dragging');
      try { header.setPointerCapture(e.pointerId); } catch { }
      e.preventDefault();
    });

    header.addEventListener('pointermove', (e) => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const maxLeft = Math.max(8, vw - dragState.width - 8);
      const maxTop = Math.max(8, vh - 56);
      const nextLeft = Math.max(8, Math.min(dragState.originLeft + dx, maxLeft));
      const nextTop = Math.max(8, Math.min(dragState.originTop + dy, maxTop));
      shell.style.left = `${Math.round(nextLeft)}px`;
      shell.style.top = `${Math.round(nextTop)}px`;
    });

    const finishDrag = (e) => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      try { header.releasePointerCapture(e.pointerId); } catch { }
      modal.classList.remove('is-dragging');
      const rect = shell.getBoundingClientRect();
      state.settingsPipPos = {
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
      dragState = null;
    };
    header.addEventListener('pointerup', finishDrag);
    header.addEventListener('pointercancel', finishDrag);

    window.addEventListener('resize', () => {
      if (state.settingsOpen && state.settingsPip) clampSettingsPipBounds();
      updateSettingsTabScrollArrows();
    });

    // Floating PiP / Narrow Settings horizontal tab bar scroll arrows & mouse-wheel support
    const tablist = $('settings-tablist');
    if (tablist) {
      on('settings-tabs-scroll-left', 'click', () => {
        tablist.scrollBy({ left: -150, behavior: 'smooth' });
      });
      on('settings-tabs-scroll-right', 'click', () => {
        tablist.scrollBy({ left: 150, behavior: 'smooth' });
      });
      tablist.addEventListener('scroll', updateSettingsTabScrollArrows, { passive: true });
      tablist.addEventListener('wheel', (e) => {
        const isHorizontal = state.settingsPip || (window.innerWidth || 1280) < 768;
        if (!isHorizontal) return;
        if (tablist.scrollWidth <= tablist.clientWidth + 2) return;
        if (Math.abs(e.deltaY) >= Math.abs(e.deltaX) && e.deltaY !== 0) {
          e.preventDefault();
          tablist.scrollLeft += e.deltaY;
          updateSettingsTabScrollArrows();
        }
      }, { passive: false });
      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => updateSettingsTabScrollArrows());
        ro.observe(tablist);
      }
    }
  })();

  // Player Bar Style controls (Floating Pill Shape vs. Static Full-Width + Sizing & Span)
  $('settings-player-bar-mode-group')?.querySelectorAll('[data-player-bar-mode]').forEach((card) => {
    card.addEventListener('click', () => {
      playerBarConfig.mode = card.getAttribute('data-player-bar-mode') === 'static' ? 'static' : 'floating';
      savePlayerBarConfig();
      applyPlayerBarConfig();
      renderPlayerBarControls();
    });
  });
  $('settings-player-bar-shape-group')?.querySelectorAll('[data-player-bar-shape]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playerBarConfig.pillShape = btn.getAttribute('data-player-bar-shape') === 'capsule' ? 'capsule' : 'rounded';
      savePlayerBarConfig();
      applyPlayerBarConfig();
      renderPlayerBarControls();
    });
  });
  $('settings-player-bar-span-group')?.querySelectorAll('[data-player-bar-span]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playerBarConfig.staticSpan = btn.getAttribute('data-player-bar-span') === 'full' ? 'full' : 'content';
      savePlayerBarConfig();
      applyPlayerBarConfig();
      renderPlayerBarControls();
    });
  });
  on('settings-player-bar-width', 'input', (e) => {
    playerBarConfig.width = Math.max(640, Math.min(1400, parseInt(e.target.value, 10) || 800));
    savePlayerBarConfig();
    applyPlayerBarConfig();
    renderPlayerBarControls();
  });
  on('settings-player-bar-height', 'input', (e) => {
    playerBarConfig.height = Math.max(64, Math.min(96, parseInt(e.target.value, 10) || 76));
    savePlayerBarConfig();
    applyPlayerBarConfig();
    renderPlayerBarControls();
  });
  document.querySelectorAll('[data-player-bar-height-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = parseInt(btn.getAttribute('data-player-bar-height-preset'), 10) || 76;
      playerBarConfig.height = Math.max(64, Math.min(96, preset));
      savePlayerBarConfig();
      applyPlayerBarConfig();
      renderPlayerBarControls();
    });
  });
  on('settings-player-bar-reset-btn', 'click', () => {
    playerBarConfig = createDefaultPlayerBarConfig();
    savePlayerBarConfig();
    applyPlayerBarConfig();
    renderPlayerBarControls();
    showToast('Reset Player Bar style to default');
  });

  // Custom Background Engine controls (Main App + Left Sidebar + Right Drawers)
  const getBgTargetLabel = (key) => (
    key === 'sidebar' ? 'Left Sidebar' : key === 'side' ? 'Right Drawers' : 'Main App'
  );

  const mutateActiveBgConfig = (updater, { keepMatchMain = false } = {}) => {
    if (!keepMatchMain) {
      if (customBgEditTarget === 'sidebar' && customBgConfig.sidebar.matchMain === true) {
        customBgConfig.sidebar.matchMain = false;
      } else if (customBgEditTarget === 'side' && customBgConfig.side.matchMain !== false) {
        customBgConfig.side.matchMain = false;
      }
    }
    const cfg = getActiveCustomBgEditConfig();
    updater(cfg);
    saveCustomBgConfig();
    renderCustomBgControls();
  };

  $('settings-cbg-target-group')?.querySelectorAll('[data-cbg-target-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-cbg-target-tab');
      customBgEditTarget = next === 'sidebar' || next === 'side' ? next : 'main';
      renderCustomBgControls();
    });
  });

  on('settings-cbg-side-match-main', 'change', (e) => {
    if (customBgEditTarget === 'sidebar') {
      customBgConfig.sidebar.matchMain = Boolean(e.target.checked);
    } else if (customBgEditTarget === 'side') {
      customBgConfig.side.matchMain = Boolean(e.target.checked);
    }
    saveCustomBgConfig();
    renderCustomBgControls();
  });

  $('settings-cbg-mode-group')?.querySelectorAll('[data-cbg-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-cbg-mode') || 'default';
      mutateActiveBgConfig((cfg) => { cfg.mode = mode; });
    });
  });

  on('settings-cbg-file-input', 'change', async (e) => {
    const file = e.target?.files?.[0];
    if (!file) return;
    const targetKey = customBgEditTarget === 'sidebar' || customBgEditTarget === 'side' ? customBgEditTarget : 'main';
    try {
      const originalSrc = await readFileAsDataUrl(file);
      const aspectRatio = getCropAspectRatioForTarget(targetKey);
      const { maxOutputWidth, maxOutputHeight } = getWallpaperTargetExportDims(targetKey);
      openImageCropper({
        src: originalSrc,
        aspectRatio,
        title: `Crop ${getBgTargetLabel(targetKey)} Wallpaper`,
        subtitle: 'Drag to set focal point · Scroll or slide to zoom · Or keep untouched Full-Res original',
        maxOutputWidth,
        maxOutputHeight,
        quality: 0.98,
        allowOriginal: true,
        onConfirm: async (croppedDataUrl, meta) => {
          await Promise.all([
            saveCustomBgImageData(targetKey, croppedDataUrl),
            saveCustomBgImageData(`${targetKey}__orig`, originalSrc),
          ]);
          mutateActiveBgConfig((cfg) => {
            cfg.hasLocalImage = true;
            if (cfg.mode !== 'image' && cfg.mode !== 'image-gradient') cfg.mode = 'image';
          });
          showToast(meta?.usedOriginal
            ? `Applied untouched Full-Res ${getBgTargetLabel(targetKey)} wallpaper`
            : `Saved crisp ${getBgTargetLabel(targetKey)} wallpaper`);
        },
      });
    } catch (err) {
      showToast(err?.message || 'Could not load image file');
    } finally {
      e.target.value = '';
    }
  });

  on('settings-cbg-crop-btn', 'click', async () => {
    const targetKey = customBgEditTarget === 'sidebar' || customBgEditTarget === 'side' ? customBgEditTarget : 'main';
    const cfg = getActiveCustomBgEditConfig();
    const orig = await loadCustomBgImageData(`${targetKey}__orig`);
    const src = orig || resolveEffectiveBgImage(cfg, customBgLocalImages[targetKey]);
    if (!src) {
      showToast('Upload or enter an image URL first');
      return;
    }
    const aspectRatio = getCropAspectRatioForTarget(targetKey);
    const { maxOutputWidth, maxOutputHeight } = getWallpaperTargetExportDims(targetKey);
    openImageCropper({
      src,
      aspectRatio,
      title: `Adjust ${getBgTargetLabel(targetKey)} Crop & Position`,
      subtitle: 'Drag to frame focal point · Scroll or slide to zoom · Or keep untouched Full-Res original',
      maxOutputWidth,
      maxOutputHeight,
      quality: 0.98,
      allowOriginal: true,
      onConfirm: async (croppedDataUrl, meta) => {
        await saveCustomBgImageData(targetKey, croppedDataUrl);
        if (!orig && src.startsWith('data:')) {
          void saveCustomBgImageData(`${targetKey}__orig`, src);
        }
        mutateActiveBgConfig((c) => {
          c.hasLocalImage = true;
          if (c.mode !== 'image' && c.mode !== 'image-gradient') c.mode = 'image';
        });
        showToast(meta?.usedOriginal
          ? `Applied untouched Full-Res ${getBgTargetLabel(targetKey)} wallpaper`
          : `Updated ${getBgTargetLabel(targetKey)} wallpaper crop`);
      },
    });
  });

  on('settings-cbg-clear-image-btn', 'click', async () => {
    const targetKey = customBgEditTarget === 'sidebar' || customBgEditTarget === 'side' ? customBgEditTarget : 'main';
    await Promise.all([
      saveCustomBgImageData(targetKey, ''),
      saveCustomBgImageData(`${targetKey}__orig`, ''),
    ]);
    mutateActiveBgConfig((cfg) => {
      cfg.hasLocalImage = false;
      cfg.imageUrl = '';
    });
    showToast('Cleared custom wallpaper image');
  });

  on('settings-cbg-image-url', 'input', (e) => {
    const val = String(e.target.value || '').trim();
    mutateActiveBgConfig((cfg) => {
      cfg.imageUrl = val;
      if (val) cfg.hasLocalImage = false;
    });
  });

  document.querySelectorAll('[data-cbg-grad-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.getAttribute('data-cbg-grad-type') === 'radial' ? 'radial' : 'linear';
      mutateActiveBgConfig((cfg) => { cfg.gradType = type; });
    });
  });
  on('settings-cbg-grad-c1', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.gradColor1 = e.target.value; }));
  on('settings-cbg-grad-c2', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.gradColor2 = e.target.value; }));
  on('settings-cbg-grad-c3', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.gradColor3 = e.target.value; }));
  on('settings-cbg-grad-use3', 'change', (e) => mutateActiveBgConfig((cfg) => { cfg.gradUse3 = Boolean(e.target.checked); }));
  on('settings-cbg-grad-angle', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.gradAngle = parseInt(e.target.value, 10) || 0; }));
  on('settings-cbg-grad-opacity', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.gradOpacity = parseInt(e.target.value, 10) || 0; }));
  on('settings-cbg-blur', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.blur = parseInt(e.target.value, 10) || 0; }, { keepMatchMain: true }));
  on('settings-cbg-grad-blur-toggle', 'change', (e) => mutateActiveBgConfig((cfg) => { cfg.gradBlurEnabled = Boolean(e.target.checked); }, { keepMatchMain: true }));
  document.querySelectorAll('[data-cbg-grad-blur-dir]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = btn.getAttribute('data-cbg-grad-blur-dir') || 'to bottom';
      mutateActiveBgConfig((cfg) => { cfg.gradBlurDir = dir; }, { keepMatchMain: true });
    });
  });
  on('settings-cbg-grad-blur-intensity', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.gradBlurIntensity = parseInt(e.target.value, 10) || 0; }, { keepMatchMain: true }));
  on('settings-cbg-dimmer', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.dimmer = parseInt(e.target.value, 10) || 0; }, { keepMatchMain: true }));
  document.querySelectorAll('[data-cbg-scrim-tint]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tint = btn.getAttribute('data-cbg-scrim-tint') === 'theme' ? 'theme' : 'dark';
      mutateActiveBgConfig((cfg) => { cfg.scrimTint = tint; }, { keepMatchMain: true });
    });
  });
  on('settings-cbg-subtle-border', 'change', (e) => mutateActiveBgConfig((cfg) => { cfg.subtleBorder = Boolean(e.target.checked); }, { keepMatchMain: true }));

  // Visual & Color Filters
  on('settings-cbg-brightness', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.brightness = parseInt(e.target.value, 10) || 100; }));
  on('settings-cbg-contrast', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.contrast = parseInt(e.target.value, 10) || 100; }));
  on('settings-cbg-saturation', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.saturation = parseInt(e.target.value, 10) || 0; }));
  on('settings-cbg-hue', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.hueRotate = parseInt(e.target.value, 10) || 0; }));
  on('settings-cbg-vignette', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.vignette = parseInt(e.target.value, 10) || 0; }));
  on('settings-cbg-grain', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.grain = parseInt(e.target.value, 10) || 0; }));
  on('settings-cbg-reset-filters-btn', 'click', () => {
    mutateActiveBgConfig((cfg) => {
      cfg.brightness = 100;
      cfg.contrast = 100;
      cfg.saturation = 100;
      cfg.hueRotate = 0;
      cfg.vignette = 0;
      cfg.grain = 0;
    });
    showToast('Reset wallpaper filters');
  });

  // Ambient Motion & Effects
  on('settings-cbg-ken-burns-toggle', 'change', (e) => mutateActiveBgConfig((cfg) => { cfg.kenBurns = Boolean(e.target.checked); }));
  on('settings-cbg-ken-burns-speed', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.kenBurnsSpeed = parseInt(e.target.value, 10) || 50; }));
  on('settings-cbg-parallax-toggle', 'change', (e) => mutateActiveBgConfig((cfg) => { cfg.mouseParallax = Boolean(e.target.checked); }));
  on('settings-cbg-parallax-strength', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.mouseParallaxStrength = parseInt(e.target.value, 10) || 35; }));
  on('settings-cbg-audio-pulse-toggle', 'change', (e) => mutateActiveBgConfig((cfg) => { cfg.audioPulse = Boolean(e.target.checked); }));
  on('settings-cbg-audio-pulse-strength', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.audioPulseStrength = parseInt(e.target.value, 10) || 45; }));
  on('settings-cbg-aurora-toggle', 'change', (e) => mutateActiveBgConfig((cfg) => { cfg.aurora = Boolean(e.target.checked); }));
  on('settings-cbg-aurora-speed', 'input', (e) => mutateActiveBgConfig((cfg) => { cfg.auroraSpeed = parseInt(e.target.value, 10) || 50; }));

  on('settings-cbg-reset-btn', 'click', async () => {
    const targetKey = customBgEditTarget === 'sidebar' || customBgEditTarget === 'side' ? customBgEditTarget : 'main';
    await Promise.all([
      saveCustomBgImageData(targetKey, ''),
      saveCustomBgImageData(`${targetKey}__orig`, ''),
    ]);
    if (targetKey === 'sidebar') {
      customBgConfig.sidebar = { ...createDefaultBgTargetConfig(), blur: 14, matchMain: false };
    } else if (targetKey === 'side') {
      customBgConfig.side = { ...createDefaultBgTargetConfig(), blur: 14, matchMain: true };
    } else {
      customBgConfig.main = createDefaultBgTargetConfig();
    }
    saveCustomBgConfig();
    renderCustomBgControls();
    showToast(`Reset ${getBgTargetLabel(targetKey)} background to Theme Default`);
  });
  ['appearance', 'fullscreen', 'discovery', 'playback', 'audio', 'lyrics', 'library', 'discord', 'server', 'nas'].forEach((t) => {
    on(`settings-tab-btn-${t}`, 'click', () => setSettingsTab(t));
  });
  $('settings-tablist')?.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    const tabs = ['appearance', 'fullscreen', 'discovery', 'playback', 'audio', 'lyrics', 'library', 'discord', 'server', 'nas'];
    const currentIdx = tabs.findIndex((t) => $(`settings-tab-btn-${t}`) === document.activeElement);
    if (currentIdx < 0) return;
    e.preventDefault();
    const delta = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : -1;
    const nextTab = tabs[(currentIdx + delta + tabs.length) % tabs.length];
    setSettingsTab(nextTab);
    $(`settings-tab-btn-${nextTab}`)?.focus();
  });

  // Fullscreen Studio Settings Tab Controls (PASS 3)
  const mutateFullscreenStudio = (updater) => {
    updater(fullscreenStudioConfig);
    saveFullscreenStudioConfig();
    applyFullscreenStudioConfig();
    renderFullscreenStudioControls();
  };
  document.querySelectorAll('[data-fs-layout-option]').forEach((card) => {
    card.addEventListener('click', () => {
      const val = card.getAttribute('data-fs-layout-option') || '2';
      mutateFullscreenStudio((c) => { c.layout = val; });
    });
  });
  on('settings-fs-l3-center-toggle', 'change', (e) => {
    mutateFullscreenStudio((c) => { c.l3ShowCenterCard = Boolean(e.target.checked); });
  });
  document.querySelectorAll('[data-fs-bg-option]').forEach((card) => {
    card.addEventListener('click', () => {
      const val = card.getAttribute('data-fs-bg-option') || 'art';
      mutateFullscreenStudio((c) => { c.bgType = val; });
    });
  });
  on('settings-fs-bg-file-input', 'change', async (e) => {
    const file = e.target?.files?.[0];
    if (!file) return;
    try {
      const originalSrc = await readFileAsDataUrl(file);
      const { maxOutputWidth, maxOutputHeight } = getWallpaperTargetExportDims('main');
      openImageCropper({
        src: originalSrc,
        aspectRatio: getCropAspectRatioForTarget('main'),
        title: 'Crop Fullscreen Wallpaper',
        subtitle: 'Drag to frame · Scroll or slide to zoom · Or keep untouched Full-Res original',
        maxOutputWidth,
        maxOutputHeight,
        quality: 0.98,
        allowOriginal: true,
        onConfirm: async (croppedDataUrl, meta) => {
          fsCustomBgDataUrl = croppedDataUrl;
          await Promise.all([
            saveCustomBgImageData('fs', croppedDataUrl),
            saveCustomBgImageData('fs__orig', originalSrc),
          ]);
          mutateFullscreenStudio((c) => {
            c.bgType = 'custom';
            c.hasCustomBgImage = true;
          });
          showToast(meta?.usedOriginal
            ? 'Applied untouched Full-Res Fullscreen wallpaper'
            : 'Saved crisp custom Fullscreen wallpaper');
        },
      });
    } catch (err) {
      showToast(err?.message || 'Could not load fullscreen wallpaper');
    } finally {
      e.target.value = '';
    }
  });
  on('settings-fs-bg-crop-btn', 'click', async () => {
    const orig = await loadCustomBgImageData('fs__orig');
    const src = orig || fsCustomBgDataUrl;
    if (!src) return;
    const { maxOutputWidth, maxOutputHeight } = getWallpaperTargetExportDims('main');
    openImageCropper({
      src,
      aspectRatio: getCropAspectRatioForTarget('main'),
      title: 'Adjust Fullscreen Wallpaper Crop',
      subtitle: 'Drag to reposition · Scroll or slide to zoom · Or keep untouched Full-Res original',
      maxOutputWidth,
      maxOutputHeight,
      quality: 0.98,
      allowOriginal: true,
      onConfirm: async (croppedDataUrl, meta) => {
        fsCustomBgDataUrl = croppedDataUrl;
        await saveCustomBgImageData('fs', croppedDataUrl);
        mutateFullscreenStudio((c) => { c.hasCustomBgImage = true; });
        showToast(meta?.usedOriginal
          ? 'Applied untouched Full-Res Fullscreen wallpaper'
          : 'Updated Fullscreen wallpaper crop');
      },
    });
  });
  on('settings-fs-bg-clear-btn', 'click', async () => {
    fsCustomBgDataUrl = '';
    await Promise.all([
      saveCustomBgImageData('fs', ''),
      saveCustomBgImageData('fs__orig', ''),
    ]);
    mutateFullscreenStudio((c) => { c.hasCustomBgImage = false; });
    showToast('Cleared custom Fullscreen wallpaper');
  });
  on('settings-fs-bg-beat-toggle', 'change', (e) => {
    mutateFullscreenStudio((c) => { c.fsBgBeatEnabled = Boolean(e.target.checked); });
  });
  on('settings-fs-bg-beat-sens', 'input', (e) => {
    const val = parseFloat(e.target.value);
    mutateFullscreenStudio((c) => { c.fsBgBeatSens = Number.isFinite(val) ? Math.max(0.2, Math.min(3.0, Math.round(val * 10) / 10)) : 1.0; });
  });
  on('settings-fs-bg-drift-toggle', 'change', (e) => {
    mutateFullscreenStudio((c) => { c.fsBgDriftEnabled = Boolean(e.target.checked); });
  });
  on('settings-fs-bg-drift-speed', 'input', (e) => {
    const val = parseFloat(e.target.value);
    mutateFullscreenStudio((c) => { c.fsBgDriftSpeed = Number.isFinite(val) ? Math.max(0.2, Math.min(2.5, Math.round(val * 10) / 10)) : 1.0; });
  });
  on('settings-fs-bg-zoom', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.fsBgZoom = Math.max(40, Math.min(220, parseInt(e.target.value, 10) || 110)); });
  });
  on('settings-fs-bg-pos-x', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.fsBgPosX = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 50)); });
  });
  on('settings-fs-bg-pos-y', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.fsBgPosY = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 50)); });
  });
  on('settings-fs-bg-blur', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.fsBgBlur = Math.max(0, Math.min(80, parseInt(e.target.value, 10) || 0)); });
  });
  on('settings-fs-bg-contrast', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.fsBgContrast = Math.max(60, Math.min(150, parseInt(e.target.value, 10) || 100)); });
  });
  on('settings-fs-bg-vignette', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.fsBgVignette = Math.max(0, Math.min(90, parseInt(e.target.value, 10) || 0)); });
  });
  on('settings-fs-transparency-toggle', 'change', (e) => {
    mutateFullscreenStudio((c) => { c.transparency = Boolean(e.target.checked); });
  });
  on('settings-fs-glass-blur', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.glassBlur = parseInt(e.target.value, 10) || 0; });
  });
  document.querySelectorAll('[data-fs-art-style-option]').forEach((card) => {
    card.addEventListener('click', () => {
      const val = card.getAttribute('data-fs-art-style-option') || 'rounded';
      mutateFullscreenStudio((c) => { c.artworkStyle = val; });
    });
  });
  on('settings-fs-art-scale', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.artScale = Math.max(50, Math.min(150, parseInt(e.target.value, 10) || 100)); });
  });
  on('settings-fs-beat-toggle', 'change', (e) => {
    mutateFullscreenStudio((c) => { c.moveWithBeat = Boolean(e.target.checked); });
  });
  on('settings-fs-beat-sens', 'input', (e) => {
    const val = parseFloat(e.target.value);
    mutateFullscreenStudio((c) => { c.beatSensitivity = Number.isFinite(val) ? Math.max(0.2, Math.min(3.0, Math.round(val * 10) / 10)) : 1.0; });
  });
  on('settings-fs-spin-toggle', 'change', (e) => {
    const next = Boolean(e.target.checked);
    mutateFullscreenStudio((c) => {
      c.spinArtwork = next;
      if (next && !c.circularVinylFrame) c.circularVinylFrame = true;
    });
  });
  on('settings-fs-spin-speed', 'input', (e) => {
    const val = parseFloat(e.target.value);
    mutateFullscreenStudio((c) => { c.spinSpeed = Number.isFinite(val) ? Math.max(0.1, Math.min(3.0, Math.round(val * 10) / 10)) : 1.0; });
  });
  on('settings-fs-vinyl-frame-toggle', 'change', (e) => {
    mutateFullscreenStudio((c) => { c.circularVinylFrame = Boolean(e.target.checked); });
  });
  on('settings-fs-animated-art-toggle', 'change', (e) => {
    mutateFullscreenStudio((c) => { c.animatedArtwork = Boolean(e.target.checked); });
  });
  on('settings-fs-mask-toggle', 'change', (e) => {
    mutateFullscreenStudio((c) => { c.useMask = Boolean(e.target.checked); });
  });
  on('settings-fs-mask-feather', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.maskFeather = parseInt(e.target.value, 10) || 55; });
  });
  on('settings-fs-brightness', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.brightness = parseInt(e.target.value, 10) || 85; });
  });
  on('settings-fs-saturation', 'input', (e) => {
    mutateFullscreenStudio((c) => { c.saturation = parseInt(e.target.value, 10) || 100; });
  });
  on('settings-fs-lyrics-size', 'input', (e) => {
    const val = parseFloat(e.target.value);
    mutateFullscreenStudio((c) => { c.lyricsFontSize = Number.isFinite(val) ? Math.max(1.25, Math.min(3.25, Math.round(val * 100) / 100)) : 2.0; });
  });
  $('settings-fs-lyrics-align-group')?.querySelectorAll('[data-fs-lyrics-align]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-fs-lyrics-align') === 'center' ? 'center' : 'left';
      mutateFullscreenStudio((c) => { c.lyricsAlign = val; });
    });
  });
  $('settings-fs-hud-idle-group')?.querySelectorAll('[data-fs-hud-idle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.getAttribute('data-fs-hud-idle'), 10);
      mutateFullscreenStudio((c) => { c.hudIdleSec = Number.isFinite(val) ? val : 4; });
    });
  });
  on('settings-fs-open-preview-btn', 'click', () => {
    if (!state.signatureOpen) openSignatureView();
    if (!state.settingsPip) setSettingsPipMode(true);
  });
  on('settings-fs-reset-btn', 'click', () => {
    fullscreenStudioConfig = createDefaultFullscreenStudioConfig();
    saveFullscreenStudioConfig();
    applyFullscreenStudioConfig();
    renderFullscreenStudioControls();
    showToast('Reset Fullscreen Studio settings to defaults');
  });
  on('settings-fs-open-shader-lab-btn', 'click', () => {
    proceduralBgEditTarget = 'fullscreen';
    setSettingsTab('appearance');
    renderProceduralBgControls();
    const shaderSection = $('settings-procedural-bg-section');
    if (shaderSection && 'open' in shaderSection) shaderSection.open = true;
    requestAnimationFrame(() => {
      shaderSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  on('settings-lyrics-open-fs-btn', 'click', () => {
    setSettingsTab('fullscreen');
    requestAnimationFrame(() => {
      $('settings-fs-lyrics-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // PASS 4 — Typography & Fonts Studio Controls
  $('settings-font-slot-tabs')?.querySelectorAll('[data-font-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = btn.getAttribute('data-font-slot');
      typographyEditSlot = slot === 'display' || slot === 'lyrics' ? slot : 'ui';
      renderTypographyStudio();
    });
  });
  $('settings-font-swatch-grid')?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-font-choice]');
    if (!card) return;
    const fontId = card.getAttribute('data-font-choice') || 'default';
    typographyConfig[typographyEditSlot] = FONT_LIBRARY_MAP[fontId] ? fontId : 'default';
    saveTypographyConfig();
    applyTypographyConfig();
    renderTypographyStudio();
  });
  on('settings-font-ui-scale', 'input', (e) => {
    const val = parseInt(e.target.value, 10);
    typographyConfig.uiScale = Number.isFinite(val) ? Math.max(85, Math.min(120, val)) : 100;
    saveTypographyConfig();
    applyTypographyConfig();
    renderTypographyStudio();
  });
  on('settings-font-display-tracking', 'input', (e) => {
    const val = parseFloat(e.target.value);
    typographyConfig.displayTracking = Number.isFinite(val)
      ? Math.max(-0.04, Math.min(0.06, Math.round(val * 1000) / 1000))
      : -0.025;
    saveTypographyConfig();
    applyTypographyConfig();
    renderTypographyStudio();
  });
  on('settings-fonts-reset-btn', 'click', () => {
    typographyConfig = createDefaultTypographyConfig();
    saveTypographyConfig();
    applyTypographyConfig();
    renderTypographyStudio();
    showToast('Reset fonts to System Default');
  });

  // Background & Shader Resolution Quality (synchronized across Appearance & Fullscreen Studio)
  document.querySelectorAll('[data-bg-render-quality]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = parseFloat(btn.getAttribute('data-bg-render-quality') || '1');
      if (!Number.isFinite(next)) return;
      setBgRenderQuality(next);
      showToast(`Shader render quality set to ${next.toFixed(next % 1 === 0 ? 1 : 2).replace(/0$/, '')}x`);
    });
  });

  // PASS 4 — Procedural Background Effects & Shader Lab Controls
  $('settings-pbg-target-group')?.querySelectorAll('[data-pbg-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      proceduralBgEditTarget = btn.getAttribute('data-pbg-target') === 'fullscreen' ? 'fullscreen' : 'main';
      renderProceduralBgControls();
    });
  });
  $('settings-pbg-mode-grid')?.querySelectorAll('[data-pbg-mode]').forEach((card) => {
    card.addEventListener('click', () => {
      const targetName = proceduralBgEditTarget === 'fullscreen' ? 'fullscreen' : 'main';
      const mode = card.getAttribute('data-pbg-mode') || 'none';
      proceduralBgConfig[targetName].mode = mode;
      saveProceduralBgConfig();
      syncProceduralBackgrounds();
      renderProceduralBgControls();
    });
  });
  on('settings-pbg-glyph-preset-btn', 'click', () => {
    const targetName = proceduralBgEditTarget === 'fullscreen' ? 'fullscreen' : 'main';
    proceduralBgConfig[targetName].mode = 'symbol-dither';
    proceduralBgConfig[targetName]['symbol-dither'] = {
      cellSize: 11,
      symbolWeight: 1.0,
      contrast: 1.15,
      blackCrush: 10,
      colorMode: 'tint',
    };
    saveProceduralBgConfig();
    syncProceduralBackgrounds();
    renderProceduralBgControls();
    showToast(`Applied Photon Glyph Dither preset to ${targetName === 'fullscreen' ? 'Fullscreen' : 'Main App'} background`);
  });
  on('settings-pbg-photon-preset-btn', 'click', () => {
    const targetName = proceduralBgEditTarget === 'fullscreen' ? 'fullscreen' : 'main';
    if (!proceduralBgConfig[targetName]['led-matrix']) {
      proceduralBgConfig[targetName]['led-matrix'] = {};
    }
    proceduralBgConfig[targetName].mode = 'led-matrix';
    proceduralBgConfig[targetName]['led-matrix'] = {
      cellPitch: 10,
      cellGap: 2,
      cornerRadius: 35,
      blackCrush: 22,
      highlightGain: 1.4,
      colorMode: 'silver',
      audioShimmer: false,
    };
    saveProceduralBgConfig();
    syncProceduralBackgrounds();
    renderProceduralBgControls();
    showToast(`Applied Photon Grid preset to ${targetName === 'fullscreen' ? 'Fullscreen' : 'Main App'} background`);
  });
  on('settings-pbg-reset-btn', 'click', () => {
    const targetName = proceduralBgEditTarget === 'fullscreen' ? 'fullscreen' : 'main';
    proceduralBgConfig[targetName] = window.ProceduralBgEngine
      ? window.ProceduralBgEngine.createDefaultTargetConfig()
      : { mode: 'none' };
    saveProceduralBgConfig();
    syncProceduralBackgrounds();
    renderProceduralBgControls();
    showToast(`Reset ${targetName === 'fullscreen' ? 'Fullscreen' : 'Main App'} shader effect`);
  });

  // Appearance controls
  document.querySelectorAll('[data-palette-option]').forEach((card) => {
    card.addEventListener('click', () => {
      const pal = card.getAttribute('data-palette-option');
      if (!pal) return;
      state.appearance.palette = pal;
      state.appearance.customColors = getPresetBaseColors(pal);
      localStorage.setItem(STORAGE_KEYS.THEME_PALETTE, pal);
      applyAppearanceTheme();
      renderAppearanceControls();
    });
  });

  const applyCustomColorChange = (key, rawHex) => {
    if (!isValidHexColor(rawHex)) return;
    const upper = rawHex.trim().toUpperCase();
    state.appearance.customColors = { ...(state.appearance.customColors || getPresetBaseColors('vela-blue')), [key]: upper };
    state.appearance.palette = 'custom';
    localStorage.setItem(STORAGE_KEYS.THEME_PALETTE, 'custom');
    localStorage.setItem(STORAGE_KEYS.CUSTOM_COLORS, JSON.stringify(state.appearance.customColors));
    applyAppearanceTheme();
    renderAppearanceControls();
  };
  CUSTOM_COLOR_KEYS.forEach((key) => {
    on(`settings-custom-color-${key}`, 'input', (e) => applyCustomColorChange(key, e.target.value));
    on(`settings-custom-hex-${key}`, 'input', (e) => {
      let v = String(e.target.value || '').trim();
      if (v && !v.startsWith('#')) v = `#${v}`;
      if (isValidHexColor(v)) applyCustomColorChange(key, v);
    });
  });
  on('settings-custom-colors-reset-btn', 'click', () => {
    const targetPreset = PALETTE_VARIABLES[state.appearance.palette] ? state.appearance.palette : 'vela-blue';
    state.appearance.palette = targetPreset;
    state.appearance.customColors = getPresetBaseColors(targetPreset);
    localStorage.setItem(STORAGE_KEYS.THEME_PALETTE, targetPreset);
    localStorage.removeItem(STORAGE_KEYS.CUSTOM_COLORS);
    applyAppearanceTheme();
    renderAppearanceControls();
    showToast('Restored preset palette colors');
  });

  document.querySelectorAll('[data-radius-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rad = btn.getAttribute('data-radius-option');
      if (!rad) return;
      state.appearance.radius = rad;
      localStorage.setItem(STORAGE_KEYS.THEME_RADIUS, rad);
      applyAppearanceTheme();
      renderAppearanceControls();
    });
  });

  document.querySelectorAll('[data-border-strength-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const bs = btn.getAttribute('data-border-strength-option');
      if (!bs) return;
      state.appearance.borderStrength = bs;
      localStorage.setItem(STORAGE_KEYS.BORDER_STRENGTH, bs);
      applyAppearanceTheme();
      renderAppearanceControls();
    });
  });

  on('settings-home-hero-toggle', 'change', (e) => {
    state.appearance.homeHeroBanner = Boolean(e.target.checked);
    localStorage.setItem(STORAGE_KEYS.HOME_HERO_BANNER, state.appearance.homeHeroBanner ? 'true' : 'false');
    renderHomeHeroBanner();
  });
  on('settings-borders-off-toggle', 'change', (e) => {
    state.appearance.bordersOff = Boolean(e.target.checked);
    localStorage.setItem(STORAGE_KEYS.BORDERS_OFF, state.appearance.bordersOff ? 'true' : 'false');
    applyAppearanceTheme();
  });

  // Two-Tier Glass UI Controls (Global Surface Glass + Independent Pill Glass)
  on('settings-glass-surface-toggle', 'change', (e) => {
    glassConfig.surface.enabled = Boolean(e.target.checked);
    saveGlassConfig();
    applyGlassConfig();
    renderGlassControls();
  });
  on('settings-pill-glass-toggle', 'change', (e) => {
    glassConfig.pill.enabled = Boolean(e.target.checked);
    saveGlassConfig();
    applyGlassConfig();
    renderGlassControls();
  });

  const wireGlassSlider = (id, tier, field, min, max, valId, suffix) => {
    on(id, 'input', (e) => {
      const next = clampGlassNum(e.target.value, min, max, glassConfig[tier][field]);
      glassConfig[tier][field] = next;
      const valEl = $(valId);
      if (valEl) valEl.textContent = `${next}${suffix}`;
      saveGlassConfig();
      applyGlassConfig();
    });
  };
  wireGlassSlider('settings-glass-opacity', 'surface', 'opacity', 0, 85, 'settings-glass-opacity-val', '%');
  wireGlassSlider('settings-glass-blur', 'surface', 'blur', 0, 32, 'settings-glass-blur-val', 'px');
  wireGlassSlider('settings-glass-sat', 'surface', 'saturation', 100, 200, 'settings-glass-sat-val', '%');
  wireGlassSlider('settings-glass-border-opacity', 'surface', 'borderOpacity', 0, 40, 'settings-glass-border-opacity-val', '%');

  wireGlassSlider('settings-pill-glass-opacity', 'pill', 'opacity', 0, 85, 'settings-pill-glass-opacity-val', '%');
  wireGlassSlider('settings-pill-glass-blur', 'pill', 'blur', 0, 32, 'settings-pill-glass-blur-val', 'px');
  wireGlassSlider('settings-pill-glass-sat', 'pill', 'saturation', 100, 200, 'settings-pill-glass-sat-val', '%');
  wireGlassSlider('settings-pill-glass-border-opacity', 'pill', 'borderOpacity', 0, 40, 'settings-pill-glass-border-opacity-val', '%');

  on('settings-glass-reset-btn', 'click', () => {
    glassConfig = createDefaultGlassConfig();
    saveGlassConfig();
    applyGlassConfig();
    renderGlassControls();
    showToast('Glass surface and pill settings reset to defaults');
  });

  const wireVisualToggle = (id, field, storageKey, invert = false) => {
    on(id, 'change', (e) => {
      const checked = Boolean(e.target.checked);
      state.appearance[field] = invert ? !checked : checked;
      localStorage.setItem(storageKey, state.appearance[field] ? 'true' : 'false');
      applyAppearanceTheme();
      if (field === 'ambientMesh' && state.appearance.ambientMesh && audioEngine?.currentSong) {
        void applyAmbientMeshForSong(audioEngine.currentSong, 'np');
        if (state.signatureOpen) void applyAmbientMeshForSong(audioEngine.currentSong, 'sig');
      }
    });
  };
  wireVisualToggle('settings-ambient-mesh-toggle', 'ambientMesh', STORAGE_KEYS.AMBIENT_MESH);
  wireVisualToggle('settings-ambient-drift-toggle', 'ambientDrift', STORAGE_KEYS.AMBIENT_DRIFT);
  wireVisualToggle('settings-effects-glow-toggle', 'effectsGlow', STORAGE_KEYS.EFFECTS_GLOW);
  wireVisualToggle('settings-ui-animations-toggle', 'pauseAnimations', STORAGE_KEYS.PAUSE_ANIMATIONS, true);
  wireVisualToggle('settings-cover-hover-toggle', 'coverHover', STORAGE_KEYS.COVER_HOVER);

  on('settings-animated-cover-toggle', 'change', (e) => {
    const next = Boolean(e.target.checked);
    state.appearance.animatedCover = next;
    window.MotionCover?.setEnabled(next);
  });

  on('settings-clear-not-interested-btn', 'click', async () => {
    const D = window.PlenripDiscovery;
    if (!D?.clearNotInterested) return;
    await D.clearNotInterested();
    D.clearShelfCache?.();
    await renderDiscoverySettings();
    if (state.route === 'home') void renderHomeHistorySections();
    showToast('Restored all hidden tracks & albums');
  });

  // Discord RPC controls
  let lastFocusedDiscordTplId = 'settings-discord-details-tpl';
  ['settings-discord-details-tpl', 'settings-discord-state-tpl'].forEach((id) => {
    on(id, 'focus', () => {
      lastFocusedDiscordTplId = id;
    });
  });

  on('settings-discord-enabled-toggle', 'change', async (e) => {
    state.discordRpc.enabled = Boolean(e.target.checked);
    saveDiscordRpcConfig();
    const isDirect = state.discordRpc.connectionMode !== 'bridge';
    const direct = window.PlenripDiscordDirect;
    updateDiscordStatusUi();
    if (state.discordRpc.enabled) {
      if (isDirect) {
        if (direct?.getSession?.()) {
          await direct.connect();
          if (audioEngine?.currentSong) maybeSyncDiscordRpc(true);
        } else {
          showToast('Click Connect Discord to sign in and activate presence');
        }
      } else {
        const ok = await checkDiscordRpcStatus();
        if (ok && audioEngine?.currentSong) maybeSyncDiscordRpc(true);
      }
    } else {
      direct?.clearPresence?.();
      direct?.close?.();
      if (!isDirect) await postDiscordBridge('/clear', {});
    }
    updateDiscordStatusUi();
  });

  $('settings-discord-mode-group')?.querySelectorAll('[data-discord-mode]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextMode = btn.getAttribute('data-discord-mode') === 'bridge' ? 'bridge' : 'direct';
      if (state.discordRpc.connectionMode === nextMode) return;
      const prevMode = state.discordRpc.connectionMode;
      state.discordRpc.connectionMode = nextMode;
      saveDiscordRpcConfig();
      if (prevMode === 'direct') {
        window.PlenripDiscordDirect?.clearPresence?.();
        window.PlenripDiscordDirect?.close?.();
      } else {
        void postDiscordBridge('/clear', {});
      }
      renderDiscordRpcControls();
      if (state.discordRpc.enabled) {
        if (nextMode === 'direct') {
          if (window.PlenripDiscordDirect?.getSession?.()) {
            await window.PlenripDiscordDirect.connect();
            if (audioEngine?.currentSong) maybeSyncDiscordRpc(true);
          }
        } else {
          const ok = await checkDiscordRpcStatus();
          if (ok && audioEngine?.currentSong) maybeSyncDiscordRpc(true);
        }
      }
    });
  });

  on('settings-discord-connect-btn', 'click', () => {
    const appId = normalizeDirectDiscordAppId(state.discordRpc.directAppId);
    window.PlenripDiscordDirect?.startLogin?.(appId);
  });

  on('settings-discord-disconnect-btn', 'click', async () => {
    await window.PlenripDiscordDirect?.disconnect?.();
    updateDiscordStatusUi();
    showToast('Disconnected Discord account');
  });

  on('settings-discord-copy-redirect-btn', 'click', async () => {
    const uri = window.PlenripDiscordDirect?.getRedirectUri?.() || `${window.location.origin}/discord/callback`;
    try {
      await navigator.clipboard.writeText(uri);
      showToast('Copied OAuth2 Redirect URI');
    } catch {
      showToast(uri);
    }
  });

  on('settings-discord-reset-direct-app-id-btn', 'click', () => {
    state.discordRpc.directAppId = DEFAULT_DIRECT_DISCORD_APP_ID;
    saveDiscordRpcConfig();
    const inputEl = $('settings-discord-direct-app-id');
    if (inputEl) inputEl.value = DEFAULT_DIRECT_DISCORD_APP_ID;
    showToast('Reset Social SDK App ID to default');
  });

  on('settings-discord-recheck-btn', 'click', async () => {
    const isDirect = state.discordRpc.connectionMode !== 'bridge';
    if (isDirect) {
      const direct = window.PlenripDiscordDirect;
      if (!direct?.getSession?.()) {
        showToast('Sign in with Discord first');
        return;
      }
      direct.close();
      const ok = await direct.connect();
      updateDiscordStatusUi();
      if (ok && state.discordRpc.enabled && audioEngine?.currentSong) maybeSyncDiscordRpc(true);
      showToast(ok ? 'Reconnecting to Discord Gateway...' : 'Could not connect to Discord Gateway');
      return;
    }
    const ok = await checkDiscordRpcStatus();
    showToast(ok ? 'Discord RPC bridge detected' : 'Discord RPC bridge not reachable on 127.0.0.1');
    if (ok && state.discordRpc.enabled && audioEngine?.currentSong) maybeSyncDiscordRpc(true);
  });
  on('settings-discord-download-zip-btn', 'click', () => {
    void downloadDiscordRpcZip();
  });

  const wireDiscordInput = (id, field) => {
    on(id, 'input', (e) => {
      state.discordRpc[field] = String(e.target.value || '');
      saveDiscordRpcConfig();
      renderDiscordPreview();
      if (state.discordRpc.enabled) maybeSyncDiscordRpc(true);
    });
  };
  wireDiscordInput('settings-discord-direct-app-id', 'directAppId');
  wireDiscordInput('settings-discord-bridge-url', 'bridgeUrl');
  wireDiscordInput('settings-discord-client-id', 'clientId');
  wireDiscordInput('settings-discord-app-name', 'appName');
  wireDiscordInput('settings-discord-username', 'username');
  wireDiscordInput('settings-discord-details-tpl', 'detailsTemplate');
  wireDiscordInput('settings-discord-state-tpl', 'stateTemplate');

  on('settings-discord-reset-client-id-btn', 'click', () => {
    state.discordRpc.clientId = DEFAULT_DISCORD_CLIENT_ID;
    saveDiscordRpcConfig();
    const inputEl = $('settings-discord-client-id');
    if (inputEl) inputEl.value = DEFAULT_DISCORD_CLIENT_ID;
    renderDiscordRpcControls();
    if (state.discordRpc.enabled) maybeSyncDiscordRpc(true);
    showToast('Reset Discord Application Client ID to default');
  });

  const wireDiscordToggle = (id, field) => {
    on(id, 'change', (e) => {
      state.discordRpc[field] = Boolean(e.target.checked);
      saveDiscordRpcConfig();
      renderDiscordPreview();
      if (state.discordRpc.enabled) maybeSyncDiscordRpc(true);
    });
  };
  wireDiscordToggle('settings-discord-show-artist', 'showArtist');
  wireDiscordToggle('settings-discord-show-album', 'showAlbum');
  wireDiscordToggle('settings-discord-show-appname', 'showAppName');
  wireDiscordToggle('settings-discord-show-username', 'showUsername');
  wireDiscordToggle('settings-discord-show-cover', 'showCover');
  wireDiscordToggle('settings-discord-show-timestamps', 'showTimestamps');

  $('settings-discord-activity-group')?.querySelectorAll('[data-discord-activity]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.discordRpc.activityType = btn.getAttribute('data-discord-activity') === 'playing' ? 'playing' : 'listening';
      saveDiscordRpcConfig();
      renderDiscordRpcControls();
      if (state.discordRpc.enabled) maybeSyncDiscordRpc(true);
    });
  });
  $('settings-discord-display-type-group')?.querySelectorAll('[data-discord-display-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.discordRpc.statusDisplayType = normalizeStatusDisplayType(btn.getAttribute('data-discord-display-type'));
      saveDiscordRpcConfig();
      renderDiscordRpcControls();
      if (state.discordRpc.enabled) maybeSyncDiscordRpc(true);
    });
  });
  $('settings-discord-pause-group')?.querySelectorAll('[data-discord-pause]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.discordRpc.pauseBehavior = btn.getAttribute('data-discord-pause') === 'show' ? 'show' : 'clear';
      saveDiscordRpcConfig();
      renderDiscordRpcControls();
      if (state.discordRpc.enabled) maybeSyncDiscordRpc(true);
    });
  });
  $('settings-tab-discord')?.querySelectorAll('[data-discord-token]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const tok = chip.getAttribute('data-discord-token') || '';
      const target = $(lastFocusedDiscordTplId) || $('settings-discord-details-tpl');
      if (!target || !tok) return;
      const start = target.selectionStart ?? target.value.length;
      const end = target.selectionEnd ?? target.value.length;
      const nextVal = target.value.slice(0, start) + tok + target.value.slice(end);
      target.value = nextVal;
      const field = target.id === 'settings-discord-state-tpl' ? 'stateTemplate' : 'detailsTemplate';
      state.discordRpc[field] = nextVal;
      saveDiscordRpcConfig();
      renderDiscordPreview();
      if (state.discordRpc.enabled) maybeSyncDiscordRpc(true);
      target.focus();
    });
  });

  // Discovery & Radio controls
  on('settings-rebuild-cooc-btn', 'click', async () => {
    const D = window.PlenripDiscovery;
    if (!D?.rebuildCooccurrenceIndex) return;
    showToast('Rebuilding co-occurrence graph...');
    await D.rebuildCooccurrenceIndex(true);
    await renderDiscoverySettings();
    showToast('Recommendation index updated');
  });
  $('settings-adventurousness-group')?.querySelectorAll('[data-adventurousness]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const adv = btn.getAttribute('data-adventurousness') || 'balanced';
      state.discoverySettings.adventurousness = adv;
      localStorage.setItem(STORAGE_KEYS.ADVENTUROUSNESS, adv);
      void renderDiscoverySettings();
    });
  });
  const wireDiscoverySlider = (id, labelId, field, storageKey, suffix = '') => {
    on(id, 'input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (Number.isNaN(val)) return;
      state.discoverySettings[field] = val;
      localStorage.setItem(storageKey, String(val));
      if ($(labelId)) $(labelId).textContent = `${val}${suffix}`;
      window.PlenripDiscovery?.clearShelfCache?.();
      if (state.route === 'home') void renderHomeHistorySections();
    });
  };
  wireDiscoverySlider('settings-silence-days', 'settings-silence-days-val', 'silenceDays', STORAGE_KEYS.SILENCE_DAYS, 'd');
  wireDiscoverySlider('settings-starred-cooldown', 'settings-starred-cooldown-val', 'starredCooldownDays', STORAGE_KEYS.STARRED_COOLDOWN_DAYS, 'd');
  wireDiscoverySlider('settings-quickpick-hours', 'settings-quickpick-hours-val', 'quickPickExclusionHours', STORAGE_KEYS.QUICKPICK_EXCLUSION_HOURS, 'h');
  wireDiscoverySlider('settings-max-per-artist', 'settings-max-per-artist-val', 'maxPerArtist', STORAGE_KEYS.MAX_PER_ARTIST_SHELF, '');

  on('settings-export-history-btn', 'click', async () => {
    const D = window.PlenripDiscovery;
    if (!D?.exportPlayEventLogJson) return;
    const json = await D.exportPlayEventLogJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plenrip-discovery-history-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported discovery telemetry JSON');
  });
  on('settings-import-history-input', 'change', async (e) => {
    const file = e.target?.files?.[0];
    if (!file || !window.PlenripDiscovery?.importPlayEventLogJson) return;
    try {
      const text = await file.text();
      const res = await window.PlenripDiscovery.importPlayEventLogJson(text);
      window.PlenripDiscovery.clearShelfCache?.();
      await renderDiscoverySettings();
      if (state.route === 'home') void renderHomeHistorySections();
      showToast(`Imported ${res?.imported ?? 0} play events`);
    } catch (err) {
      showToast(`Import failed: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  });

  // Existing Playback, Audio, Lyrics, Library, Server, NAS settings bindings
  on('settings-split-albums-toggle', 'change', (e) => {
    setSplitAlbumsSingles(e.target.checked);
    libraryViews.albums?.load(true);
    if (state.route === 'artist-detail') navigateTo('artist-detail');
  });
  document.querySelectorAll('[data-side-lyric-size-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-side-lyric-size-option');
      const size = val === 'small' || val === 'large' || val === 'xlarge' ? val : 'medium';
      localStorage.setItem(STORAGE_KEYS.SIDE_LYRICS_TEXT_SIZE, size);
      document.documentElement.setAttribute('data-side-lyric-size', size);
      document.querySelectorAll('[data-side-lyric-size-option]').forEach((b) => {
        b.setAttribute('aria-checked', b.getAttribute('data-side-lyric-size-option') === size ? 'true' : 'false');
      });
      remeasureVisibleLyricViews();
      syncLyrics(true);
    });
  });
  on('settings-word-sweep-toggle', 'change', (e) => {
    const checked = Boolean(e.target.checked);
    state.appearance.karaokeSweep = checked;
    localStorage.setItem(STORAGE_KEYS.KARAOKE_SWEEP, checked ? 'true' : 'false');
    applyAppearanceTheme();
    renderAllLyrics();
  });
  on('settings-split-bg-toggle', 'change', (e) => {
    lyricsManager.setSplitBackground(e.target.checked);
    renderAllLyrics();
  });
  on('settings-manual-scroll-pause-toggle', 'change', (e) => {
    lyricsManager.setManualScrollPause(e.target.checked);
    renderAllLyrics();
  });
  on('settings-hide-played-toggle', 'change', (e) => {
    lyricsManager.setHidePlayed(e.target.checked);
    renderAllLyrics();
  });
  on('settings-hide-upcoming-toggle', 'change', (e) => {
    lyricsManager.setHideUpcoming(e.target.checked);
    renderAllLyrics();
  });
  on('settings-clear-lyrics-cache-btn', 'click', () => {
    lyricsManager.clearLyricsCache();
    showToast('Cleared cached lyrics');
    state.lyrics.result = null;
    state.lyrics.trackId = null;
    if (audioEngine?.currentSong) ensureLyrics(true);
  });
  on('settings-output-device', 'change', (e) => audioEngine.setOutputDevice(e.target.value || 'default'));
  document.querySelectorAll('[data-dense-option]').forEach((card) => {
    card.addEventListener('click', () => {
      const dense = card.getAttribute('data-dense-option') === 'dense';
      state.appearance.denseRows = dense;
      localStorage.setItem(STORAGE_KEYS.DENSE_VARIANT, dense ? 'true' : 'false');
      applyAppearanceTheme();
      renderAppearanceControls();
      if (state.route === 'artists') libraryViews.artists?.render();
      else if (state.route === 'albums') libraryViews.albums?.render();
      else if (state.route === 'search') renderSearchResults();
    });
  });
  on('settings-crossfade-slider', 'input', (e) => {
    const v = parseInt(e.target.value, 10) || 0;
    audioEngine.setCrossfadeSeconds(v);
    $('settings-crossfade-label').textContent = v === 0 ? '0s (Gapless cut)' : `${v}s`;
    updateCrossfadeDiagram(v);
  });
  on('settings-autoplay-toggle', 'change', (e) => {
    audioEngine.setAutoplay(e.target.checked);
    renderQueueViews(true);
  });
  on('settings-balanced-shuffle-toggle', 'change', (e) => {
    audioEngine.setBalancedShuffleEnabled(e.target.checked);
    renderQueueViews(true);
  });
  $('settings-norm-group')?.querySelectorAll('[data-norm]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audioEngine.setNormalization(btn.getAttribute('data-norm'));
      renderSettings();
    });
  });
  on('settings-preamp-slider', 'input', (e) => {
    const v = parseFloat(e.target.value) || 0;
    audioEngine.setPreampDb(v);
    $('settings-preamp-label').textContent = `${v > 0 ? '+' : ''}${v} dB`;
  });
  on('settings-stream-quality', 'change', (e) => audioEngine.setStreamQuality(e.target.value));
  on('settings-translated-titles-toggle', 'change', (e) => titles.setEnabled(e.target.checked));
  on('settings-clear-history-btn', 'click', () => {
    historyStore.clear();
    window.PlenripDiscovery?.clearShelfCache?.();
    renderSettings();
    showToast('Cleared local listening history');
    if (state.route === 'home') void renderHomeHistorySections();
  });
  on('settings-recheck-btn', 'click', retryConnection);
  on('settings-pass-toggle-btn', 'click', () => {
    const input = $('settings-server-pass');
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    setIcon($('settings-pass-eye-icon'), reveal ? 'eye-off' : 'eye');
  });
  on('settings-server-form', 'submit', async (e) => {
    e.preventDefault();
    const errBox = $('settings-server-error-box');
    show(errBox, false);
    const res = await verifyAndSaveNavidromeConfig({
      serverUrl: $('settings-server-url').value,
      username: $('settings-server-user').value,
      password: $('settings-server-pass').value,
    });
    if (!res.ok) {
      if ($('settings-server-error-title')) $('settings-server-error-title').textContent = res.title || 'Connection error';
      if ($('settings-server-error-msg')) $('settings-server-error-msg').textContent = res.message || 'Check server URL and credentials.';
      show(errBox, true);
      setConnectionError(res.title || 'Connection failed');
      if (res.focusField === 'url') $('settings-server-url')?.focus();
      else if (res.focusField === 'user') $('settings-server-user')?.focus();
      else if (res.focusField === 'pass') $('settings-server-pass')?.focus();
      refreshIcons();
      return;
    }
    $('settings-server-pass').value = '';
    $('settings-server-pass').placeholder = 'Leave blank to keep existing';
    showToast('Connected to Navidrome');
    await Promise.all([syncStarredFromServer(), refreshPlaylistsSidebarAndCache()]);
    if (state.route !== 'welcome') navigateTo(state.route);
  });
  on('settings-reset-server-btn', 'click', async () => {
    client.saveConfig(DEFAULT_CONFIG.serverUrl, DEFAULT_CONFIG.username, DEFAULT_CONFIG.password);
    renderSettings();
    showToast('Restored default Navidrome settings');
    await retryConnection();
  });
  on('settings-disconnect-server-btn', 'click', () => {
    client.clearConfig();
    clearLibraryCachesForReconnect();
    setConnectionError('Disconnected from Navidrome server');
    show($('error-banner'), false);
    const badge = $('settings-ping-badge');
    if (badge) badge.textContent = 'Disconnected from Navidrome server';
    renderSettings();
    showToast('Disconnected from Navidrome');
  });
  on('settings-rerun-welcome-btn', 'click', () => {
    const wt = readWalkthroughState();
    writeWalkthroughState({
      status: 'in_progress',
      skippedSteps: wt?.skippedSteps || [],
    });
    closeSettings();
    navigateTo('welcome');
  });

  // NAS Storage Settings
  on('settings-nas-recheck-btn', 'click', checkFilesBridge);
  on('settings-nas-key-toggle-btn', 'click', () => {
    const input = $('settings-nas-key');
    if (!input) return;
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    setIcon($('settings-nas-key-eye-icon'), reveal ? 'eye-off' : 'eye');
  });
  on('settings-nas-form', 'submit', async (e) => {
    e.preventDefault();
    const rawUrl = $('settings-nas-url')?.value?.trim() || '';
    const rawKey = $('settings-nas-key')?.value?.trim() || '';
    const cleanUrl = /^http:\/\/(localhost|127\.0\.0\.1):3001$/i.test(rawUrl) ? '' : rawUrl.replace(/\/+$/, '');

    filesState.bridgeUrl = cleanUrl;
    filesState.apiKey = rawKey;

    if (cleanUrl) {
      localStorage.setItem('century.nas_url', cleanUrl);
      localStorage.setItem('century.file_bridge_url', cleanUrl);
    } else {
      localStorage.removeItem('century.nas_url');
      localStorage.removeItem('century.file_bridge_url');
    }
    if (rawKey) {
      localStorage.setItem('century.nas_api_key', rawKey);
    } else {
      localStorage.removeItem('century.nas_api_key');
    }

    const bridgeUrlInput = $('files-bridge-url-input');
    if (bridgeUrlInput) bridgeUrlInput.value = cleanUrl;

    showToast('Saved NAS Storage settings');
    await checkFilesBridge();
    if (state.route === 'files') {
      loadFilesView();
    }
  });
  on('settings-reset-nas-btn', 'click', async () => {
    filesState.bridgeUrl = '';
    filesState.apiKey = '';
    localStorage.removeItem('century.nas_url');
    localStorage.removeItem('century.file_bridge_url');
    localStorage.removeItem('century.nas_api_key');
    renderSettings();
    showToast('Restored default NAS settings');
    await checkFilesBridge();
    if (state.route === 'files') {
      loadFilesView();
    }
  });

  // Translations arriving later re-render whatever is on screen
  let titleRerenderTimer = null;
  titles.onUpdate(() => {
    if (titleRerenderTimer) clearTimeout(titleRerenderTimer);
    titleRerenderTimer = setTimeout(rerenderCurrentRoute, 350);
  });

  bindWelcomeEvents();

  // Global keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = (e.target?.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;
    const onWelcome = state.route === 'welcome';

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      if (onWelcome) return;
      e.preventDefault();
      closeSignatureView();
      navigateTo('search');
      return;
    }

    if (e.key === 'Escape') {
      const isOverlayOpen = (el) =>
        window.PlenripAnimations?.isOverlayOpen
          ? window.PlenripAnimations.isOverlayOpen(el)
          : Boolean(el && !el.classList.contains('hidden'));
      const volToggle = $('volume-toggle');
      if (volToggle && volToggle.checked) {
        volToggle.checked = false;
        return;
      }
      if (imageCropperState.open || isOverlayOpen($('image-cropper-modal'))) return closeImageCropper(true);
      if (isOverlayOpen($('track-context-menu'))) return closeTrackContextMenu();
      if (metaEditorState.active || !$('files-metadata-modal')?.classList.contains('hidden')) return closeMetadataEditor();
      for (const id of ['add-to-playlist-modal', 'save-queue-playlist-modal', 'create-playlist-modal', 'playlist-cover-modal']) {
        if (isOverlayOpen($(id))) return closeModal(id);
      }
      if (state.lyricsSourceModalOpen) return closeLyricsSourceModal();
      if (state.settingsOpen && !state.settingsPip) return closeSettings();
      if (isOverlayOpen($('shortcuts-modal'))) return closeModal('shortcuts-modal');
      if (state.signatureOpen) return closeSignatureView();
      if (state.queueOpen) return toggleQueueDrawer(false);
      if (state.lyricsDrawerOpen) return toggleLyricsDrawer(false);
      if (onWelcome) return;
      return goBack();
    }
    if (typing) return;
    const k = e.key.toLowerCase();

    if (e.key === '/') {
      if (onWelcome) return;
      e.preventDefault();
      closeSignatureView();
      navigateTo('search');
    } else if (e.key === '?') {
      if (onWelcome) return;
      e.preventDefault();
      const shortcutsEl = $('shortcuts-modal');
      const isOpen = window.PlenripAnimations?.isOverlayOpen
        ? window.PlenripAnimations.isOverlayOpen(shortcutsEl)
        : Boolean(shortcutsEl && !shortcutsEl.classList.contains('hidden'));
      isOpen ? closeModal('shortcuts-modal') : openModal('shortcuts-modal');
    } else if (e.code === 'Space') {
      e.preventDefault();
      audioEngine.togglePlayPause();
    } else if (e.key === ']' || k === 'n') {
      if (onWelcome) return;
      e.preventDefault();
      audioEngine.next();
    } else if (e.key === '[' || k === 'p') {
      if (onWelcome) return;
      e.preventDefault();
      audioEngine.previous();
    } else if (k === 'l' || e.key === 'ArrowRight') {
      e.preventDefault();
      audioEngine.seek((audioEngine.currentTime || 0) + 10);
    } else if (k === 'j' || e.key === 'ArrowLeft') {
      e.preventDefault();
      audioEngine.seek(Math.max(0, (audioEngine.currentTime || 0) - 10));
    } else if (k === 's') {
      if (onWelcome) return;
      e.preventDefault();
      audioEngine.toggleShuffle();
      renderQueueViews(true);
    } else if (k === 'r') {
      if (onWelcome) return;
      e.preventDefault();
      audioEngine.cycleRepeatMode();
    } else if (k === 'q') {
      if (onWelcome) return;
      e.preventDefault();
      toggleQueueDrawer();
    } else if (k === 'u') {
      if (onWelcome) return;
      e.preventDefault();
      state.signatureOpen ? closeSignatureView() : openSignatureView();
    } else if (state.signatureOpen && k === 'c') {
      e.preventDefault();
      setSignatureFocusMode(state.sigFocusMode === 'lyrics-only' ? 'split' : 'lyrics-only');
    } else if (state.signatureOpen && k === 'h') {
      e.preventDefault();
      setSignatureFocusMode(state.sigFocusMode === 'cover-only' ? 'split' : 'cover-only');
    } else if (state.signatureOpen && k === 'v') {
      e.preventDefault();
      setSignatureFocusMode('split');
    }
  });

  window.addEventListener('resize', () => {
    updateViewportScale();
    applyNpRailWidth();
    if (anyLyricsVisible()) renderAllLyrics();
  });

  document.addEventListener('input', (e) => {
    if (e.target && e.target.type === 'range') {
      updateSliderFill(e.target);
    }
  });
}

// ============================================================================
// Welcome Onboarding Walkthrough (5 Steps)
// ============================================================================
const welcomeState = {
  step: 1,
  skippedSteps: [],
  busy: false,
  step2Loading: false,
  step2LoadedOnce: false,
  samplePlaying: false,
  step3BridgeProbed: false,
  step4SearchOpen: false,
  step4Timer: null,
};

function addSkippedStep(stepNum) {
  if (!welcomeState.skippedSteps.includes(stepNum)) {
    welcomeState.skippedSteps.push(stepNum);
  }
}

function clearWelcomeStep1Errors() {
  ['welcome-url-error', 'welcome-user-error', 'welcome-pass-error'].forEach((id) => {
    const el = $(id);
    if (el) {
      el.textContent = '';
      el.classList.add('hidden');
    }
  });
  ['welcome-server-url', 'welcome-username', 'welcome-password'].forEach((id) => {
    $(id)?.classList.remove('border-[#f0605a]');
  });
  show($('welcome-step1-alert'), false);
}

function setWelcomeFieldError(inputId, errorId, msg) {
  const input = $(inputId);
  const errEl = $(errorId);
  if (input) input.classList.add('border-[#f0605a]');
  if (errEl) {
    errEl.innerHTML = `<i data-lucide="alert-circle" class="w-3.5 h-3.5 shrink-0"></i><span>${escapeHtml(msg)}</span>`;
    errEl.classList.remove('hidden');
  }
}

function setWelcomeStep(stepNum, options = {}) {
  const prevStep = welcomeState.step || 1;
  const step = Math.max(1, Math.min(5, Number(stepNum) || 1));
  welcomeState.step = step;

  const label = $('welcome-step-label');
  if (label) label.textContent = `Step ${step} of 5`;
  const fill = $('welcome-progress-fill');
  if (fill) {
    if (options.animate !== false && window.PlenripAnimations?.animateWelcomeProgress) {
      window.PlenripAnimations.animateWelcomeProgress(fill, step / 5);
    } else {
      fill.style.transform = `scaleX(${step / 5})`;
    }
  }
  const card = $('welcome-card');
  if (card) card.setAttribute('aria-label', `Walkthrough step ${step} of 5`);

  for (let i = 1; i <= 5; i += 1) {
    const panel = $(`welcome-step-${i}`);
    if (!panel) continue;
    const active = i === step;
    panel.classList.toggle('hidden', !active);
    if (active && options.animate !== false && window.PlenripAnimations?.animateWelcomeStep) {
      window.PlenripAnimations.animateWelcomeStep(panel, step >= prevStep ? 1 : -1);
    }
  }

  if (step === 1) {
    clearWelcomeStep1Errors();
  } else if (step === 2) {
    void loadWelcomeStep2(false);
  } else if (step === 3) {
    void initWelcomeStep3();
  } else if (step === 4) {
    initWelcomeStep4();
  } else if (step === 5) {
    updateWelcomeStep5();
  }
  refreshIcons();
}

function initWelcomeView() {
  const wt = readWalkthroughState();
  welcomeState.skippedSteps = Array.isArray(wt?.skippedSteps) ? [...wt.skippedSteps] : [];
  welcomeState.step2LoadedOnce = false;
  welcomeState.step3BridgeProbed = false;
  welcomeState.samplePlaying = false;
  welcomeState.step4SearchOpen = false;

  if ($('welcome-server-url')) $('welcome-server-url').value = client.baseUrl || DEFAULT_CONFIG.serverUrl;
  if ($('welcome-username')) $('welcome-username').value = client.username || '';
  if ($('welcome-password')) $('welcome-password').value = '';

  const startStep = client.hasSavedCredentials() ? 2 : 1;
  if (startStep === 1) {
    state.connected = false;
  }
  setWelcomeStep(startStep, { animate: false });
}

async function loadWelcomeStep2(force = false) {
  if ($('welcome-host-label')) {
    $('welcome-host-label').textContent = formatServerHost(client.baseUrl);
  }
  if (welcomeState.step2Loading) return;
  if (welcomeState.step2LoadedOnce && !force) return;

  welcomeState.step2Loading = true;
  show($('welcome-step2-loading'), true);
  show($('welcome-step2-error'), false);
  show($('welcome-step2-stats'), false);
  show($('welcome-step2-empty'), false);

  try {
    if (force) {
      state.songs = null;
      state.songsPromise = null;
      state.artists = null;
      state.albumsByType = {};
      state.mergedAlbums = null;
    }
    const [songs, artists, albums] = await Promise.all([
      loadAllSongs(),
      loadAllArtists(),
      loadAllAlbums('newest'),
    ]);

    welcomeState.step2LoadedOnce = true;
    show($('welcome-step2-loading'), false);

    const tracksCount = Array.isArray(songs) ? songs.length : 0;
    const artistsCount = Array.isArray(artists) ? artists.length : 0;
    const albumsCount = Array.isArray(albums) ? albums.length : 0;

    if (tracksCount === 0) {
      const scan = await client.getScanStatus();
      const emptyMsg = $('welcome-step2-empty-msg');
      if (emptyMsg) {
        emptyMsg.textContent = scan.scanning
          ? `Navidrome is scanning your library... (${scan.count || 0} tracks scanned)`
          : 'No tracks in this library yet.';
      }
      show($('welcome-step2-empty'), true);
      refreshIcons();
      return;
    }

    if ($('welcome-stat-tracks')) $('welcome-stat-tracks').textContent = tracksCount.toLocaleString();
    if ($('welcome-stat-artists')) $('welcome-stat-artists').textContent = artistsCount.toLocaleString();
    if ($('welcome-stat-albums')) $('welcome-stat-albums').textContent = albumsCount.toLocaleString();

    const coversWrap = $('welcome-recent-covers');
    if (coversWrap) {
      coversWrap.innerHTML = '';
      const sampleAlbums = (albums || []).slice(0, 4);
      sampleAlbums.forEach((alb) => {
        const box = document.createElement('div');
        box.className = 'relative w-14 h-14 bg-zinc-950 border border-zinc-700 overflow-hidden flex items-center justify-center radius-inner shrink-0';
        box.title = alb.name || 'Album';
        const img = document.createElement('img');
        img.alt = '';
        img.className = 'hidden w-full h-full object-cover';
        const fb = document.createElement('div');
        fb.setAttribute('data-cover-fallback', '');
        fb.className = 'absolute inset-0 text-zinc-500 flex items-center justify-center pointer-events-none';
        fb.innerHTML = '<i data-lucide="disc" class="w-5 h-5"></i>';
        box.appendChild(img);
        box.appendChild(fb);
        attachCoverImage(img, fb, alb.coverArt, null, 120);
        coversWrap.appendChild(box);
      });
      show(coversWrap, sampleAlbums.length > 0);
    }

    show($('welcome-step2-stats'), true);
    refreshIcons();
  } catch (err) {
    show($('welcome-step2-loading'), false);
    const mapped = classifySubsonicError(err, client.baseUrl);
    if ($('welcome-step2-error-msg')) {
      $('welcome-step2-error-msg').textContent = mapped.message || 'Could not load library counts.';
    }
    show($('welcome-step2-error'), true);
    refreshIcons();
  } finally {
    welcomeState.step2Loading = false;
  }
}

function updateWelcomeStep2ContinueStyle() {
  const nextBtn = $('welcome-step2-next-btn');
  if (!nextBtn) return;
  const active = welcomeState.samplePlaying;
  nextBtn.classList.toggle('bg-emerald-400', active);
  nextBtn.classList.toggle('hover:bg-emerald-300', active);
  nextBtn.classList.toggle('text-zinc-950', active);
  nextBtn.classList.toggle('font-semibold', active);
  nextBtn.classList.toggle('bg-zinc-800', !active);
  nextBtn.classList.toggle('hover:bg-zinc-700', !active);
  nextBtn.classList.toggle('border', !active);
  nextBtn.classList.toggle('border-zinc-600', !active);
  nextBtn.classList.toggle('text-zinc-100', !active);
}

function renderWelcomeBridgeStatus(online, message = '') {
  const dot = $('welcome-bridge-dot');
  const txt = $('welcome-bridge-status-text');
  const last = $('welcome-bridge-last-checked');
  if (dot) {
    dot.classList.remove('bg-zinc-500', 'bg-[#22c55e]', 'bg-[#f0605a]');
    if (online === null) dot.classList.add('bg-zinc-500');
    else if (online) dot.classList.add('bg-[#22c55e]');
    else dot.classList.add('bg-[#f0605a]');
  }
  if (txt) txt.textContent = message;
  if (last) {
    last.textContent = online === null ? '' : `Last checked: ${new Date().toLocaleTimeString()}`;
  }
}

function saveWelcomeBridgeInputs() {
  const rawUrl = $('welcome-bridge-url')?.value?.trim() || '';
  const rawKey = $('welcome-bridge-key')?.value?.trim() || '';
  const cleanUrl = /^http:\/\/(localhost|127\.0\.0\.1):3001$/i.test(rawUrl) ? '' : rawUrl.replace(/\/+$/, '');
  filesState.bridgeUrl = cleanUrl;
  filesState.apiKey = rawKey;
  try {
    if (cleanUrl) {
      localStorage.setItem('century.nas_url', cleanUrl);
      localStorage.setItem('century.file_bridge_url', cleanUrl);
    } else {
      localStorage.removeItem('century.nas_url');
      localStorage.removeItem('century.file_bridge_url');
    }
    if (rawKey) localStorage.setItem('century.nas_api_key', rawKey);
    else localStorage.removeItem('century.nas_api_key');
  } catch {
    // Ignore storage errors
  }
}

async function testWelcomeBridgeConnection({ initialCheck = false } = {}) {
  show($('welcome-bridge-error'), false);
  renderWelcomeBridgeStatus(null, 'Checking file bridge...');
  const online = await checkFilesBridge();
  const base = getFileBridgeBase();
  if (online) {
    renderWelcomeBridgeStatus(true, `Connected to file bridge on ${base}`);
    if (initialCheck) {
      show($('welcome-bridge-fields'), false);
      show($('welcome-bridge-edit-toggle'), true);
      if ($('welcome-step3-next-btn')) $('welcome-step3-next-btn').textContent = 'Next';
    }
  } else {
    renderWelcomeBridgeStatus(false, `File bridge not detected on ${base}`);
    if (initialCheck) {
      show($('welcome-bridge-fields'), true);
      show($('welcome-bridge-edit-toggle'), false);
      if ($('welcome-step3-next-btn')) $('welcome-step3-next-btn').textContent = 'Save & continue';
    }
  }
  return online;
}

async function initWelcomeStep3() {
  if ($('welcome-bridge-url')) {
    const savedNas = (localStorage.getItem('century.nas_url') || localStorage.getItem('century.file_bridge_url') || '').trim();
    $('welcome-bridge-url').value = /^http:\/\/(localhost|127\.0\.0\.1):3001$/i.test(savedNas) ? '' : savedNas;
  }
  if ($('welcome-bridge-key')) {
    $('welcome-bridge-key').value = getFileBridgeApiKey();
  }
  show($('welcome-bridge-error'), false);
  if (!welcomeState.step3BridgeProbed) {
    welcomeState.step3BridgeProbed = true;
    await testWelcomeBridgeConnection({ initialCheck: true });
  }
}

function initWelcomeStep4() {
  const isApple = /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent || '');
  if ($('welcome-shortcut-kbd')) {
    $('welcome-shortcut-kbd').textContent = isApple ? 'Cmd+K' : 'Ctrl+K';
  }
  if (!state.songs) void ensureLocalSearchIndex();
}

function openWelcomeStep4Search() {
  welcomeState.step4SearchOpen = true;
  show($('welcome-quick-search-wrap'), true);
  const input = $('welcome-quick-search-input');
  if (input) {
    input.focus();
    void runWelcomeStep4Search(input.value);
  }
}

async function runWelcomeStep4Search(rawQuery) {
  const q = String(rawQuery || '').trim();
  const listEl = $('welcome-quick-search-results');
  const clearBtn = $('welcome-quick-search-clear');
  show(clearBtn, q.length > 0);
  if (!listEl) return;

  if (!q) {
    listEl.innerHTML = '<div class="p-3 text-xs font-mono text-zinc-400">Type a few letters to search your local library.</div>';
    return;
  }

  const res = await executeSmartSearch(q);
  const items = [
    ...(res.song || []).slice(0, 3).map((s) => ({ kind: 'song', item: s })),
    ...(res.album || []).slice(0, 1).map((a) => ({ kind: 'album', item: a })),
    ...(res.artist || []).slice(0, 1).map((a) => ({ kind: 'artist', item: a })),
  ].slice(0, 5);

  listEl.innerHTML = '';
  if (items.length === 0) {
    listEl.innerHTML = `<div class="p-3 text-xs font-mono text-zinc-400">No matches for "${escapeHtml(q)}".</div>`;
    return;
  }

  items.forEach(({ kind, item }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'w-full min-h-11 sm:min-h-9 px-3 py-2 text-left hover:bg-zinc-900 flex items-center justify-between gap-3 text-xs transition-colors';
    const title = kind === 'song' ? item.title : item.name;
    const sub = kind === 'song' ? (item.artist || 'Song') : kind === 'album' ? (item.artist || 'Album') : 'Artist';
    btn.innerHTML = `
        <div class="min-w-0">
          <div class="text-zinc-100 font-medium truncate">${escapeHtml(title || 'Untitled')}</div>
          <div class="text-[11px] font-mono text-zinc-400 truncate">${escapeHtml(sub)}</div>
        </div>
        <span class="px-1.5 py-0.5 text-[10px] font-mono uppercase border border-zinc-700 bg-zinc-900 text-emerald-400 shrink-0">${escapeHtml(kind)}</span>`;
    btn.addEventListener('click', async () => {
      if (kind === 'song') {
        playOrToggle(item, [item], 0, { contextName: 'Welcome Search', source: 'search' });
        showToast(`Playing: ${item.title || 'Untitled'}`);
      } else if (kind === 'album') {
        const detail = await client.resolveAlbumSongs(item).catch(() => null);
        if (detail?.song?.length) {
          playSongs(detail.song, { contextName: detail.name, source: 'album' });
          showToast(`Playing album: ${detail.name}`);
        }
      } else if (kind === 'artist') {
        const detail = await client.getArtist(item.id).catch(() => null);
        const firstAlb = detail?.album?.[0];
        if (firstAlb) {
          const albDetail = await client.resolveAlbumSongs(firstAlb).catch(() => null);
          if (albDetail?.song?.length) {
            playSongs(albDetail.song, { contextName: item.name, source: 'artists' });
            showToast(`Playing ${item.name}`);
          }
        }
      }
    });
    listEl.appendChild(btn);
  });
}

function updateWelcomeStep5() {
  const qLen = audioEngine?.queue?.length || 0;
  const hint = $('welcome-queue-hint');
  if (hint) {
    hint.textContent = qLen > 0 ? `(${qLen} queued)` : '';
    show(hint, qLen > 0);
  }
}

function completeWelcomeToHome(skipped = false) {
  if (skipped) {
    addSkippedStep(3);
    addSkippedStep(4);
  }
  writeWalkthroughState({
    status: skipped ? 'skipped' : 'completed',
    skippedSteps: welcomeState.skippedSteps,
    completedAt: Date.now(),
  });
  void Promise.all([syncStarredFromServer(), refreshPlaylistsSidebarAndCache()]).catch(() => { });
  if (window.PlenripDiscovery?.flushScrobbleQueue) {
    void window.PlenripDiscovery.flushScrobbleQueue(client);
  }
  loadAllArtists().catch(() => { });
  navigateTo('home');
}

function bindWelcomeEvents() {
  on('welcome-pass-toggle', 'click', () => {
    const input = $('welcome-password');
    if (!input) return;
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    setIcon($('welcome-pass-eye-icon'), reveal ? 'eye-off' : 'eye');
  });

  on('welcome-step1-form', 'submit', async (e) => {
    e.preventDefault();
    if (welcomeState.busy) return;
    clearWelcomeStep1Errors();

    const urlVal = $('welcome-server-url')?.value || '';
    const userVal = $('welcome-username')?.value || '';
    const passVal = $('welcome-password')?.value || '';
    const btn = $('welcome-connect-btn');

    welcomeState.busy = true;
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i><span>Connecting...</span>';
      refreshIcons();
    }

    try {
      const res = await verifyAndSaveNavidromeConfig({
        serverUrl: urlVal,
        username: userVal,
        password: passVal,
      });

      if (!res.ok) {
        if (res.errorKind === 'missing_fields') {
          if (!normalizeServerUrlInput(urlVal)) setWelcomeFieldError('welcome-server-url', 'welcome-url-error', 'Server URL is required.');
          if (!String(userVal).trim()) setWelcomeFieldError('welcome-username', 'welcome-user-error', 'Username is required.');
        } else if (res.errorKind === 'invalid_url') {
          setWelcomeFieldError('welcome-server-url', 'welcome-url-error', res.message);
        } else if (res.errorKind === 'password_required') {
          setWelcomeFieldError('welcome-password', 'welcome-pass-error', res.message);
        }

        if ($('welcome-step1-alert-title')) $('welcome-step1-alert-title').textContent = res.title || 'Connection failed';
        if ($('welcome-step1-alert-msg')) $('welcome-step1-alert-msg').textContent = res.message || 'Check your details and try again.';
        show($('welcome-step1-alert'), true);

        if (res.focusField === 'url') $('welcome-server-url')?.focus();
        else if (res.focusField === 'user') $('welcome-username')?.focus();
        else if (res.focusField === 'pass') $('welcome-password')?.focus();
        refreshIcons();
        return;
      }

      if ($('welcome-password')) $('welcome-password').value = '';
      welcomeState.step2LoadedOnce = false;
      writeWalkthroughState({ status: 'in_progress', skippedSteps: welcomeState.skippedSteps });
      void Promise.all([syncStarredFromServer(), refreshPlaylistsSidebarAndCache()]).catch(() => { });
      setWelcomeStep(2);
    } finally {
      welcomeState.busy = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<span>Connect &amp; continue</span>';
      }
    }
  });

  on('welcome-step2-retry-btn', 'click', () => void loadWelcomeStep2(true));
  on('welcome-refresh-counts-btn', 'click', () => void loadWelcomeStep2(true));
  on('welcome-play-sample-btn', 'click', async () => {
    let pool = Array.isArray(state.songs) && state.songs.length > 0 ? state.songs : [];
    if (pool.length === 0) {
      pool = await client.getRandomSongs(50).catch(() => []);
    }
    if (pool.length === 0) {
      showToast('No playable tracks found yet.');
      return;
    }
    playSongs(pool, { shuffle: true, contextName: 'Welcome Mix', source: 'home' });
    const song = audioEngine?.currentSong || pool[0];
    welcomeState.samplePlaying = true;
    updateWelcomeStep2ContinueStyle();
    if (song && $('welcome-now-playing-text')) {
      $('welcome-now-playing-text').textContent = `Now playing: ${song.title || 'Untitled'} - ${song.artist || 'Unknown Artist'}`;
      show($('welcome-now-playing-inline'), true);
    }
  });
  on('welcome-step2-back-btn', 'click', () => setWelcomeStep(1));
  on('welcome-step2-skip-btn', 'click', () => completeWelcomeToHome(true));
  on('welcome-step2-next-btn', 'click', () => setWelcomeStep(3));

  on('welcome-bridge-key-toggle', 'click', () => {
    const input = $('welcome-bridge-key');
    if (!input) return;
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    setIcon($('welcome-bridge-key-eye'), reveal ? 'eye-off' : 'eye');
  });
  on('welcome-bridge-edit-toggle', 'click', () => {
    const fields = $('welcome-bridge-fields');
    if (!fields) return;
    const willOpen = fields.classList.contains('hidden');
    show(fields, willOpen);
    if ($('welcome-step3-next-btn')) {
      $('welcome-step3-next-btn').textContent = willOpen ? 'Save & continue' : 'Next';
    }
  });
  on('welcome-bridge-test-btn', 'click', async () => {
    saveWelcomeBridgeInputs();
    await testWelcomeBridgeConnection({ initialCheck: false });
  });
  on('welcome-step3-back-btn', 'click', () => setWelcomeStep(2));
  on('welcome-step3-skip-btn', 'click', () => {
    addSkippedStep(3);
    writeWalkthroughState({ status: 'in_progress', skippedSteps: welcomeState.skippedSteps });
    setWelcomeStep(4);
  });
  on('welcome-step3-next-btn', 'click', async () => {
    const fieldsOpen = !$('welcome-bridge-fields')?.classList.contains('hidden');
    if (fieldsOpen) saveWelcomeBridgeInputs();
    const online = await testWelcomeBridgeConnection({ initialCheck: false });
    if (online) {
      setWelcomeStep(4);
    } else {
      const errEl = $('welcome-bridge-error');
      if (errEl) {
        errEl.textContent = 'File bridge is offline. Verify the URL and API key, or choose Skip for now.';
        show(errEl, true);
      }
    }
  });

  on('welcome-shortcut-show-btn', 'click', openWelcomeStep4Search);
  on('welcome-quick-search-input', 'input', (e) => {
    const val = e.target.value;
    clearTimeout(welcomeState.step4Timer);
    welcomeState.step4Timer = setTimeout(() => void runWelcomeStep4Search(val), 120);
  });
  on('welcome-quick-search-input', 'keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      const input = $('welcome-quick-search-input');
      if (input && input.value) {
        input.value = '';
        void runWelcomeStep4Search('');
      } else {
        input?.blur();
      }
    }
  });
  on('welcome-quick-search-clear', 'click', () => {
    const input = $('welcome-quick-search-input');
    if (input) {
      input.value = '';
      input.focus();
    }
    void runWelcomeStep4Search('');
  });
  on('welcome-step4-back-btn', 'click', () => setWelcomeStep(3));
  on('welcome-step4-skip-btn', 'click', () => {
    addSkippedStep(4);
    writeWalkthroughState({ status: 'in_progress', skippedSteps: welcomeState.skippedSteps });
    setWelcomeStep(5);
  });
  on('welcome-step4-next-btn', 'click', () => setWelcomeStep(5));

  on('welcome-step5-back-btn', 'click', () => setWelcomeStep(4));
  on('welcome-finish-btn', 'click', () => completeWelcomeToHome(false));

  // Capture-phase Cmd/Ctrl+K inside Step 4
  window.addEventListener(
    'keydown',
    (e) => {
      if (state.route === 'welcome' && welcomeState.step === 4 && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        openWelcomeStep4Search();
      }
    },
    true
  );
}

function rerenderCurrentRoute() {
  switch (state.route) {
    case 'home': void renderHomeHistorySections(); loadHomeView(); break;
    case 'artists': libraryViews.artists.render(); break;
    case 'albums': libraryViews.albums.render(); break;
    case 'songs': libraryViews.songs.render(); break;
    case 'files': loadFilesView(); break;
    case 'search': renderSearchResults(); break;
    case 'favourites': loadFavouritesView(); break;
    case 'history': void loadHistoryView(); break;
    case 'album-detail': renderAlbumDetailView(); break;
    case 'playlist-detail': renderPlaylistDetailTracks(); break;
    case 'now-playing': renderNowPlaying(); renderQueueViews(true); break;
    default: break;
  }
  lastPlayerTrackId = null;
  updatePlayerBarUI();
  if (state.queueOpen) renderQueueViews(true);
}

// ============================================================================
// View Template Loader (plain HTML partials from ./views/*.html)
// ============================================================================
async function fetchText(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${path}`);
  return res.text();
}

async function loadViewTemplates() {
  const viewMount = $('view-mount');
  const overlayMount = $('overlay-mount');
  try {
    const [views, overlays] = await Promise.all([
      Promise.all(MAIN_VIEWS.map((v) => fetchText(`./views/${v}.html`))),
      Promise.all(['signature-room', 'settings'].map((v) => fetchText(`./views/${v}.html`))),
    ]);
    viewMount.innerHTML = views.join('\n');
    overlayMount.innerHTML = overlays.join('\n');
  } catch (err) {
    viewMount.innerHTML = `
        <div class="p-8 max-w-xl mx-auto mt-10 studio-panel border-l-2 border-l-[#f0605a] space-y-3">
          <h2 class="text-base font-semibold text-zinc-100">Could not load view templates from ./views/</h2>
          <p class="text-xs text-zinc-400">
            Browsers block fetching separate HTML files over <code class="font-mono text-zinc-100">file://</code>.
            Serve this folder over any static HTTP server, for example VS Code Live Server or
            <code class="font-mono text-emerald-400">python3 -m http.server 5500</code>.
          </p>
          <p class="text-[11px] font-mono text-[#f0605a]">${escapeHtml(err.message)}</p>
        </div>`;
    throw err;
  }
}

// ============================================================================
// Bootstrap
// ============================================================================
async function init() {
  applyAppearanceTheme();
  applyTypographyConfig();
  updateViewportScale();
  applySidebarState();
  try {
    await loadViewTemplates();
  } catch (err) {
    window.PlenripAnimations?.hideIntroImmediately?.();
    throw err;
  }

  audioEngine = new GaplessAudioEngine(client, historyStore, updatePlayerBarUI, (err, song) => {
    const label = song ? ` "${song.title || 'Untitled'}"` : '';
    showToast(`Couldn't play${label}. Check the connection and try again.`);
  });

  audioEngine.onAutoplayNeeded = (lastSong) =>
    generateRadioTracks(lastSong, 25, (audioEngine.queue || []).map((s) => s.id));
  audioEngine.onServerHistoryThreshold = (song, info) => {
    void postServerHistoryPlay(song, info);
  };

  initLibraryViews();
  setupSearchHandlers();
  bindAllEvents();
  if (fullscreenStudioConfig.hasCustomBgImage) {
    void loadCustomBgImageData('fs').then((img) => {
      fsCustomBgDataUrl = img || '';
      updateFullscreenBackdropLayers();
      if (state.settingsOpen) renderFullscreenStudioControls();
    });
  }
  applyCustomBackgrounds();
  applyFullscreenStudioConfig();
  syncProceduralBackgrounds();
  void hydrateCustomBgImages();
  renderSearchResults();
  updatePlayerBarUI();
  requestAnimationFrame(lyricsFrameLoop);

  const isLoggedIn = client.hasSavedCredentials();

  if (needsFirstWalkthrough()) {
    if (!isLoggedIn) {
      // Not logged in -> 1A Full Portfolio Opening Intro revealing the Welcome / Login page
      state.connected = false;
      navigateTo('welcome', { immediate: true });
      if (window.PlenripAnimations?.playLoggedOutIntro) {
        window.PlenripAnimations.playLoggedOutIntro({ welcomeEl: $('view-welcome') });
      }
    } else {
      // Already logged in (resuming walkthrough) -> 1B Quick Reveal
      navigateTo('welcome', { immediate: true });
      if (window.PlenripAnimations?.playLoggedInReveal) {
        window.PlenripAnimations.playLoggedInReveal({ isWelcome: true });
      }
      void Promise.all([syncStarredFromServer(), refreshPlaylistsSidebarAndCache()]).catch(() => { });
    }
  } else {
    // Already logged in -> 1B Quick Shell Reveal on every page load
    navigateTo('home', { immediate: true });
    if (window.PlenripAnimations?.playLoggedInReveal) {
      window.PlenripAnimations.playLoggedInReveal({ isWelcome: false });
    }
    void Promise.all([syncStarredFromServer(), refreshPlaylistsSidebarAndCache()])
      .then(() => refreshStarButtons())
      .catch(() => { });
    void ensureServerFeatures(client).catch(() => { });
    if (window.PlenripDiscovery?.flushScrobbleQueue) {
      void window.PlenripDiscovery.flushScrobbleQueue(client);
    }
    // Sync per-account Listening History across devices on startup
    void syncHistoryWithServer({ silent: true });
    // Warm artist count in sidebar non-blockingly
    loadAllArtists().catch(() => { });
  }
  window.PlenripDiscovery?.subscribePlayEventAppended?.((row) => {
    void syncHistoryWithServer({ pushOnlyEvents: [row], silent: true });
  });
  window.PlenripDiscovery?.subscribeTasteState?.(() => {
    window.PlenripDiscovery?.clearShelfCache?.();
    if (state.route === 'home') void renderHomeHistorySections();
    if (state.route === 'history') void loadHistoryView();
    if (state.settingsOpen) void renderDiscoverySettings();
  });
  document.querySelectorAll('input[type="range"]').forEach(updateSliderFill);
  window.PlenripHomeBuilder?.init?.({
    client,
    state,
    audioEngine,
    escapeHtml,
    refreshIcons,
    showToast,
    formatDuration,
    titleHtml,
    queueTranslations,
    createAlbumCard,
    createSongCard,
    playSongs,
    playOrToggle,
    openAlbumDetail,
    openArtistDetail,
    openPlaylistDetail,
    navigateTo,
    startPersonalRadio,
    renderHomeHeroBanner,
    getTimeGreeting,
  });
  function initWhatsNewModal() {
    const UPDATE_VERSION = '2026-12-30';
    const STORAGE_KEY = 'plenrip_seen_update_version';
    const modal = $('whats-new-modal');
    if (!modal) return;

    const dismiss = () => {
      modal.classList.add('hidden');
      try {
        localStorage.setItem(STORAGE_KEY, UPDATE_VERSION);
      } catch {
        // Ignore storage errors
      }
    };

    $('whats-new-got-it-btn')?.addEventListener('click', dismiss);
    $('whats-new-close-btn')?.addEventListener('click', dismiss);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) dismiss();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
        e.stopPropagation();
        dismiss();
      }
    });

    try {
      if (localStorage.getItem(STORAGE_KEY) !== UPDATE_VERSION) {
        modal.classList.remove('hidden');
      }
    } catch {
      modal.classList.remove('hidden');
    }
  }

  initPillMarquees();
  initWhatsNewModal();
  refreshIcons();

  // Subscribe to Direct Discord Gateway state changes & complete any pending OAuth2 callback
  if (window.PlenripDiscordDirect) {
    window.PlenripDiscordDirect.onStateChange(() => {
      if (state.settingsOpen) updateDiscordStatusUi();
    });
    window.PlenripDiscordDirect.completePendingCallback().then((result) => {
      if (!result) {
        // If user already had Direct Discord RPC enabled & signed in from a previous visit, connect quietly
        if (state.discordRpc.enabled && state.discordRpc.connectionMode !== 'bridge' && window.PlenripDiscordDirect.getSession()) {
          void window.PlenripDiscordDirect.connect();
        }
        return;
      }
      if (result.status === 'ok') {
        state.discordRpc.connectionMode = 'direct';
        state.discordRpc.enabled = true;
        saveDiscordRpcConfig();
        void window.PlenripDiscordDirect.connect();
        openSettings('discord');
        showToast(`Connected Discord as @${result.session?.user?.username || 'user'}`);
      } else if (result.status === 'error') {
        openSettings('discord');
        showToast(result.message || 'Discord login failed');
      }
    }).catch(() => { });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
}) ();
