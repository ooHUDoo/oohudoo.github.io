/* ============================================================================
   SHARED APPLICATION STATE & HELPERS
   ============================================================================ */
const App = {
  state: {
    lang: 'en',
    route: 'home',       // 'home' | 'works' | 'detail' | 'info'
    worksMode: 'grid',   // 'grid' | 'list'
    category: 'all',     // 'all' | 'film' | 'stage' | 'exp'
    filtered: [],
    activeProject: null,
    detailTheme: 'dark', // 'dark' | 'light'

    // Live Optics & Physics Lab parameters
    swarmSpeed: 1.0,
    rippleIntensity: 1.0,
    fisheyeStrength: 1.15,
    chromaticStrength: 0.55,
    listWaveInertia: 1.25,

    // Viewport
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),

    // Smooth Inertial Virtual Scroll (Works Grid & List)
    scrollTarget: 0,
    scrollCurrent: 0,
    scrollMax: 1200,
    scrollVel: 0,
    velHistory: new Float32Array(64),
    velHistoryIdx: 0,

    // Pointer & K95 Magnetic Cursor
    mouseX: window.innerWidth * 0.5,
    mouseY: window.innerHeight * 0.5,
    cursorX: window.innerWidth * 0.5,
    cursorY: window.innerHeight * 0.5,
    pointerNormX: 0,
    pointerNormY: 0,
    smoothPointerX: 0,
    smoothPointerY: 0,
    pointerActive: false,

    // Hover states
    hoveredSwarmIndex: -1,
    hoveredGridIndex: -1,
    hoveredListIndex: -1,
    lastHoveredListIndex: -1,

    // Home Swarm dynamic centroid (normalized 0..1 screen coords for GPU ripples!)
    flockCenterX: 0.5,
    flockCenterY: 0.46,
    swarmCamYaw: 0,
    swarmCamPitch: 0,
    swarmTargetYaw: 0,
    swarmTargetPitch: 0,
    isDraggingSwarm: false,
    swarmDragMoved: false,

    // Loading & 3D Liquid Morph Studio
    loadingStage: 'loading', // 'loading' | 'inhale' | 'burst' | 'done' | 'hold'
    loadingProgress: 0,
    stageStartTime: performance.now(),
    burstProgress: 0,
    inhaleProgress: 0,
    entrySpring: 0,
    morphMode: -1,
    liquidYaw: 0,
    liquidPitch: 0,
    liquidTargetYaw: 0,
    liquidTargetPitch: 0,
    isDraggingLiquid: false,
    dragLastX: 0,
    dragLastY: 0,

    // List Reverse-Fisheye Previews Pool
    listPreviews: [],

    // Still Inspector Lightbox
    stillModalOpen: false,
    stillItems: [],
    stillIndex: 0,

    // Portfolio PDF Builder Modal
    pdfOpen: false
  },

  t(key) {
    const dict = I18N[this.state.lang] || I18N.en;
    return dict[key] || key;
  },

  loc(val) {
    if (!val) return '';
    if (typeof val === 'string') return val;
    return val[this.state.lang] || val.en || val.zh || '';
  },

  getVisibleProjects() {
    const visible = PROJECTS.filter((p) => !p.hidden);
    return visible.length ? visible : PROJECTS;
  },

  getAwards(proj) {
    if (!proj || !Array.isArray(proj.awards)) return [];
    return proj.awards.filter((a) => a && (this.loc(a.festival) || this.loc(a.honor)));
  },

  isAwarded(proj) {
    return this.getAwards(proj).length > 0;
  },

  getAwardMetal(award) {
    if (!award) return 'gold';
    if (award.metal === 'silver') return 'silver';
    if (award.metal === 'gold') return 'gold';
    const probe = `${this.loc(award.tier)} ${this.loc(award.honor)}`;
    return /silver|银奖|银/i.test(probe) ? 'silver' : 'gold';
  },

  getPrimaryAwardMetal(proj) {
    const list = this.getAwards(proj);
    return list.length ? this.getAwardMetal(list[0]) : 'gold';
  },

  formatAwardShort(award) {
    if (!award) return '';
    return [award.year, this.loc(award.festival), this.loc(award.honor)].filter(Boolean).join(' · ');
  },

  laurelSvg(size = 18, opts = {}) {
    const isHero = !!opts.hero || size >= 44;
    const h = Math.round(size * 0.84);
    if (isHero) {
      const yr = String(opts.year || '').replace(/[^0-9A-Za-z·-]/g, '').slice(0, 6);
      const centerMarkup = yr
        ? `<path d="M50 20.5Q51.5 27.2 57.2 28.8Q51.5 30.4 50 37.2Q48.5 30.4 42.8 28.8Q48.5 27.2 50 20.5Z" fill="currentColor"/><text x="50" y="53.5" text-anchor="middle" font-family="Space Grotesk, Inter, sans-serif" font-weight="700" font-size="13.5" letter-spacing="0.8" fill="currentColor">${yr}</text>`
        : `<path d="M50 23Q52.4 33.8 61.5 36.5Q52.4 39.2 50 50Q47.6 39.2 38.5 36.5Q47.6 33.8 50 23Z" fill="currentColor"/>`;
      return `<svg class="laurel-icon laurel-icon--hero" width="${size}" height="${h}" viewBox="0 0 100 84" fill="none" aria-hidden="true">
        <path d="M36 68.5Q21 60.5 19 42Q18.5 22.5 36.5 15.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M64 68.5Q79 60.5 81 42Q81.5 22.5 63.5 15.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M36 68.5Q45 73.5 56 76.5M64 68.5Q55 73.5 44 76.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        <g fill="currentColor">
          <path d="M34.8 69.2Q29.0 66.5 21.5 70.0Q29.4 72.6 34.8 69.2Z"/><path d="M26.8 63.5Q21.7 58.9 12.8 60.0Q20.1 65.2 26.8 63.5Z"/><path d="M28.8 61.7Q29.5 55.8 24.2 50.1Q24.3 57.9 28.8 61.7Z"/><path d="M21.1 55.8Q17.5 49.5 8.2 47.7Q13.9 55.3 21.1 55.8Z"/><path d="M23.5 54.6Q26.1 49.0 22.6 41.6Q20.2 49.3 23.5 54.6Z"/><path d="M18.0 46.7Q16.6 39.5 8.3 34.8Q11.3 43.9 18.0 46.7Z"/><path d="M20.7 46.3Q25.0 41.7 24.1 33.5Q19.2 40.2 20.7 46.3Z"/><path d="M18.0 37.3Q19.0 30.1 12.7 23.1Q12.6 32.5 18.0 37.3Z"/><path d="M20.7 37.7Q26.2 34.7 27.9 26.8Q21.3 31.5 20.7 37.7Z"/><path d="M21.1 28.2Q24.1 22.0 20.5 13.8Q17.6 22.3 21.1 28.2Z"/><path d="M23.5 29.4Q29.3 28.4 33.2 21.7Q25.9 24.0 23.5 29.4Z"/><path d="M26.8 20.5Q31.3 15.9 30.4 7.6Q25.4 14.3 26.8 20.5Z"/><path d="M28.8 22.3Q34.2 23.1 39.6 18.3Q32.4 18.2 28.8 22.3Z"/><path d="M34.8 14.8Q39.8 12.1 41.3 4.8Q35.2 9.1 34.8 14.8Z"/><path d="M36.1 17.1Q40.5 19.3 46.4 16.6Q40.3 14.6 36.1 17.1Z"/><path d="M35.4 16.0Q40.6 16.5 45.7 12.0Q38.9 12.1 35.4 16.0Z"/>
          <path d="M65.2 69.2Q70.6 72.6 78.5 70.0Q71.0 66.5 65.2 69.2Z"/><path d="M73.2 63.5Q79.9 65.2 87.2 60.0Q78.3 58.9 73.2 63.5Z"/><path d="M71.2 61.7Q75.7 57.9 75.8 50.1Q70.5 55.8 71.2 61.7Z"/><path d="M78.9 55.8Q86.1 55.3 91.8 47.7Q82.5 49.5 78.9 55.8Z"/><path d="M76.5 54.6Q79.8 49.3 77.4 41.6Q73.9 49.0 76.5 54.6Z"/><path d="M82.0 46.7Q88.7 43.9 91.7 34.8Q83.4 39.5 82.0 46.7Z"/><path d="M79.3 46.3Q80.8 40.2 75.9 33.5Q75.0 41.7 79.3 46.3Z"/><path d="M82.0 37.3Q87.4 32.5 87.3 23.1Q81.0 30.1 82.0 37.3Z"/><path d="M79.3 37.7Q78.7 31.5 72.1 26.8Q73.8 34.7 79.3 37.7Z"/><path d="M78.9 28.2Q82.4 22.3 79.5 13.8Q75.9 22.0 78.9 28.2Z"/><path d="M76.5 29.4Q74.1 24.0 66.8 21.7Q70.7 28.4 76.5 29.4Z"/><path d="M73.2 20.5Q74.6 14.3 69.6 7.6Q68.7 15.9 73.2 20.5Z"/><path d="M71.2 22.3Q67.6 18.2 60.4 18.3Q65.8 23.1 71.2 22.3Z"/><path d="M65.2 14.8Q64.8 9.1 58.7 4.8Q60.2 12.1 65.2 14.8Z"/><path d="M63.9 17.1Q59.7 14.6 53.6 16.6Q59.5 19.3 63.9 17.1Z"/><path d="M64.6 16.0Q61.1 12.1 54.3 12.0Q59.4 16.5 64.6 16.0Z"/>
        </g>
        ${centerMarkup}
      </svg>`;
    }
    return `<svg class="laurel-icon" width="${size}" height="${h}" viewBox="0 0 100 84" fill="none" aria-hidden="true">
      <path d="M36 68.5Q21 60.5 19.5 42Q19 23 36.5 16.5M64 68.5Q79 60.5 80.5 42Q81 23 63.5 16.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M36 68.5Q46 73.8 57 77M64 68.5Q54 73.8 43 77" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      <g fill="currentColor">
        <path d="M35.2 68.5Q27.8 64.5 18.3 69.4Q28.3 73.2 35.2 68.5Z"/><path d="M23.0 57.4Q18.3 49.6 6.5 48.8Q13.8 58.0 23.0 57.4Z"/><path d="M25.6 55.9Q28.7 48.7 23.3 40.1Q20.6 49.9 25.6 55.9Z"/><path d="M18.5 42.0Q18.7 32.7 9.0 25.6Q10.3 37.5 18.5 42.0Z"/><path d="M21.5 42.0Q28.1 37.4 28.1 27.1Q20.5 34.1 21.5 42.0Z"/><path d="M23.0 26.6Q27.9 19.3 23.7 8.8Q18.7 18.9 23.0 26.6Z"/><path d="M25.6 28.1Q33.1 27.8 38.3 19.6Q28.8 21.2 25.6 28.1Z"/><path d="M35.2 15.5Q42.1 12.3 43.7 2.5Q35.4 7.9 35.2 15.5Z"/><path d="M35.9 16.8Q42.8 18.0 49.3 11.8Q40.3 11.5 35.9 16.8Z"/>
        <path d="M64.8 68.5Q71.7 73.2 81.7 69.4Q72.2 64.5 64.8 68.5Z"/><path d="M77.0 57.4Q86.2 58.0 93.5 48.8Q81.7 49.6 77.0 57.4Z"/><path d="M74.4 55.9Q79.4 49.9 76.7 40.1Q71.3 48.7 74.4 55.9Z"/><path d="M81.5 42.0Q89.7 37.5 91.0 25.6Q81.3 32.7 81.5 42.0Z"/><path d="M78.5 42.0Q79.5 34.1 71.9 27.1Q71.9 37.4 78.5 42.0Z"/><path d="M77.0 26.6Q81.3 18.9 76.3 8.8Q72.1 19.3 77.0 26.6Z"/><path d="M74.4 28.1Q71.2 21.2 61.7 19.6Q66.9 27.8 74.4 28.1Z"/><path d="M64.8 15.5Q64.6 7.9 56.3 2.5Q57.9 12.3 64.8 15.5Z"/><path d="M64.1 16.8Q59.7 11.5 50.7 11.8Q57.2 18.0 64.1 16.8Z"/>
        <path d="M50 26Q52.6 37 62 40Q52.6 43 50 54Q47.4 43 38 40Q47.4 37 50 26Z"/>
      </g>
    </svg>`;
  },

  resolveMediaUrl(path) {
    if (!path) return '';
    if (/^(https?:|data:|blob:|\/)/i.test(path)) return path;
    if (typeof MEDIA_INLINE !== 'undefined' && MEDIA_INLINE[path]) {
      return MEDIA_INLINE[path];
    }
    return path;
  }
};
