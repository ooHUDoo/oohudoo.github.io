/* ============================================================================
   MAIN APPLICATION ORCHESTRATOR, ROUTER, LOADING CHOREOGRAPHY & 120FPS LOOP
   ============================================================================ */
(() => {
  'use strict';

  const s = App.state;
  s.filtered = App.getVisibleProjects().slice();

  // DOM References
  const topBar = document.getElementById('top-bar');
  const brandHomeBtn = document.getElementById('brand-home-btn');
  const navBtns = document.querySelectorAll('.nav-btn');
  const langBtn = document.getElementById('lang-btn');
  const modeSwitch = document.getElementById('mode-switch');
  const modeBtns = modeSwitch.querySelectorAll('.mode-switch__btn');
  const detailBackBtn = document.getElementById('detail-back-btn');
  const themeBtns = document.querySelectorAll('.theme-btn');
  const catTabs = document.querySelectorAll('.cat-tab');
  const replayLoadingBtn = document.getElementById('replay-loading-btn');
  const homeExploreBtn = document.getElementById('home-explore-btn');

  const scrollHint = document.getElementById('scroll-hint');
  const scrollHintText = document.getElementById('scroll-hint-text');
  const opticsWrap = document.getElementById('optics-wrap');
  const opticsToggle = document.getElementById('optics-toggle');
  const openLiquidLabBtn = document.getElementById('open-liquid-lab-btn');

  // Loading UI Refs
  const loadingUI = document.getElementById('loading-ui');
  const loadingPercentEl = document.getElementById('loading-percent');
  const loadingPhaseEl = document.getElementById('loading-phase');
  const loadingArcCircle = document.getElementById('loading-arc-circle');
  const loadingArcWrap = document.getElementById('loading-arc-wrap');
  const holdLiquidBtn = document.getElementById('hold-liquid-btn');
  const enterSiteBtn = document.getElementById('enter-site-btn');
  const morphPillBtns = document.querySelectorAll('#morph-pills .pill-btn');

  // Cursor Refs
  const cursorRoot = document.getElementById('cursor-root');
  const cursorTitle = document.getElementById('cursor-title');
  const cursorRole = document.getElementById('cursor-role');
  const cursorAward = document.getElementById('cursor-award');

  const ARC_CIRCUMFERENCE = 2 * Math.PI * 168;
  const INTRO_KEY = 'director_lab_intro_seen_v2';

  /* ==========================================================================
     1. ROUTING (HOME / WORKS / DETAIL / INFO) — ZERO RE-LOADING ON IN-APP NAV
     ========================================================================== */
  function setRoute(nextRoute, opts = {}) {
    if (s.route === 'detail' && nextRoute !== 'detail') {
      App.Detail.cleanup();
    }

    s.route = nextRoute;
    document.documentElement.dataset.route = nextRoute;
    document.body.dataset.route = nextRoute;
    document.body.classList.toggle('allow-select', nextRoute === 'detail' || nextRoute === 'info');

    // Sync active primary nav button
    navBtns.forEach((b) => {
      const target = b.dataset.nav;
      const active = target === nextRoute || (nextRoute === 'detail' && target === 'works');
      b.classList.toggle('is-active', active);
    });

    // Clear hover capsules on route transition
    s.hoveredSwarmIndex = -1;
    s.hoveredGridIndex = -1;
    cursorRoot.classList.remove('is-card-hover', 'is-awarded', 'is-award-silver');
    opticsWrap.classList.remove('is-open');

    if (nextRoute === 'home') {
      document.body.dataset.chrome = 'acid';
      App.Works.setListVisible(false);
      if (!opts.skipHash) updateHash('#home');
    } else if (nextRoute === 'works') {
      document.body.dataset.chrome = 'acid';
      s.scrollTarget = 0;
      s.scrollCurrent = 0;
      s.scrollVel = 0;
      if (opts.mode) setWorksMode(opts.mode, true);
      App.Works.setListVisible(s.worksMode === 'list');
      App.Works.buildGridLayout();
      if (s.worksMode === 'list') App.Works.buildListDOM(openProject);
      if (!opts.skipHash) updateHash(s.worksMode === 'list' ? '#works/list' : '#works');
    } else if (nextRoute === 'detail') {
      const proj = opts.project || s.activeProject || PROJECTS[0];
      App.Works.setListVisible(false);
      App.Detail.render(proj, (nextProj) => openProject(nextProj));
      if (!opts.skipHash) updateHash(`#project/${proj.id}`);
    } else if (nextRoute === 'info') {
      document.body.dataset.chrome = 'dark';
      App.Works.setListVisible(false);
      App.Info.render();
      if (!opts.skipHash) updateHash('#info');
    }

    updateScrollHint();
  }

  function openProject(project) {
    setRoute('detail', { project });
  }

  function updateHash(hash) {
    if (window.location.hash !== hash) {
      history.replaceState(null, '', hash);
    }
  }

  function parseInitialRoute() {
    const h = (window.location.hash || '').replace(/^#/, '');
    if (h.startsWith('project/')) {
      const id = h.slice('project/'.length);
      const found = PROJECTS.find((p) => p.id === id);
      if (found) return { route: 'detail', project: found };
    }
    if (h === 'works/list') return { route: 'works', mode: 'list' };
    if (h === 'works' || h === 'works/grid') return { route: 'works', mode: 'grid' };
    if (h === 'info') return { route: 'info' };
    return { route: 'home' };
  }

  /* ==========================================================================
     2. BILINGUAL I18N, WORKS MODE & FILTERING
     ========================================================================== */
  function applyI18n() {
    document.body.dataset.lang = s.lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      const text = App.t(key);
      if (text) el.textContent = text;
    });

    holdLiquidBtn.textContent = s.loadingStage === 'hold' ? App.t('holdingLiquid') : App.t('holdLiquid');
    updateScrollHint();

    if (s.route === 'works' && s.worksMode === 'list') {
      App.Works.buildListDOM(openProject);
    } else if (s.route === 'detail' && s.activeProject) {
      App.Detail.render(s.activeProject, openProject);
    } else if (s.route === 'info') {
      App.Info.render();
    }

    if (s.pdfOpen && App.PDF) {
      App.PDF.open();
    }
  }

  function updateCatCounts() {
    const pool = App.getVisibleProjects();
    const counts = { all: pool.length, film: 0, stage: 0, exp: 0, awards: 0 };
    pool.forEach((p) => {
      if (counts[p.cat] !== undefined) counts[p.cat]++;
      if (App.isAwarded(p)) counts.awards++;
    });
    catTabs.forEach((tab) => {
      const cat = tab.dataset.cat;
      const count = counts[cat] || 0;
      const countEl = tab.querySelector('.cat-tab__count');
      if (countEl) countEl.textContent = String(count);
      if (cat === 'awards') {
        tab.style.display = count === 0 ? 'none' : '';
      }
    });
  }

  function updateScrollHint() {
    if (s.route === 'home') {
      scrollHintText.textContent = App.t('hintHome');
    } else if (s.route === 'works') {
      scrollHintText.textContent = s.worksMode === 'grid' ? App.t('hintGrid') : App.t('hintList');
    }
  }

  function setWorksMode(nextMode, silent = false) {
    s.worksMode = nextMode;
    modeSwitch.dataset.mode = nextMode;
    modeBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.mode === nextMode));

    s.scrollTarget = 0;
    s.scrollCurrent = 0;
    s.scrollVel = 0;
    s.hoveredGridIndex = -1;
    cursorRoot.classList.remove('is-card-hover');

    if (s.route === 'works') {
      if (nextMode === 'list') {
        App.Works.setListVisible(true);
        App.Works.buildListDOM(openProject);
      } else {
        App.Works.setListVisible(false);
        App.Works.buildGridLayout();
      }
      if (!silent) updateHash(nextMode === 'list' ? '#works/list' : '#works');
      updateScrollHint();
    }
  }

  function setCategory(cat) {
    s.category = cat;
    catTabs.forEach((t) => t.classList.toggle('is-active', t.dataset.cat === cat));
    const pool = App.getVisibleProjects();
    s.filtered = cat === 'all'
      ? pool.slice()
      : cat === 'awards'
        ? pool.filter((p) => App.isAwarded(p))
        : pool.filter((p) => p.cat === cat);
    s.scrollTarget = 0;
    s.scrollCurrent = 0;
    s.hoveredGridIndex = -1;
    App.Works.dismissAllListPreviews(1);

    App.Works.buildGridLayout();
    if (s.route === 'works' && s.worksMode === 'list') {
      App.Works.buildListDOM(openProject);
    }
  }

  /* ==========================================================================
     3. LOADING SEQUENCE & 3D LIQUID MORPH STUDIO CHOREOGRAPHY
     ========================================================================== */
  function revealSiteImmediately() {
    s.loadingStage = 'done';
    s.loadingProgress = 1;
    s.burstProgress = 1;
    s.entrySpring = 1;
    loadingUI.classList.add('is-hidden');
    document.body.classList.remove('loading-active');
    document.body.classList.add('site-ready');
    topBar.classList.add('is-visible');
    scrollHint.classList.add('is-visible');
    opticsWrap.classList.add('is-visible');
  }

  function startLoadingSequence(holdImmediately = false, targetRoute = 'home') {
    if (s.route !== targetRoute) {
      setRoute(targetRoute, { skipHash: targetRoute !== 'home' });
    }
    document.body.classList.add('loading-active');
    document.body.classList.remove('site-ready');
    opticsWrap.classList.remove('is-open', 'is-visible');
    topBar.classList.remove('is-visible');
    scrollHint.classList.remove('is-visible');
    cursorRoot.classList.remove('is-card-hover');

    loadingUI.classList.remove('is-hidden');
    s.loadingProgress = holdImmediately ? 0.68 : 0;
    s.inhaleProgress = 0;
    s.burstProgress = 0;
    s.entrySpring = 0;
    s.stageStartTime = performance.now();

    if (holdImmediately) {
      s.loadingStage = 'hold';
      loadingUI.classList.add('is-holding');
      loadingPercentEl.textContent = 'LAB';
      loadingPhaseEl.textContent = App.t('phaseInspect');
      holdLiquidBtn.textContent = App.t('holdingLiquid');
      holdLiquidBtn.classList.add('is-active');
    } else {
      s.loadingStage = 'loading';
      loadingUI.classList.remove('is-holding');
      holdLiquidBtn.textContent = App.t('holdLiquid');
      holdLiquidBtn.classList.remove('is-active');
    }
  }

  function triggerRippleBurst() {
    if (s.loadingStage === 'inhale' || s.loadingStage === 'burst' || s.loadingStage === 'done') return;
    s.loadingStage = 'inhale';
    s.stageStartTime = performance.now();
    loadingUI.classList.remove('is-holding');
    holdLiquidBtn.classList.remove('is-active');
  }

  function updateLoadingChoreography(now, dt) {
    if (s.loadingStage === 'loading') {
      const elapsed = (now - s.stageStartTime) / 1800;
      const t = Math.min(1, elapsed);
      const eased = 1 - Math.pow(1 - t, 2.35);
      s.loadingProgress = eased * 0.84;

      loadingPercentEl.textContent = String(Math.round(s.loadingProgress * 100)).padStart(2, '0') + '%';
      loadingPhaseEl.textContent = App.t('phaseSynth');
      loadingArcCircle.style.strokeDashoffset = (ARC_CIRCUMFERENCE * (1 - s.loadingProgress)).toFixed(2);
      loadingArcWrap.style.transform = `translate(-50%, -50%) rotate(${(now * 0.012) % 360}deg)`;

      if (t >= 1) {
        s.loadingStage = 'inhale';
        s.stageStartTime = now;
      }
    } else if (s.loadingStage === 'hold') {
      const wavePct = 0.72 + Math.sin(now * 0.0012) * 0.14;
      loadingArcCircle.style.strokeDashoffset = (ARC_CIRCUMFERENCE * (1 - wavePct)).toFixed(2);
      loadingArcWrap.style.transform = `translate(-50%, -50%) rotate(${(now * 0.01) % 360}deg)`;
    } else if (s.loadingStage === 'inhale') {
      const t = Math.min(1, (now - s.stageStartTime) / 360);
      const eased = t * t * (3 - 2 * t);
      s.inhaleProgress = eased;
      s.loadingProgress = 0.84 + eased * 0.16;

      loadingPercentEl.textContent = String(Math.round(s.loadingProgress * 100)).padStart(2, '0') + '%';
      loadingPhaseEl.textContent = App.t('phaseInhale');
      loadingArcCircle.style.strokeDashoffset = (ARC_CIRCUMFERENCE * (1 - s.loadingProgress)).toFixed(2);
      loadingArcWrap.style.transform = `translate(-50%, -50%) scale(${(1 - eased * 0.18).toFixed(3)}) rotate(${(now * 0.04) % 360}deg)`;

      if (t >= 1) {
        s.loadingStage = 'burst';
        s.stageStartTime = now;
        loadingPhaseEl.textContent = App.t('phaseBurst');
        loadingUI.classList.add('is-hidden');
      }
    } else if (s.loadingStage === 'burst') {
      const t = Math.min(1, (now - s.stageStartTime) / 900);
      s.burstProgress = t;
      // Centrifugal shockwave launches Home Swarm cards radially outward into flight!
      s.entrySpring = Math.min(1, Math.pow(Math.max(0, (t - 0.06) / 0.94), 0.52));

      if (t > 0.42) {
        topBar.classList.add('is-visible');
        scrollHint.classList.add('is-visible');
        opticsWrap.classList.add('is-visible');
        document.body.classList.add('site-ready');
      }
      if (t >= 1) {
        s.loadingStage = 'done';
        s.entrySpring = 1;
        document.body.classList.remove('loading-active');
        document.body.classList.add('site-ready');
        try { sessionStorage.setItem(INTRO_KEY, '1'); } catch (_) {}
      }
    } else {
      s.entrySpring += (1 - s.entrySpring) * Math.min(1, dt * 8);
    }

    s.liquidYaw += (s.liquidTargetYaw - s.liquidYaw) * Math.min(1, dt * 7);
    s.liquidPitch += (s.liquidTargetPitch - s.liquidPitch) * Math.min(1, dt * 7);
  }

  /* ==========================================================================
     4. WIRE UI EVENTS
     ========================================================================== */
  brandHomeBtn.addEventListener('click', () => setRoute('home'));
  homeExploreBtn.addEventListener('click', () => setRoute('works'));
  detailBackBtn.addEventListener('click', () => setRoute('works'));

  navBtns.forEach((btn) => {
    btn.addEventListener('click', () => setRoute(btn.dataset.nav));
  });

  langBtn.addEventListener('click', () => {
    s.lang = s.lang === 'en' ? 'zh' : 'en';
    applyI18n();
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => setWorksMode(btn.dataset.mode));
  });

  themeBtns.forEach((btn) => {
    btn.addEventListener('click', () => App.Detail.applyTheme(btn.dataset.theme));
  });

  catTabs.forEach((tab) => tab.addEventListener('click', () => setCategory(tab.dataset.cat)));

  opticsToggle.addEventListener('click', () => opticsWrap.classList.toggle('is-open'));

  replayLoadingBtn.addEventListener('click', () => startLoadingSequence(false, 'home'));
  openLiquidLabBtn.addEventListener('click', () => startLoadingSequence(true, s.route === 'works' ? 'works' : 'home'));

  holdLiquidBtn.addEventListener('click', () => {
    if (s.loadingStage === 'hold') {
      triggerRippleBurst();
    } else if (s.loadingStage === 'loading') {
      s.loadingStage = 'hold';
      loadingUI.classList.add('is-holding');
      holdLiquidBtn.classList.add('is-active');
      holdLiquidBtn.textContent = App.t('holdingLiquid');
      loadingPercentEl.textContent = 'LAB';
      loadingPhaseEl.textContent = App.t('phaseInspect');
    }
  });

  enterSiteBtn.addEventListener('click', triggerRippleBurst);
  morphPillBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      s.morphMode = parseFloat(btn.dataset.morph);
      morphPillBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  // Live Optics Lab Sliders
  const bindSlider = (id, valId, prop) => {
    const input = document.getElementById(id);
    const label = document.getElementById(valId);
    input.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      s[prop] = v;
      label.textContent = v.toFixed(2);
    });
  };
  bindSlider('slider-swarm', 'val-swarm', 'swarmSpeed');
  bindSlider('slider-ripple', 'val-ripple', 'rippleIntensity');
  bindSlider('slider-fisheye', 'val-fisheye', 'fisheyeStrength');
  bindSlider('slider-chroma', 'val-chroma', 'chromaticStrength');
  bindSlider('slider-inertia', 'val-inertia', 'listWaveInertia');

  /* ==========================================================================
     5. POINTER, MAGNETIC CURSOR, DRAG STEERING & SCROLL INPUT
     ========================================================================== */
  const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (isFinePointer) document.body.classList.add('custom-cursor-active');

  function updateGlassSpecular(e) {
    const el = e.target && e.target.closest ? e.target.closest('.liquid-glass') : null;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      el.style.setProperty('--my', `${e.clientY - rect.top}px`);
    }
  }

  window.addEventListener('mousemove', (e) => {
    s.mouseX = e.clientX;
    s.mouseY = e.clientY;
    s.pointerNormX = (e.clientX / s.width) * 2 - 1;
    s.pointerNormY = -((e.clientY / s.height) * 2 - 1);
    s.pointerActive = true;

    if (isFinePointer) {
      cursorRoot.classList.add('is-visible');
      const overUI = !!(e.target && e.target.closest && e.target.closest('a, button, input, .pdf-card, .top-bar__capsule, .optics-panel, .loading-controls, .compare-knob, .cinema-scrub'));
      cursorRoot.classList.toggle('is-ui-hover', overUI);
    }

    updateGlassSpecular(e);

    if (s.isDraggingLiquid) {
      const dx = e.clientX - s.dragLastX;
      const dy = e.clientY - s.dragLastY;
      s.liquidTargetYaw += dx * 0.0085;
      s.liquidTargetPitch = Math.max(-1.2, Math.min(1.2, s.liquidTargetPitch + dy * 0.0085));
      s.dragLastX = e.clientX;
      s.dragLastY = e.clientY;
    } else if (s.isDraggingSwarm) {
      const dx = e.clientX - s.dragLastX;
      const dy = e.clientY - s.dragLastY;
      if (Math.hypot(dx, dy) > 3) s.swarmDragMoved = true;
      s.swarmTargetYaw += dx * 0.0055;
      s.swarmTargetPitch = Math.max(-0.75, Math.min(0.75, s.swarmTargetPitch + dy * 0.0045));
      s.dragLastX = e.clientX;
      s.dragLastY = e.clientY;
    }
  });

  window.addEventListener('mousedown', (e) => {
    if (s.pdfOpen) return;
    if (e.target.closest('button, input, .top-bar__capsule, .optics-toggle, .optics-panel, #pdf-modal')) return;
    if (s.loadingStage === 'hold' || s.loadingStage === 'loading') {
      s.isDraggingLiquid = true;
      s.dragLastX = e.clientX;
      s.dragLastY = e.clientY;
    } else if (s.route === 'home' && s.loadingStage === 'done') {
      s.isDraggingSwarm = true;
      s.swarmDragMoved = false;
      s.dragLastX = e.clientX;
      s.dragLastY = e.clientY;
    }
  });

  window.addEventListener('mouseup', () => {
    s.isDraggingLiquid = false;
    s.isDraggingSwarm = false;
  });

  // Click on Home Swarm card OR Works Grid card opens full Director Detail Page!
  window.addEventListener('click', (e) => {
    if (Date.now() - (s.lastTouchTapTs || 0) < 500 || Date.now() - (s.lastTouchScrollTs || 0) < 400) return;
    if (s.loadingStage !== 'done' || s.stillModalOpen || s.pdfOpen) return;
    if (e.target.closest('.top-bar__capsule, .optics-toggle, .optics-panel, #home-hud button, #detail-view, #info-view, #still-modal, #pdf-modal')) return;

    if (s.route === 'home') {
      if (s.swarmDragMoved) {
        s.swarmDragMoved = false;
        return;
      }
      const hitId = App.HomeSwarm.hitTest(e.clientX, e.clientY);
      if (hitId !== -1) {
        const agent = App.HomeSwarm.getAgent(hitId);
        if (agent) openProject(agent.project);
      }
    } else if (s.route === 'works' && s.worksMode === 'grid') {
      const hitIdx = App.Works.hitTestGrid(e.clientX, e.clientY, isFinePointer ? 0 : 18);
      const cards = App.Works.getGridCards();
      if (hitIdx !== -1 && cards[hitIdx]) {
        openProject(cards[hitIdx].project);
      }
    }
  });

  // Smooth Wheel Scrolling ONLY for Works Grid & List (yields cleanly to native Detail/Info/PDF scroll!)
  window.addEventListener(
    'wheel',
    (e) => {
      if (s.pdfOpen || (e.target && e.target.closest && e.target.closest('#pdf-modal'))) return;
      if (s.loadingStage !== 'done' || s.route !== 'works') return;
      e.preventDefault();
      const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      s.scrollTarget = Math.max(0, Math.min(s.scrollMax, s.scrollTarget + delta * 1.08));
    },
    { passive: false }
  );

  // Touch support: immediate gesture capture in Works/Home, clean tap vs scroll, flick momentum & ghost-click suppression
  const TAP_SLOP_PX = 14;
  const SCROLL_DEADZONE_PX = 7;
  let touchStartX = 0, touchStartY = 0, touchLastX = 0, touchLastY = 0;
  let touchStartScroll = 0;
  let touchMoved = false;
  let touchActiveInWorks = false;
  let touchScrollingWorks = false;
  let touchStartTarget = null;
  let touchVelY = 0;
  let touchLastMoveTs = 0;

  function isTouchBlockedUI(target) {
    return !!(
      target &&
      target.closest &&
      target.closest('.top-bar__capsule, .optics-toggle, .optics-panel, #home-hud button, #detail-view, #info-view, #still-modal, #pdf-modal')
    );
  }

  window.addEventListener(
    'touchstart',
    (e) => {
      if (!e.touches || e.touches.length !== 1) {
        touchMoved = true;
        touchActiveInWorks = false;
        touchScrollingWorks = false;
        return;
      }
      const t = e.touches[0];
      touchStartX = touchLastX = t.clientX;
      touchStartY = touchLastY = t.clientY;
      touchStartTarget = e.target;
      touchMoved = false;
      touchActiveInWorks = false;
      touchScrollingWorks = false;
      touchVelY = 0;
      touchLastMoveTs = performance.now();

      if ((s.loadingStage === 'hold' || s.loadingStage === 'loading') && !e.target.closest('button')) {
        s.isDraggingLiquid = true;
      } else if (s.route === 'home' && s.loadingStage === 'done' && !isTouchBlockedUI(e.target)) {
        s.isDraggingSwarm = true;
        s.swarmDragMoved = false;
      } else if (
        s.route === 'works' &&
        s.loadingStage === 'done' &&
        !s.pdfOpen &&
        !s.stillModalOpen &&
        !isTouchBlockedUI(e.target) &&
        !(e.target && e.target.closest && e.target.closest('input'))
      ) {
        touchActiveInWorks = true;
        // Freeze residual scroll momentum immediately on finger-down so both swipes and taps start cleanly
        s.scrollTarget = s.scrollCurrent;
        touchStartScroll = s.scrollCurrent;
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      const now = performance.now();
      const dx = t.clientX - touchLastX;
      const dy = t.clientY - touchLastY;
      const totalDy = t.clientY - touchStartY;
      const totalDist = Math.hypot(t.clientX - touchStartX, totalDy);

      if (totalDist > TAP_SLOP_PX) touchMoved = true;

      if (s.isDraggingLiquid) {
        if (e.cancelable) e.preventDefault();
        s.liquidTargetYaw += dx * 0.01;
        s.liquidTargetPitch = Math.max(-1.2, Math.min(1.2, s.liquidTargetPitch + dy * 0.01));
      } else if (s.isDraggingSwarm) {
        if (e.cancelable) e.preventDefault();
        if (totalDist > SCROLL_DEADZONE_PX) {
          s.swarmDragMoved = true;
          s.swarmTargetYaw += dx * 0.008;
          s.swarmTargetPitch = Math.max(-0.75, Math.min(0.75, s.swarmTargetPitch + dy * 0.006));
        }
      } else if (touchActiveInWorks && s.route === 'works' && !s.pdfOpen && s.loadingStage === 'done') {
        // Claim gesture on the very first touchmove so iOS Safari / mobile browsers never hijack or cancel scroll
        if (e.cancelable) e.preventDefault();
        if (!touchScrollingWorks && (Math.abs(totalDy) > SCROLL_DEADZONE_PX || totalDist > 9)) {
          touchScrollingWorks = true;
          touchMoved = true;
        }
        if (touchScrollingWorks) {
          s.scrollTarget = Math.max(0, Math.min(s.scrollMax, touchStartScroll - totalDy * 1.35));
          const dtMs = Math.max(4, now - touchLastMoveTs);
          const instVel = dy / dtMs; // px per ms
          touchVelY = touchVelY * 0.4 + instVel * 0.6;
        }
      }

      touchLastX = t.clientX;
      touchLastY = t.clientY;
      touchLastMoveTs = now;
    },
    { passive: false }
  );

  window.addEventListener(
    'touchend',
    (e) => {
      const wasScrollingWorks = touchScrollingWorks;
      s.isDraggingLiquid = false;
      s.isDraggingSwarm = false;
      touchActiveInWorks = false;
      touchScrollingWorks = false;

      if (wasScrollingWorks) {
        s.lastTouchScrollTs = Date.now();
        // Apply gentle inertial flick if finger lifted while still in motion
        if (performance.now() - touchLastMoveTs < 100 && Math.abs(touchVelY) > 0.12) {
          s.scrollTarget = Math.max(0, Math.min(s.scrollMax, s.scrollTarget - touchVelY * 180));
        }
        return;
      }

      if (!touchMoved && s.loadingStage === 'done' && !s.pdfOpen && !s.stillModalOpen) {
        if (isTouchBlockedUI(touchStartTarget) || isTouchBlockedUI(e.target)) return;

        const changed = e.changedTouches && e.changedTouches[0];
        const tapX = changed ? changed.clientX : touchLastX;
        const tapY = changed ? changed.clientY : touchLastY;

        if (s.route === 'home') {
          let hitId = App.HomeSwarm.hitTest(tapX, tapY);
          if (hitId === -1) hitId = App.HomeSwarm.hitTest(touchStartX, touchStartY);
          const agent = hitId !== -1 ? App.HomeSwarm.getAgent(hitId) : null;
          if (agent) {
            s.lastTouchTapTs = Date.now();
            if (e.cancelable) e.preventDefault();
            openProject(agent.project);
          }
        } else if (s.route === 'works' && s.worksMode === 'grid') {
          let hitIdx = App.Works.hitTestGrid(tapX, tapY, 22);
          if (hitIdx === -1) hitIdx = App.Works.hitTestGrid(touchStartX, touchStartY, 22);
          const cards = App.Works.getGridCards();
          if (hitIdx !== -1 && cards[hitIdx]) {
            s.lastTouchTapTs = Date.now();
            if (e.cancelable) e.preventDefault();
            openProject(cards[hitIdx].project);
          }
        } else if (s.route === 'works' && s.worksMode === 'list') {
          let rowEl = touchStartTarget && touchStartTarget.closest ? touchStartTarget.closest('.list-row') : null;
          if (!rowEl && document.elementFromPoint) {
            const ptEl = document.elementFromPoint(tapX, tapY);
            rowEl = ptEl && ptEl.closest ? ptEl.closest('.list-row') : null;
          }
          const proj = App.Works.getListProjectByRow(rowEl);
          if (proj) {
            s.lastTouchTapTs = Date.now();
            if (e.cancelable) e.preventDefault();
            openProject(proj);
          }
        }
      }
    },
    { passive: false }
  );

  window.addEventListener('touchcancel', () => {
    s.isDraggingLiquid = false;
    s.isDraggingSwarm = false;
    touchActiveInWorks = false;
    touchScrollingWorks = false;
    touchMoved = true;
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (s.pdfOpen) {
      if (e.key === 'Escape' && App.PDF) App.PDF.close();
      return;
    }
    if (s.stillModalOpen) {
      if (e.key === 'Escape') App.Detail.closeStillModal();
      else if (e.key === 'ArrowRight') App.Detail.stepStill(1);
      else if (e.key === 'ArrowLeft') App.Detail.stepStill(-1);
      return;
    }
    if (e.key === 'Escape' && s.route === 'detail') {
      setRoute('works');
      return;
    }
    if (s.route === 'works' && s.loadingStage === 'done') {
      if (e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        s.scrollTarget = Math.min(s.scrollMax, s.scrollTarget + s.height * 0.45);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        s.scrollTarget = Math.max(0, s.scrollTarget - s.height * 0.45);
      }
    }
  });

  window.addEventListener('hashchange', () => {
    const parsed = parseInitialRoute();
    setRoute(parsed.route, { mode: parsed.mode, project: parsed.project, skipHash: true });
  });

  /* ==========================================================================
     6. MAGNETIC RING CURSOR + LIQUID GLASS HOVER PILL (HOME SWARM & WORKS GRID)
     ========================================================================== */
  function updateMagneticCursor(dt) {
    if (!isFinePointer || !s.pointerActive) return;

    const ease = Math.min(1, dt * 16);
    s.cursorX += (s.mouseX - s.cursorX) * ease;
    s.cursorY += (s.mouseY - s.cursorY) * ease;

    cursorRoot.style.transform = `translate3d(${s.cursorX.toFixed(1)}px, ${s.cursorY.toFixed(1)}px, 0)`;
    cursorRoot.classList.toggle('flip-left', s.cursorX > s.width - 280);

    if (s.loadingStage !== 'done' || s.stillModalOpen || s.pdfOpen) {
      cursorRoot.classList.remove('is-card-hover', 'is-awarded', 'is-award-silver');
      return;
    }

    function applyCursorProject(p) {
      if (!p) {
        cursorRoot.classList.remove('is-card-hover', 'is-awarded', 'is-award-silver');
        return;
      }
      cursorTitle.textContent = p[s.lang] || p.zh || p.en;
      cursorRole.textContent = ((p.roles && p.roles[s.lang]) || (p.roles && (p.roles.zh || p.roles.en)) || []).join(' · ');
      const awards = App.getAwards(p);
      if (awards.length && cursorAward) {
        cursorAward.textContent = '✦ ' + App.formatAwardShort(awards[0]);
        cursorRoot.classList.add('is-awarded');
        cursorRoot.classList.toggle('is-award-silver', App.getAwardMetal(awards[0]) === 'silver');
      } else {
        if (cursorAward) cursorAward.textContent = '';
        cursorRoot.classList.remove('is-awarded', 'is-award-silver');
      }
      cursorRoot.classList.add('is-card-hover');
    }

    if (s.route === 'home') {
      const hitId = App.HomeSwarm.hitTest(s.mouseX, s.mouseY);
      if (hitId !== s.hoveredSwarmIndex) {
        s.hoveredSwarmIndex = hitId;
        const agent = hitId !== -1 ? App.HomeSwarm.getAgent(hitId) : null;
        applyCursorProject(agent ? agent.project : null);
      }
    } else if (s.route === 'works' && s.worksMode === 'grid') {
      const hitIdx = App.Works.hitTestGrid(s.mouseX, s.mouseY);
      if (hitIdx !== s.hoveredGridIndex) {
        s.hoveredGridIndex = hitIdx;
        const cards = App.Works.getGridCards();
        applyCursorProject(hitIdx !== -1 && cards[hitIdx] ? cards[hitIdx].project : null);
      }
    } else {
      s.hoveredSwarmIndex = -1;
      s.hoveredGridIndex = -1;
      cursorRoot.classList.remove('is-card-hover', 'is-awarded', 'is-award-silver');
    }
  }

  /* ==========================================================================
     7. RESIZE & MAIN 60–120FPS ANIMATION LOOP
     ========================================================================== */
  function resize() {
    const glCanvas = document.getElementById('gl-canvas');
    s.width = (glCanvas && glCanvas.clientWidth) || window.innerWidth;
    s.height = (glCanvas && glCanvas.clientHeight) || window.innerHeight;
    s.dpr = Math.min(window.devicePixelRatio || 1, 2);

    App.GL.resize(s.width, s.height, s.dpr);
    App.Works.buildGridLayout();
    if (s.route === 'works' && s.worksMode === 'list') {
      App.Works.measureListLayout();
    }
  }
  window.addEventListener('resize', resize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resize);
  }

  let lastTime = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const timeSec = now * 0.001;

    s.smoothPointerX += (s.pointerNormX - s.smoothPointerX) * Math.min(1, dt * 6);
    s.smoothPointerY += (s.pointerNormY - s.smoothPointerY) * Math.min(1, dt * 6);

    // Virtual inertial scroll update (Works)
    const prevScroll = s.scrollCurrent;
    const scrollLerp = 1 - Math.exp(-8.8 * dt);
    s.scrollCurrent += (s.scrollTarget - s.scrollCurrent) * scrollLerp;
    const rawVel = (s.scrollCurrent - prevScroll) / (dt * 60);
    s.scrollVel += (rawVel - s.scrollVel) * Math.min(1, dt * 16);

    s.velHistoryIdx = (s.velHistoryIdx + 1) % s.velHistory.length;
    s.velHistory[s.velHistoryIdx] = s.scrollVel;

    // Step Loading & 3D Liquid Studio
    updateLoadingChoreography(now, dt);

    // Step Home 3D Swarm when Home is visible (including during burst!)
    const showGLSpace = (s.route === 'home' || s.route === 'works') && (s.loadingStage === 'burst' || s.loadingStage === 'done');
    if (s.route === 'home' && (s.loadingStage === 'burst' || s.loadingStage === 'done')) {
      App.HomeSwarm.step(dt);
    }

    // Step Works List Per-Character Wave Physics
    if (s.route === 'works' && s.worksMode === 'list') {
      App.Works.updateListWavePhysics(dt);
    }

    // Step Detail Page live synchronized comparison canvases
    if (s.route === 'detail') {
      App.Detail.tick(dt);
    }

    // Step Magnetic Ring Cursor
    updateMagneticCursor(dt);

    // UNIFIED SINGLE-CANVAS WEBGL RENDER PIPELINE
    if (showGLSpace) {
      App.GL.renderBackground(timeSec);
      if (s.route === 'home') {
        App.GL.renderSwarm(App.HomeSwarm.getDrawList(), timeSec);
      } else if (s.worksMode === 'grid') {
        App.GL.renderGrid(App.Works.getGridCards(), dt);
      } else {
        App.GL.renderListPreviews(dt);
      }
    }
    App.GL.renderLiquidOverlay(timeSec);

    requestAnimationFrame(tick);
  }

  /* ==========================================================================
     8. BOOTSTRAP
     ========================================================================== */
  const glReady = App.GL.init();
  App.HomeSwarm.init();
  App.Works.init();
  App.Detail.init();
  App.Info.init();
  App.PDF.init();

  resize();
  updateCatCounts();
  const initial = parseInitialRoute();
  setRoute(initial.route, { mode: initial.mode, project: initial.project, skipHash: true });
  applyI18n();

  const introSeen = (() => {
    try { return sessionStorage.getItem(INTRO_KEY) === '1'; } catch (_) { return false; }
  })();
  const forceIntro = window.location.search.includes('intro=1');

  if (glReady && initial.route === 'home' && (!introSeen || forceIntro)) {
    startLoadingSequence(false, 'home');
  } else {
    revealSiteImmediately();
  }

  requestAnimationFrame(tick);
})();
