// home-builder.js - WordPress/Elementor-style Modular Home Layout Builder for Plenrip Audio
(function () {
  const STORAGE_KEY = 'plenrip_home_layout_v1';

  const CATEGORIES = [
    { id: 'headers', label: 'Headers & Utilities' },
    { id: 'albums', label: 'Albums' },
    { id: 'tracks', label: 'Tracks & Mixes' },
    { id: 'discovery', label: 'Artists, Playlists & Discovery' },
  ];

  const BLOCK_CATALOG = [
    // Headers & Utilities
    {
      type: 'greeting-hero',
      category: 'headers',
      name: 'Greeting Hero',
      desc: 'Time-based greeting and library summary',
      icon: 'sun',
      multi: false,
      supportsTitle: true,
      supportsCount: false,
      supportsLayout: false,
      defaultTitle: '',
    },
    {
      type: 'quick-vibe',
      category: 'headers',
      name: 'Quick Vibe Prompt',
      desc: 'Rotating suggestion prompt with Next vibe',
      icon: 'sparkles',
      multi: false,
      supportsTitle: false,
      supportsCount: false,
      supportsLayout: false,
    },
    {
      type: 'library-stats',
      category: 'headers',
      name: 'Library Stats Strip',
      desc: 'Songs, albums, artists, and playlists counts',
      icon: 'bar-chart-3',
      multi: false,
      supportsTitle: true,
      supportsCount: false,
      supportsLayout: false,
      defaultTitle: '',
    },
    {
      type: 'quick-actions',
      category: 'headers',
      name: 'Quick Actions Bar',
      desc: 'Shuffle All, Surprise Album, Radio, Downloader',
      icon: 'zap',
      multi: false,
      supportsTitle: true,
      supportsCount: false,
      supportsLayout: false,
      defaultTitle: '',
    },
    {
      type: 'spacer-divider',
      category: 'headers',
      name: 'Section Divider / Spacer',
      desc: 'Visual divider line, label, or vertical spacer',
      icon: 'minus',
      multi: true,
      supportsTitle: true,
      supportsCount: false,
      supportsLayout: false,
      defaultTitle: '',
      defaultOptions: { style: 'line', size: 'normal' },
    },

    // Albums (getAlbumList2)
    {
      type: 'albums-newest',
      category: 'albums',
      name: 'Recently Added Albums',
      desc: 'Latest additions to your Navidrome library',
      icon: 'clock',
      multi: false,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: 'Recently Added',
      defaultCount: 10,
      defaultLayout: 'grid',
      albumListType: 'newest',
    },
    {
      type: 'albums-recent',
      category: 'albums',
      name: 'Recently Played Albums',
      desc: 'Albums you listened to most recently',
      icon: 'history',
      multi: false,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: 'Recently Played',
      defaultCount: 10,
      defaultLayout: 'rail',
      albumListType: 'recent',
    },
    {
      type: 'albums-frequent',
      category: 'albums',
      name: 'Heavy Rotation',
      desc: 'Your most frequently played albums',
      icon: 'flame',
      multi: false,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: 'Heavy Rotation',
      defaultCount: 10,
      defaultLayout: 'rail',
      albumListType: 'frequent',
    },
    {
      type: 'albums-random',
      category: 'albums',
      name: 'Rediscover Albums',
      desc: 'Random album picks with quick shuffle',
      icon: 'shuffle',
      multi: true,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: 'Rediscover',
      defaultCount: 10,
      defaultLayout: 'rail',
      albumListType: 'random',
    },
    {
      type: 'albums-starred',
      category: 'albums',
      name: 'Favourite Albums',
      desc: 'Starred albums from your library',
      icon: 'star',
      multi: false,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: 'Favourite Albums',
      defaultCount: 10,
      defaultLayout: 'rail',
      albumListType: 'starred',
    },
    {
      type: 'albums-by-year',
      category: 'albums',
      name: 'Albums by Year / Decade',
      desc: 'Filter albums by custom year range',
      icon: 'calendar',
      multi: true,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: '2020s Releases',
      defaultCount: 10,
      defaultLayout: 'rail',
      albumListType: 'byYear',
      defaultOptions: { fromYear: 2020, toYear: new Date().getFullYear() },
    },
    {
      type: 'albums-by-genre',
      category: 'albums',
      name: 'Albums by Genre',
      desc: 'Dedicated shelf for any library genre',
      icon: 'tag',
      multi: true,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: 'Genre Spotlight',
      defaultCount: 10,
      defaultLayout: 'rail',
      albumListType: 'byGenre',
      defaultOptions: { genre: '' },
    },

    // Tracks & Mixes
    {
      type: 'made-for-you',
      category: 'tracks',
      name: 'Made for You',
      desc: 'Personalized smart mixes from your taste',
      icon: 'disc-3',
      multi: false,
      supportsTitle: true,
      supportsCount: false,
      supportsLayout: false,
      defaultTitle: 'Made for You',
    },
    {
      type: 'continue-listening',
      category: 'tracks',
      name: 'Continue Listening',
      desc: 'Resume unfinished tracks and bookmarks',
      icon: 'play-circle',
      multi: false,
      supportsTitle: true,
      supportsCount: false,
      supportsLayout: false,
      defaultTitle: 'Continue Listening',
    },
    {
      type: 'quick-pick',
      category: 'tracks',
      name: 'Quick Pick',
      desc: 'Fast-access curated track columns',
      icon: 'list-music',
      multi: false,
      supportsTitle: true,
      supportsCount: false,
      supportsLayout: false,
      defaultTitle: 'Quick Pick',
    },
    {
      type: 'forgotten-favourite',
      category: 'tracks',
      name: 'Forgotten Favourite',
      desc: 'Beloved tracks you have not played lately',
      icon: 'heart-handshake',
      multi: false,
      supportsTitle: true,
      supportsCount: false,
      supportsLayout: false,
      defaultTitle: 'Forgotten Favourite',
    },
    {
      type: 'favourite-tracks',
      category: 'tracks',
      name: 'Favourite Tracks',
      desc: 'Compact tracklist of your starred songs',
      icon: 'heart',
      multi: false,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: 'Favourite Tracks',
      defaultCount: 10,
      defaultLayout: 'list',
    },
    {
      type: 'random-songs',
      category: 'tracks',
      name: 'Random Song Picks',
      desc: 'Instant random tracks from across your library',
      icon: 'dices',
      multi: true,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: 'Random Picks',
      defaultCount: 10,
      defaultLayout: 'grid',
    },

    // Artists, Playlists & Discovery
    {
      type: 'featured-artists',
      category: 'discovery',
      name: 'Featured Artists',
      desc: 'Shuffled row of artists from your library',
      icon: 'mic',
      multi: false,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: 'Featured Artists',
      defaultCount: 10,
      defaultLayout: 'rail',
    },
    {
      type: 'playlists-shelf',
      category: 'discovery',
      name: 'Playlists Shelf',
      desc: 'Quick-access cards for your playlists',
      icon: 'folders',
      multi: false,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: true,
      defaultTitle: 'Your Playlists',
      defaultCount: 10,
      defaultLayout: 'rail',
    },
    {
      type: 'browse-genres',
      category: 'discovery',
      name: 'Browse Genres',
      desc: 'Clickable glass pills to explore by genre',
      icon: 'compass',
      multi: false,
      supportsTitle: true,
      supportsCount: true,
      supportsLayout: false,
      defaultTitle: 'Browse Genres',
      defaultCount: 14,
    },
  ];

  const CATALOG_MAP = Object.fromEntries(BLOCK_CATALOG.map((b) => [b.type, b]));

  const NATIVE_SECTION_IDS = {
    'greeting-hero': 'home-native-greeting',
    'quick-vibe': 'home-hero-banner',
    'made-for-you': 'home-section-mfy',
    'continue-listening': 'home-section-continue',
    'quick-pick': 'home-section-quick-pick',
    'forgotten-favourite': 'home-section-forgotten',
  };

  let ctx = null;
  let savedBlocks = [];
  let draftBlocks = null;
  let editMode = false;
  let activePopoverUid = null;
  let cachedGenres = null;
  let uidCounter = 1;
  const blockDataCache = new Map();

  function nextUid(type) {
    uidCounter += 1;
    return `${type}-${Date.now().toString(36)}-${uidCounter}`;
  }

  function createBlockInstance(type, overrides = {}) {
    const def = CATALOG_MAP[type];
    if (!def) return null;
    return {
      uid: overrides.uid || nextUid(type),
      type,
      title: typeof overrides.title === 'string' ? overrides.title : (def.defaultTitle || ''),
      count: Number.isFinite(Number(overrides.count))
        ? Math.max(4, Math.min(30, Math.round(Number(overrides.count))))
        : (def.defaultCount || 10),
      layout: ['rail', 'grid', 'list'].includes(overrides.layout)
        ? overrides.layout
        : (def.defaultLayout || 'grid'),
      options: {
        ...(def.defaultOptions || {}),
        ...(overrides.options && typeof overrides.options === 'object' ? overrides.options : {}),
      },
    };
  }

  function createDefaultLayout() {
    return [
      createBlockInstance('greeting-hero', { uid: 'default-greeting-hero' }),
      createBlockInstance('quick-vibe', { uid: 'default-quick-vibe' }),
      createBlockInstance('made-for-you', { uid: 'default-made-for-you' }),
      createBlockInstance('continue-listening', { uid: 'default-continue-listening' }),
      createBlockInstance('quick-pick', { uid: 'default-quick-pick' }),
      createBlockInstance('forgotten-favourite', { uid: 'default-forgotten-favourite' }),
      createBlockInstance('albums-newest', { uid: 'default-albums-newest', title: 'Recently Added', count: 10, layout: 'grid' }),
    ].filter(Boolean);
  }

  function cloneBlocks(list) {
    return list.map((b) => ({
      ...b,
      options: { ...(b.options || {}) },
    }));
  }

  function loadSavedLayout() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.blocks) ? raw.blocks : null;
      if (arr && arr.length > 0) {
        const cleaned = arr
          .map((item) => item && CATALOG_MAP[item.type] ? createBlockInstance(item.type, item) : null)
          .filter(Boolean);
        if (cleaned.length > 0) return cleaned;
      }
    } catch {
      // Ignore malformed storage
    }
    return createDefaultLayout();
  }

  function persistLayout(blocks) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, blocks }));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getActiveBlocks() {
    return editMode && Array.isArray(draftBlocks) ? draftBlocks : savedBlocks;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function esc(str) {
    return ctx?.escapeHtml ? ctx.escapeHtml(str) : String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  async function ensureGenresLoaded() {
    if (Array.isArray(cachedGenres) && cachedGenres.length > 0) return cachedGenres;
    try {
      const list = await ctx?.client?.getGenres?.();
      if (Array.isArray(list) && list.length > 0) {
        cachedGenres = list;
        return cachedGenres;
      }
    } catch {
      // Ignore
    }
    return cachedGenres || [];
  }

  // ==========================================================================
  // Edit Mode Lifecycle (Enter / Save / Cancel / Reset)
  // ==========================================================================
  function enterEditMode() {
    if (editMode) return;
    editMode = true;
    draftBlocks = cloneBlocks(savedBlocks);
    document.documentElement.classList.add('home-edit-mode');
    $('view-home')?.classList.add('is-edit-mode');
    $('home-builder-topbar')?.classList.remove('hidden');
    $('home-top-actions')?.classList.add('hidden');
    $('home-builder-palette')?.classList.remove('hidden');
    renderPalette();
    renderCanvas({ preserveData: true });
    void ensureGenresLoaded().then(() => {
      if (activePopoverUid) openBlockPopover(activePopoverUid);
    });
    ctx?.refreshIcons?.();
  }

  function exitEditMode({ save = false } = {}) {
    if (!editMode) return;
    closeBlockPopover();
    if (save && Array.isArray(draftBlocks)) {
      savedBlocks = cloneBlocks(draftBlocks);
      persistLayout(savedBlocks);
      ctx?.showToast?.('Home layout saved');
    }
    editMode = false;
    draftBlocks = null;
    document.documentElement.classList.remove('home-edit-mode');
    $('view-home')?.classList.remove('is-edit-mode');
    $('home-builder-topbar')?.classList.add('hidden');
    $('home-top-actions')?.classList.remove('hidden');
    $('home-builder-palette')?.classList.add('hidden');
    $('home-builder-palette')?.classList.remove('is-mobile-open');
    renderCanvas({ preserveData: true });
    ctx?.refreshIcons?.();
  }

  function resetDraftToDefault() {
    closeBlockPopover();
    draftBlocks = createDefaultLayout();
    renderPalette();
    renderCanvas({ preserveData: true });
    ctx?.showToast?.('Reset Home layout to default (click Done to save)');
  }

  // ==========================================================================
  // Left Block Palette Rendering & Filtering
  // ==========================================================================
  function renderPalette() {
    const listEl = $('home-palette-list');
    if (!listEl) return;
    const query = String($('home-palette-search')?.value || '').trim().toLowerCase();
    const blocks = getActiveBlocks();
    const countsByType = new Map();
    blocks.forEach((b) => countsByType.set(b.type, (countsByType.get(b.type) || 0) + 1));

    const countBadge = $('home-builder-count-badge');
    if (countBadge) {
      countBadge.textContent = `${blocks.length} ${blocks.length === 1 ? 'block' : 'blocks'}`;
    }

    listEl.innerHTML = '';
    let totalShown = 0;

    CATEGORIES.forEach((cat) => {
      const items = BLOCK_CATALOG.filter((def) => {
        if (def.category !== cat.id) return false;
        if (!query) return true;
        return (
          def.name.toLowerCase().includes(query) ||
          def.desc.toLowerCase().includes(query) ||
          cat.label.toLowerCase().includes(query)
        );
      });
      if (items.length === 0) return;
      totalShown += items.length;

      const group = document.createElement('div');
      group.className = 'space-y-1.5';
      group.innerHTML = `<div class="px-1 text-[10.5px] font-mono uppercase tracking-wider text-zinc-400">${esc(cat.label)}</div>`;

      const stack = document.createElement('div');
      stack.className = 'space-y-1.5';

      items.forEach((def) => {
        const countOnPage = countsByType.get(def.type) || 0;
        const alreadySingle = !def.multi && countOnPage > 0;
        const item = document.createElement('div');
        item.className = `home-palette-item rounded-xl border p-2.5 flex items-center gap-2.5 transition-colors select-none ${
          alreadySingle
            ? 'border-zinc-800/80 bg-zinc-900/40 opacity-75'
            : 'border-zinc-800 bg-zinc-900/70 hover:border-primary/60 hover:bg-zinc-800/70'
        }`;
        item.dataset.paletteType = def.type;

        const badgeHtml = countOnPage > 0
          ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono rounded-full bg-primary/15 text-primary border border-primary/35 shrink-0"><i data-lucide="check" class="w-2.5 h-2.5" aria-hidden="true"></i>${def.multi && countOnPage > 1 ? `×${countOnPage}` : ''}</span>`
          : '';

        item.innerHTML = `
          <div class="w-8 h-8 rounded-lg bg-zinc-950/80 border border-zinc-800 flex items-center justify-center shrink-0 text-zinc-300">
            <i data-lucide="${esc(def.icon)}" class="w-4 h-4" aria-hidden="true"></i>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5">
              <span class="text-xs font-medium text-zinc-100 truncate">${esc(def.name)}</span>
              ${badgeHtml}
            </div>
            <div class="text-[10.5px] text-zinc-400 truncate mt-0.5">${esc(def.desc)}</div>
          </div>
          ${alreadySingle
            ? `<button type="button" data-palette-focus="${esc(def.type)}" title="Scroll to block on page" aria-label="Scroll to ${esc(def.name)}" class="w-7 h-7 flex items-center justify-center text-zinc-400 hover:text-zinc-100 radius-action shrink-0"><i data-lucide="arrow-up-right" class="w-3.5 h-3.5" aria-hidden="true"></i></button>`
            : `<button type="button" data-palette-add="${esc(def.type)}" title="Add ${esc(def.name)}" aria-label="Add ${esc(def.name)}" class="w-7 h-7 flex items-center justify-center bg-zinc-950/80 hover:bg-primary hover:text-zinc-950 border border-zinc-700 text-zinc-200 radius-action shrink-0 transition-colors"><i data-lucide="plus" class="w-3.5 h-3.5" aria-hidden="true"></i></button>`
          }
        `;

        item.querySelector('[data-palette-add]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          addBlockAt(def.type, getActiveBlocks().length);
        });
        item.querySelector('[data-palette-focus]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          const target = document.querySelector(`.home-block-wrapper[data-block-type="${def.type}"]`);
          target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });

        stack.appendChild(item);
      });

      group.appendChild(stack);
      listEl.appendChild(group);
    });

    if (totalShown === 0) {
      listEl.innerHTML = '<div class="py-8 text-center text-xs text-zinc-400">No blocks match your search.</div>';
    }

    ctx?.refreshIcons?.();
  }

  // ==========================================================================
  // Block Mutations (Add / Remove / Move / Update)
  // ==========================================================================
  function addBlockAt(type, index) {
    if (!editMode || !Array.isArray(draftBlocks)) return;
    const def = CATALOG_MAP[type];
    if (!def) return;
    if (!def.multi && draftBlocks.some((b) => b.type === type)) {
      ctx?.showToast?.(`${def.name} is already on your Home screen`);
      return;
    }
    const inst = createBlockInstance(type);
    if (!inst) return;
    if (type === 'albums-by-genre' && Array.isArray(cachedGenres) && cachedGenres.length > 0 && !inst.options.genre) {
      inst.options.genre = cachedGenres[0].name;
      inst.title = cachedGenres[0].name;
    }
    const safeIdx = Math.max(0, Math.min(draftBlocks.length, index));
    draftBlocks.splice(safeIdx, 0, inst);
    renderPalette();
    renderCanvas({ preserveData: true });
    requestAnimationFrame(() => {
      const el = document.querySelector(`.home-block-wrapper[data-block-uid="${inst.uid}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  function removeBlock(uid) {
    if (!editMode || !Array.isArray(draftBlocks)) return;
    if (activePopoverUid === uid) closeBlockPopover();
    draftBlocks = draftBlocks.filter((b) => b.uid !== uid);
    blockDataCache.delete(uid);
    renderPalette();
    renderCanvas({ preserveData: true });
  }

  function moveBlock(uid, delta) {
    if (!editMode || !Array.isArray(draftBlocks)) return;
    const idx = draftBlocks.findIndex((b) => b.uid === uid);
    if (idx < 0) return;
    const nextIdx = Math.max(0, Math.min(draftBlocks.length - 1, idx + delta));
    if (nextIdx === idx) return;
    const [moved] = draftBlocks.splice(idx, 1);
    draftBlocks.splice(nextIdx, 0, moved);
    renderCanvas({ preserveData: true });
  }

  // ==========================================================================
  // Per-Block Settings Popover
  // ==========================================================================
  function closeBlockPopover() {
    activePopoverUid = null;
    $('home-block-settings-popover')?.classList.add('hidden');
  }

  function openBlockPopover(uid, anchorEl = null) {
    const blocks = getActiveBlocks();
    const block = blocks.find((b) => b.uid === uid);
    const def = block ? CATALOG_MAP[block.type] : null;
    const pop = $('home-block-settings-popover');
    const body = $('home-popover-body');
    if (!block || !def || !pop || !body) return;

    activePopoverUid = uid;
    if ($('home-popover-title')) $('home-popover-title').textContent = def.name;
    if ($('home-popover-type')) $('home-popover-type').textContent = def.desc;

    body.innerHTML = '';

    // 1. Custom Title
    if (def.supportsTitle) {
      const wrap = document.createElement('div');
      wrap.className = 'space-y-1';
      wrap.innerHTML = `
        <label for="hb-pop-title" class="block text-[11px] font-medium text-zinc-300">Custom Title</label>
        <input id="hb-pop-title" type="text" value="${esc(block.title || '')}" placeholder="${esc(def.defaultTitle || def.name)}"
          class="w-full h-8 px-2.5 bg-zinc-950 border border-zinc-700 text-xs text-zinc-100 radius-inner" />
      `;
      wrap.querySelector('#hb-pop-title')?.addEventListener('input', (e) => {
        block.title = String(e.target.value || '');
        updateBlockHeadingInDom(block);
      });
      body.appendChild(wrap);
    }

    // 2. Item Count (6, 10, 14, 20)
    if (def.supportsCount) {
      const wrap = document.createElement('div');
      wrap.className = 'space-y-1';
      wrap.innerHTML = `
        <div class="text-[11px] font-medium text-zinc-300">Item Count</div>
        <div class="grid grid-cols-4 gap-1 p-0.5 bg-zinc-950 border border-zinc-700 radius-inner">
          ${[6, 10, 14, 20].map((n) => `
            <button type="button" data-pop-count="${n}" class="h-7 text-[11px] font-mono rounded-md transition-colors ${block.count === n ? 'bg-zinc-800 text-zinc-100 font-semibold' : 'text-zinc-400 hover:text-zinc-100'}">${n}</button>
          `).join('')}
        </div>
      `;
      wrap.querySelectorAll('[data-pop-count]').forEach((btn) => {
        btn.addEventListener('click', () => {
          block.count = parseInt(btn.getAttribute('data-pop-count'), 10) || 10;
          blockDataCache.delete(block.uid);
          openBlockPopover(uid);
          void renderSingleBlockBody(block, true);
        });
      });
      body.appendChild(wrap);
    }

    // 3. Display Layout (Horizontal Scroll Rail / Responsive Grid / Compact List)
    if (def.supportsLayout) {
      const layouts = [
        { id: 'rail', label: 'Scroll Rail' },
        { id: 'grid', label: 'Grid' },
        { id: 'list', label: 'Compact List' },
      ];
      const wrap = document.createElement('div');
      wrap.className = 'space-y-1';
      wrap.innerHTML = `
        <div class="text-[11px] font-medium text-zinc-300">Display Layout</div>
        <div class="grid grid-cols-3 gap-1 p-0.5 bg-zinc-950 border border-zinc-700 radius-inner">
          ${layouts.map((l) => `
            <button type="button" data-pop-layout="${l.id}" class="h-7 text-[11px] font-medium rounded-md transition-colors ${block.layout === l.id ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-100'}">${l.label}</button>
          `).join('')}
        </div>
      `;
      wrap.querySelectorAll('[data-pop-layout]').forEach((btn) => {
        btn.addEventListener('click', () => {
          block.layout = btn.getAttribute('data-pop-layout') || 'grid';
          openBlockPopover(uid);
          void renderSingleBlockBody(block, false);
        });
      });
      body.appendChild(wrap);
    }

    // 4. Block-Specific Options
    if (block.type === 'albums-by-year') {
      const curYear = new Date().getFullYear();
      const fromY = Number(block.options?.fromYear) || 2020;
      const toY = Number(block.options?.toYear) || curYear;
      const wrap = document.createElement('div');
      wrap.className = 'space-y-2 pt-1 border-t border-white/10';
      wrap.innerHTML = `
        <div class="text-[11px] font-medium text-zinc-300">Year Range</div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label for="hb-pop-from-year" class="block text-[10px] font-mono text-zinc-400 mb-0.5">From</label>
            <input id="hb-pop-from-year" type="number" min="1900" max="2099" value="${fromY}" class="w-full h-8 px-2 bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-100 radius-inner" />
          </div>
          <div>
            <label for="hb-pop-to-year" class="block text-[10px] font-mono text-zinc-400 mb-0.5">To</label>
            <input id="hb-pop-to-year" type="number" min="1900" max="2099" value="${toY}" class="w-full h-8 px-2 bg-zinc-950 border border-zinc-700 text-xs font-mono text-zinc-100 radius-inner" />
          </div>
        </div>
        <div class="flex flex-wrap gap-1">
          ${[
            { label: '2020s', from: 2020, to: curYear },
            { label: '2010s', from: 2010, to: 2019 },
            { label: '2000s', from: 2000, to: 2009 },
            { label: '1990s', from: 1990, to: 1999 },
            { label: '1980s', from: 1980, to: 1989 },
          ].map((d) => `<button type="button" data-pop-decade="${d.from}-${d.to}" data-pop-decade-label="${d.label} Releases" class="px-2 py-0.5 text-[10.5px] font-mono bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 rounded">${d.label}</button>`).join('')}
        </div>
      `;
      const applyYears = () => {
        const f = Math.max(1900, Math.min(2099, parseInt(wrap.querySelector('#hb-pop-from-year')?.value, 10) || 2020));
        const t = Math.max(1900, Math.min(2099, parseInt(wrap.querySelector('#hb-pop-to-year')?.value, 10) || curYear));
        block.options.fromYear = Math.min(f, t);
        block.options.toYear = Math.max(f, t);
        blockDataCache.delete(block.uid);
        void renderSingleBlockBody(block, true);
      };
      wrap.querySelector('#hb-pop-from-year')?.addEventListener('change', applyYears);
      wrap.querySelector('#hb-pop-to-year')?.addEventListener('change', applyYears);
      wrap.querySelectorAll('[data-pop-decade]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [f, t] = String(btn.getAttribute('data-pop-decade') || '').split('-').map(Number);
          block.options.fromYear = f;
          block.options.toYear = t;
          if (!block.title || /Releases$/i.test(block.title)) {
            block.title = btn.getAttribute('data-pop-decade-label') || `${f}-${t}`;
          }
          blockDataCache.delete(block.uid);
          openBlockPopover(uid);
          void renderSingleBlockBody(block, true);
        });
      });
      body.appendChild(wrap);
    }

    if (block.type === 'albums-by-genre') {
      const genres = Array.isArray(cachedGenres) ? cachedGenres : [];
      const curGenre = String(block.options?.genre || '');
      const wrap = document.createElement('div');
      wrap.className = 'space-y-1.5 pt-1 border-t border-white/10';
      if (genres.length > 0) {
        wrap.innerHTML = `
          <label for="hb-pop-genre-select" class="block text-[11px] font-medium text-zinc-300">Genre</label>
          <select id="hb-pop-genre-select" class="w-full h-8 px-2.5 bg-zinc-950 border border-zinc-700 text-xs text-zinc-100 radius-inner">
            <option value="">Select a genre...</option>
            ${genres.map((g) => `<option value="${esc(g.name)}" ${g.name === curGenre ? 'selected' : ''}>${esc(g.name)} (${g.albumCount || g.songCount})</option>`).join('')}
          </select>
        `;
        wrap.querySelector('#hb-pop-genre-select')?.addEventListener('change', (e) => {
          const next = String(e.target.value || '');
          block.options.genre = next;
          if (next && (!block.title || block.title === 'Genre Spotlight' || genres.some((g) => g.name === block.title))) {
            block.title = next;
            const titleInput = $('hb-pop-title');
            if (titleInput) titleInput.value = next;
          }
          blockDataCache.delete(block.uid);
          void renderSingleBlockBody(block, true);
        });
      } else {
        wrap.innerHTML = `
          <label for="hb-pop-genre-input" class="block text-[11px] font-medium text-zinc-300">Genre Name</label>
          <input id="hb-pop-genre-input" type="text" value="${esc(curGenre)}" placeholder="e.g. J-Pop, Rock, Electronic"
            class="w-full h-8 px-2.5 bg-zinc-950 border border-zinc-700 text-xs text-zinc-100 radius-inner" />
        `;
        wrap.querySelector('#hb-pop-genre-input')?.addEventListener('change', (e) => {
          block.options.genre = String(e.target.value || '').trim();
          blockDataCache.delete(block.uid);
          void renderSingleBlockBody(block, true);
        });
        void ensureGenresLoaded().then((loaded) => {
          if (loaded.length > 0 && activePopoverUid === uid) openBlockPopover(uid);
        });
      }
      body.appendChild(wrap);
    }

    if (block.type === 'spacer-divider') {
      const style = block.options?.style || 'line';
      const size = block.options?.size || 'normal';
      const wrap = document.createElement('div');
      wrap.className = 'space-y-2 pt-1 border-t border-white/10';
      wrap.innerHTML = `
        <div class="space-y-1">
          <div class="text-[11px] font-medium text-zinc-300">Divider Style</div>
          <div class="grid grid-cols-3 gap-1 p-0.5 bg-zinc-950 border border-zinc-700 radius-inner">
            ${[['line', 'Line'], ['labeled', 'Labeled'], ['blank', 'Blank']].map(([k, lbl]) => `
              <button type="button" data-pop-div-style="${k}" class="h-7 text-[11px] font-medium rounded-md ${style === k ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-100'}">${lbl}</button>
            `).join('')}
          </div>
        </div>
        <div class="space-y-1">
          <div class="text-[11px] font-medium text-zinc-300">Height</div>
          <div class="grid grid-cols-3 gap-1 p-0.5 bg-zinc-950 border border-zinc-700 radius-inner">
            ${[['compact', 'Compact'], ['normal', 'Normal'], ['tall', 'Tall']].map(([k, lbl]) => `
              <button type="button" data-pop-div-size="${k}" class="h-7 text-[11px] font-medium rounded-md ${size === k ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-100'}">${lbl}</button>
            `).join('')}
          </div>
        </div>
      `;
      wrap.querySelectorAll('[data-pop-div-style]').forEach((btn) => {
        btn.addEventListener('click', () => {
          block.options.style = btn.getAttribute('data-pop-div-style') || 'line';
          openBlockPopover(uid);
          void renderSingleBlockBody(block, false);
        });
      });
      wrap.querySelectorAll('[data-pop-div-size]').forEach((btn) => {
        btn.addEventListener('click', () => {
          block.options.size = btn.getAttribute('data-pop-div-size') || 'normal';
          openBlockPopover(uid);
          void renderSingleBlockBody(block, false);
        });
      });
      body.appendChild(wrap);
    }

    if (!body.hasChildNodes()) {
      body.innerHTML = '<p class="text-xs text-zinc-400">This block uses automatic library data and has no extra options.</p>';
    }

    pop.classList.remove('hidden');
    if (anchorEl) {
      const rect = anchorEl.getBoundingClientRect();
      const popRect = pop.getBoundingClientRect();
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      let left = Math.min(vw - popRect.width - 12, Math.max(12, rect.right - popRect.width));
      let top = rect.bottom + 8;
      if (top + popRect.height > vh - 12) {
        top = Math.max(12, rect.top - popRect.height - 8);
      }
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    }
    ctx?.refreshIcons?.();
  }

  function updateBlockHeadingInDom(block) {
    const wrapper = document.querySelector(`.home-block-wrapper[data-block-uid="${block.uid}"]`);
    if (!wrapper) return;
    if (block.type === 'greeting-hero') {
      const h1 = wrapper.querySelector('#home-greeting');
      if (h1) h1.textContent = block.title?.trim() || ctx?.getTimeGreeting?.() || 'Good evening';
      return;
    }
    if (block.type === 'spacer-divider') {
      void renderSingleBlockBody(block, false);
      return;
    }
    const heading = wrapper.querySelector('[data-block-heading]');
    const def = CATALOG_MAP[block.type];
    if (heading) {
      heading.textContent = block.title?.trim() || def?.defaultTitle || def?.name || '';
      heading.classList.toggle('hidden', !heading.textContent);
    }
  }

  // ==========================================================================
  // Main Canvas Rendering
  // ==========================================================================
  function dockAllNativeSections() {
    const dock = $('home-native-dock');
    if (!dock) return;
    Object.values(NATIVE_SECTION_IDS).forEach((id) => {
      const el = $(id);
      if (el && el.parentElement !== dock) {
        dock.appendChild(el);
      }
    });
  }

  function renderCanvas({ preserveData = false } = {}) {
    const canvas = $('home-builder-canvas');
    if (!canvas) return;

    dockAllNativeSections();
    canvas.innerHTML = '';

    const blocks = getActiveBlocks();

    if (blocks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'home-block-surface rounded-2xl border border-dashed border-zinc-700 p-10 text-center space-y-2';
      empty.innerHTML = `
        <div class="text-sm font-medium text-zinc-200">Your Home screen is empty</div>
        <p class="text-xs text-zinc-400">Click + in the left palette or click Reset to Default.</p>
      `;
      canvas.appendChild(empty);
      return;
    }

    blocks.forEach((block, idx) => {
      const def = CATALOG_MAP[block.type];
      if (!def) return;

      const wrapper = document.createElement('div');
      wrapper.className = `home-block-wrapper relative min-w-0 ${editMode ? 'is-editing rounded-2xl' : ''}`;
      wrapper.dataset.blockUid = block.uid;
      wrapper.dataset.blockType = block.type;

      if (editMode) {
        const toolbar = document.createElement('div');
        toolbar.className = 'home-block-toolbar flex items-center gap-1 px-2 py-1 rounded-xl border text-xs';
        toolbar.innerHTML = `
          <span class="inline-flex items-center pr-1.5 mr-0.5 border-r border-white/10 text-zinc-300 select-none">
            <span class="text-[11px] font-medium text-zinc-200 max-w-[140px] truncate">${esc(def.name)}</span>
          </span>
          <button type="button" data-block-up aria-label="Move block up" title="Move up" ${idx === 0 ? 'disabled' : ''} class="w-6 h-6 flex items-center justify-center text-zinc-300 hover:text-zinc-100 hover:bg-white/10 rounded-md">
            <i data-lucide="arrow-up" class="w-3.5 h-3.5" aria-hidden="true"></i>
          </button>
          <button type="button" data-block-down aria-label="Move block down" title="Move down" ${idx === blocks.length - 1 ? 'disabled' : ''} class="w-6 h-6 flex items-center justify-center text-zinc-300 hover:text-zinc-100 hover:bg-white/10 rounded-md">
            <i data-lucide="arrow-down" class="w-3.5 h-3.5" aria-hidden="true"></i>
          </button>
          <button type="button" data-block-settings aria-label="Block settings" title="Block settings" class="w-6 h-6 flex items-center justify-center text-zinc-300 hover:text-primary hover:bg-white/10 rounded-md">
            <i data-lucide="settings" class="w-3.5 h-3.5" aria-hidden="true"></i>
          </button>
          <button type="button" data-block-remove aria-label="Remove block" title="Remove block" class="w-6 h-6 flex items-center justify-center text-zinc-300 hover:text-[#f0605a] hover:bg-white/10 rounded-md">
            <i data-lucide="x" class="w-3.5 h-3.5" aria-hidden="true"></i>
          </button>
        `;

        toolbar.querySelector('[data-block-up]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          moveBlock(block.uid, -1);
        });
        toolbar.querySelector('[data-block-down]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          moveBlock(block.uid, 1);
        });
        toolbar.querySelector('[data-block-settings]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          if (activePopoverUid === block.uid) closeBlockPopover();
          else openBlockPopover(block.uid, e.currentTarget);
        });
        toolbar.querySelector('[data-block-remove]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          removeBlock(block.uid);
        });

        wrapper.appendChild(toolbar);
      }

      const bodySlot = document.createElement('div');
      bodySlot.className = 'home-block-body min-w-0';
      wrapper.appendChild(bodySlot);
      canvas.appendChild(wrapper);

      void renderSingleBlockBody(block, !preserveData);
    });

    ctx?.refreshIcons?.();
  }

  // ==========================================================================
  // Individual Block Renderers
  // ==========================================================================
  async function renderSingleBlockBody(block, forceFetch = false) {
    const wrapper = document.querySelector(`.home-block-wrapper[data-block-uid="${block.uid}"]`);
    const slot = wrapper?.querySelector(':scope > .home-block-body');
    if (!wrapper || !slot) return;
    const def = CATALOG_MAP[block.type];
    if (!def) return;

    // Native mounted blocks (reuse existing live DOM from app.js)
    const nativeId = NATIVE_SECTION_IDS[block.type];
    if (nativeId) {
      const nativeEl = $(nativeId);
      if (nativeEl) {
        slot.innerHTML = '';
        slot.appendChild(nativeEl);
        if (block.type === 'greeting-hero') {
          const h1 = nativeEl.querySelector('#home-greeting');
          if (h1) h1.textContent = block.title?.trim() || ctx?.getTimeGreeting?.() || 'Good evening';
        } else if (block.type === 'quick-vibe') {
          if (editMode) nativeEl.classList.remove('hidden');
          ctx?.renderHomeHeroBanner?.();
        } else {
          const heading = nativeEl.querySelector('[data-block-heading]');
          if (heading) heading.textContent = block.title?.trim() || def.defaultTitle || def.name;
          if (editMode && nativeEl.classList.contains('hidden')) {
            // Show subtle edit-mode preview placeholder if native section currently has no data
            const hint = document.createElement('div');
            hint.className = 'home-block-surface rounded-2xl border border-zinc-800 px-4 py-3 text-xs text-zinc-400';
            hint.textContent = `${block.title?.trim() || def.name} (appears automatically when listening data is available)`;
            slot.appendChild(hint);
          }
        }
      }
      return;
    }

    // Headers & Utilities
    if (block.type === 'library-stats') {
      renderLibraryStatsBlock(block, slot);
      return;
    }
    if (block.type === 'quick-actions') {
      renderQuickActionsBlock(block, slot);
      return;
    }
    if (block.type === 'spacer-divider') {
      renderSpacerDividerBlock(block, slot);
      return;
    }

    // Album List Blocks (getAlbumList2)
    if (def.albumListType) {
      await renderAlbumListBlock(block, def, slot, forceFetch);
      return;
    }

    // Favourite Tracks (getStarred2)
    if (block.type === 'favourite-tracks') {
      await renderFavouriteTracksBlock(block, def, slot, forceFetch);
      return;
    }

    // Random Song Picks (getRandomSongs)
    if (block.type === 'random-songs') {
      await renderRandomSongsBlock(block, def, slot, forceFetch);
      return;
    }

    // Featured / Random Artists (getArtists)
    if (block.type === 'featured-artists') {
      await renderFeaturedArtistsBlock(block, def, slot, forceFetch);
      return;
    }

    // Playlists Shelf (getPlaylists)
    if (block.type === 'playlists-shelf') {
      await renderPlaylistsShelfBlock(block, def, slot, forceFetch);
      return;
    }

    // Browse Genres (getGenres)
    if (block.type === 'browse-genres') {
      await renderBrowseGenresBlock(block, def, slot, forceFetch);
      return;
    }
  }

  function renderSectionHeader(title, rightHtml = '') {
    const cleanTitle = String(title || '').trim();
    return `
      <div class="flex items-center justify-between gap-3 mb-[calc(12px*var(--scale))]">
        <h2 data-block-heading class="${cleanTitle ? '' : 'hidden'} text-[max(10px,calc(24px*var(--scale)))] font-normal leading-[normal] tracking-tight text-zinc-100 truncate">
          ${esc(cleanTitle)}
        </h2>
        ${rightHtml ? `<div class="flex items-center gap-1.5 shrink-0">${rightHtml}</div>` : ''}
      </div>
    `;
  }

  function getCollectionContainerClass(layout) {
    if (layout === 'rail') {
      return 'flex gap-4 overflow-x-auto pb-2 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
    }
    if (layout === 'list') {
      return 'home-block-surface rounded-2xl border border-zinc-800/90 divide-y divide-zinc-800/60 overflow-hidden';
    }
    return 'grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-4';
  }

  function renderLibraryStatsBlock(block, slot) {
    const st = ctx?.state || {};
    const songsCount = st.songs?.length || st.libraryCounts?.songs || $('nav-count-songs')?.textContent || '--';
    const albumsCount = st.albums?.length || st.libraryCounts?.albums || $('nav-count-albums')?.textContent || '--';
    const artistsCount = st.artists?.length || st.libraryCounts?.artists || $('nav-count-artists')?.textContent || '--';
    const playlistsCount = st.playlists?.length || st.libraryCounts?.playlists || $('nav-count-playlists')?.textContent || '--';

    const stats = [
      { label: 'Songs', value: songsCount, icon: 'music-2', route: 'songs' },
      { label: 'Albums', value: albumsCount, icon: 'disc-3', route: 'albums' },
      { label: 'Artists', value: artistsCount, icon: 'compass', route: 'artists' },
      { label: 'Playlists', value: playlistsCount, icon: 'list-music', route: 'playlists' },
    ];

    slot.innerHTML = `
      ${block.title?.trim() ? renderSectionHeader(block.title) : ''}
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        ${stats.map((s) => `
          <button type="button" data-stat-route="${s.route}"
            class="home-block-surface pressable rounded-2xl border border-zinc-800 hover:border-zinc-600 p-3.5 text-left flex items-center gap-3 transition-colors">
            <div class="w-9 h-9 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-center justify-center shrink-0 text-primary">
              <i data-lucide="${s.icon}" class="w-4 h-4" aria-hidden="true"></i>
            </div>
            <div class="min-w-0">
              <div class="text-lg font-medium font-mono tabular-nums text-zinc-100 leading-tight">${esc(String(s.value))}</div>
              <div class="text-[11px] text-zinc-400">${esc(s.label)}</div>
            </div>
          </button>
        `).join('')}
      </div>
    `;
    slot.querySelectorAll('[data-stat-route]').forEach((btn) => {
      btn.addEventListener('click', () => ctx?.navigateTo?.(btn.getAttribute('data-stat-route')));
    });
    ctx?.refreshIcons?.();
  }

  function renderQuickActionsBlock(block, slot) {
    slot.innerHTML = `
      ${block.title?.trim() ? renderSectionHeader(block.title) : ''}
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button type="button" data-qa="shuffle-all" class="home-block-surface pressable rounded-2xl border border-zinc-800 hover:border-primary/60 px-3.5 py-3 flex items-center gap-2.5 text-left transition-colors">
          <span class="w-8 h-8 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0"><i data-lucide="shuffle" class="w-4 h-4" aria-hidden="true"></i></span>
          <span class="min-w-0"><span class="block text-xs font-medium text-zinc-100 truncate">Shuffle All</span><span class="block text-[10.5px] text-zinc-400 truncate">Random library queue</span></span>
        </button>
        <button type="button" data-qa="surprise-album" class="home-block-surface pressable rounded-2xl border border-zinc-800 hover:border-primary/60 px-3.5 py-3 flex items-center gap-2.5 text-left transition-colors">
          <span class="w-8 h-8 rounded-xl bg-zinc-800/90 text-zinc-100 flex items-center justify-center shrink-0"><i data-lucide="disc-3" class="w-4 h-4" aria-hidden="true"></i></span>
          <span class="min-w-0"><span class="block text-xs font-medium text-zinc-100 truncate">Surprise Album</span><span class="block text-[10.5px] text-zinc-400 truncate">Spin a random LP</span></span>
        </button>
        <button type="button" data-qa="start-radio" class="home-block-surface pressable rounded-2xl border border-zinc-800 hover:border-primary/60 px-3.5 py-3 flex items-center gap-2.5 text-left transition-colors">
          <span class="w-8 h-8 rounded-xl bg-zinc-800/90 text-zinc-100 flex items-center justify-center shrink-0"><i data-lucide="radio" class="w-4 h-4" aria-hidden="true"></i></span>
          <span class="min-w-0"><span class="block text-xs font-medium text-zinc-100 truncate">Start Radio</span><span class="block text-[10.5px] text-zinc-400 truncate">Personal taste mix</span></span>
        </button>
        <button type="button" data-qa="open-downloader" class="home-block-surface pressable rounded-2xl border border-zinc-800 hover:border-primary/60 px-3.5 py-3 flex items-center gap-2.5 text-left transition-colors">
          <span class="w-8 h-8 rounded-xl bg-zinc-800/90 text-zinc-100 flex items-center justify-center shrink-0"><i data-lucide="download" class="w-4 h-4" aria-hidden="true"></i></span>
          <span class="min-w-0"><span class="block text-xs font-medium text-zinc-100 truncate">Open Downloader</span><span class="block text-[10.5px] text-zinc-400 truncate">Files &amp; YTM import</span></span>
        </button>
      </div>
    `;

    slot.querySelector('[data-qa="shuffle-all"]')?.addEventListener('click', async () => {
      try {
        const songs = await ctx.client.getRandomSongs(40);
        if (songs.length > 0) {
          ctx.playSongs(songs, { shuffle: true, contextName: 'Shuffle All', source: 'shelf' });
        } else {
          ctx.showToast('No songs found to shuffle');
        }
      } catch (err) {
        ctx.showToast(`Shuffle failed: ${err.message}`);
      }
    });

    slot.querySelector('[data-qa="surprise-album"]')?.addEventListener('click', async () => {
      try {
        const albums = await ctx.client.getAlbumList2({ type: 'random', size: 1, offset: 0 });
        const alb = albums?.[0];
        if (!alb) {
          ctx.showToast('No albums available');
          return;
        }
        const detail = await ctx.client.resolveAlbumSongs(alb);
        if (detail?.song?.length) {
          ctx.playSongs(detail.song, { shuffle: false, contextName: alb.name, source: 'album' });
          ctx.showToast(`Playing ${alb.name}`);
        }
      } catch (err) {
        ctx.showToast(`Could not play random album: ${err.message}`);
      }
    });

    slot.querySelector('[data-qa="start-radio"]')?.addEventListener('click', () => {
      ctx?.startPersonalRadio?.();
    });

    slot.querySelector('[data-qa="open-downloader"]')?.addEventListener('click', () => {
      ctx?.navigateTo?.('files');
      requestAnimationFrame(() => {
        const dl = $('ytm-downloader-section');
        if (dl) {
          dl.classList.remove('hidden');
          dl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    ctx?.refreshIcons?.();
  }

  function renderSpacerDividerBlock(block, slot) {
    const style = block.options?.style || 'line';
    const size = block.options?.size || 'normal';
    const pyClass = size === 'compact' ? 'py-1' : size === 'tall' ? 'py-7' : 'py-3';
    const label = String(block.title || '').trim();

    if (style === 'blank') {
      slot.innerHTML = `<div class="${pyClass} w-full">${editMode ? '<div class="border border-dashed border-zinc-800 rounded-lg py-1 text-center text-[10px] font-mono text-zinc-500">Spacer</div>' : ''}</div>`;
      return;
    }
    if (style === 'labeled' && label) {
      slot.innerHTML = `
        <div class="${pyClass} flex items-center gap-3">
          <span class="h-px flex-1 bg-zinc-800"></span>
          <span class="text-[11px] font-mono uppercase tracking-wider text-zinc-400">${esc(label)}</span>
          <span class="h-px flex-1 bg-zinc-800"></span>
        </div>
      `;
      return;
    }
    slot.innerHTML = `<div class="${pyClass}"><hr class="border-0 border-t border-zinc-800/90" /></div>`;
  }

  async function renderAlbumListBlock(block, def, slot, forceFetch) {
    const title = block.title?.trim() || (
      block.type === 'albums-by-year'
        ? `${block.options?.fromYear || 2020}-${block.options?.toYear || new Date().getFullYear()} Albums`
        : block.type === 'albums-by-genre'
          ? (block.options?.genre || 'Albums by Genre')
          : def.defaultTitle
    );

    const extraBtn = block.type === 'albums-random'
      ? `<button type="button" data-block-reroll class="pressable h-7 px-2.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-[11px] text-zinc-300 hover:text-zinc-100 inline-flex items-center gap-1 radius-action"><i data-lucide="shuffle" class="w-3 h-3" aria-hidden="true"></i><span>Shuffle</span></button>`
      : block.type === 'albums-newest'
        ? `<button type="button" data-block-see-all class="pressable inline-flex items-center gap-0.5 text-xs text-zinc-400 hover:text-zinc-100"><span>See All</span><i data-lucide="chevron-right" class="w-3.5 h-3.5" aria-hidden="true"></i></button>`
        : '';

    slot.innerHTML = `${renderSectionHeader(title, extraBtn)}<div data-block-items class="${getCollectionContainerClass(block.layout)}"></div>`;
    const container = slot.querySelector('[data-block-items]');

    slot.querySelector('[data-block-see-all]')?.addEventListener('click', () => ctx?.navigateTo?.('albums'));
    slot.querySelector('[data-block-reroll]')?.addEventListener('click', () => {
      blockDataCache.delete(block.uid);
      void renderAlbumListBlock(block, def, slot, true);
    });

    let albums = !forceFetch ? blockDataCache.get(block.uid) : null;
    if (!albums) {
      container.innerHTML = '<div class="col-span-full py-4 text-xs font-mono text-zinc-400">Loading albums...</div>';
      try {
        const params = { type: def.albumListType, size: Math.max(block.count, 12), offset: 0 };
        if (block.type === 'albums-by-year') {
          params.fromYear = Number(block.options?.fromYear) || 2020;
          params.toYear = Number(block.options?.toYear) || new Date().getFullYear();
        } else if (block.type === 'albums-by-genre') {
          let g = String(block.options?.genre || '').trim();
          if (!g) {
            const genres = await ensureGenresLoaded();
            if (genres[0]?.name) {
              g = genres[0].name;
              block.options.genre = g;
              if (!block.title || block.title === 'Genre Spotlight') {
                block.title = g;
                updateBlockHeadingInDom(block);
              }
            }
          }
          if (!g) {
            container.innerHTML = '<div class="col-span-full py-4 text-xs text-zinc-400">Open block settings (gear icon) to pick a genre.</div>';
            return;
          }
          params.genre = g;
        }
        const raw = await ctx.client.getAlbumList2(params);
        const D = window.PlenripDiscovery;
        let merged = D?.mergeAlbums ? D.mergeAlbums(raw) : (raw || []);
        albums = merged.slice(0, block.count);
        blockDataCache.set(block.uid, albums);
      } catch (err) {
        container.innerHTML = `<div class="col-span-full py-4 text-xs text-zinc-400">Could not load albums: ${esc(err.message)}</div>`;
        return;
      }
    }

    container.innerHTML = '';
    if (!albums || albums.length === 0) {
      container.innerHTML = '<div class="col-span-full py-4 text-xs text-zinc-400">No matching albums found.</div>';
      return;
    }

    if (block.layout === 'list') {
      albums.slice(0, block.count).forEach((alb) => {
        const coverUrl = alb.coverArt ? ctx.client.getCoverArtUrl(alb.coverArt, 120) : '';
        const row = document.createElement('div');
        row.className = 'flex items-center gap-3 px-3.5 py-2.5 hover:bg-white/5 transition-colors cursor-pointer';
        row.innerHTML = `
          <div class="w-10 h-10 rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
            ${coverUrl ? `<img src="${esc(coverUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />` : '<i data-lucide="disc-3" class="w-4 h-4 text-zinc-500" aria-hidden="true"></i>'}
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-xs font-medium text-zinc-100 truncate">${ctx.titleHtml(alb.name || 'Untitled Album', alb.artist)}</div>
            <div class="text-[11px] text-zinc-400 truncate">${esc(alb.artist || 'Unknown Artist')}${alb.year ? ` · ${alb.year}` : ''}</div>
          </div>
          <button type="button" data-list-play aria-label="Play ${esc(alb.name || 'album')}" class="w-8 h-8 rounded-full bg-zinc-900 hover:bg-primary hover:text-zinc-950 border border-zinc-700 text-zinc-200 flex items-center justify-center shrink-0 transition-colors">
            <i data-lucide="play" class="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true"></i>
          </button>
        `;
        row.addEventListener('click', (e) => {
          if (e.target.closest('[data-list-play]')) return;
          ctx.openAlbumDetail(alb, 'home');
        });
        row.querySelector('[data-list-play]')?.addEventListener('click', async () => {
          try {
            const detail = await ctx.client.resolveAlbumSongs(alb);
            ctx.playSongs(detail.song, { shuffle: false, contextName: alb.name, source: 'album' });
          } catch (err) {
            ctx.showToast(`Failed to play album: ${err.message}`);
          }
        });
        container.appendChild(row);
      });
    } else {
      albums.slice(0, block.count).forEach((alb) => {
        const card = ctx.createAlbumCard(alb, 'home', true);
        card.classList.add('home-block-surface', 'rounded-2xl');
        if (block.layout === 'rail') {
          card.classList.add('w-[168px]', 'sm:w-[184px]', 'shrink-0');
        }
        container.appendChild(card);
      });
    }

    ctx.queueTranslations?.(albums.map((a) => ({ title: a.name, artist: a.artist })));
    ctx?.refreshIcons?.();
  }

  async function renderTrackCollectionBlock(block, def, slot, songs, extraHeaderBtn = '') {
    const title = block.title?.trim() || def.defaultTitle;
    const playAllBtn = songs.length > 0
      ? `<button type="button" data-block-play-all class="pressable btn-primary-neutral h-7 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 radius-action"><i data-lucide="play" class="w-3 h-3 fill-current" aria-hidden="true"></i><span>Play all</span></button>`
      : '';

    slot.innerHTML = `${renderSectionHeader(title, `${extraHeaderBtn}${playAllBtn}`)}<div data-block-items class="${getCollectionContainerClass(block.layout)}"></div>`;
    const container = slot.querySelector('[data-block-items]');

    slot.querySelector('[data-block-play-all]')?.addEventListener('click', () => {
      ctx.playSongs(songs, { shuffle: false, contextName: title, source: 'shelf' });
    });

    if (!songs || songs.length === 0) {
      container.innerHTML = '<div class="col-span-full py-4 text-xs text-zinc-400">No tracks available yet.</div>';
      return;
    }

    if (block.layout === 'list') {
      songs.slice(0, block.count).forEach((song, idx) => {
        const coverUrl = (song.coverArt || song.albumId) ? ctx.client.getCoverArtUrl(song.coverArt || song.albumId, 120) : '';
        const row = document.createElement('div');
        row.className = 'flex items-center gap-3 px-3.5 py-2 hover:bg-white/5 transition-colors cursor-pointer';
        row.innerHTML = `
          <span class="w-5 text-[11px] font-mono text-zinc-400 text-right shrink-0">${idx + 1}</span>
          <div class="w-9 h-9 rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
            ${coverUrl ? `<img src="${esc(coverUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />` : '<i data-lucide="music" class="w-3.5 h-3.5 text-zinc-500" aria-hidden="true"></i>'}
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-xs font-medium text-zinc-100 truncate">${ctx.titleHtml(song.title || 'Untitled', song.artist)}</div>
            <div class="text-[11px] text-zinc-400 truncate">${esc(song.artist || 'Unknown Artist')}${song.album ? ` · ${esc(song.album)}` : ''}</div>
          </div>
          <span class="text-[11px] font-mono text-zinc-400 shrink-0">${esc(ctx.formatDuration(song.duration || 0))}</span>
        `;
        row.addEventListener('click', () => {
          ctx.playOrToggle(song, songs, idx, { contextName: title, source: 'shelf' });
        });
        container.appendChild(row);
      });
    } else {
      songs.slice(0, block.count).forEach((song) => {
        const card = ctx.createSongCard(song, songs, { contextName: title });
        card.classList.add('home-block-surface', 'rounded-2xl');
        if (block.layout === 'rail') {
          card.classList.add('w-[168px]', 'sm:w-[184px]', 'shrink-0');
        }
        container.appendChild(card);
      });
    }

    ctx.queueTranslations?.(songs.map((s) => ({ title: s.title, artist: s.artist })));
    ctx?.refreshIcons?.();
  }

  async function renderFavouriteTracksBlock(block, def, slot, forceFetch) {
    let songs = !forceFetch ? blockDataCache.get(block.uid) : null;
    if (!songs) {
      slot.innerHTML = `${renderSectionHeader(block.title?.trim() || def.defaultTitle)}<div class="py-4 text-xs font-mono text-zinc-400">Loading favourite tracks...</div>`;
      try {
        const starred = await ctx.client.getStarred2();
        songs = (starred?.song || []).slice(0, block.count);
        blockDataCache.set(block.uid, songs);
      } catch (err) {
        slot.innerHTML = `${renderSectionHeader(block.title?.trim() || def.defaultTitle)}<div class="py-4 text-xs text-zinc-400">Could not load favourites: ${esc(err.message)}</div>`;
        return;
      }
    }
    await renderTrackCollectionBlock(block, def, slot, songs);
  }

  async function renderRandomSongsBlock(block, def, slot, forceFetch) {
    let songs = !forceFetch ? blockDataCache.get(block.uid) : null;
    if (!songs) {
      slot.innerHTML = `${renderSectionHeader(block.title?.trim() || def.defaultTitle)}<div class="py-4 text-xs font-mono text-zinc-400">Picking random tracks...</div>`;
      try {
        songs = await ctx.client.getRandomSongs(block.count);
        blockDataCache.set(block.uid, songs);
      } catch (err) {
        slot.innerHTML = `${renderSectionHeader(block.title?.trim() || def.defaultTitle)}<div class="py-4 text-xs text-zinc-400">Could not load random songs: ${esc(err.message)}</div>`;
        return;
      }
    }
    const rerollBtn = `<button type="button" data-block-reroll class="pressable h-7 px-2.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-[11px] text-zinc-300 hover:text-zinc-100 inline-flex items-center gap-1 radius-action"><i data-lucide="shuffle" class="w-3 h-3" aria-hidden="true"></i><span>Re-roll</span></button>`;
    await renderTrackCollectionBlock(block, def, slot, songs, rerollBtn);
    slot.querySelector('[data-block-reroll]')?.addEventListener('click', () => {
      blockDataCache.delete(block.uid);
      void renderRandomSongsBlock(block, def, slot, true);
    });
  }

  async function renderFeaturedArtistsBlock(block, def, slot, forceFetch) {
    const title = block.title?.trim() || def.defaultTitle;
    const rerollBtn = `<button type="button" data-block-reroll class="pressable h-7 px-2.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-[11px] text-zinc-300 hover:text-zinc-100 inline-flex items-center gap-1 radius-action"><i data-lucide="shuffle" class="w-3 h-3" aria-hidden="true"></i><span>Shuffle</span></button>`;
    slot.innerHTML = `${renderSectionHeader(title, rerollBtn)}<div data-block-items class="${getCollectionContainerClass(block.layout)}"></div>`;
    const container = slot.querySelector('[data-block-items]');
    slot.querySelector('[data-block-reroll]')?.addEventListener('click', () => {
      blockDataCache.delete(block.uid);
      void renderFeaturedArtistsBlock(block, def, slot, true);
    });

    let artists = !forceFetch ? blockDataCache.get(block.uid) : null;
    if (!artists) {
      container.innerHTML = '<div class="col-span-full py-4 text-xs font-mono text-zinc-400">Loading artists...</div>';
      try {
        const all = await ctx.client.getArtists();
        const shuffled = [...(all || [])].sort(() => Math.random() - 0.5);
        artists = shuffled.slice(0, block.count);
        blockDataCache.set(block.uid, artists);
      } catch (err) {
        container.innerHTML = `<div class="col-span-full py-4 text-xs text-zinc-400">Could not load artists: ${esc(err.message)}</div>`;
        return;
      }
    }

    container.innerHTML = '';
    if (!artists.length) {
      container.innerHTML = '<div class="col-span-full py-4 text-xs text-zinc-400">No artists found.</div>';
      return;
    }

    artists.slice(0, block.count).forEach((artist) => {
      const imgUrl = artist.coverArt ? ctx.client.getCoverArtUrl(artist.coverArt, 240) : '';
      if (block.layout === 'list') {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-white/5 transition-colors';
        row.innerHTML = `
          <div class="w-9 h-9 rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
            ${imgUrl ? `<img src="${esc(imgUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />` : '<i data-lucide="user" class="w-4 h-4 text-zinc-500" aria-hidden="true"></i>'}
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-xs font-medium text-zinc-100 truncate">${esc(artist.name)}</div>
            <div class="text-[11px] text-zinc-400">${artist.albumCount ? `${artist.albumCount} albums` : 'Artist'}</div>
          </div>
        `;
        row.addEventListener('click', () => ctx.openArtistDetail(artist.id));
        container.appendChild(row);
      } else {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `home-block-surface pressable rounded-2xl border border-zinc-800 hover:border-zinc-600 p-3 text-center flex flex-col items-center gap-2.5 transition-colors ${block.layout === 'rail' ? 'w-[148px] sm:w-[160px] shrink-0' : ''}`;
        card.innerHTML = `
          <div class="w-24 h-24 rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center shrink-0">
            ${imgUrl ? `<img src="${esc(imgUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />` : '<i data-lucide="user" class="w-7 h-7 text-zinc-500" aria-hidden="true"></i>'}
          </div>
          <div class="w-full min-w-0">
            <div class="text-xs font-medium text-zinc-100 truncate">${esc(artist.name)}</div>
            <div class="text-[11px] text-zinc-400 truncate mt-0.5">${artist.albumCount ? `${artist.albumCount} albums` : 'Artist'}</div>
          </div>
        `;
        card.addEventListener('click', () => ctx.openArtistDetail(artist.id));
        container.appendChild(card);
      }
    });

    ctx?.refreshIcons?.();
  }

  async function renderPlaylistsShelfBlock(block, def, slot, forceFetch) {
    const title = block.title?.trim() || def.defaultTitle;
    const seeAllBtn = `<button type="button" data-block-see-playlists class="pressable inline-flex items-center gap-0.5 text-xs text-zinc-400 hover:text-zinc-100"><span>See All</span><i data-lucide="chevron-right" class="w-3.5 h-3.5" aria-hidden="true"></i></button>`;
    slot.innerHTML = `${renderSectionHeader(title, seeAllBtn)}<div data-block-items class="${getCollectionContainerClass(block.layout)}"></div>`;
    const container = slot.querySelector('[data-block-items]');
    slot.querySelector('[data-block-see-playlists]')?.addEventListener('click', () => ctx?.navigateTo?.('playlists'));

    let playlists = !forceFetch ? blockDataCache.get(block.uid) : null;
    if (!playlists) {
      container.innerHTML = '<div class="col-span-full py-4 text-xs font-mono text-zinc-400">Loading playlists...</div>';
      try {
        const list = await ctx.client.getPlaylists();
        playlists = (list || []).slice(0, block.count);
        blockDataCache.set(block.uid, playlists);
      } catch (err) {
        container.innerHTML = `<div class="col-span-full py-4 text-xs text-zinc-400">Could not load playlists: ${esc(err.message)}</div>`;
        return;
      }
    }

    container.innerHTML = '';
    if (!playlists.length) {
      container.innerHTML = '<div class="col-span-full py-4 text-xs text-zinc-400">No playlists yet.</div>';
      return;
    }

    playlists.slice(0, block.count).forEach((pl) => {
      const coverUrl = pl.coverArt ? ctx.client.getCoverArtUrl(pl.coverArt, 240) : '';
      if (block.layout === 'list') {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-white/5 transition-colors';
        row.innerHTML = `
          <div class="w-10 h-10 rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
            ${coverUrl ? `<img src="${esc(coverUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />` : '<i data-lucide="list-music" class="w-4 h-4 text-zinc-500" aria-hidden="true"></i>'}
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-xs font-medium text-zinc-100 truncate">${esc(pl.name)}</div>
            <div class="text-[11px] text-zinc-400">${pl.songCount || 0} tracks</div>
          </div>
        `;
        row.addEventListener('click', () => ctx.openPlaylistDetail(pl.id));
        container.appendChild(row);
      } else {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `home-block-surface pressable rounded-2xl border border-zinc-800 hover:border-zinc-600 p-2.5 text-left flex flex-col gap-2 transition-colors ${block.layout === 'rail' ? 'w-[168px] sm:w-[184px] shrink-0' : ''}`;
        card.innerHTML = `
          <div class="aspect-square w-full rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center">
            ${coverUrl ? `<img src="${esc(coverUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />` : '<i data-lucide="list-music" class="w-8 h-8 text-zinc-500" aria-hidden="true"></i>'}
          </div>
          <div class="min-w-0">
            <div class="text-xs font-medium text-zinc-100 truncate">${esc(pl.name)}</div>
            <div class="text-[11px] text-zinc-400 truncate">${pl.songCount || 0} tracks</div>
          </div>
        `;
        card.addEventListener('click', () => ctx.openPlaylistDetail(pl.id));
        container.appendChild(card);
      }
    });

    ctx?.refreshIcons?.();
  }

  async function renderBrowseGenresBlock(block, def, slot, forceFetch) {
    const title = block.title?.trim() || def.defaultTitle;
    slot.innerHTML = `
      ${renderSectionHeader(title)}
      <div data-genre-pills class="flex flex-wrap gap-2"></div>
      <div data-genre-preview class="hidden mt-3"></div>
    `;
    const pillsWrap = slot.querySelector('[data-genre-pills]');
    const previewWrap = slot.querySelector('[data-genre-preview]');

    const genres = forceFetch ? await (async () => { cachedGenres = null; return ensureGenresLoaded(); })() : await ensureGenresLoaded();
    if (!genres.length) {
      pillsWrap.innerHTML = '<div class="text-xs text-zinc-400">No genres reported by server.</div>';
      return;
    }

    let activeGenre = null;
    genres.slice(0, block.count).forEach((g) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'home-block-surface pressable px-3.5 py-1.5 rounded-full border border-zinc-800 hover:border-primary/60 text-xs font-medium text-zinc-200 hover:text-zinc-100 inline-flex items-center gap-1.5 transition-colors';
      pill.innerHTML = `<span>${esc(g.name)}</span><span class="text-[10px] font-mono text-zinc-400">${g.albumCount || g.songCount}</span>`;
      pill.addEventListener('click', async () => {
        if (activeGenre === g.name) {
          activeGenre = null;
          pill.classList.remove('border-primary', 'text-primary');
          previewWrap.classList.add('hidden');
          previewWrap.innerHTML = '';
          return;
        }
        activeGenre = g.name;
        pillsWrap.querySelectorAll('button').forEach((b) => b.classList.remove('border-primary', 'text-primary'));
        pill.classList.add('border-primary', 'text-primary');
        previewWrap.classList.remove('hidden');
        previewWrap.innerHTML = '<div class="text-xs font-mono text-zinc-400 py-2">Loading genre albums...</div>';
        try {
          const albums = await ctx.client.getAlbumList2({ type: 'byGenre', genre: g.name, size: 10, offset: 0 });
          previewWrap.innerHTML = '';
          if (!albums?.length) {
            previewWrap.innerHTML = `<div class="text-xs text-zinc-400 py-2">No albums found for ${esc(g.name)}.</div>`;
            return;
          }
          const rail = document.createElement('div');
          rail.className = 'flex gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
          albums.forEach((alb) => {
            const card = ctx.createAlbumCard(alb, 'home', true);
            card.classList.add('home-block-surface', 'rounded-2xl', 'w-[164px]', 'shrink-0');
            rail.appendChild(card);
          });
          previewWrap.appendChild(rail);
          ctx?.refreshIcons?.();
        } catch (err) {
          previewWrap.innerHTML = `<div class="text-xs text-zinc-400 py-2">Failed to load genre: ${esc(err.message)}</div>`;
        }
      });
      pillsWrap.appendChild(pill);
    });
  }

  // ==========================================================================
  // Public API & Event Wiring
  // ==========================================================================
  function wireUiControls() {
    $('home-edit-btn')?.addEventListener('click', enterEditMode);
    $('home-builder-save-btn')?.addEventListener('click', () => exitEditMode({ save: true }));
    $('home-builder-cancel-btn')?.addEventListener('click', () => exitEditMode({ save: false }));
    $('home-builder-reset-btn')?.addEventListener('click', resetDraftToDefault);
    $('home-palette-search')?.addEventListener('input', renderPalette);
    $('home-popover-close-btn')?.addEventListener('click', closeBlockPopover);

    $('home-builder-palette-mobile-btn')?.addEventListener('click', () => {
      $('home-builder-palette')?.classList.toggle('is-mobile-open');
    });
    $('home-palette-close-mobile-btn')?.addEventListener('click', () => {
      $('home-builder-palette')?.classList.remove('is-mobile-open');
    });

    document.addEventListener('click', (e) => {
      if (!activePopoverUid) return;
      const pop = $('home-block-settings-popover');
      if (pop && !pop.contains(e.target) && !e.target.closest('[data-block-settings]')) {
        closeBlockPopover();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (activePopoverUid) {
        e.stopPropagation();
        closeBlockPopover();
      } else if (editMode) {
        e.stopPropagation();
        exitEditMode({ save: false });
      }
    });
  }

  function init(context) {
    ctx = context;
    savedBlocks = loadSavedLayout();
    wireUiControls();
    renderCanvas({ preserveData: false });
  }

  function refresh({ forceFetch = false } = {}) {
    if (!ctx) return;
    if (forceFetch) {
      blockDataCache.clear();
      cachedGenres = null;
    }
    renderCanvas({ preserveData: !forceFetch });
  }

  function onRouteLeave() {
    if (editMode) exitEditMode({ save: false });
  }

  function isEditing() {
    return editMode;
  }

  window.PlenripHomeBuilder = {
    init,
    refresh,
    enterEditMode,
    exitEditMode,
    onRouteLeave,
    isEditing,
  };
})();
