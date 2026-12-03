/* ============================================================================
   WORKS ENGINE: ORGANIC CONSTELLATION GRID (TRUE SPHERICAL FISHEYE)
   + BORDERLESS HUMANIST LIST (PER-CHAR WAVE INERTIA & REVERSE-FISHEYE PREVIEW)
   ============================================================================ */
App.Works = (() => {
  let gridCards = [];
  let listRowsData = [];
  let gridScrollLayer, gridScrollSpacer;
  let listLayer, listTrack;

  function init() {
    gridScrollLayer = document.getElementById('grid-scroll-layer');
    gridScrollSpacer = document.getElementById('grid-scroll-spacer');
    listLayer = document.getElementById('list-layer');
    listTrack = document.getElementById('list-track');

    listTrack.addEventListener('mouseleave', () => {
      const s = App.state;
      if (s.route !== 'works' || s.worksMode !== 'list') return;
      s.hoveredListIndex = -1;
      listTrack.classList.remove('has-hover');
      listRowsData.forEach((r) => r.el.classList.remove('is-hovered'));
      dismissAllListPreviews(1);
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (App.state.route === 'works' && App.state.worksMode === 'list') {
          measureListLayout();
        }
      });
    }
  }

  /* ---------- GRID ORGANIC CONSTELLATION LAYOUT ---------- */
  function buildGridLayout() {
    const s = App.state;
    const W = s.width;
    const H = s.height;
    const items = s.filtered;

    const isMobile = W < 680;
    const isTablet = W >= 680 && W < 1080;
    const cols = isMobile ? 1 : isTablet ? 2 : 3;

    const xOffsets3 = [-0.035, 0.015, 0.035, 0.04, -0.025, -0.018];
    const yStaggers3 = [0, 68, 24, 38, 18, 54];
    const scales = [1.04, 0.90, 0.96, 0.92, 1.04, 0.94, 1.0, 0.88, 1.02, 0.94, 0.98, 0.91];

    const baseCardW = isMobile ? W * 0.78 : isTablet ? W * 0.36 : Math.min(W * 0.245, 372);
    const colSpacing = isMobile ? W : isTablet ? W * 0.44 : W * 0.315;
    const startX = W * 0.5 - ((cols - 1) * colSpacing) * 0.5;
    const topPad = isMobile ? 228 : 212;
    const rowPitch = isMobile ? baseCardW * 1.44 : baseCardW * 1.56;

    gridCards = items.map((proj, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const sc = scales[idx % scales.length];
      const w = baseCardW * sc;
      const h = w / proj.aspect;
      const xJitter = isMobile ? (idx % 2 === 0 ? -W * 0.03 : W * 0.03) : xOffsets3[idx % xOffsets3.length] * W;
      const yJitter = isMobile ? 0 : yStaggers3[idx % yStaggers3.length];

      return {
        project: proj,
        cx: startX + col * colSpacing + xJitter,
        cy: topPad + h * 0.5 + row * rowPitch + yJitter,
        w,
        h,
        hover: 0
      };
    });

    let maxY = H;
    gridCards.forEach((c) => {
      maxY = Math.max(maxY, c.cy + c.h * 0.5 + 190);
    });
    const gridScrollMax = Math.max(0, maxY - H);
    if (gridScrollSpacer) {
      gridScrollSpacer.style.height = `${Math.ceil(gridScrollMax + H)}px`;
    }

    if (s.route === 'works' && s.worksMode === 'grid') {
      s.scrollMax = gridScrollMax;
      s.scrollTarget = Math.min(s.scrollTarget, s.scrollMax);
      s.scrollCurrent = Math.min(s.scrollCurrent, s.scrollMax);
    }
  }

  /* ---------- EXACT ANALYTICAL INVERSE-FISHEYE HIT TESTING ---------- */
  function hitTestGrid(mouseX, mouseY, slopPx = 0) {
    const s = App.state;
    if (s.route !== 'works' || s.worksMode !== 'grid' || s.loadingStage !== 'done') return -1;

    const canvas = document.getElementById('gl-canvas');
    const rect = canvas ? canvas.getBoundingClientRect() : null;
    const rectW = rect && rect.width > 0 ? rect.width : s.width;
    const rectH = rect && rect.height > 0 ? rect.height : s.height;
    const localX = rect ? mouseX - rect.left : mouseX;
    const localY = rect ? mouseY - rect.top : mouseY;

    const W = s.width;
    const H = s.height;
    const aspect = W / Math.max(H, 1);

    const ndcX = (localX - rectW * 0.5) / (rectW * 0.5);
    const rawNdcY = (rectH * 0.5 - localY) / (rectH * 0.5);

    const k = s.fisheyeStrength * 1.45;
    const boost = 1.0 + 0.16 * s.fisheyeStrength;
    const maxR2 = aspect * aspect + 1.0;
    const velBend = Math.max(-0.09, Math.min(0.09, s.scrollVel * 0.0014)) * (0.4 + s.fisheyeStrength * 0.6);

    // 2-step fixed-point inversion of the scroll-velocity vertical bend + spherical fisheye
    let ndcY = rawNdcY;
    let wdX = ndcX / boost;
    let wdY = ndcY / boost;
    let invScale = 1.0;
    for (let iter = 0; iter < 2; iter++) {
      wdX = ndcX / boost;
      wdY = ndcY / boost;
      const wdPhysR2 = (wdX * aspect) * (wdX * aspect) + wdY * wdY;
      const rd2 = wdPhysR2 / maxR2;
      const denomInv = 1.0 - k * rd2;
      if (denomInv <= 0.04) return -1;
      invScale = 1.0 / Math.sqrt(denomInv);
      if (Math.abs(velBend) > 1e-5) {
        const rn2 = rd2 / denomInv;
        ndcY = rawNdcY + velBend * rn2;
      } else {
        break;
      }
    }

    const velNorm = Math.min(Math.abs(s.scrollVel) * 0.014, 0.24);
    const zBoost = 1.0 + velNorm * 0.42;

    const uNdcX = (wdX * invScale) / zBoost;
    const uNdcY = (wdY * invScale) / zBoost;

    const uPxX = uNdcX * (W * 0.5) + W * 0.5;
    const uPxY = H * 0.5 - uNdcY * (H * 0.5);

    // Pass 1: exact bounding box hit
    for (let i = gridCards.length - 1; i >= 0; i--) {
      const c = gridCards[i];
      const cy = c.cy - s.scrollCurrent;
      if (
        uPxX >= c.cx - c.w * 0.5 &&
        uPxX <= c.cx + c.w * 0.5 &&
        uPxY >= cy - c.h * 0.5 &&
        uPxY <= cy + c.h * 0.5
      ) {
        return i;
      }
    }

    // Pass 2 (touch slop): forgiving hit padding picking nearest card center
    if (slopPx > 0) {
      let bestIdx = -1;
      let bestDist2 = Infinity;
      for (let i = gridCards.length - 1; i >= 0; i--) {
        const c = gridCards[i];
        const cy = c.cy - s.scrollCurrent;
        if (
          uPxX >= c.cx - c.w * 0.5 - slopPx &&
          uPxX <= c.cx + c.w * 0.5 + slopPx &&
          uPxY >= cy - c.h * 0.5 - slopPx &&
          uPxY <= cy + c.h * 0.5 + slopPx
        ) {
          const dx = uPxX - c.cx;
          const dy = uPxY - cy;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestDist2) {
            bestDist2 = d2;
            bestIdx = i;
          }
        }
      }
      return bestIdx;
    }

    return -1;
  }

  /* ---------- LIST REVERSE-FISHEYE PREVIEW POOL ---------- */
  function spawnListPreview(project, direction) {
    const s = App.state;
    const dir = direction >= 0 ? 1 : -1;
    s.listPreviews.forEach((p) => {
      if (!p.exiting) {
        p.exiting = true;
        p.targetAlpha = 0;
        p.targetWarp = 1;
        p.targetScale = 0.86;
      }
    });
    if (!project) return;

    s.listPreviews.push({
      project,
      cx: NaN,
      cy: NaN,
      alpha: 0,
      targetAlpha: 1,
      warp: 1,
      targetWarp: 0,
      scale: 0.72,
      targetScale: 1,
      dir,
      exiting: false
    });
    if (s.listPreviews.length > 5) s.listPreviews.shift();
  }

  function dismissAllListPreviews(direction = 1) {
    App.state.listPreviews.forEach((p) => {
      p.exiting = true;
      p.targetAlpha = 0;
      p.targetWarp = 1;
      p.targetScale = 0.86;
    });
  }

  /* ---------- LIST TITLE SPLITTER & UNIFORM SINGLE-LINE FITTING ---------- */
  const TITLE_SEPS = [' — ', '—', ' – ', ' - ', ' · ', ' | ', '｜'];

  function splitTitle(raw) {
    const str = (raw || '').trim();
    for (let i = 0; i < TITLE_SEPS.length; i++) {
      const sep = TITLE_SEPS[i];
      const idx = str.indexOf(sep);
      if (idx > 0) {
        return {
          main: str.slice(0, idx).trim(),
          sub: str.slice(idx + sep.length).trim()
        };
      }
    }
    return { main: str, sub: '' };
  }

  function getListTitle(proj, lang) {
    if (proj.listTitle && proj.listTitle[lang] && proj.listTitle[lang].trim()) {
      return {
        main: proj.listTitle[lang].trim(),
        sub: (proj.listSub && proj.listSub[lang] && proj.listSub[lang].trim()) || ''
      };
    }
    return splitTitle(proj[lang] || proj.en || proj.zh || '');
  }

  function fitListTitles() {
    if (!listTrack || !listRowsData.length) return;
    listTrack.style.removeProperty('--list-title-size');
    listTrack.classList.remove('is-wrap');

    const firstEl = listRowsData[0].el;
    const base = parseFloat(getComputedStyle(firstEl).fontSize);
    const avail = firstEl.clientWidth - 32;
    if (!base || avail <= 0) return;

    let maxW = 0;
    for (let i = 0; i < listRowsData.length; i++) {
      const w = listRowsData[i].titleEl ? listRowsData[i].titleEl.offsetWidth : 0;
      if (w > maxW) maxW = w;
    }

    if (maxW > avail) {
      const size = Math.floor(((base * avail) / maxW) * 0.98);
      listTrack.style.setProperty('--list-title-size', `${Math.max(20, size)}px`);
      if (size < 20) {
        listTrack.classList.add('is-wrap');
      }
    }
  }

  /* ---------- LIST BORDERLESS CHARACTER SPLITTER ---------- */
  function buildListDOM(onSelectProject) {
    const s = App.state;
    listTrack.innerHTML = '';
    listTrack.classList.remove('has-hover');
    listRowsData = [];
    s.hoveredListIndex = -1;
    s.lastHoveredListIndex = -1;

    const catKeyMap = { film: 'catFilm', stage: 'catStage', exp: 'catExp' };

    s.filtered.forEach((proj, rowIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'list-row';
      btn.dataset.index = rowIdx;

      const titleWrap = document.createElement('span');
      titleWrap.className = 'list-row__title';

      const { main, sub } = getListTitle(proj, s.lang);
      const chars = [];
      const segments = s.lang === 'en' ? main.split(' ') : Array.from(main);
      let globalCharIdx = 0;

      segments.forEach((seg, sIdx) => {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'list-word';
        const glyphs = s.lang === 'en' ? Array.from(seg) : [seg];

        glyphs.forEach((ch) => {
          const span = document.createElement('span');
          span.className = 'list-char';
          span.textContent = ch;
          wordSpan.appendChild(span);
          chars.push({ el: span, idx: globalCharIdx++, y: 0, vy: 0, skew: 0, scaleY: 1 });
        });

        if (s.lang === 'en' && sIdx < segments.length - 1) {
          const space = document.createElement('span');
          space.className = 'list-char';
          space.innerHTML = '&nbsp;';
          wordSpan.appendChild(space);
          chars.push({ el: space, idx: globalCharIdx++, y: 0, vy: 0, skew: 0, scaleY: 1 });
        }
        titleWrap.appendChild(wordSpan);
      });

      btn.appendChild(titleWrap);

      const catName = catKeyMap[proj.cat] ? App.t(catKeyMap[proj.cat]) : '';
      const metaParts = [sub, proj.year, catName].filter(Boolean);
      if (metaParts.length) {
        const metaEl = document.createElement('span');
        metaEl.className = 'list-row__meta';
        metaEl.textContent = metaParts.join('  ·  ');
        btn.appendChild(metaEl);
      }

      const awards = App.getAwards(proj);
      if (awards.length) {
        const metal = App.getAwardMetal(awards[0]);
        btn.classList.add('list-row--awarded');
        const tag = document.createElement('span');
        tag.className = 'list-row__award' + (metal === 'silver' ? ' list-row__award--silver' : '');
        tag.innerHTML = App.laurelSvg(19);
        const txt = document.createElement('span');
        txt.textContent = App.formatAwardShort(awards[0]);
        tag.appendChild(txt);
        btn.appendChild(tag);
      }

      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        if (s.route !== 'works' || s.worksMode !== 'list') return;
        const prevIdx = s.lastHoveredListIndex;
        const dir = prevIdx === -1 ? 1 : rowIdx >= prevIdx ? 1 : -1;
        s.hoveredListIndex = rowIdx;
        s.lastHoveredListIndex = rowIdx;
        listTrack.classList.add('has-hover');
        listRowsData.forEach((r, i) => r.el.classList.toggle('is-hovered', i === rowIdx));
        spawnListPreview(proj, dir);
      });

      btn.addEventListener('click', () => {
        if (Date.now() - (s.lastTouchTapTs || 0) < 500 || Date.now() - (s.lastTouchScrollTs || 0) < 400) return;
        if (onSelectProject) onSelectProject(proj);
      });

      listTrack.appendChild(btn);
      listRowsData.push({ el: btn, titleEl: titleWrap, project: proj, rowIdx, chars, top: 0, height: 80 });
    });

    measureListLayout();
  }

  function measureListLayout() {
    fitListTitles();
    const s = App.state;
    const trackH = listTrack.scrollHeight;
    listRowsData.forEach((r) => {
      r.top = r.el.offsetTop;
      r.height = r.el.offsetHeight;
    });
    if (s.route === 'works' && s.worksMode === 'list') {
      s.scrollMax = Math.max(0, trackH - s.height);
      s.scrollTarget = Math.min(s.scrollTarget, s.scrollMax);
      s.scrollCurrent = Math.min(s.scrollCurrent, s.scrollMax);
    }
  }

  /* ---------- LIST PER-CHARACTER VELOCITY WAVE SPRING PHYSICS ---------- */
  function updateListWavePhysics(dt) {
    const s = App.state;
    if (s.route !== 'works' || s.worksMode !== 'list') return;

    if (s.usingNativeScroll) {
      if (listTrack.style.transform) listTrack.style.transform = '';
    } else {
      listTrack.style.transform = `translate3d(0, ${-s.scrollCurrent.toFixed(2)}px, 0)`;
    }

    const H = s.height;
    const gain = s.listWaveInertia;
    const histLen = s.velHistory.length;
    const head = s.velHistoryIdx;
    const ptrX01 = (s.smoothPointerX + 1) * 0.5;

    const stiffness = 210;
    const damping = 16.5;

    for (let r = 0; r < listRowsData.length; r++) {
      const row = listRowsData[r];
      const screenY = row.top - s.scrollCurrent;
      if (screenY + row.height < -140 || screenY > H + 140) continue;

      const chars = row.chars;
      const n = chars.length;
      const waveFlip = r % 2 === 0 ? 1 : -1;

      for (let i = 0; i < n; i++) {
        const ch = chars[i];
        const normPos = n > 1 ? i / (n - 1) : 0.5;
        const rowSweep = waveFlip > 0 ? normPos : 1.0 - normPos;
        const ptrDist = Math.abs(normPos - ptrX01);
        const wavePhase = rowSweep * 0.68 + ptrDist * 0.32;

        const lagFrames = Math.min(histLen - 2, Math.floor(wavePhase * 15));
        const sampleIdx = (head - lagFrames + histLen) % histLen;
        const vSample = s.velHistory[sampleIdx];

        const targetY = Math.max(-56, Math.min(56, -vSample * gain * (0.42 + wavePhase * 1.15) * 1.35));
        const force = (targetY - ch.y) * stiffness;
        ch.vy += (force - ch.vy * damping) * dt;
        ch.y += ch.vy * dt;

        const targetSkew = Math.max(-13, Math.min(13, vSample * gain * 0.24 * waveFlip * (0.5 + wavePhase)));
        ch.skew += (targetSkew - ch.skew) * Math.min(1, dt * 14);

        const targetScaleY = 1.0 + Math.min(0.24, Math.abs(ch.y) * 0.0046);
        ch.scaleY += (targetScaleY - ch.scaleY) * Math.min(1, dt * 16);

        if (Math.abs(ch.y) > 0.04 || Math.abs(ch.skew) > 0.04 || Math.abs(ch.scaleY - 1) > 0.002) {
          ch.el.style.transform = `translate3d(0, ${ch.y.toFixed(2)}px, 0) skewY(${ch.skew.toFixed(2)}deg) scaleY(${ch.scaleY.toFixed(4)})`;
        } else if (ch.el.style.transform) {
          ch.el.style.transform = '';
        }
      }
    }
  }

  function setListVisible(visible) {
    if (!listLayer) return;
    listLayer.classList.toggle('is-active', visible);
    if (!visible) dismissAllListPreviews(1);
  }

  function getGridCards() {
    return gridCards;
  }

  function getListProjectByRow(rowEl) {
    if (!rowEl) return null;
    const idx = parseInt(rowEl.dataset.index, 10);
    if (!Number.isNaN(idx) && listRowsData[idx]) {
      return listRowsData[idx].project;
    }
    return null;
  }

  return {
    init,
    buildGridLayout,
    hitTestGrid,
    buildListDOM,
    measureListLayout,
    updateListWavePhysics,
    setListVisible,
    dismissAllListPreviews,
    getGridCards,
    getListProjectByRow
  };
})();
