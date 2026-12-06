/* ============================================================================
   DIRECTOR'S CUT MODULAR EDITORIAL DETAIL PAGE
   Renders Dark Cinema / Gallery Paper themes + Full-Bleed Images, Interactive
   Demo Compare (Wipe Slider + Sync Split), Film Contact Sheet + Inspector,
   Custom Liquid Glass Cinema Video Player (Local + Embed), Asymmetric/Sticky/
   Chapter/Statement Blocks, Recognition Highlight, and NEXT PROJECT Portal.
   ============================================================================ */
App.Detail = (() => {
  let rootEl;
  let stillModal, stillImg, stillVideo, stillCaption, stillPrevBtn, stillNextBtn, stillCloseBtn;
  let compareAnimators = [];
  let activeVideos = [];
  let activeCleanups = [];
  let comparePhase = 0;

  function isLoopVideo(url) {
    return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url || '') || /^data:video\//i.test(url || '');
  }

  function init() {
    rootEl = document.getElementById('detail-view');
    stillModal = document.getElementById('still-modal');
    stillImg = document.getElementById('still-modal-img');
    stillVideo = document.getElementById('still-modal-video');
    stillCaption = document.getElementById('still-modal-caption');
    stillPrevBtn = document.getElementById('still-prev-btn');
    stillNextBtn = document.getElementById('still-next-btn');
    stillCloseBtn = document.getElementById('still-close-btn');

    stillCloseBtn.addEventListener('click', closeStillModal);
    stillModal.addEventListener('click', (e) => {
      if (e.target === stillModal) closeStillModal();
    });
    stillPrevBtn.addEventListener('click', () => stepStill(-1));
    stillNextBtn.addEventListener('click', () => stepStill(1));
  }

  function formatSMPTE(sec) {
    const clamped = Math.max(0, sec || 0);
    const mins = Math.floor(clamped / 60);
    const secs = Math.floor(clamped % 60);
    const frames = Math.floor((clamped % 1) * 24);
    const pad = (v) => String(v).padStart(2, '0');
    return `00:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
  }

  function formatCompactTime(sec) {
    const clamped = Math.max(0, Math.floor(sec || 0));
    const hrs = Math.floor(clamped / 3600);
    const mins = Math.floor((clamped % 3600) / 60);
    const secs = clamped % 60;
    const pad = (v) => String(v).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }

  const CINEMA_ICONS = {
    play: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.2 2.8a.6.6 0 0 1 .9-.52l8.4 5.2a.6.6 0 0 1 0 1.04l-8.4 5.2a.6.6 0 0 1-.9-.52V2.8z"/></svg>',
    pause: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="2.8" width="3.2" height="10.4" rx="0.8"/><rect x="9.3" y="2.8" width="3.2" height="10.4" rx="0.8"/></svg>',
    replay: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 7.5A4.8 4.8 0 1 1 4.6 11"/><path d="M3.2 4v3.6h3.6"/></svg>',
    soundOn: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.2h2.4l3.3-2.9v9.4L4.9 9.8H2.5z" fill="currentColor" stroke="none"/><path d="M10.7 5.6a3.4 3.4 0 0 1 0 4.8"/><path d="M12.6 3.8a6 6 0 0 1 0 8.4"/></svg>',
    muted: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.2h2.4l3.3-2.9v9.4L4.9 9.8H2.5z" fill="currentColor" stroke="none"/><path d="M10.6 6l3.4 4M14 6l-3.4 4"/></svg>',
    fsEnter: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/></svg>',
    fsExit: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2.5V6H2.5M10 6V2.5M10 6h3.5M13.5 10H10v3.5M2.5 10H6v3.5"/></svg>'
  };

  function getEmbedUrl(rawUrl) {
    let u = (rawUrl || '').trim();
    if (!u) return '';
    // Support raw <iframe src="..."></iframe> paste from Bilibili / Vimeo / YouTube
    if (/<iframe/i.test(u)) {
      const m = u.match(/src\s*=\s*["']([^"']+)["']/i);
      if (m && m[1]) u = m[1].trim();
      else return '';
    }
    // Normalize protocol-relative URLs (e.g. //player.bilibili.com/...)
    if (u.startsWith('//')) u = 'https:' + u;
    // Vimeo
    const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
    if (vm) return `https://player.vimeo.com/video/${vm[1]}?title=0&byline=0&portrait=0`;
    // YouTube (preserve explicit embed query params like ?si=..., and ensure rel=0)
    if (/youtube\.com\/embed\//i.test(u)) {
      if (!/[?&]rel=/i.test(u)) {
        u += (u.includes('?') ? '&' : '?') + 'rel=0';
      }
      return u;
    }
    const yt = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/i);
    if (yt) return `https://www.youtube.com/embed/${yt[1]}?rel=0`;
    // Bilibili video page URL
    const bv = u.match(/bilibili\.com\/video\/(BV[a-zA-Z0-9]+)/i);
    if (bv) return `https://player.bilibili.com/player.html?isOutside=true&bvid=${bv[1]}&high_quality=1&danmaku=0&autoplay=0`;
    // Bilibili player embed URL
    if (/player\.bilibili\.com/i.test(u)) {
      if (!/[?&]autoplay=/i.test(u)) {
        u += (u.includes('?') ? '&' : '?') + 'autoplay=0';
      }
      return u;
    }
    if (/player\.vimeo\.com|youtube\.com\/embed|v\.qq\.com\/txp\/iframe|player\.youku\.com/i.test(u)) {
      return u;
    }
    return '';
  }

  /* ---------- CINEMA STILL INSPECTOR LIGHTBOX ---------- */
  function openStillModal(items, startIndex = 0) {
    const s = App.state;
    s.stillItems = items;
    s.stillIndex = startIndex;
    s.stillModalOpen = true;
    renderStillModal();
    stillModal.classList.add('is-open');
    stillModal.setAttribute('aria-hidden', 'false');
  }

  function renderStillModal() {
    const s = App.state;
    const item = s.stillItems[s.stillIndex];
    if (!item) return;
    if (isLoopVideo(item.src) && stillVideo) {
      stillImg.style.display = 'none';
      stillVideo.style.display = 'block';
      if (stillVideo.getAttribute('src') !== item.src) {
        stillVideo.src = item.src;
      }
      stillVideo.play().catch(() => {});
    } else {
      if (stillVideo) {
        try { stillVideo.pause(); } catch (_) {}
        stillVideo.removeAttribute('src');
        stillVideo.style.display = 'none';
      }
      stillImg.style.display = 'block';
      stillImg.src = item.src;
    }
    const counter = s.stillItems.length > 1 ? `${String(s.stillIndex + 1).padStart(2, '0')} / ${String(s.stillItems.length).padStart(2, '0')}` : '';
    stillCaption.textContent = [counter, item.caption].filter(Boolean).join('  ·  ');
    const multi = s.stillItems.length > 1;
    stillPrevBtn.style.display = multi ? 'inline-flex' : 'none';
    stillNextBtn.style.display = multi ? 'inline-flex' : 'none';
  }

  function stepStill(delta) {
    const s = App.state;
    if (!s.stillModalOpen || s.stillItems.length < 2) return;
    s.stillIndex = (s.stillIndex + delta + s.stillItems.length) % s.stillItems.length;
    renderStillModal();
  }

  function closeStillModal() {
    App.state.stillModalOpen = false;
    if (stillVideo) {
      try { stillVideo.pause(); } catch (_) {}
      stillVideo.removeAttribute('src');
      stillVideo.style.display = 'none';
    }
    stillModal.classList.remove('is-open');
    stillModal.setAttribute('aria-hidden', 'true');
  }

  function cleanup() {
    compareAnimators = [];
    activeCleanups.forEach((fn) => {
      try { fn(); } catch (_) {}
    });
    activeCleanups = [];
    activeVideos.forEach((v) => {
      try { v.pause(); } catch (_) {}
    });
    activeVideos = [];
    if (rootEl) rootEl.removeAttribute('data-palette');
    closeStillModal();
  }

  /* ---------- HELPER: CLICKABLE EDITORIAL FIGURE (STILL OR SEAMLESS MOTION LOOP) ---------- */
  function createImageFigure(item, defaultAspect = 1.6, extraClass = '', galleryPool = null) {
    const fig = document.createElement('figure');
    fig.className = `ed-figure ${extraClass}`.trim();

    const isAuto = item.aspect === 'auto' || item.aspect === 0;
    const numericAspect = isAuto ? defaultAspect : (Number(item.aspect) || defaultAspect);
    const frame = document.createElement('div');
    frame.className = 'ed-frame ed-frame--clickable' + (isAuto ? ' ed-frame--auto' : '');
    if (!isAuto) {
      frame.style.aspectRatio = String(numericAspect);
    }

    const capText = App.loc(item.caption);
    const resolvedDirect = item.url ? App.resolveMediaUrl(item.url) : '';
    const isMotion = isLoopVideo(resolvedDirect);
    const src = isMotion
      ? resolvedDirect
      : App.Art.getPlateUrl(item.art || 'lasersWide', numericAspect, item.url);

    if (isMotion) {
      const v = document.createElement('video');
      v.src = src;
      v.autoplay = true;
      v.loop = true;
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.setAttribute('playsinline', '');
      v.setAttribute('muted', '');
      if (item.posterUrl) v.poster = App.resolveMediaUrl(item.posterUrl);
      frame.appendChild(v);
      activeVideos.push(v);
      v.play().catch(() => {});
    } else {
      const img = document.createElement('img');
      img.src = src;
      img.alt = capText || '';
      img.loading = 'lazy';
      frame.appendChild(img);
    }

    if (Array.isArray(galleryPool)) {
      const idx = galleryPool.length;
      galleryPool.push({ src, caption: capText });
      frame.addEventListener('click', () => openStillModal(galleryPool, idx));
    } else {
      frame.addEventListener('click', () => openStillModal([{ src, caption: capText }], 0));
    }

    fig.appendChild(frame);
    if (capText) {
      const cap = document.createElement('figcaption');
      cap.className = 'ed-caption';
      cap.textContent = capText;
      fig.appendChild(cap);
    }
    return fig;
  }

  /* ---------- BLOCK: INTERACTIVE DEMO COMPARISON (WIPE + SYNC SPLIT) ---------- */
  function createCompareBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block compare-block';
    const initialMode = block.defaultMode === 'split' ? 'split' : 'wipe';
    section.dataset.mode = initialMode;

    const header = document.createElement('div');
    header.className = 'compare-header';

    const headLeft = document.createElement('div');
    headLeft.className = 'ed-chapter-head';
    headLeft.style.marginBottom = '0';
    if (block.index) {
      const idx = document.createElement('div');
      idx.className = 'ed-index';
      idx.textContent = block.index;
      headLeft.appendChild(idx);
    }
    const headingText = App.loc(block.heading);
    if (headingText) {
      const h = document.createElement('h2');
      h.className = 'ed-heading';
      h.textContent = headingText;
      headLeft.appendChild(h);
    }

    const controls = document.createElement('div');
    controls.className = 'compare-controls';

    const modePill = document.createElement('div');
    modePill.className = 'compare-toggle-pill';
    const btnWipe = document.createElement('button');
    btnWipe.type = 'button';
    btnWipe.className = 'compare-btn' + (initialMode === 'wipe' ? ' is-active' : '');
    btnWipe.textContent = App.t('compareWipe');

    const btnSplit = document.createElement('button');
    btnSplit.type = 'button';
    btnSplit.className = 'compare-btn' + (initialMode === 'split' ? ' is-active' : '');
    btnSplit.textContent = App.t('compareSplit');

    modePill.append(btnWipe, btnSplit);

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'compare-btn';
    playBtn.style.border = '1px solid var(--d-hairline)';
    playBtn.textContent = '▶ ' + App.t('comparePlay');

    const tcBadge = document.createElement('span');
    tcBadge.className = 'compare-tc';
    tcBadge.textContent = 'TC 00:00:00:00 · SYNC';

    controls.append(modePill, playBtn, tcBadge);
    header.append(headLeft, controls);
    section.appendChild(header);

    const stage = document.createElement('div');
    stage.className = 'compare-stage';
    const aspect = Number(block.aspect) || 1.777;

    const leftLabel = App.loc(block.left?.label);
    const rightLabel = App.loc(block.right?.label);

    const wipeWrap = document.createElement('div');
    wipeWrap.className = 'compare-wipe-wrap';
    wipeWrap.style.aspectRatio = String(aspect);
    wipeWrap.style.setProperty('--pos', '50%');

    const layerRight = document.createElement('div');
    layerRight.className = 'compare-layer compare-layer--right';
    const layerLeft = document.createElement('div');
    layerLeft.className = 'compare-layer compare-layer--left';

    const isVideoUrl = (u) => /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(u || '') || /^data:video\//i.test(u || '');
    const leftUrl = block.left?.url ? App.resolveMediaUrl(block.left.url) : '';
    const rightUrl = block.right?.url ? App.resolveMediaUrl(block.right.url) : '';
    const hasVideos = isVideoUrl(leftUrl) || isVideoUrl(rightUrl);
    const syncedCompareVideos = [];

    function mountCompareMedia(container, sideCfg, resolvedUrl, widthPx, heightPx) {
      if (resolvedUrl && isVideoUrl(resolvedUrl)) {
        const v = document.createElement('video');
        v.src = resolvedUrl;
        v.muted = true;
        v.loop = true;
        v.playsInline = true;
        v.preload = 'metadata';
        container.appendChild(v);
        activeVideos.push(v);
        syncedCompareVideos.push(v);
        return { kind: 'video', el: v };
      }
      if (resolvedUrl) {
        const img = document.createElement('img');
        img.src = resolvedUrl;
        container.appendChild(img);
        return { kind: 'image', el: img };
      }
      const c = document.createElement('canvas');
      c.width = widthPx;
      c.height = heightPx;
      App.Art.drawArtwork(c.getContext('2d'), c.width, c.height, sideCfg?.art || 'stageMasterFeed', '', 0);
      container.appendChild(c);
      return { kind: 'canvas', el: c, art: sideCfg?.art || 'stageMasterFeed' };
    }

    const wipeLeftMedia = mountCompareMedia(layerLeft, block.left, leftUrl, 1120, Math.round(1120 / aspect));
    const wipeRightMedia = mountCompareMedia(layerRight, block.right, rightUrl, 1120, Math.round(1120 / aspect));

    const divider = document.createElement('div');
    divider.className = 'compare-divider';
    const knob = document.createElement('div');
    knob.className = 'compare-knob';
    knob.textContent = '◄ ►';
    divider.appendChild(knob);

    const badgeL = document.createElement('div');
    badgeL.className = 'compare-badge compare-badge--left';
    badgeL.textContent = leftLabel;
    if (!leftLabel) badgeL.style.display = 'none';

    const badgeR = document.createElement('div');
    badgeR.className = 'compare-badge compare-badge--right';
    badgeR.textContent = rightLabel;
    if (!rightLabel) badgeR.style.display = 'none';

    const pctBadge = document.createElement('div');
    pctBadge.className = 'compare-pct';
    pctBadge.textContent = `${App.t('compareDragHint')} · 50%`;

    wipeWrap.append(layerRight, layerLeft, divider, badgeL, badgeR, pctBadge);

    const splitGrid = document.createElement('div');
    splitGrid.className = 'compare-split-grid';

    const paneL = document.createElement('div');
    paneL.className = 'compare-split-pane';
    paneL.style.aspectRatio = String(aspect);
    const paneR = document.createElement('div');
    paneR.className = 'compare-split-pane';
    paneR.style.aspectRatio = String(aspect);

    const splitLeftMedia = mountCompareMedia(paneL, block.left, leftUrl, 760, Math.round(760 / aspect));
    const splitRightMedia = mountCompareMedia(paneR, block.right, rightUrl, 760, Math.round(760 / aspect));

    if (leftLabel) {
      const spBadgeL = document.createElement('div');
      spBadgeL.className = 'compare-badge compare-badge--left';
      spBadgeL.textContent = leftLabel;
      paneL.appendChild(spBadgeL);
    }
    if (rightLabel) {
      const spBadgeR = document.createElement('div');
      spBadgeR.className = 'compare-badge compare-badge--right';
      spBadgeR.textContent = rightLabel;
      paneR.appendChild(spBadgeR);
    }

    splitGrid.append(paneL, paneR);
    stage.append(wipeWrap, splitGrid);
    section.appendChild(stage);

    const capText = App.loc(block.caption);
    if (capText) {
      const cap = document.createElement('div');
      cap.className = 'ed-caption';
      cap.textContent = capText;
      section.appendChild(cap);
    }

    btnWipe.addEventListener('click', () => {
      section.dataset.mode = 'wipe';
      btnWipe.classList.add('is-active');
      btnSplit.classList.remove('is-active');
    });
    btnSplit.addEventListener('click', () => {
      section.dataset.mode = 'split';
      btnSplit.classList.add('is-active');
      btnWipe.classList.remove('is-active');
    });

    let dragging = false;
    function setWipeFromClientX(clientX) {
      const rect = wipeWrap.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100));
      wipeWrap.style.setProperty('--pos', `${pct.toFixed(2)}%`);
      pctBadge.textContent = `${Math.round(pct)}% / ${100 - Math.round(pct)}%`;
    }

    wipeWrap.addEventListener('pointerdown', (e) => {
      dragging = true;
      wipeWrap.setPointerCapture(e.pointerId);
      setWipeFromClientX(e.clientX);
    });
    wipeWrap.addEventListener('pointermove', (e) => {
      if (dragging) setWipeFromClientX(e.clientX);
    });
    wipeWrap.addEventListener('pointerup', () => { dragging = false; });
    wipeWrap.addEventListener('pointercancel', () => { dragging = false; });

    let isPlaying = false;
    let localTime = 0;

    const canAnimate = hasVideos || wipeLeftMedia.kind === 'canvas' || wipeRightMedia.kind === 'canvas';
    if (!canAnimate) {
      playBtn.style.display = 'none';
      tcBadge.textContent = 'STILL COMPARE';
    }

    playBtn.addEventListener('click', () => {
      isPlaying = !isPlaying;
      playBtn.classList.toggle('is-active', isPlaying);
      playBtn.textContent = isPlaying ? '❚❚ ' + App.t('comparePause') : '▶ ' + App.t('comparePlay');
      syncedCompareVideos.forEach((v) => {
        if (isPlaying) {
          v.currentTime = localTime % (v.duration || 5);
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      });
    });

    compareAnimators.push((dt) => {
      if (!isPlaying) return;
      localTime += dt;
      const tcVal = syncedCompareVideos[0] ? syncedCompareVideos[0].currentTime : localTime;
      tcBadge.textContent = `TC ${formatSMPTE(tcVal)} · SYNC`;
      const phase = localTime * 1.45;
      const pair = section.dataset.mode === 'wipe' ? [wipeLeftMedia, wipeRightMedia] : [splitLeftMedia, splitRightMedia];
      pair.forEach((m) => {
        if (m.kind === 'canvas') {
          App.Art.drawArtwork(m.el.getContext('2d'), m.el.width, m.el.height, m.art, '', phase);
        }
      });
    });

    return section;
  }

  /* ---------- BLOCK: FILM CONTACT SHEET MATRIX (胶片矩阵) ---------- */
  function createContactSheetBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block contact-sheet';

    const header = document.createElement('div');
    header.className = 'cs-header';

    const headLeft = document.createElement('div');
    headLeft.className = 'ed-chapter-head';
    headLeft.style.marginBottom = '0';
    if (block.index) {
      const idx = document.createElement('div');
      idx.className = 'ed-index';
      idx.textContent = block.index;
      headLeft.appendChild(idx);
    }
    const headingText = App.loc(block.heading);
    if (headingText) {
      const h = document.createElement('h2');
      h.className = 'ed-heading';
      h.textContent = headingText;
      headLeft.appendChild(h);
    }

    const hint = document.createElement('span');
    hint.className = 'cs-hint';
    hint.textContent = App.t('contactSheetHint');
    header.append(headLeft, hint);
    section.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'cs-grid';
    grid.style.setProperty('--cs-cols', String(block.columns || 4));

    const frames = block.frames || [];
    const hasCustomUrls = frames.some((f) => !!f.url);
    const thumbAspect = block.aspect || (hasCustomUrls ? 1.778 : 1.6);
    grid.style.setProperty('--cs-aspect', String(thumbAspect));

    const collapseAfter = Number(block.collapseAfter) || 0;
    const shouldCollapse = collapseAfter > 0 && frames.length > collapseAfter;

    const modalItems = frames.map((f) => {
      const lbl = App.loc(f.label);
      const tc = (f.tc || '').trim();
      return {
        src: App.Art.getPlateUrl(f.art || 'csStage1', Number(thumbAspect) || 1.6, f.url),
        caption: [lbl, tc].filter(Boolean).join('  ·  ')
      };
    });

    const extraCards = [];
    frames.forEach((frame, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'cs-card';
      if (shouldCollapse && idx >= collapseAfter) {
        card.classList.add('is-collapsed');
        extraCards.push(card);
      }

      const thumb = document.createElement('div');
      thumb.className = 'cs-thumb';
      const img = document.createElement('img');
      img.src = modalItems[idx].src;
      img.alt = App.loc(frame.label) || `Frame ${idx + 1}`;
      img.loading = 'lazy';
      thumb.appendChild(img);
      card.appendChild(thumb);

      const lblText = App.loc(frame.label);
      const tcText = (frame.tc || '').trim();
      if (lblText || tcText) {
        const meta = document.createElement('div');
        meta.className = 'cs-meta';
        if (lblText) {
          const strong = document.createElement('strong');
          strong.textContent = lblText;
          meta.appendChild(strong);
        }
        if (tcText) {
          const span = document.createElement('span');
          span.textContent = tcText;
          meta.appendChild(span);
        }
        card.appendChild(meta);
      }

      card.addEventListener('click', () => openStillModal(modalItems, idx));
      grid.appendChild(card);
    });

    section.appendChild(grid);

    if (shouldCollapse && extraCards.length) {
      let expanded = false;
      const toggleWrap = document.createElement('div');
      toggleWrap.className = 'cs-toggle-wrap';
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'cs-toggle-btn';

      const syncLabel = () => {
        toggleBtn.textContent = expanded
          ? App.t('csCollapse')
          : `${App.t('csExpandPrefix')}${App.state.lang === 'zh' ? '' : ' '}${App.t('csExpandSuffix')}`;
      };
      syncLabel();

      toggleBtn.addEventListener('click', () => {
        expanded = !expanded;
        extraCards.forEach((c) => c.classList.toggle('is-collapsed', !expanded));
        syncLabel();
      });
      toggleWrap.appendChild(toggleBtn);
      section.appendChild(toggleWrap);
    }

    return section;
  }

  /* ---------- BLOCK: CUSTOM LIQUID GLASS CINEMA VIDEO PLAYER / EMBED ---------- */
  function createVideoBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block';

    const aspect = Number(block.aspect) || 1.778;
    const isUltrawide = aspect >= 3.5;

    const player = document.createElement('div');
    player.className = 'cinema-player' + (isUltrawide ? ' cinema-player--ultrawide ed-image-full' : '');

    const embedSources = Array.isArray(block.sources)
      ? block.sources
          .map((srcItem, idx) => {
            const resolved = getEmbedUrl(srcItem && srcItem.url);
            if (!resolved) return null;
            const fallbackLabel = /bilibili/i.test(resolved)
              ? 'BILIBILI'
              : /youtube|youtu\.be/i.test(resolved)
                ? 'YOUTUBE'
                : /vimeo/i.test(resolved)
                  ? 'VIMEO'
                  : `SOURCE ${idx + 1}`;
            return {
              label: App.loc(srcItem.label) || fallbackLabel,
              url: resolved
            };
          })
          .filter(Boolean)
      : [];

    const embedSrc = embedSources.length ? embedSources[0].url : getEmbedUrl(block.url);
    if (embedSrc) {
      function applyEmbedIframe(iframeEl, targetUrl) {
        iframeEl.referrerPolicy = /youtube\.com|youtu\.be/i.test(targetUrl)
          ? 'strict-origin-when-cross-origin'
          : 'no-referrer';
        iframeEl.src = targetUrl;
      }

      player.classList.add('cinema-player--embed');
      player.style.aspectRatio = String(aspect);
      const iframe = document.createElement('iframe');
      iframe.className = 'cinema-embed';
      iframe.frameBorder = '0';
      iframe.scrolling = 'no';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
      iframe.allowFullscreen = true;
      iframe.loading = 'lazy';
      applyEmbedIframe(iframe, embedSrc);
      player.appendChild(iframe);

      if (embedSources.length > 1) {
        const switcherBar = document.createElement('div');
        switcherBar.className = 'cinema-source-bar';

        const switcherLabel = document.createElement('span');
        switcherLabel.className = 'cinema-source-bar__label';
        switcherLabel.textContent = App.state.lang === 'zh' ? '切换播放线路' : 'STREAM SOURCE';

        const pill = document.createElement('div');
        pill.className = 'cinema-source-pill';

        const btns = embedSources.map((srcItem, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cinema-source-btn' + (idx === 0 ? ' is-active' : '');
          btn.textContent = srcItem.label;
          btn.addEventListener('click', () => {
            if (btn.classList.contains('is-active')) return;
            btns.forEach((b) => b.classList.remove('is-active'));
            btn.classList.add('is-active');
            applyEmbedIframe(iframe, srcItem.url);
          });
          pill.appendChild(btn);
          return btn;
        });

        switcherBar.append(switcherLabel, pill);
        section.appendChild(switcherBar);
      }

      section.appendChild(player);
    } else {
      const video = document.createElement('video');
      video.src = App.resolveMediaUrl(block.url);
      video.poster = App.Art.getPlateUrl(block.posterArt || 'helmetWide', aspect, block.posterUrl);
      video.style.aspectRatio = String(aspect);
      video.loop = false;
      video.muted = false;
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.preload = 'metadata';
      video.dataset.cinemaPlayer = '1';
      activeVideos.push(video);

      const bar = document.createElement('div');
      bar.className = 'cinema-controls';

      function setButtonVisual(btn, iconSvg, labelText, ariaLabel) {
        btn.innerHTML = `<span class="cinema-btn__icon">${iconSvg}</span>${labelText ? `<span class="cinema-btn__label">${labelText}</span>` : ''}`;
        btn.setAttribute('aria-label', ariaLabel);
        btn.title = ariaLabel;
      }

      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'cinema-btn cinema-btn--play';
      setButtonVisual(playBtn, CINEMA_ICONS.play, 'PLAY', 'Play');

      const scrub = document.createElement('div');
      scrub.className = 'cinema-scrub';
      scrub.setAttribute('role', 'slider');
      scrub.setAttribute('aria-label', 'Seek');
      scrub.setAttribute('aria-valuemin', '0');
      scrub.setAttribute('aria-valuemax', '100');
      scrub.setAttribute('aria-valuenow', '0');
      const track = document.createElement('div');
      track.className = 'cinema-scrub-track';
      const fill = document.createElement('div');
      fill.className = 'cinema-scrub-fill';
      track.appendChild(fill);
      scrub.appendChild(track);

      const tc = document.createElement('span');
      tc.className = 'cinema-tc';
      const tcFull = document.createElement('span');
      tcFull.className = 'cinema-tc__full';
      tcFull.textContent = '00:00:00:00 / 00:00:00:00';
      const tcShort = document.createElement('span');
      tcShort.className = 'cinema-tc__short';
      tcShort.textContent = '00:00 / 00:00';
      tc.append(tcFull, tcShort);

      const muteBtn = document.createElement('button');
      muteBtn.type = 'button';
      muteBtn.className = 'cinema-btn cinema-btn--mute';

      const fsBtn = document.createElement('button');
      fsBtn.type = 'button';
      fsBtn.className = 'cinema-btn cinema-btn--icon';

      bar.append(playBtn, scrub, tc, muteBtn, fsBtn);
      player.append(video, bar);
      section.appendChild(player);

      let hideTimer = null;
      let isScrubbing = false;
      let lastPointerType = 'mouse';
      let lastTouchTs = 0;
      let pointerInsideBar = false;

      function isPlayingNow() {
        return !video.paused && !video.ended;
      }

      function clearHideTimer() {
        if (hideTimer !== null) {
          clearTimeout(hideTimer);
          hideTimer = null;
        }
      }

      function hideControls() {
        clearHideTimer();
        if (!isPlayingNow() || isScrubbing) return;
        player.classList.remove('is-controls-visible');
      }

      function scheduleHide(delayMs = 2000) {
        clearHideTimer();
        if (!isPlayingNow() || isScrubbing) return;
        hideTimer = setTimeout(() => {
          hideTimer = null;
          if (isPlayingNow() && !isScrubbing) {
            player.classList.remove('is-controls-visible');
          }
        }, delayMs);
      }

      function revealControls(delayMs = 2400) {
        player.classList.add('is-controls-visible');
        if (isPlayingNow()) {
          scheduleHide(delayMs);
        } else {
          clearHideTimer();
        }
      }

      function updateTimecode(cur, dur) {
        const safeDur = Number.isFinite(dur) && dur > 0 ? dur : 0;
        const safeCur = Number.isFinite(cur) && cur > 0 ? cur : 0;
        tcFull.textContent = `${formatSMPTE(safeCur)} / ${formatSMPTE(safeDur)}`;
        tcShort.textContent = `${formatCompactTime(safeCur)} / ${formatCompactTime(safeDur)}`;
      }

      function syncMuteBtn() {
        if (video.muted) {
          setButtonVisual(muteBtn, CINEMA_ICONS.muted, 'MUTED', 'Unmute');
        } else {
          setButtonVisual(muteBtn, CINEMA_ICONS.soundOn, 'SOUND ON', 'Mute');
        }
      }

      function getFullscreenEl() {
        return document.fullscreenElement || document.webkitFullscreenElement || null;
      }

      function syncFullscreenBtn() {
        const isFs = getFullscreenEl() === player || getFullscreenEl() === video;
        setButtonVisual(fsBtn, isFs ? CINEMA_ICONS.fsExit : CINEMA_ICONS.fsEnter, '', isFs ? 'Exit fullscreen' : 'Fullscreen');
      }

      syncMuteBtn();
      syncFullscreenBtn();

      function togglePlay() {
        if (video.paused || video.ended) {
          activeVideos.forEach((other) => {
            if (other !== video && other.dataset.cinemaPlayer === '1' && !other.paused) {
              other.pause();
            }
          });
          video.play().catch(() => {
            video.muted = true;
            syncMuteBtn();
            video.play().catch(() => {});
          });
        } else {
          video.pause();
        }
      }

      player.addEventListener('pointerdown', (e) => {
        lastPointerType = e.pointerType || 'mouse';
        if (lastPointerType === 'touch' || lastPointerType === 'pen') {
          lastTouchTs = Date.now();
        }
      }, true);

      player.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse' || Date.now() - lastTouchTs < 700) return;
        if (isPlayingNow()) revealControls(pointerInsideBar ? 2800 : 2000);
      });

      player.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || Date.now() - lastTouchTs < 700) return;
        if (isPlayingNow()) revealControls(pointerInsideBar ? 2800 : 2000);
      });

      player.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'mouse' || Date.now() - lastTouchTs < 700) return;
        pointerInsideBar = false;
        if (isPlayingNow() && !isScrubbing) hideControls();
      });

      bar.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse' || Date.now() - lastTouchTs < 700) return;
        pointerInsideBar = true;
        if (isPlayingNow()) revealControls(2800);
      });

      bar.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'mouse' || Date.now() - lastTouchTs < 700) return;
        pointerInsideBar = false;
        if (isPlayingNow() && !isScrubbing) scheduleHide(1600);
      });

      bar.addEventListener('focusin', () => {
        if (isPlayingNow()) {
          clearHideTimer();
          player.classList.add('is-controls-visible');
        }
      });

      bar.addEventListener('focusout', () => {
        if (isPlayingNow() && !bar.contains(document.activeElement)) {
          scheduleHide(1600);
        }
      });

      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePlay();
      });

      video.addEventListener('click', () => {
        const isTouch = lastPointerType === 'touch' || lastPointerType === 'pen' || (Date.now() - lastTouchTs < 700);
        if (isTouch) {
          if (!isPlayingNow()) {
            togglePlay();
          } else if (player.classList.contains('is-controls-visible')) {
            hideControls();
          } else {
            revealControls(3200);
          }
        } else {
          togglePlay();
        }
      });

      video.addEventListener('play', () => {
        setButtonVisual(playBtn, CINEMA_ICONS.pause, 'PAUSE', 'Pause');
        player.classList.add('is-playing');
        const isTouch = lastPointerType === 'touch' || lastPointerType === 'pen' || (Date.now() - lastTouchTs < 800);
        revealControls(isTouch ? 900 : 1400);
      });

      video.addEventListener('pause', () => {
        clearHideTimer();
        player.classList.remove('is-playing', 'is-controls-visible');
        if (!video.ended) {
          setButtonVisual(playBtn, CINEMA_ICONS.play, 'PLAY', 'Play');
        }
      });

      video.addEventListener('ended', () => {
        clearHideTimer();
        player.classList.remove('is-playing', 'is-controls-visible');
        setButtonVisual(playBtn, CINEMA_ICONS.replay, 'REPLAY', 'Replay');
      });

      video.addEventListener('volumechange', syncMuteBtn);

      video.addEventListener('loadedmetadata', () => {
        updateTimecode(0, video.duration || 0);
      });

      video.addEventListener('timeupdate', () => {
        if (isScrubbing) return;
        const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
        const pct = dur > 0 ? Math.min(100, (video.currentTime / dur) * 100) : 0;
        fill.style.width = `${pct.toFixed(2)}%`;
        scrub.setAttribute('aria-valuenow', String(Math.round(pct)));
        updateTimecode(video.currentTime, dur);
      });

      function seekFromClientX(clientX) {
        const rect = scrub.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
        fill.style.width = `${(ratio * 100).toFixed(2)}%`;
        scrub.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
        if (dur > 0) {
          video.currentTime = ratio * dur;
          updateTimecode(video.currentTime, dur);
        }
      }

      scrub.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        isScrubbing = true;
        clearHideTimer();
        player.classList.add('is-controls-visible');
        try { scrub.setPointerCapture(e.pointerId); } catch (_) {}
        seekFromClientX(e.clientX);
      });

      scrub.addEventListener('pointermove', (e) => {
        if (!isScrubbing) return;
        seekFromClientX(e.clientX);
      });

      const endScrub = (e) => {
        if (!isScrubbing) return;
        isScrubbing = false;
        try { scrub.releasePointerCapture(e.pointerId); } catch (_) {}
        if (isPlayingNow()) {
          const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
          revealControls(isTouch ? 3000 : 2200);
        }
      };
      scrub.addEventListener('pointerup', endScrub);
      scrub.addEventListener('pointercancel', endScrub);

      muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        video.muted = !video.muted;
        syncMuteBtn();
        if (isPlayingNow()) {
          const isTouch = lastPointerType === 'touch' || lastPointerType === 'pen' || (Date.now() - lastTouchTs < 700);
          revealControls(isTouch ? 3000 : 2400);
        }
      });

      const onFsChange = () => syncFullscreenBtn();
      document.addEventListener('fullscreenchange', onFsChange);
      document.addEventListener('webkitfullscreenchange', onFsChange);
      activeCleanups.push(() => {
        clearHideTimer();
        document.removeEventListener('fullscreenchange', onFsChange);
        document.removeEventListener('webkitfullscreenchange', onFsChange);
      });

      fsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const fsEl = getFullscreenEl();
        if (fsEl) {
          if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } else if (player.requestFullscreen) {
          player.requestFullscreen().catch(() => {
            if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
          });
        } else if (player.webkitRequestFullscreen) {
          player.webkitRequestFullscreen();
        } else if (video.webkitEnterFullscreen) {
          video.webkitEnterFullscreen();
        } else if (video.requestFullscreen) {
          video.requestFullscreen().catch(() => {});
        }
        if (isPlayingNow()) revealControls(2600);
      });
    }

    const capText = App.loc(block.caption);
    if (capText) {
      const cap = document.createElement('div');
      cap.className = 'ed-caption';
      cap.textContent = capText;
      section.appendChild(cap);
    }

    return section;
  }

  /* ---------- BLOCK: ORIGINAL SOUNDTRACK / VINYL SLEEVE & LINER-NOTES TRACKLIST ---------- */
  function getSpotifyEmbedUrl(rawUrl) {
    const u = (rawUrl || '').trim();
    if (!u) return '';
    const m = u.match(/open\.spotify\.com\/(album|playlist|track)\/([a-zA-Z0-9]+)/i);
    if (m) return `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0`;
    if (/open\.spotify\.com\/embed\//i.test(u)) return u;
    return '';
  }

  function createSoundtrackBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block ost-block';

    const headText = App.loc(block.heading);
    if (block.index || headText) {
      const head = document.createElement('div');
      head.className = 'ed-chapter-head';
      if (block.index) {
        const idx = document.createElement('div');
        idx.className = 'ed-index';
        idx.textContent = block.index;
        head.appendChild(idx);
      }
      if (headText) {
        const h = document.createElement('h2');
        h.className = 'ed-heading';
        h.textContent = headText;
        head.appendChild(h);
      }
      section.appendChild(head);
    }

    const stage = document.createElement('div');
    stage.className = 'ost-stage';

    // LEFT: Vinyl Sleeve + Metadata + Actions
    const left = document.createElement('div');
    left.className = 'ost-left';

    const vinylWrap = document.createElement('div');
    vinylWrap.className = 'ost-vinyl-wrap';

    const disc = document.createElement('div');
    disc.className = 'ost-disc';
    const discLabel = document.createElement('div');
    discLabel.className = 'ost-disc__label';
    discLabel.textContent = block.discCode || 'OST · 18';
    disc.appendChild(discLabel);

    const sleeve = document.createElement('div');
    sleeve.className = 'ost-sleeve';
    if (block.coverUrl) {
      const img = document.createElement('img');
      img.src = App.resolveMediaUrl(block.coverUrl);
      img.alt = App.loc(block.albumTitle) || 'Soundtrack cover';
      img.loading = 'lazy';
      sleeve.appendChild(img);
    }
    vinylWrap.append(disc, sleeve);
    left.appendChild(vinylWrap);

    const albumTitle = App.loc(block.albumTitle);
    if (albumTitle) {
      const t = document.createElement('h3');
      t.className = 'ost-title';
      t.textContent = albumTitle;
      left.appendChild(t);
    }

    const albumSub = App.loc(block.subtitle);
    if (albumSub) {
      const sub = document.createElement('div');
      sub.className = 'ost-sub';
      sub.textContent = albumSub;
      left.appendChild(sub);
    }

    const noteText = App.loc(block.note);
    if (noteText) {
      const p = document.createElement('p');
      p.className = 'ost-note';
      p.textContent = noteText;
      left.appendChild(p);
    }

    const tags = (block.tags || []).filter(Boolean);
    if (tags.length) {
      const tagRow = document.createElement('div');
      tagRow.className = 'ost-tags';
      tags.forEach((tg) => {
        const sp = document.createElement('span');
        sp.className = 'ost-tag';
        sp.textContent = tg;
        tagRow.appendChild(sp);
      });
      left.appendChild(tagRow);
    }

    const embedSrc = getSpotifyEmbedUrl(block.spotifyUrl || block.embedUrl);
    const externalUrl = (block.spotifyUrl || '').trim();
    const actions = document.createElement('div');
    actions.className = 'ost-actions';

    let embedWrap = null;
    let embedLoaded = false;
    let embedOpen = false;

    if (embedSrc) {
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'ost-btn ost-btn--primary';
      toggleBtn.textContent = App.t('ostPlayEmbed');
      toggleBtn.addEventListener('click', () => {
        embedOpen = !embedOpen;
        section.classList.toggle('is-playing', embedOpen);
        toggleBtn.textContent = embedOpen ? App.t('ostHideEmbed') : App.t('ostPlayEmbed');
        if (embedWrap) {
          embedWrap.classList.toggle('is-open', embedOpen);
          if (embedOpen) {
            if (!embedLoaded) {
              const iframe = document.createElement('iframe');
              iframe.src = embedSrc;
              iframe.className = 'ost-spotify-frame';
              iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
              iframe.loading = 'lazy';
              iframe.title = albumTitle || 'Spotify Soundtrack Player';
              embedWrap.appendChild(iframe);
              embedLoaded = true;
            }
          } else {
            setTimeout(() => {
              if (!embedOpen && embedWrap) {
                embedWrap.innerHTML = '';
                embedLoaded = false;
              }
            }, 380);
          }
        }
      });
      actions.appendChild(toggleBtn);
    }

    if (externalUrl) {
      const link = document.createElement('a');
      link.className = 'ost-btn';
      link.href = externalUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = App.t('ostOpenExternal');
      actions.appendChild(link);
    }

    if (actions.children.length) left.appendChild(actions);

    // RIGHT: Archival Liner-Notes Tracklist
    const right = document.createElement('div');
    right.className = 'ost-right';

    const tracks = block.tracks || [];
    const hasHudTag = tracks.some((tr) => tr && tr.highlight);
    const tlHead = document.createElement('div');
    tlHead.className = 'ost-tl-head';
    const tlLeft = document.createElement('span');
    tlLeft.textContent = `TRACKLIST · ${String(tracks.length).padStart(2, '0')} TRACKS${block.totalDuration ? ' · ' + block.totalDuration : ''}`;
    tlHead.appendChild(tlLeft);
    if (hasHudTag) {
      const tlRight = document.createElement('span');
      tlRight.className = 'ost-tl-legend';
      tlRight.innerHTML = `<span class="ost-hud-dot"></span> ${App.t('ostDirectorCredit')}`;
      tlHead.appendChild(tlRight);
    }
    right.appendChild(tlHead);

    const list = document.createElement('ol');
    list.className = 'ost-tracklist';
    tracks.forEach((tr, idx) => {
      const li = document.createElement('li');
      li.className = 'ost-track' + (tr.highlight ? ' is-hud' : '');

      const num = document.createElement('span');
      num.className = 'ost-track__num';
      num.textContent = String(idx + 1).padStart(2, '0');

      const main = document.createElement('div');
      main.className = 'ost-track__main';

      const nameRow = document.createElement('div');
      nameRow.className = 'ost-track__name';
      nameRow.textContent = tr.title || '';
      if (tr.highlight) {
        const dot = document.createElement('span');
        dot.className = 'ost-hud-dot';
        dot.title = App.t('ostDirectorCredit');
        nameRow.appendChild(dot);
      }

      const artist = document.createElement('div');
      artist.className = 'ost-track__artist';
      artist.textContent = tr.artist || '';

      main.append(nameRow, artist);

      const dur = document.createElement('span');
      dur.className = 'ost-track__dur';
      dur.textContent = tr.duration || '';

      li.append(num, main, dur);
      list.appendChild(li);
    });
    right.appendChild(list);

    stage.append(left, right);
    section.appendChild(stage);

    if (embedSrc) {
      embedWrap = document.createElement('div');
      embedWrap.className = 'ost-embed-drawer';
      section.appendChild(embedWrap);
    }

    return section;
  }

  /* ---------- BLOCK: ARCHITECTURAL SPATIAL CONTRACTION (SCROLL-DRIVEN ZOOM) ---------- */
  function createSpatialContractionBlock(block) {
    const layers = (block.layers || []).filter(Boolean);
    const N = layers.length;
    const section = document.createElement('section');
    section.className = 'ed-block sc-block';
    if (!N) return section;

    const lang = App.state.lang;
    const headText = App.loc(block.heading);
    const subText = App.loc(block.subtitle);
    if (block.index || headText || subText) {
      const head = document.createElement('div');
      head.className = 'ed-chapter-head sc-head';
      if (block.index) {
        const idx = document.createElement('div');
        idx.className = 'ed-index';
        idx.textContent = block.index;
        head.appendChild(idx);
      }
      if (headText) {
        const h = document.createElement('h2');
        h.className = 'ed-heading';
        h.textContent = headText;
        head.appendChild(h);
      }
      if (subText) {
        const sub = document.createElement('p');
        sub.className = 'sc-lead';
        sub.textContent = subText;
        head.appendChild(sub);
      }
      section.appendChild(head);
    }

    const runway = document.createElement('div');
    runway.className = 'sc-runway';
    runway.style.setProperty('--sc-steps', String(N));

    const sticky = document.createElement('div');
    sticky.className = 'sc-sticky';

    const card = document.createElement('div');
    card.className = 'sc-card';

    // Top telemetry header (FIG. 01 — SPATIAL CONTRACTION | 01 / 04 | MODE TOGGLE)
    const topBar = document.createElement('div');
    topBar.className = 'sc-topbar';

    const figLbl = document.createElement('span');
    figLbl.className = 'sc-fig-label';
    figLbl.textContent = block.figLabel || 'FIG. 01 — SPATIAL CONTRACTION';

    const topRight = document.createElement('div');
    topRight.className = 'sc-topbar-right';

    const modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.className = 'sc-mode-btn';
    let blueprintOnly = false;
    const syncModeBtn = () => {
      card.classList.toggle('is-blueprint-only', blueprintOnly);
      modeBtn.textContent = blueprintOnly
        ? (lang === 'zh' ? '切换实景融合' : 'STAGE + GRID')
        : (lang === 'zh' ? '纯建筑图解' : 'BLUEPRINT ONLY');
    };
    syncModeBtn();
    modeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      blueprintOnly = !blueprintOnly;
      syncModeBtn();
    });

    const stepBadge = document.createElement('span');
    stepBadge.className = 'sc-step-badge';
    stepBadge.textContent = `01 / ${String(N).padStart(2, '0')}`;

    const yearTag = document.createElement('span');
    yearTag.className = 'sc-year-tag';
    yearTag.textContent = block.yearTag || '';

    topRight.append(modeBtn, stepBadge);
    if (block.yearTag) topRight.appendChild(yearTag);
    topBar.append(figLbl, topRight);

    // Main viewport stage: real concert photo stack + continuous zooming architectural SVG
    const stage = document.createElement('div');
    stage.className = 'sc-stage';

    const photoStack = document.createElement('div');
    photoStack.className = 'sc-photo-stack';
    const modalItems = [];
    const photoEls = layers.map((ly, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'sc-photo-layer';
      const src = App.resolveMediaUrl(ly.image || '');
      const cap = `${ly.num || String(i + 1).padStart(2, '0')} · ${ly.en || ''} / ${ly.zh || ''} — ${App.loc(ly.tagline)}`;
      modalItems.push({ src, caption: cap });
      if (src) {
        const img = document.createElement('img');
        img.src = src;
        img.alt = `${ly.en || ''} ${ly.zh || ''}`.trim();
        img.loading = i === 0 ? 'eager' : 'lazy';
        wrap.appendChild(img);
      }
      photoStack.appendChild(wrap);
      return wrap;
    });

    const vignette = document.createElement('div');
    vignette.className = 'sc-vignette';

    // Architectural Nested-Coordinate Blueprint SVG (inspired by FIG. 01 + Interaction Study)
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'sc-svg');
    svg.setAttribute('viewBox', '0 0 1000 540');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `
      <g class="sc-zoom-group" transform="translate(500 270) scale(1) translate(-500 -270)">
        <!-- Center Crosshairs & Diagonal Vanishing Guidelines -->
        <line class="sc-guide sc-guide--dash" x1="500" y1="8" x2="500" y2="532" />
        <line class="sc-guide sc-guide--dash" x1="160" y1="270" x2="840" y2="270" />
        <line class="sc-guide sc-guide--dash" x1="260" y1="30" x2="740" y2="510" />
        <line class="sc-guide sc-guide--dash" x1="740" y1="30" x2="260" y2="510" />

        <!-- LAYER 01: COSMOS (480x480) -->
        <g class="sc-ring sc-ring--0">
          <rect class="sc-box" x="260" y="30" width="480" height="480" />
          <text class="sc-tag" x="274" y="54">01 / COSMOS</text>
          <!-- Starfield coordinate points -->
          <circle class="sc-dot" cx="195" cy="90" r="2.2" />
          <circle class="sc-dot" cx="232" cy="186" r="1.6" />
          <circle class="sc-dot" cx="204" cy="402" r="2.0" />
          <circle class="sc-dot" cx="305" cy="64" r="2.2" />
          <circle class="sc-dot" cx="426" cy="58" r="1.7" />
          <circle class="sc-dot" cx="678" cy="52" r="2.1" />
          <circle class="sc-dot" cx="716" cy="76" r="1.8" />
          <circle class="sc-dot" cx="792" cy="148" r="2.2" />
          <circle class="sc-dot" cx="815" cy="378" r="1.8" />
          <circle class="sc-dot" cx="720" cy="472" r="2.0" />
          <circle class="sc-dot" cx="310" cy="482" r="2.2" />
          <!-- Orbital meridian sphere motif -->
          <circle class="sc-motif" cx="500" cy="270" r="106" />
          <ellipse class="sc-motif" cx="500" cy="270" rx="106" ry="38" />
          <ellipse class="sc-motif" cx="500" cy="270" rx="44" ry="106" />
        </g>

        <!-- LAYER 02: CITY (352x352) -->
        <g class="sc-ring sc-ring--1">
          <rect class="sc-box" x="324" y="94" width="352" height="352" />
          <text class="sc-tag" x="336" y="114">02 / CITY</text>
          <!-- Architectural city block outlines -->
          <rect class="sc-motif" x="338" y="124" width="34" height="22" />
          <rect class="sc-motif" x="384" y="106" width="44" height="34" />
          <rect class="sc-motif" x="614" y="108" width="46" height="36" />
          <rect class="sc-motif" x="340" y="294" width="26" height="62" />
          <rect class="sc-motif" x="634" y="180" width="28" height="58" />
          <rect class="sc-motif" x="636" y="318" width="26" height="54" />
          <rect class="sc-motif" x="348" y="394" width="84" height="36" />
          <rect class="sc-motif" x="564" y="392" width="54" height="38" />
        </g>

        <!-- LAYER 03: ROOM 45m² (236x236) -->
        <g class="sc-ring sc-ring--2">
          <rect class="sc-box" x="382" y="152" width="236" height="236" />
          <text class="sc-tag" x="394" y="170">03 / 45m² ROOM</text>
          <!-- Minimal apartment floorplan CAD partitions -->
          <rect class="sc-motif" x="396" y="176" width="70" height="30" />
          <line class="sc-motif" x1="406" y1="176" x2="406" y2="206" />
          <rect class="sc-motif" x="530" y="178" width="56" height="24" />
          <rect class="sc-motif" x="396" y="330" width="34" height="40" />
          <rect class="sc-motif" x="564" y="332" width="36" height="38" />
        </g>

        <!-- LAYER 04: INNER SELF (134x134) -->
        <g class="sc-ring sc-ring--3">
          <rect class="sc-box" x="433" y="203" width="134" height="134" />
          <text class="sc-tag" x="443" y="219">04 / INNER</text>
          <circle class="sc-halo" cx="500" cy="270" r="34" />
          <!-- Public-signage pictogram figure (小人) -->
          <g class="sc-figure" transform="translate(500 270)">
            <circle cx="0" cy="-14" r="4.4" />
            <path d="M-4.6 -7.6 L4.6 -7.6 L6.2 9.5 L2.4 9.5 L2.4 19.5 L-2.4 19.5 L-2.4 9.5 L-6.2 9.5 Z" />
          </g>
        </g>
      </g>

      <!-- Fixed HUD right-edge depth ticks -->
      <g class="sc-ticks">
        <g class="sc-tick sc-tick--0">
          <line x1="742" y1="36" x2="862" y2="36" />
          <text x="870" y="40">01 · COSMOS</text>
        </g>
        <g class="sc-tick sc-tick--1">
          <line x1="742" y1="100" x2="862" y2="100" />
          <text x="870" y="104">02 · CITY</text>
        </g>
        <g class="sc-tick sc-tick--2">
          <line x1="742" y1="164" x2="862" y2="164" />
          <text x="870" y="168">03 · ROOM</text>
        </g>
        <g class="sc-tick sc-tick--3">
          <line x1="742" y1="228" x2="862" y2="228" />
          <text x="870" y="232">04 · INNER</text>
        </g>
      </g>
    `;

    const zoomGroup = svg.querySelector('.sc-zoom-group');
    const ringEls = [0, 1, 2, 3].map((i) => svg.querySelector(`.sc-ring--${i}`));
    const tickEls = [0, 1, 2, 3].map((i) => svg.querySelector(`.sc-tick--${i}`));

    const stageLabel = document.createElement('div');
    stageLabel.className = 'sc-stage-title';
    stageLabel.textContent = layers[0].en || 'COSMOS';

    const scrollCue = document.createElement('div');
    scrollCue.className = 'sc-scroll-cue';
    scrollCue.textContent = lang === 'zh' ? '向下滚动深入空间 ↓ · 点击全屏审片' : 'SCROLL TO CONTRACT SPACE ↓ · CLICK TO INSPECT';

    stage.append(photoStack, vignette, svg, stageLabel, scrollCue);

    // Clicking stage opens active layer photo in lightbox
    let currentIdx = 0;
    stage.addEventListener('click', () => {
      if (modalItems.length) openStillModal(modalItems, currentIdx);
    });

    // Bottom interactive scale rail + layer tabs + caption
    const footer = document.createElement('div');
    footer.className = 'sc-footer';

    // MACRO ---> MICRO scale rail
    const scaleRow = document.createElement('div');
    scaleRow.className = 'sc-scale-row';
    const macroLbl = document.createElement('span');
    macroLbl.className = 'sc-scale-end';
    macroLbl.textContent = 'MACRO';
    const scaleTrack = document.createElement('div');
    scaleTrack.className = 'sc-scale-track';
    const scaleFill = document.createElement('div');
    scaleFill.className = 'sc-scale-fill';
    const scaleDot = document.createElement('div');
    scaleDot.className = 'sc-scale-dot';
    scaleTrack.append(scaleFill, scaleDot);
    const microLbl = document.createElement('span');
    microLbl.className = 'sc-scale-end';
    microLbl.textContent = 'MICRO →';
    scaleRow.append(macroLbl, scaleTrack, microLbl);

    // Layer selector tabs + active caption
    const footBottom = document.createElement('div');
    footBottom.className = 'sc-foot-bottom';

    const tabsWrap = document.createElement('div');
    tabsWrap.className = 'sc-tabs';
    const tabBtns = layers.map((ly, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sc-tab' + (idx === 0 ? ' is-active' : '');
      const numSp = document.createElement('span');
      numSp.className = 'sc-tab__num';
      numSp.textContent = ly.num || String(idx + 1).padStart(2, '0');
      const txtSp = document.createElement('span');
      txtSp.textContent = lang === 'zh' ? (ly.zh || ly.en || '') : (ly.en || ly.zh || '');
      btn.append(numSp, txtSp);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        jumpToLayer(idx);
      });
      tabsWrap.appendChild(btn);
      return btn;
    });

    const captionWrap = document.createElement('div');
    captionWrap.className = 'sc-caption-wrap';
    const capMeta = document.createElement('div');
    capMeta.className = 'sc-cap-meta';
    const capTitle = document.createElement('span');
    capTitle.className = 'sc-cap-title';
    const capScale = document.createElement('span');
    capScale.className = 'sc-cap-scale';
    capMeta.append(capTitle, capScale);
    const capDesc = document.createElement('p');
    capDesc.className = 'sc-cap-desc';
    captionWrap.append(capMeta, capDesc);

    footBottom.append(tabsWrap, captionWrap);
    footer.append(scaleRow, footBottom);

    card.append(topBar, stage, footer);
    sticky.appendChild(card);
    runway.appendChild(sticky);
    section.appendChild(runway);

    // Render state for continuous progress u in [0, N-1]
    let currentU = 0;
    let manualRaf = 0;

    function applyProgress(u) {
      const clamped = Math.max(0, Math.min(N - 1, u));
      currentU = clamped;
      const t = N > 1 ? clamped / (N - 1) : 0;

      // Exponential architectural zoom: base 0.90 leaves breathing room for bottom label, zooming ~1.48x deeper per step
      const zoomScale = 0.90 * Math.pow(1.48, clamped);
      zoomGroup.setAttribute(
        'transform',
        `translate(500 264) scale(${zoomScale.toFixed(4)}) translate(-500 -270)`
      );

      // Update nested ring highlight & subtle fade of passed outer rings
      ringEls.forEach((ring, i) => {
        if (!ring) return;
        const dist = Math.abs(clamped - i);
        const passed = clamped - i;
        let op = 0.34;
        if (dist < 0.65) {
          op = 0.34 + 0.66 * (1 - dist / 0.65);
        } else if (passed > 0.65) {
          op = Math.max(0.05, 0.34 - (passed - 0.65) * 0.25);
        }
        ring.style.opacity = op.toFixed(3);
        ring.classList.toggle('is-active', Math.round(clamped) === i);
      });

      // Update concert photography stack crossfade + smooth dolly-in
      photoEls.forEach((el, i) => {
        const dist = Math.abs(clamped - i);
        const op = Math.max(0, 1 - dist * 1.15);
        const dolly = 1 + (clamped - i) * 0.065;
        el.style.opacity = op.toFixed(3);
        el.style.transform = `scale(${Math.max(0.96, Math.min(1.16, dolly)).toFixed(4)})`;
      });

      // Update scale bar
      const pct = (t * 100).toFixed(2);
      scaleFill.style.width = `${pct}%`;
      scaleDot.style.left = `${pct}%`;

      // Update discrete active layer HUD
      const activeIdx = Math.min(N - 1, Math.max(0, Math.round(clamped)));
      currentIdx = activeIdx;
      const ly = layers[activeIdx];
      stepBadge.textContent = `${String(activeIdx + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`;
      stageLabel.textContent = (ly.en || '').toUpperCase();
      capTitle.textContent = lang === 'zh'
        ? `${ly.en || ''} / ${ly.zh || ''}`
        : `${ly.en || ''}${ly.zh ? ' · ' + ly.zh : ''}`;
      capScale.textContent = ly.scale || '';
      capDesc.textContent = App.loc(ly.tagline);

      tabBtns.forEach((b, i) => b.classList.toggle('is-active', i === activeIdx));
      tickEls.forEach((tk, i) => {
        if (tk) tk.classList.toggle('is-active', i === activeIdx);
      });
    }

    function getStickyMetrics() {
      const runwayH = runway.offsetHeight;
      const stickyH = sticky.offsetHeight;
      const maxTravel = runwayH - stickyH;
      const stickyTop = parseFloat(getComputedStyle(sticky).top) || 76;
      return { maxTravel, stickyTop };
    }

    function syncFromScroll() {
      if (!rootEl || !section.isConnected) return;
      const { maxTravel, stickyTop } = getStickyMetrics();
      if (maxTravel <= 40) return; // compact mobile mode: controlled via tabs
      const rRect = runway.getBoundingClientRect();
      const rootRect = rootEl.getBoundingClientRect();
      const scrolled = -(rRect.top - rootRect.top - stickyTop);
      const t = Math.max(0, Math.min(1, scrolled / maxTravel));
      applyProgress(t * (N - 1));
    }

    function jumpToLayer(targetIdx) {
      const { maxTravel, stickyTop } = getStickyMetrics();
      if (rootEl && maxTravel > 40) {
        const rRect = runway.getBoundingClientRect();
        const rootRect = rootEl.getBoundingClientRect();
        const runwayTopInScroll = rootEl.scrollTop + (rRect.top - rootRect.top);
        const targetScroll = runwayTopInScroll - stickyTop + (targetIdx / Math.max(1, N - 1)) * maxTravel;
        rootEl.scrollTo({ top: Math.max(0, targetScroll), behavior: 'smooth' });
      } else {
        cancelAnimationFrame(manualRaf);
        const startU = currentU;
        const startTs = performance.now();
        const dur = 520;
        const step = (now) => {
          const p = Math.min(1, (now - startTs) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          applyProgress(startU + (targetIdx - startU) * eased);
          if (p < 1) manualRaf = requestAnimationFrame(step);
        };
        manualRaf = requestAnimationFrame(step);
      }
    }

    let scrollRaf = 0;
    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        syncFromScroll();
      });
    };

    if (rootEl) rootEl.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    activeCleanups.push(() => {
      cancelAnimationFrame(scrollRaf);
      cancelAnimationFrame(manualRaf);
      if (rootEl) rootEl.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    });

    // Initial frame
    applyProgress(0);
    requestAnimationFrame(syncFromScroll);

    return section;
  }

  /* ==========================================================================
     BESPOKE INTERACTIVE BLOCKS — 《回响》ECHO ARCHITECTURAL & NARRATIVE ENGINE
     Palette: VOID (#090909) · FABRIC (#efeee9) · SHADOW (#858585) · THREAD (#b91f29)
     ========================================================================== */
  function echoFigureSvg(cx, cy, scale = 1, fill = 'currentColor', cls = '') {
    const cAttr = cls ? ` class="${cls}"` : '';
    return `<g${cAttr} transform="translate(${cx} ${cy}) scale(${scale})">
      <circle cx="0" cy="-64" r="15.5" fill="${fill}" />
      <path d="M-23 -36 C-28 -36 -33 -30 -33 -22 L-30 22 C-30 25 -27 27 -24 27 L-18 27 L-15 80 L-4 80 L-2 30 L2 30 L4 80 L15 80 L18 27 L24 27 C27 27 30 25 30 22 L33 -22 C33 -30 28 -36 23 -36 Z" fill="${fill}" />
    </g>`;
  }

  function createEchoHeader(block) {
    const headText = App.loc(block.heading);
    const subText = App.loc(block.subheading);
    if (!block.index && !headText && !subText) return null;
    const head = document.createElement('div');
    head.className = 'ed-chapter-head echo-head';
    if (block.index) {
      const idx = document.createElement('div');
      idx.className = 'ed-index';
      idx.textContent = block.index;
      head.appendChild(idx);
    }
    if (headText) {
      const h = document.createElement('h2');
      h.className = 'ed-heading';
      h.textContent = headText;
      head.appendChild(h);
    }
    if (subText) {
      const sub = document.createElement('p');
      sub.className = 'echo-subhead';
      sub.textContent = subText;
      head.appendChild(sub);
    }
    return head;
  }

  function createEchoEssay(block) {
    const zh = block.essay?.zh || '';
    const en = block.essay?.en || '';
    const primary = App.state.lang === 'zh' ? (zh || en) : (en || zh);
    const secondary = App.state.lang === 'zh' ? en : zh;
    if (!primary) return null;
    const wrap = document.createElement('div');
    wrap.className = 'echo-essay';
    const p1 = document.createElement('p');
    p1.className = 'echo-essay__main';
    p1.textContent = primary;
    wrap.appendChild(p1);
    if (secondary && secondary.trim() !== primary.trim()) {
      const p2 = document.createElement('p');
      p2.className = 'echo-essay__alt';
      p2.textContent = secondary;
      wrap.appendChild(p2);
    }
    return wrap;
  }

  /* ---------- 1. ECHO MIRROR: SCROLL & LAG CONFRONTATION WITH THE SELF ---------- */
  function createEchoMirrorBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block echo-block echo-mirror';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const card = document.createElement('div');
    card.className = 'echo-plate echo-mirror__plate';

    const topMeta = document.createElement('div');
    topMeta.className = 'echo-plate__top';
    const kicker = document.createElement('span');
    kicker.className = 'echo-plate__fig';
    kicker.textContent = block.kicker || "DIRECTOR'S STATEMENT / 001";
    const phasePill = document.createElement('span');
    phasePill.className = 'echo-mirror__status';
    phasePill.textContent = isZh ? 'SYNC · 镜像同步' : 'SYNC · MIRROR ALIGNED';
    topMeta.append(kicker, phasePill);
    card.appendChild(topMeta);

    const quoteMain = document.createElement('div');
    quoteMain.className = 'echo-mirror__quotes';
    const qEn = document.createElement('p');
    qEn.className = 'echo-mirror__en';
    qEn.textContent = block.statementEn || 'We project the parts of ourselves we cannot accept onto someone else.';
    const qZh = document.createElement('p');
    qZh.className = 'echo-mirror__zh';
    qZh.textContent = block.statementZh || '我们往往把无法容忍的自我，投射成一个外部的敌人。';
    quoteMain.append(qEn, qZh);
    if (block.couplet) {
      const cpl = document.createElement('div');
      cpl.className = 'echo-mirror__couplet';
      const cPrimary = document.createElement('span');
      cPrimary.textContent = App.loc(block.couplet);
      cpl.appendChild(cPrimary);
      const otherLang = isZh ? (block.couplet.en || '') : (block.couplet.zh || '');
      if (otherLang) {
        const cAlt = document.createElement('span');
        cAlt.className = 'echo-mirror__couplet-alt';
        cAlt.textContent = otherLang;
        cpl.appendChild(cAlt);
      }
      quoteMain.appendChild(cpl);
    }
    card.appendChild(quoteMain);

    const svgWrap = document.createElement('div');
    svgWrap.className = 'echo-mirror__stage';
    svgWrap.innerHTML = `
      <svg class="echo-svg echo-mirror__svg" viewBox="0 0 880 390" role="img" aria-label="Self and Mirror Projection">
        <defs>
          <linearGradient id="echoMirrorGlass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="rgba(239,238,233,0)" />
            <stop offset="50%" stop-color="rgba(239,238,233,0.13)" />
            <stop offset="100%" stop-color="rgba(239,238,233,0)" />
          </linearGradient>
          <radialGradient id="echoRedPulse" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="rgba(185,31,41,0.85)" />
            <stop offset="100%" stop-color="rgba(185,31,41,0)" />
          </radialGradient>
        </defs>
        <rect x="396" y="28" width="88" height="292" fill="url(#echoMirrorGlass)" />
        <line x1="306" y1="118" x2="574" y2="118" class="echo-mirror__guide" />
        <line x1="306" y1="185" x2="574" y2="185" class="echo-mirror__guide" />
        <line x1="306" y1="252" x2="574" y2="252" class="echo-mirror__guide" />
        <line x1="440" y1="28" x2="440" y2="320" class="echo-mirror__axis" />
        <circle class="echo-mirror__pulse-halo" cx="440" cy="185" r="18" fill="url(#echoRedPulse)" />
        <circle class="echo-mirror__dot" cx="440" cy="185" r="5.5" />
        <g class="echo-mirror__self">${echoFigureSvg(250, 198, 1.38, 'var(--echo-fabric)')}</g>
        <g class="echo-mirror__ghost-3" opacity="0.09">${echoFigureSvg(630, 198, 1.38, 'var(--echo-shadow)')}</g>
        <g class="echo-mirror__ghost-2" opacity="0.18">${echoFigureSvg(630, 198, 1.38, 'var(--echo-shadow)')}</g>
        <g class="echo-mirror__ghost-1" opacity="0.32">${echoFigureSvg(630, 198, 1.38, 'var(--echo-shadow)')}</g>
        <g class="echo-mirror__proj">${echoFigureSvg(630, 198, 1.38, 'var(--echo-shadow)')}</g>
        <text x="250" y="362" text-anchor="middle" class="echo-svg-label">SELF</text>
        <text x="440" y="362" text-anchor="middle" class="echo-svg-label echo-svg-label--muted">MIRROR</text>
        <text x="630" y="362" text-anchor="middle" class="echo-svg-label echo-svg-label--muted">PROJECTION</text>
      </svg>
    `;
    card.appendChild(svgWrap);

    const footer = document.createElement('div');
    footer.className = 'echo-mirror__footer';
    const fEn = document.createElement('p');
    fEn.className = 'echo-mirror__foot-en';
    fEn.textContent = block.footerEn || 'I created you from my memories.';
    const fZh = document.createElement('p');
    fZh.className = 'echo-mirror__foot-zh';
    fZh.textContent = block.footerZh || '你是由我的记忆投射在这个空间里创生而出的存在。';
    footer.append(fEn, fZh);
    card.appendChild(footer);

    section.appendChild(card);

    // Scroll + pointer spring-lag mirror physics
    const selfEl = svgWrap.querySelector('.echo-mirror__self');
    const projEl = svgWrap.querySelector('.echo-mirror__proj');
    const g1El = svgWrap.querySelector('.echo-mirror__ghost-1');
    const g2El = svgWrap.querySelector('.echo-mirror__ghost-2');
    const g3El = svgWrap.querySelector('.echo-mirror__ghost-3');
    const haloEl = svgWrap.querySelector('.echo-mirror__pulse-halo');

    let targetSelfX = 0;
    let curSelfX = 0;
    let curProjX = 0;
    let curProjRot = 0;
    let g1X = 0, g2X = 0, g3X = 0;
    let scrollProgress = 0.45;

    function updateScrollProgress() {
      const rect = card.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const total = vh + rect.height;
      const p = (vh - rect.top) / Math.max(1, total);
      scrollProgress = Math.max(0, Math.min(1, p));
    }

    const onPtrMove = (e) => {
      const rect = svgWrap.getBoundingClientRect();
      if (rect.width <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      targetSelfX = Math.max(-1, Math.min(1, nx)) * 22;
    };
    const onPtrLeave = () => { targetSelfX = 0; };

    svgWrap.addEventListener('pointermove', onPtrMove);
    svgWrap.addEventListener('pointerleave', onPtrLeave);
    if (rootEl) rootEl.addEventListener('scroll', updateScrollProgress, { passive: true });
    window.addEventListener('resize', updateScrollProgress, { passive: true });

    compareAnimators.push((dt, phase) => {
      const clampedDt = Math.min(0.05, dt || 0.016);
      const divBell = Math.sin(scrollProgress * Math.PI);
      const drift = Math.sin(phase * 1.15) * (6 + divBell * 16);
      const outOfSync = divBell * 26;

      curSelfX += (targetSelfX - curSelfX) * Math.min(1, clampedDt * 9);
      const desiredProjX = -curSelfX * 0.72 + outOfSync + drift;
      const desiredRot = (divBell * 5.2) * Math.sin(phase * 0.85 + 0.5) + (curSelfX * 0.08);

      curProjX += (desiredProjX - curProjX) * Math.min(1, clampedDt * 2.6);
      curProjRot += (desiredRot - curProjRot) * Math.min(1, clampedDt * 2.4);
      g1X += (curProjX + 10 + divBell * 12 - g1X) * Math.min(1, clampedDt * 2.1);
      g2X += (curProjX + 22 + divBell * 24 - g2X) * Math.min(1, clampedDt * 1.6);
      g3X += (curProjX + 34 + divBell * 36 - g3X) * Math.min(1, clampedDt * 1.2);

      if (selfEl) selfEl.setAttribute('transform', `translate(${curSelfX.toFixed(2)} 0)`);
      if (projEl) projEl.setAttribute('transform', `translate(${curProjX.toFixed(2)} 0) rotate(${curProjRot.toFixed(2)} 630 220)`);
      if (g1El) g1El.setAttribute('transform', `translate(${g1X.toFixed(2)} 0) rotate(${(curProjRot * 1.15).toFixed(2)} 630 220)`);
      if (g2El) g2El.setAttribute('transform', `translate(${g2X.toFixed(2)} 0) rotate(${(curProjRot * 1.32).toFixed(2)} 630 220)`);
      if (g3El) g3El.setAttribute('transform', `translate(${g3X.toFixed(2)} 0) rotate(${(curProjRot * 1.5).toFixed(2)} 630 220)`);
      if (haloEl) haloEl.setAttribute('r', (14 + divBell * 10 + Math.sin(phase * 2.2) * 3).toFixed(1));

      if (scrollProgress < 0.22) {
        phasePill.textContent = isZh ? '01 · 镜像同步' : '01 · MIRROR SYNC';
        phasePill.classList.remove('is-diverging');
      } else if (scrollProgress < 0.78) {
        phasePill.textContent = isZh ? '02 · 镜像失控 · 慢半拍' : '02 · DIVERGING · 0.5 BEAT LAG';
        phasePill.classList.add('is-diverging');
      } else {
        phasePill.textContent = isZh ? '03 · 镜像重合' : '03 · CONVERGED';
        phasePill.classList.remove('is-diverging');
      }
    });

    activeCleanups.push(() => {
      svgWrap.removeEventListener('pointermove', onPtrMove);
      svgWrap.removeEventListener('pointerleave', onPtrLeave);
      if (rootEl) rootEl.removeEventListener('scroll', updateScrollProgress);
      window.removeEventListener('resize', updateScrollProgress);
    });

    requestAnimationFrame(updateScrollProgress);
    return section;
  }

  /* ---------- 2. ECHO NARRATIVE LOOP (FIG. 01 — THE RECURRING SELF) ---------- */
  function createEchoLoopBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block echo-block echo-loop';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const acts = block.acts || [
      { num: '01', en: 'GENESIS', zh: '创生', title: { zh: '我创造了你', en: 'I Created You' }, desc: { zh: '从记忆中投射出一个与恋人相似的存在。', en: 'Projecting a figure sculpted from memory into the space.' } },
      { num: '02', en: 'CONFLICT', zh: '撕扯', title: { zh: '我开始憎恨你', en: 'I Began to Resent You' }, desc: { zh: '曾经的情感创伤在这个空间内重新上演。', en: 'Old wounds replay and collide inside the enclosed stage.' } },
      { num: '03', en: 'RECOGNITION', zh: '觉察', title: { zh: '原来你就是我', en: 'You Were Always Me' }, desc: { zh: '意识到自己所对抗的是自身的执念。', en: 'Realising the adversary was never external, only obsession.' } },
      { num: '04', en: 'DISSOLUTION', zh: '消解', title: { zh: '我们一同消失', en: 'We Dissolve Together' }, desc: { zh: '镜像与本体逐渐消解，却又成为下一次轮回的起点。', en: 'Self and reflection fade away — seeding the next recurrence.' } }
    ];

    const card = document.createElement('div');
    card.className = 'echo-plate echo-loop__plate';
    card.dataset.activeAct = '0';

    const topMeta = document.createElement('div');
    topMeta.className = 'echo-plate__top';
    topMeta.innerHTML = `<span class="echo-plate__fig">${block.fig || 'FIG. 01 — THE RECURRING SELF'}</span><span class="echo-plate__hint">${isZh ? '点击章节节点查看轮回状态' : 'CLICK ANY ACT TO INSPECT THE LOOP'}</span>`;
    card.appendChild(topMeta);

    const svgWrap = document.createElement('div');
    svgWrap.className = 'echo-loop__diagram';
    svgWrap.innerHTML = `
      <svg class="echo-svg" viewBox="0 0 840 540" role="img" aria-label="The Recurring Self 4-Act Loop">
        <defs>
          <marker id="echoArrLight" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M1 1.5 L10 6 L1 10.5" fill="none" stroke="var(--echo-fabric)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          </marker>
          <marker id="echoArrRed" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M1 1.5 L10 6 L1 10.5" fill="none" stroke="var(--echo-thread)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </marker>
        </defs>

        <!-- Inner Origin Ring -->
        <circle cx="420" cy="270" r="96" class="echo-loop__inner-ring" />
        <text x="420" y="212" text-anchor="middle" class="echo-svg-sub">SAME ORIGIN</text>
        <line x1="420" y1="226" x2="420" y2="334" class="echo-loop__inner-axis" />
        <g class="echo-loop__fig-self">${echoFigureSvg(382, 286, 0.56, 'var(--echo-fabric)')}</g>
        <g class="echo-loop__fig-proj">${echoFigureSvg(458, 286, 0.56, 'var(--echo-shadow)')}</g>

        <!-- Directional Orbital Arcs (R=170 around 420,270) -->
        <path class="echo-loop__arc" data-arc="0" d="M 455 104 A 170 170 0 0 1 586 235" marker-end="url(#echoArrLight)" />
        <path class="echo-loop__arc" data-arc="1" d="M 586 305 A 170 170 0 0 1 455 436" marker-end="url(#echoArrLight)" />
        <path class="echo-loop__arc" data-arc="2" d="M 385 436 A 170 170 0 0 1 254 305" marker-end="url(#echoArrLight)" />
        <path class="echo-loop__arc echo-loop__arc--rebirth" data-arc="3" d="M 254 235 A 170 170 0 0 1 385 104" marker-end="url(#echoArrRed)" />
        <text x="272" y="142" text-anchor="end" class="echo-loop__rebirth-lbl">REBIRTH</text>

        <!-- 4 Interactive Act Nodes -->
        <g class="echo-loop__node is-active" data-act="0" tabindex="0" role="button">
          <circle cx="420" cy="100" r="24" class="echo-loop__node-bg" />
          <text x="420" y="105" text-anchor="middle" class="echo-loop__node-num">01</text>
          <text x="420" y="38" text-anchor="middle" class="echo-loop__node-en">${acts[0].en}</text>
          <text x="420" y="60" text-anchor="middle" class="echo-loop__node-zh">${acts[0].zh}</text>
        </g>
        <g class="echo-loop__node" data-act="1" tabindex="0" role="button">
          <circle cx="590" cy="270" r="24" class="echo-loop__node-bg" />
          <text x="590" y="275" text-anchor="middle" class="echo-loop__node-num">02</text>
          <text x="632" y="264" text-anchor="start" class="echo-loop__node-en">${acts[1].en}</text>
          <text x="632" y="288" text-anchor="start" class="echo-loop__node-zh">${acts[1].zh}</text>
        </g>
        <g class="echo-loop__node" data-act="2" tabindex="0" role="button">
          <circle cx="420" cy="440" r="24" class="echo-loop__node-bg" />
          <text x="420" y="445" text-anchor="middle" class="echo-loop__node-num">03</text>
          <text x="420" y="494" text-anchor="middle" class="echo-loop__node-en">${acts[2].en}</text>
          <text x="420" y="518" text-anchor="middle" class="echo-loop__node-zh">${acts[2].zh}</text>
        </g>
        <g class="echo-loop__node" data-act="3" tabindex="0" role="button">
          <circle cx="250" cy="270" r="24" class="echo-loop__node-bg" />
          <text x="250" y="275" text-anchor="middle" class="echo-loop__node-num">04</text>
          <text x="208" y="264" text-anchor="end" class="echo-loop__node-en">${acts[3].en}</text>
          <text x="208" y="288" text-anchor="end" class="echo-loop__node-zh">${acts[3].zh}</text>
        </g>
      </svg>
    `;
    card.appendChild(svgWrap);

    const legend = document.createElement('div');
    legend.className = 'echo-grid-2 echo-loop__legend';
    const legCards = [];
    acts.forEach((act, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'echo-legend-item' + (idx === 0 ? ' is-active' : '');
      btn.innerHTML = `
        <span class="echo-legend-item__kicker">${act.num} / ${act.en}</span>
        <strong class="echo-legend-item__title">${App.loc(act.title)}</strong>
        <span class="echo-legend-item__desc">${App.loc(act.desc)}</span>
      `;
      legend.appendChild(btn);
      legCards.push(btn);
    });
    card.appendChild(legend);
    section.appendChild(card);

    const nodes = Array.from(svgWrap.querySelectorAll('.echo-loop__node'));
    const arcs = Array.from(svgWrap.querySelectorAll('.echo-loop__arc'));
    const figSelf = svgWrap.querySelector('.echo-loop__fig-self');
    const figProj = svgWrap.querySelector('.echo-loop__fig-proj');

    function setAct(idx) {
      card.dataset.activeAct = String(idx);
      nodes.forEach((n, i) => n.classList.toggle('is-active', i === idx));
      arcs.forEach((a, i) => a.classList.toggle('is-active', i === idx));
      legCards.forEach((c, i) => c.classList.toggle('is-active', i === idx));
      if (figSelf && figProj) {
        if (idx === 0) {
          figSelf.setAttribute('transform', 'translate(0 0)');
          figProj.setAttribute('transform', 'translate(6 0)');
          figProj.style.opacity = '0.72';
          figSelf.style.opacity = '1';
        } else if (idx === 1) {
          figSelf.setAttribute('transform', 'translate(-12 0)');
          figProj.setAttribute('transform', 'translate(16 0)');
          figProj.style.opacity = '0.96';
          figSelf.style.opacity = '1';
        } else if (idx === 2) {
          figSelf.setAttribute('transform', 'translate(8 0)');
          figProj.setAttribute('transform', 'translate(-8 0)');
          figProj.style.opacity = '0.92';
          figSelf.style.opacity = '1';
        } else {
          figSelf.setAttribute('transform', 'translate(18 0)');
          figProj.setAttribute('transform', 'translate(-18 0)');
          figProj.style.opacity = '0.32';
          figSelf.style.opacity = '0.42';
        }
      }
    }

    nodes.forEach((n, idx) => {
      n.addEventListener('click', () => setAct(idx));
      n.addEventListener('mouseenter', () => setAct(idx));
    });
    legCards.forEach((c, idx) => {
      c.addEventListener('click', () => setAct(idx));
      c.addEventListener('mouseenter', () => setAct(idx));
    });
    setAct(0);

    return section;
  }

  /* ---------- 3. ECHO STAGE CURTAIN (FIG. 02 — DRAGGABLE FABRIC UNFURLING) ---------- */
  function createEchoStageCurtainBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block echo-block echo-stage';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const card = document.createElement('div');
    card.className = 'echo-plate echo-stage__plate';

    const topMeta = document.createElement('div');
    topMeta.className = 'echo-plate__top';
    const figLbl = document.createElement('span');
    figLbl.className = 'echo-plate__fig';
    figLbl.textContent = block.fig || 'FIG. 02 — REDEFINING THE STAGE';
    const pctReadout = document.createElement('span');
    pctReadout.className = 'echo-stage__pct';
    pctReadout.textContent = isZh ? '拖动展开白幕 · 68%' : 'DRAG FABRIC · 68%';
    topMeta.append(figLbl, pctReadout);
    card.appendChild(topMeta);

    // Build LED pixel matrix dots
    const ledDots = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 18; c++) {
        ledDots.push(`<circle cx="${234 + c * 26.6}" cy="${104 + r * 24.5}" r="2.6" fill="rgba(239,238,233,0.42)" />`);
      }
    }

    // Build pleated vertical curtain strips inside the clip group
    const pleatLines = [];
    for (let i = 0; i <= 16; i++) {
      const x = 68 + i * (784 / 16);
      pleatLines.push(`<line x1="${x.toFixed(1)}" y1="68" x2="${(x + (i - 8) * 1.6).toFixed(1)}" y2="338" stroke="rgba(9,9,9,0.14)" stroke-width="${i % 2 === 0 ? '1.2' : '0.6'}" />`);
    }

    const stageWrap = document.createElement('div');
    stageWrap.className = 'echo-stage__interactive';
    stageWrap.innerHTML = `
      <svg class="echo-svg echo-stage__svg" viewBox="0 0 920 410" role="img" aria-label="Draggable White Fabric Stage Transformation">
        <defs>
          <clipPath id="echoFabricClip">
            <rect class="echo-stage__clip-rect" x="48" y="20" width="560" height="380" />
          </clipPath>
          <linearGradient id="echoFabricGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#6d6d6a" />
            <stop offset="16%" stop-color="#c9c8c3" />
            <stop offset="50%" stop-color="#efeee9" />
            <stop offset="84%" stop-color="#c5c4bf" />
            <stop offset="100%" stop-color="#767672" />
          </linearGradient>
          <radialGradient id="echoTopSpill" cx="50%" cy="18%" r="55%">
            <stop offset="0%" stop-color="rgba(239,238,233,0.22)" />
            <stop offset="100%" stop-color="rgba(239,238,233,0)" />
          </radialGradient>
        </defs>

        <!-- BEFORE: Conventional Livehouse LED Stage -->
        <text x="68" y="34" class="echo-svg-label echo-svg-label--muted">CONVENTIONAL LIVEHOUSE · SCREEN</text>
        <rect x="68" y="54" width="784" height="284" fill="#0d0d0e" stroke="rgba(239,238,233,0.16)" stroke-width="1" />
        <polygon points="68,338 852,338 892,382 28,382" fill="#171718" stroke="rgba(239,238,233,0.18)" stroke-width="1" />
        <rect x="218" y="88" width="484" height="206" fill="#131315" stroke="rgba(239,238,233,0.52)" stroke-width="1.2" />
        ${ledDots.join('')}
        ${echoFigureSvg(460, 314, 0.54, '#efeee9')}

        <!-- AFTER: Unfurling White Fabric Architectural Lightbox (Clipped dynamically) -->
        <g clip-path="url(#echoFabricClip)">
          <rect x="28" y="10" width="864" height="390" fill="#090909" />
          <text x="852" y="34" text-anchor="end" class="echo-svg-label">ECHO / FABRIC AS ARCHITECTURE · ENVIRONMENT</text>
          <ellipse cx="460" cy="70" rx="360" ry="60" fill="url(#echoTopSpill)" />
          <polygon points="68,338 852,338 892,382 28,382" fill="#1a1a19" stroke="rgba(239,238,233,0.28)" stroke-width="1" />
          <!-- Draped White Fabric Sheet -->
          <path class="echo-stage__fabric-sheet" d="M 76 68 Q 460 76 844 68 L 864 338 Q 460 326 56 338 Z" fill="url(#echoFabricGrad)" />
          ${pleatLines.join('')}
          <!-- Projected organic acoustic waves diffused onto the cloth -->
          <path class="echo-stage__wave-1" d="M 132 204 Q 290 120 460 204 T 788 204" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="3.2" stroke-linecap="round" />
          <path class="echo-stage__wave-2" d="M 158 228 Q 340 282 510 188 T 764 218" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="2" stroke-linecap="round" />
          <!-- Dark silhouette against luminous backlit white fabric -->
          ${echoFigureSvg(460, 314, 0.54, '#090909')}
        </g>

        <!-- Leading Curtain Hem & Drag Handle -->
        <g class="echo-stage__handle-grp" transform="translate(608 0)">
          <line x1="0" y1="54" x2="0" y2="382" stroke="var(--echo-fabric)" stroke-width="1.5" />
          <rect x="-22" y="182" width="44" height="32" rx="16" fill="#090909" stroke="var(--echo-fabric)" stroke-width="1.2" />
          <circle cx="0" cy="198" r="3" fill="var(--echo-thread)" />
          <path d="M-12 194 L-16 198 L-12 202 M12 194 L16 198 L12 202" fill="none" stroke="var(--echo-fabric)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
        </g>
      </svg>
    `;
    card.appendChild(stageWrap);

    const footer = document.createElement('div');
    footer.className = 'echo-stage__footer';
    const btnBefore = document.createElement('button');
    btnBefore.type = 'button';
    btnBefore.className = 'echo-stage__toggle';
    btnBefore.innerHTML = `<span class="echo-legend-item__kicker">BEFORE</span><strong class="echo-legend-item__title">Screen</strong><span class="echo-legend-item__desc">${isZh ? '固定边界的视觉画面' : 'Fixed rectangular screen boundary'}</span>`;

    const arrowEl = document.createElement('span');
    arrowEl.className = 'echo-stage__arrow';
    arrowEl.textContent = '→';

    const btnAfter = document.createElement('button');
    btnAfter.type = 'button';
    btnAfter.className = 'echo-stage__toggle is-active';
    btnAfter.innerHTML = `<span class="echo-legend-item__kicker">AFTER · ECHO</span><strong class="echo-legend-item__title">Environment</strong><span class="echo-legend-item__desc">${isZh ? '被光重新塑造的空间' : 'An architectural space reshaped by light'}</span>`;

    footer.append(btnBefore, arrowEl, btnAfter);
    card.appendChild(footer);
    section.appendChild(card);

    const clipRect = stageWrap.querySelector('.echo-stage__clip-rect');
    const handleGrp = stageWrap.querySelector('.echo-stage__handle-grp');
    const wave1 = stageWrap.querySelector('.echo-stage__wave-1');
    const wave2 = stageWrap.querySelector('.echo-stage__wave-2');

    let curRatio = 0.68;
    let animTarget = null;
    let dragging = false;

    function applyCurtain(r) {
      curRatio = Math.max(0.02, Math.min(0.98, r));
      const xEdge = 56 + curRatio * 808;
      if (clipRect) clipRect.setAttribute('width', Math.max(0, xEdge - 48).toFixed(1));
      if (handleGrp) handleGrp.setAttribute('transform', `translate(${xEdge.toFixed(1)} 0)`);
      const pct = Math.round(curRatio * 100);
      pctReadout.textContent = isZh ? `拖动展开白幕 · ${pct}%` : `DRAG FABRIC · ${pct}%`;
      btnBefore.classList.toggle('is-active', curRatio < 0.35);
      btnAfter.classList.toggle('is-active', curRatio >= 0.35);
    }

    function ratioFromClientX(clientX) {
      const rect = stageWrap.getBoundingClientRect();
      if (rect.width <= 0) return curRatio;
      const nx = (clientX - rect.left) / rect.width;
      return (nx - 0.06) / 0.88;
    }

    stageWrap.addEventListener('pointerdown', (e) => {
      dragging = true;
      animTarget = null;
      stageWrap.setPointerCapture(e.pointerId);
      applyCurtain(ratioFromClientX(e.clientX));
    });
    stageWrap.addEventListener('pointermove', (e) => {
      if (dragging) applyCurtain(ratioFromClientX(e.clientX));
    });
    stageWrap.addEventListener('pointerup', () => { dragging = false; });
    stageWrap.addEventListener('pointercancel', () => { dragging = false; });

    btnBefore.addEventListener('click', () => { animTarget = 0.06; });
    btnAfter.addEventListener('click', () => { animTarget = 0.96; });

    compareAnimators.push((dt, phase) => {
      if (animTarget !== null) {
        const diff = animTarget - curRatio;
        if (Math.abs(diff) < 0.004) {
          applyCurtain(animTarget);
          animTarget = null;
        } else {
          applyCurtain(curRatio + diff * Math.min(1, (dt || 0.016) * 7.5));
        }
      }
      if (wave1 && wave2) {
        const dy1 = Math.sin(phase * 0.95) * 18;
        const dy2 = Math.cos(phase * 0.72) * 14;
        wave1.setAttribute('d', `M 132 ${(204 + dy1 * 0.3).toFixed(1)} Q 290 ${(120 + dy1).toFixed(1)} 460 204 T 788 ${(204 - dy1 * 0.3).toFixed(1)}`);
        wave2.setAttribute('d', `M 158 ${(226 - dy2 * 0.3).toFixed(1)} Q 340 ${(282 - dy2).toFixed(1)} 510 ${(188 + dy2 * 0.6).toFixed(1)} T 764 ${(218 + dy2 * 0.3).toFixed(1)}`);
      }
    });

    applyCurtain(0.68);
    return section;
  }

  /* ---------- 4. ECHO OPTICAL SYSTEM (FIG. 03 — FABRIC LIGHTBOX SCHEMATIC) ---------- */
  function createEchoOpticalBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block echo-block echo-optical';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const card = document.createElement('div');
    card.className = 'echo-plate echo-optical__plate';

    const topMeta = document.createElement('div');
    topMeta.className = 'echo-plate__top';
    topMeta.innerHTML = `<span class="echo-plate__fig">${block.fig || 'FIG. 03 — A FABRIC-BASED OPTICAL SYSTEM'}</span><span class="echo-plate__hint">${isZh ? '悬停下方光路查看对应成像层' : 'HOVER LAYERS TO ISOLATE OPTICAL PATH'}</span>`;
    card.appendChild(topMeta);

    const ledCells = [];
    for (let i = 0; i < 10; i++) {
      ledCells.push(`<rect x="96" y="${74 + i * 21.5}" width="22" height="14" rx="2" fill="rgba(165,172,216,0.42)" />`);
    }

    const svgWrap = document.createElement('div');
    svgWrap.className = 'echo-optical__diagram';
    svgWrap.innerHTML = `
      <svg class="echo-svg" viewBox="0 0 900 390" role="img" aria-label="Fabric-Based Optical System Cross Section">
        <defs>
          <linearGradient id="echoLedCone" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="rgba(128,136,214,0.44)" />
            <stop offset="100%" stop-color="rgba(128,136,214,0.12)" />
          </linearGradient>
          <linearGradient id="echoProjCone" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0%" stop-color="rgba(239,238,233,0.34)" />
            <stop offset="100%" stop-color="rgba(239,238,233,0.06)" />
          </linearGradient>
          <linearGradient id="echoLightBeam" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="rgba(224,188,138,0.38)" />
            <stop offset="100%" stop-color="rgba(224,188,138,0.03)" />
          </linearGradient>
        </defs>

        <!-- Layer 1: Transmitted Light (Rear LED) -->
        <g class="echo-opt-layer" data-layer="transmitted">
          <polygon points="126,64 316,52 316,304 126,294" fill="url(#echoLedCone)" />
          <line x1="126" y1="108" x2="314" y2="146" stroke="rgba(196,204,248,0.35)" stroke-width="1" />
          <line x1="126" y1="180" x2="314" y2="180" stroke="rgba(196,204,248,0.35)" stroke-width="1" />
          <line x1="126" y1="252" x2="314" y2="218" stroke="rgba(196,204,248,0.35)" stroke-width="1" />
          <rect x="88" y="64" width="38" height="230" rx="3" fill="#17171b" stroke="rgba(196,204,248,0.52)" stroke-width="1.2" />
          ${ledCells.join('')}
        </g>

        <!-- Layer 2: Projected Image (Front Projector) -->
        <g class="echo-opt-layer" data-layer="projected">
          <polygon points="736,160 326,52 326,304" fill="url(#echoProjCone)" />
          <line x1="736" y1="160" x2="326" y2="52" stroke="rgba(239,238,233,0.48)" stroke-width="1.1" stroke-dasharray="5 6" />
          <line x1="736" y1="160" x2="326" y2="304" stroke="rgba(239,238,233,0.48)" stroke-width="1.1" stroke-dasharray="5 6" />
          <rect x="736" y="138" width="60" height="44" rx="7" fill="#18181a" stroke="rgba(239,238,233,0.68)" stroke-width="1.4" />
          <circle cx="736" cy="160" r="9" fill="var(--echo-fabric)" />
        </g>

        <!-- Layer 4: Stage Lighting (Side / Top Lighting) -->
        <g class="echo-opt-layer" data-layer="lighting">
          <polygon points="710,58 342,216 392,262 716,66" fill="url(#echoLightBeam)" />
          <g transform="translate(722 54) rotate(42)">
            <rect x="-12" y="-18" width="24" height="36" rx="5" fill="#4f4f52" stroke="rgba(239,238,233,0.6)" stroke-width="1.2" />
          </g>
        </g>

        <!-- Layer 3: Fabric Texture (Wavy Suspended Fabric) -->
        <g class="echo-opt-layer" data-layer="fabric">
          <path d="M 316 52 C 334 94 300 136 312 180 C 324 224 334 264 316 304" fill="none" stroke="var(--echo-fabric)" stroke-width="7.5" stroke-linecap="round" />
          <path d="M 328 54 C 346 96 312 138 324 182 C 336 226 346 266 328 302" fill="none" stroke="rgba(239,238,233,0.45)" stroke-width="1.2" stroke-dasharray="4 5" />
        </g>

        <!-- Artist Silhouette -->
        <g class="echo-opt-artist">${echoFigureSvg(466, 266, 0.72, '#a7a7a5')}</g>

        <!-- Stage Floor & Annotations -->
        <line x1="66" y1="322" x2="824" y2="322" stroke="rgba(239,238,233,0.22)" stroke-width="1" />

        <text x="108" y="352" text-anchor="middle" class="echo-svg-label">LED</text>
        <text x="108" y="374" text-anchor="middle" class="echo-svg-zh">${isZh ? '背部透光' : 'Rear Backlight'}</text>

        <text x="320" y="352" text-anchor="middle" class="echo-svg-label">FABRIC</text>
        <text x="320" y="374" text-anchor="middle" class="echo-svg-zh">${isZh ? '白布介质' : 'Diffusing Cloth'}</text>

        <text x="466" y="352" text-anchor="middle" class="echo-svg-label">ARTIST</text>
        <text x="466" y="374" text-anchor="middle" class="echo-svg-zh">${isZh ? '表演者' : 'Performer'}</text>

        <text x="678" y="42" text-anchor="end" class="echo-svg-label echo-svg-label--muted">LIGHTING</text>
        <text x="764" y="210" text-anchor="middle" class="echo-svg-label">PROJECTOR</text>
        <text x="764" y="232" text-anchor="middle" class="echo-svg-zh">${isZh ? '正面投影' : 'Front Projection'}</text>
      </svg>
    `;
    card.appendChild(svgWrap);

    const layers = [
      { key: 'transmitted', title: 'Transmitted Light', desc: { zh: 'LED背光透过布料，软化图像与边界。', en: 'Rear LED glow diffuses through fabric, softening hard edges.' } },
      { key: 'projected', title: 'Projected Image', desc: { zh: '正面投影在布面建立新的视觉层次。', en: 'Front projection builds luminous spatial depth on the cloth.' } },
      { key: 'fabric', title: 'Fabric Texture', desc: { zh: '布料本身的纹理与褶皱参与成像。', en: 'Physical folds and weave become part of the optical image.' } },
      { key: 'lighting', title: 'Stage Lighting', desc: { zh: '灯光改变布面的明暗、色彩与空间感知。', en: 'Side beams sculpt brightness, colour, and spatial volume.' } }
    ];

    const grid = document.createElement('div');
    grid.className = 'echo-grid-2 echo-optical__legend';
    layers.forEach((ly) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'echo-legend-item';
      btn.innerHTML = `<strong class="echo-legend-item__title">${ly.title}</strong><span class="echo-legend-item__desc">${App.loc(ly.desc)}</span>`;
      btn.addEventListener('mouseenter', () => { card.dataset.focusLayer = ly.key; });
      btn.addEventListener('mouseleave', () => { delete card.dataset.focusLayer; });
      btn.addEventListener('click', () => {
        if (card.dataset.focusLayer === ly.key) delete card.dataset.focusLayer;
        else card.dataset.focusLayer = ly.key;
      });
      grid.appendChild(btn);
    });
    card.appendChild(grid);

    const note = document.createElement('p');
    note.className = 'echo-plate__note';
    note.textContent = isZh ? '原理示意图，并非实际场地灯位或投影设备施工图。' : 'Conceptual optical diagram; not a venue rigging blueprint.';
    card.appendChild(note);

    section.appendChild(card);

    const essay = createEchoEssay(block);
    if (essay) section.appendChild(essay);

    return section;
  }

  /* ---------- 5. ECHO VISUAL RESEARCH (5.1 SCHLIEREN BENTO & 5.2 STATES OF MATTER) ---------- */
  function createEchoResearchBlock(block, galleryPool) {
    const section = document.createElement('section');
    section.className = `ed-block echo-block echo-research echo-research--${block.variant || 'schlieren'}`;
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const card = document.createElement('div');
    card.className = 'echo-plate echo-research__plate';

    const topMeta = document.createElement('div');
    topMeta.className = 'echo-plate__top';
    topMeta.innerHTML = `<span class="echo-plate__fig">${block.fig || (block.variant === 'matter' ? 'VISUAL RESEARCH — 02 / STATES OF MATTER' : 'VISUAL RESEARCH — 01 / SCHLIEREN IMAGING')}</span>`;
    card.appendChild(topMeta);

    const items = block.items || [];

    if (block.variant === 'matter') {
      const cols = document.createElement('div');
      cols.className = 'echo-matter__grid';
      const svgGroups = [];
      items.forEach((it, idx) => {
        const fig = document.createElement('figure');
        fig.className = 'echo-matter__card';
        fig.dataset.matterIdx = String(idx);

        const frame = document.createElement('div');
        frame.className = 'echo-matter__frame ed-frame--clickable';
        const src = App.resolveMediaUrl(it.url);
        const cap = [it.en, it.zh, App.loc(it.traits)].filter(Boolean).join(' · ');
        const img = document.createElement('img');
        img.src = src;
        img.alt = cap;
        img.loading = 'lazy';
        frame.appendChild(img);

        if (Array.isArray(galleryPool)) {
          const gIdx = galleryPool.length;
          galleryPool.push({ src, caption: cap });
          frame.addEventListener('click', () => openStillModal(galleryPool, gIdx));
        } else {
          frame.addEventListener('click', () => openStillModal([{ src, caption: cap }], 0));
        }

        const meta = document.createElement('figcaption');
        meta.className = 'echo-matter__meta';
        meta.innerHTML = `
          <span class="echo-matter__en">${it.en || ''}</span>
          <span class="echo-matter__zh">${it.zh || ''}</span>
          <span class="echo-matter__traits">${App.loc(it.traits) || ''}</span>
        `;

        fig.append(frame, meta);
        fig.addEventListener('mouseenter', () => { card.dataset.matterHover = String(idx); });
        fig.addEventListener('mouseleave', () => { delete card.dataset.matterHover; });
        cols.appendChild(fig);
        svgGroups.push(fig);
      });
      card.appendChild(cols);

      // Material Transformation vector diagram (Waves -> Particle Cloud -> Fractured Solid)
      const particles = [];
      for (let i = 0; i < 42; i++) {
        const px = 394 + (i % 7) * 20 + ((i * 13) % 11) - 5;
        const py = 28 + Math.floor(i / 7) * 15 + ((i * 7) % 9) - 4;
        const pr = 1.2 + ((i * 5) % 3) * 0.45;
        const op = (0.28 + ((i * 17) % 60) / 100).toFixed(2);
        particles.push(`<circle cx="${px}" cy="${py}" r="${pr.toFixed(1)}" fill="var(--echo-fabric)" opacity="${op}" />`);
      }

      const transWrap = document.createElement('div');
      transWrap.className = 'echo-matter__transform';
      transWrap.innerHTML = `
        <svg class="echo-svg" viewBox="0 0 920 175" role="img" aria-label="Material Transformation Diagram">
          <!-- 01 Liquid waves -->
          <g class="echo-mat-vec" data-vec="0">
            <path d="M 38 64 C 136 32 216 96 362 56" fill="none" stroke="var(--echo-fabric)" stroke-width="1.3" opacity="0.88" />
            <path d="M 38 74 C 142 46 226 102 364 68" fill="none" stroke="var(--echo-fabric)" stroke-width="1.15" opacity="0.68" />
            <path d="M 38 84 C 152 60 236 106 364 80" fill="none" stroke="var(--echo-fabric)" stroke-width="1.05" opacity="0.52" />
            <path d="M 38 94 C 160 76 244 108 364 92" fill="none" stroke="var(--echo-fabric)" stroke-width="0.95" opacity="0.38" />
            <path d="M 38 104 C 168 92 252 110 364 104" fill="none" stroke="var(--echo-fabric)" stroke-width="0.85" opacity="0.26" />
          </g>
          <!-- 02 Gas particle cloud -->
          <g class="echo-mat-vec" data-vec="1">
            ${particles.join('')}
          </g>
          <!-- 03 Solid fractured crystal -->
          <g class="echo-mat-vec" data-vec="2" fill="none" stroke="var(--echo-fabric)" stroke-width="1.35">
            <polygon points="586,74 646,24 720,56 792,28 874,78 824,126 716,102 642,126" opacity="0.9" />
            <line x1="646" y1="24" x2="664" y2="78" opacity="0.65" />
            <line x1="664" y1="78" x2="720" y2="56" opacity="0.72" />
            <line x1="664" y1="78" x2="642" y2="126" opacity="0.62" />
            <line x1="664" y1="78" x2="716" y2="102" opacity="0.58" />
            <line x1="720" y1="56" x2="792" y2="82" opacity="0.65" />
            <line x1="792" y1="28" x2="792" y2="82" opacity="0.72" />
            <line x1="792" y1="82" x2="874" y2="78" opacity="0.65" />
            <line x1="792" y1="82" x2="824" y2="126" opacity="0.65" />
            <line x1="716" y1="102" x2="792" y2="82" opacity="0.58" />
          </g>
          <!-- Transformation Progression Arrow -->
          <line x1="42" y1="148" x2="868" y2="148" stroke="rgba(239,238,233,0.4)" stroke-width="1" />
          <path d="M 858 142 L 870 148 L 858 154" fill="none" stroke="rgba(239,238,233,0.6)" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <div class="echo-matter__transform-lbl">MATERIAL TRANSFORMATION / ${isZh ? '物质形态的演进' : 'EVOLUTION OF EMOTIONAL MATTER'}</div>
      `;
      card.appendChild(transWrap);
    } else {
      // Schlieren 3-image bento research grid
      const bento = document.createElement('div');
      bento.className = 'echo-schlieren__bento';
      items.slice(0, 3).forEach((it, idx) => {
        const tile = document.createElement('div');
        tile.className = 'echo-schlieren__tile ed-frame--clickable' + (idx === 0 ? ' is-hero' : '');
        const src = App.resolveMediaUrl(it.url);
        const cap = App.loc(it.caption) || '';
        const img = document.createElement('img');
        img.src = src;
        img.alt = cap || 'Schlieren optical reference';
        img.loading = 'lazy';
        tile.appendChild(img);
        if (Array.isArray(galleryPool)) {
          const gIdx = galleryPool.length;
          galleryPool.push({ src, caption: cap });
          tile.addEventListener('click', () => openStillModal(galleryPool, gIdx));
        } else {
          tile.addEventListener('click', () => openStillModal([{ src, caption: cap }], 0));
        }
        bento.appendChild(tile);
      });
      card.appendChild(bento);

      if (block.note) {
        const note = document.createElement('p');
        note.className = 'echo-plate__note';
        note.textContent = App.loc(block.note);
        card.appendChild(note);
      }

      if (block.mottoEn || block.mottoZh) {
        const motto = document.createElement('div');
        motto.className = 'echo-schlieren__motto';
        if (block.mottoEn) {
          const me = document.createElement('strong');
          me.textContent = block.mottoEn;
          motto.appendChild(me);
        }
        if (block.mottoZh) {
          const mz = document.createElement('span');
          mz.textContent = block.mottoZh;
          motto.appendChild(mz);
        }
        card.appendChild(motto);
      }
    }

    section.appendChild(card);

    const essay = createEchoEssay(block);
    if (essay) section.appendChild(essay);

    return section;
  }

  /* ---------- 6. ECHO LIFECYCLE (FIG. 04 — ANATOMY OF AN ECHO WAVEFORM) ---------- */
  function createEchoLifecycleBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block echo-block echo-lifecycle';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const phases = block.phases || [
      { num: '01', en: 'GENERATION', zh: '生成', title: { zh: '记忆的创生', en: 'Memory Genesis' }, desc: { zh: '从执念中重新生成一个存在。', en: 'A presence conjured anew from lingering memory.' } },
      { num: '02', en: 'COLLISION', zh: '撞击', title: { zh: '情感的冲突', en: 'Emotional Collision' }, desc: { zh: '爱意、愤怒、创伤与抵抗。', en: 'Affection, anger, trauma, and resistance collide.' } },
      { num: '03', en: 'REFLECTION', zh: '反射', title: { zh: '自我的反射', en: 'Self-Reflection' }, desc: { zh: '发现所对抗的对象其实源于自身。', en: 'Discovering that the opposing force comes from within.' } },
      { num: '04', en: 'DISSIPATION', zh: '消亡', title: { zh: '执念的衰散', en: 'Fading Obsession' }, desc: { zh: '防线瓦解，幻想破碎，归于寂静。', en: 'Defences dissolve, illusions shatter, silence returns.' } }
    ];

    const card = document.createElement('div');
    card.className = 'echo-plate echo-lifecycle__plate';

    const topMeta = document.createElement('div');
    topMeta.className = 'echo-plate__top';
    topMeta.innerHTML = `<span class="echo-plate__fig">${block.fig || 'FIG. 04 — ANATOMY OF AN ECHO'}</span><span class="echo-plate__hint">EMOTIONAL ENERGY</span>`;
    card.appendChild(topMeta);

    // Precompute acoustic & emotional waveforms across x = 44..916 (w = 872), midY = 154
    const x0 = 44, x1 = 916, w = x1 - x0, midY = 154, maxAmp = 104;
    function envFn(u) {
      if (u < 0.22) return 0.16 + 0.12 * (u / 0.22);
      if (u < 0.36) return 0.28 + 0.72 * Math.sin(((u - 0.22) / 0.14) * (Math.PI / 2));
      const d = (u - 0.36) / 0.64;
      return Math.max(0.012, Math.pow(1 - d, 1.48) * (0.98 + 0.06 * Math.sin(d * 8)));
    }
    const acousticPts = [];
    const emotionPts = [];
    const envPts = [];
    const N = 380;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const x = x0 + u * w;
      const e = envFn(u);
      const yA = midY + Math.sin(u * 21.5 * Math.PI * 2) * e * maxAmp;
      const yE = midY + Math.sin(u * 13.5 * Math.PI * 2 + 0.8) * e * maxAmp * 0.32;
      const yEnv = midY - e * maxAmp * 1.06;
      acousticPts.push(`${x.toFixed(1)},${yA.toFixed(1)}`);
      emotionPts.push(`${x.toFixed(1)},${yE.toFixed(1)}`);
      envPts.push(`${x.toFixed(1)},${yEnv.toFixed(1)}`);
    }

    const hGrid = [54, 104, 154, 204, 254].map((y) => `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="rgba(239,238,233,0.07)" stroke-width="1" />`).join('');
    const colW = w / 4;
    const bandRects = phases.map((ph, idx) => {
      const bx = x0 + idx * colW;
      return `<rect class="echo-lc__band" data-band="${idx}" x="${bx.toFixed(1)}" y="36" width="${colW.toFixed(1)}" height="236" />`;
    }).join('');
    const vDivs = [1, 2, 3].map((i) => {
      const vx = x0 + i * colW;
      return `<line x1="${vx.toFixed(1)}" y1="36" x2="${vx.toFixed(1)}" y2="272" stroke="rgba(239,238,233,0.12)" stroke-width="1" stroke-dasharray="3 5" />`;
    }).join('');
    const colLabels = phases.map((ph, idx) => {
      const cx = x0 + (idx + 0.5) * colW;
      return `
        <g class="echo-lc__col-lbl" data-band="${idx}">
          <text x="${cx.toFixed(1)}" y="302" text-anchor="middle" class="echo-svg-label">${ph.en}</text>
          <text x="${cx.toFixed(1)}" y="324" text-anchor="middle" class="echo-svg-zh">${ph.zh}</text>
        </g>`;
    }).join('');

    const svgWrap = document.createElement('div');
    svgWrap.className = 'echo-lifecycle__chart';
    svgWrap.innerHTML = `
      <svg class="echo-svg" viewBox="0 0 960 344" role="img" aria-label="Anatomy of an Echo Waveform">
        ${bandRects}
        ${hGrid}
        ${vDivs}
        <polyline points="${envPts.join(' ')}" fill="none" stroke="var(--echo-thread)" stroke-width="1.6" stroke-dasharray="6 7" opacity="0.9" />
        <polyline points="${emotionPts.join(' ')}" fill="none" stroke="var(--echo-thread)" stroke-width="1.25" opacity="0.82" />
        <polyline points="${acousticPts.join(' ')}" fill="none" stroke="var(--echo-fabric)" stroke-width="2" stroke-linejoin="round" opacity="0.92" />
        <circle class="echo-lc__pulse" cx="${x0}" cy="${midY}" r="4.5" fill="var(--echo-thread)" />
        ${colLabels}
      </svg>
    `;
    card.appendChild(svgWrap);

    const keyBar = document.createElement('div');
    keyBar.className = 'echo-lifecycle__keys';
    keyBar.innerHTML = `
      <span class="echo-lc-key"><i class="echo-lc-key__line echo-lc-key__line--white"></i>${isZh ? '声波 / Acoustic energy' : 'Acoustic energy'}</span>
      <span class="echo-lc-key"><i class="echo-lc-key__line echo-lc-key__line--red"></i>${isZh ? '情绪 / Emotional intensity' : 'Emotional intensity'}</span>
    `;
    card.appendChild(keyBar);

    const legGrid = document.createElement('div');
    legGrid.className = 'echo-grid-2 echo-lifecycle__legend';
    const legBtns = [];
    phases.forEach((ph, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'echo-legend-item';
      btn.innerHTML = `
        <span class="echo-legend-item__kicker">${ph.num} — ${ph.en}</span>
        <strong class="echo-legend-item__title">${App.loc(ph.title)}</strong>
        <span class="echo-legend-item__desc">${App.loc(ph.desc)}</span>
      `;
      legGrid.appendChild(btn);
      legBtns.push(btn);
    });
    card.appendChild(legGrid);

    const note = document.createElement('p');
    note.className = 'echo-plate__note';
    note.textContent = isZh ? '导演叙事的概念曲线，不是实际采集的演出音频波形或观众情绪数据。' : 'Conceptual directorial energy curve; not measured live audio waveform data.';
    card.appendChild(note);

    section.appendChild(card);

    const essay = createEchoEssay(block);
    if (essay) section.appendChild(essay);

    const bands = Array.from(svgWrap.querySelectorAll('.echo-lc__band'));
    const lbls = Array.from(svgWrap.querySelectorAll('.echo-lc__col-lbl'));
    const pulseDot = svgWrap.querySelector('.echo-lc__pulse');
    let lockedPhase = -1;

    function highlightBand(idx) {
      bands.forEach((b, i) => b.classList.toggle('is-active', i === idx));
      lbls.forEach((l, i) => l.classList.toggle('is-active', i === idx));
      legBtns.forEach((b, i) => b.classList.toggle('is-active', i === idx));
    }

    bands.forEach((b, idx) => {
      b.addEventListener('mouseenter', () => { lockedPhase = idx; highlightBand(idx); });
      b.addEventListener('mouseleave', () => { lockedPhase = -1; highlightBand(-1); });
    });
    legBtns.forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => { lockedPhase = idx; highlightBand(idx); });
      btn.addEventListener('mouseleave', () => { lockedPhase = -1; highlightBand(-1); });
      btn.addEventListener('click', () => {
        lockedPhase = lockedPhase === idx ? -1 : idx;
        highlightBand(lockedPhase);
      });
    });

    compareAnimators.push((dt, phase) => {
      if (!pulseDot) return;
      const u = lockedPhase >= 0 ? (lockedPhase + 0.5) / 4 : ((phase * 0.085) % 1);
      const px = x0 + u * w;
      const py = midY - envFn(u) * maxAmp * 1.06;
      pulseDot.setAttribute('cx', px.toFixed(1));
      pulseDot.setAttribute('cy', py.toFixed(1));
    });

    return section;
  }

  /* ---------- 7. ECHO PGM SCALE & LIVE SIGNAL WORKFLOW (FIG. 05) ---------- */
  function createEchoPgmBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block echo-block echo-pgm';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    // Plate A: FIG. 05 — THE BODY AND ITS PROJECTION
    const plateA = document.createElement('div');
    plateA.className = 'echo-plate echo-pgm__plate';
    plateA.innerHTML = `
      <div class="echo-plate__top">
        <span class="echo-plate__fig">FIG. 05 — THE BODY AND ITS PROJECTION</span>
        <span class="echo-pgm__tag">${isZh ? '观众形容 ·「法天象地」' : 'AUDIENCE MOTIF · MONUMENTAL SELF'}</span>
      </div>
      <div class="echo-pgm__scale">
        <svg class="echo-svg" viewBox="0 0 920 390" role="img" aria-label="Scale contrast between physical performer and monumental projected self">
          <defs>
            <linearGradient id="echoGiantFace" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="rgba(239,238,233,0.34)" />
              <stop offset="55%" stop-color="rgba(239,238,233,0.44)" />
              <stop offset="100%" stop-color="rgba(239,238,233,0.16)" />
            </linearGradient>
            <radialGradient id="echoStageFloorSpot" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="rgba(239,238,233,0.22)" />
              <stop offset="100%" stop-color="rgba(239,238,233,0)" />
            </radialGradient>
          </defs>
          <!-- Backdrop Curtain Frame & Vertical Folds -->
          <rect x="44" y="24" width="832" height="328" fill="#131314" stroke="rgba(239,238,233,0.08)" />
          ${Array.from({ length: 24 }, (_, i) => `<line x1="${62 + i * 34.5}" y1="24" x2="${70 + i * 34.5}" y2="352" stroke="rgba(239,238,233,0.055)" stroke-width="1" />`).join('')}
          <line x1="44" y1="138" x2="876" y2="122" stroke="rgba(239,238,233,0.045)" stroke-width="22" />
          <line x1="44" y1="246" x2="876" y2="262" stroke="rgba(239,238,233,0.045)" stroke-width="20" />

          <!-- Monumental Diffused Projected Silhouette & Face -->
          <g class="echo-pgm__giant">
            <path d="M 184 352 C 218 298 308 278 368 272 L 368 232 C 330 212 308 164 308 112 C 308 46 372 18 460 18 C 548 18 612 46 612 112 C 612 164 590 212 552 232 L 552 272 C 612 278 702 298 736 352 Z" fill="url(#echoGiantFace)" />
            <!-- Soft stylized hair fringe & eyes -->
            <path d="M 314 108 C 314 50 374 20 460 20 C 546 20 606 50 606 108 C 584 74 558 100 532 82 C 504 108 480 76 452 96 C 424 72 396 104 366 86 C 344 102 328 84 314 108 Z" fill="#18181a" opacity="0.88" />
            <path d="M 374 148 Q 402 138 430 148" fill="none" stroke="#18181a" stroke-width="5.5" stroke-linecap="round" opacity="0.72" />
            <path d="M 490 148 Q 518 138 546 148" fill="none" stroke="#18181a" stroke-width="5.5" stroke-linecap="round" opacity="0.72" />
            <path d="M 462 156 L 452 204 L 474 204" fill="none" stroke="#18181a" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.62" />
            <path d="M 426 232 Q 460 242 494 232" fill="none" stroke="#18181a" stroke-width="4.5" stroke-linecap="round" opacity="0.58" />
          </g>

          <!-- Physical Performer on Stage Floor -->
          <ellipse cx="460" cy="364" rx="76" ry="12" fill="url(#echoStageFloorSpot)" />
          <g transform="translate(460 326) scale(0.46)">
            <circle cx="0" cy="-64" r="15.5" fill="#090909" stroke="rgba(239,238,233,0.72)" stroke-width="2.5" />
            <path d="M-22 -36 C-27 -36 -31 -30 -31 -22 L-28 22 L-17 22 L-14 78 L-4 78 L-2 28 L2 28 L4 78 L14 78 L17 22 L28 22 L31 -22 C31 -30 27 -36 22 -36 Z" fill="#090909" stroke="rgba(239,238,233,0.72)" stroke-width="2.5" />
            <line x1="22" y1="-8" x2="36" y2="-34" stroke="rgba(239,238,233,0.72)" stroke-width="3" stroke-linecap="round" />
          </g>
        </svg>
      </div>
      <div class="echo-pgm__scale-foot">
        <div>
          <span class="echo-legend-item__kicker">THE PHYSICAL SELF</span>
          <span class="echo-legend-item__desc">${isZh ? '真实的身体' : 'The solitary live body'}</span>
        </div>
        <div>
          <span class="echo-legend-item__kicker">THE PROJECTED SELF</span>
          <span class="echo-legend-item__desc">${isZh ? '被放大的精神镜像' : 'The magnified inner mirror'}</span>
        </div>
      </div>
      <p class="echo-plate__note">${isZh ? '巨幅返显与真实表演者的尺度关系示意，人物为概念图形，并非艺人的实际肖像。' : 'Conceptual scale schematic showing physical performer vs. diffused PGM projection.'}</p>
    `;
    section.appendChild(plateA);

    // Plate B: PGM Workflow Flowchart
    const plateB = document.createElement('div');
    plateB.className = 'echo-plate echo-pgm__flow-plate';
    plateB.innerHTML = `
      <div class="echo-plate__top">
        <span class="echo-plate__fig">PGM WORKFLOW / ${isZh ? '实时影像处理逻辑' : 'LIVE SIGNAL ARCHITECTURE'}</span>
      </div>
      <div class="echo-pgm__flow">
        <svg class="echo-svg" viewBox="0 0 920 344" role="img" aria-label="Live PGM Video Signal Flowchart">
          <!-- Connector Paths -->
          <path d="M 460 76 L 460 104" class="echo-flow__path" />
          <path d="M 460 164 L 460 180 L 265 180 L 265 196" class="echo-flow__path" />
          <path d="M 460 180 L 655 180 L 655 196" class="echo-flow__path" />
          <path d="M 265 256 L 265 270 L 460 270 L 460 282" class="echo-flow__path" />
          <path d="M 655 256 L 655 270 L 460 270" class="echo-flow__path" />
          <!-- Arrowheads -->
          <polygon points="455,98 465,98 460,106" fill="rgba(239,238,233,0.65)" />
          <polygon points="260,190 270,190 265,198" fill="rgba(239,238,233,0.65)" />
          <polygon points="650,190 660,190 655,198" fill="rgba(239,238,233,0.65)" />
          <polygon points="455,276 465,276 460,284" fill="var(--echo-thread)" />

          <!-- Nodes -->
          <g class="echo-flow__node">
            <rect x="302" y="16" width="316" height="60" rx="6" />
            <text x="460" y="42" text-anchor="middle" class="echo-svg-label">TELEPHOTO CAMERA</text>
            <text x="460" y="63" text-anchor="middle" class="echo-svg-zh">${isZh ? '长焦超特写' : 'Extreme Close-Up Lens'}</text>
          </g>
          <g class="echo-flow__node">
            <rect x="302" y="106" width="316" height="58" rx="6" />
            <text x="460" y="131" text-anchor="middle" class="echo-svg-label">LIVE PGM</text>
            <text x="460" y="151" text-anchor="middle" class="echo-svg-zh">${isZh ? '实时导播影像' : 'Real-Time Program Feed'}</text>
          </g>
          <g class="echo-flow__node">
            <rect x="108" y="198" width="314" height="58" rx="6" />
            <text x="265" y="223" text-anchor="middle" class="echo-svg-label">REAR LED</text>
            <text x="265" y="243" text-anchor="middle" class="echo-svg-zh">${isZh ? '背部屏幕透光' : 'Transmitted Backlight'}</text>
          </g>
          <g class="echo-flow__node">
            <rect x="498" y="198" width="314" height="58" rx="6" />
            <text x="655" y="223" text-anchor="middle" class="echo-svg-label">FRONT PROJECTION</text>
            <text x="655" y="243" text-anchor="middle" class="echo-svg-zh">${isZh ? '正面投影' : 'Frontal Optical Layer'}</text>
          </g>
          <g class="echo-flow__node echo-flow__node--out">
            <rect x="236" y="284" width="448" height="54" rx="6" />
            <text x="460" y="307" text-anchor="middle" class="echo-svg-label">FABRIC + LIGHT + VJ</text>
            <text x="460" y="327" text-anchor="middle" class="echo-svg-zh">${isZh ? '空间中的复合影像' : 'Composite Spatial Presence'}</text>
          </g>
        </svg>
      </div>
    `;
    section.appendChild(plateB);

    const essay = createEchoEssay(block);
    if (essay) section.appendChild(essay);

    return section;
  }

  /* ---------- 8. ECHO RED THREAD 《红线》 INTERACTIVE NARRATIVE CANVAS ---------- */
  function createEchoRedThreadBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block echo-block echo-redthread';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const phases = [
      {
        num: 'PHASE 01 / 04',
        title: isZh ? 'ORIGIN / 蔓延' : 'ORIGIN / EXTENSION',
        desc: isZh ? '一条红线在空间中缓慢蔓延，建立起最初的牵连。' : 'A single red line slowly extends across the pitch-black space.',
        target: 0.14
      },
      {
        num: 'PHASE 02 / 04',
        title: isZh ? 'ENTANGLEMENT / 缠绕' : 'ENTANGLEMENT / KNOTTING',
        desc: isZh ? '随着音乐推进，红线逐渐扭曲、交错、缠绕成无法理清的思绪。' : 'As the music unfolds, strands twist and intertwine around the solitary figure.',
        target: 0.44
      },
      {
        num: 'PHASE 03 / 04',
        title: isZh ? 'RUPTURE / 崩裂' : 'RUPTURE / BIG BANG',
        desc: isZh ? '线条形成狂乱的红色海洋，音乐与视觉能量同时抵达高潮。' : 'An ocean of tangled crimson threads erupts as guitar and reverb saturate the hall.',
        target: 0.72
      },
      {
        num: 'PHASE 04 / 04',
        title: isZh ? 'SILENCE / 归于寂静' : 'SILENCE / THE BOW',
        desc: isZh ? '所有器乐一一停止，空间里只剩一丝微弱红光，与一个深深鞠躬的身影。' : 'Instruments fall silent. Only a faint red glow illuminates a solitary figure bowing deeply.',
        target: 0.96
      }
    ];

    const card = document.createElement('div');
    card.className = 'echo-plate echo-redthread__plate';

    const topMeta = document.createElement('div');
    topMeta.className = 'echo-plate__top';
    topMeta.innerHTML = `<span class="echo-plate__fig">${block.fig || 'SELECTED PERFORMANCE / 01'}</span><span class="echo-plate__hint">${block.venueTag || 'BEIJING · 08.08.2026'}</span>`;
    card.appendChild(topMeta);

    const titleBar = document.createElement('div');
    titleBar.className = 'echo-redthread__head';
    titleBar.innerHTML = `
      <div class="echo-redthread__titles">
        <strong class="echo-redthread__en">RED THREAD</strong>
        <span class="echo-redthread__zh">红线</span>
      </div>
      <button type="button" class="echo-redthread__play">${isZh ? '▶ 播放叙事演进' : '▶ PLAY ARC'}</button>
    `;
    card.appendChild(titleBar);

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'echo-redthread__stage';
    const canvas = document.createElement('canvas');
    canvas.className = 'echo-redthread__canvas';
    canvasWrap.appendChild(canvas);
    card.appendChild(canvasWrap);

    const controls = document.createElement('div');
    controls.className = 'echo-redthread__controls';
    controls.innerHTML = `
      <div class="echo-redthread__ends">
        <span>BEGINNING</span>
        <div class="echo-redthread__pips">
          ${phases.map((p, i) => `<button type="button" class="echo-rt-pip" data-pip="${i}">0${i + 1}</button>`).join('')}
        </div>
        <span>SILENCE</span>
      </div>
      <div class="echo-redthread__slider-wrap">
        <input type="range" class="echo-redthread__slider" min="0" max="1000" value="720" aria-label="Red Thread narrative timeline" />
      </div>
      <div class="echo-redthread__readout">
        <span class="echo-rt-phase"></span>
        <strong class="echo-rt-title"></strong>
        <p class="echo-rt-desc"></p>
      </div>
    `;
    card.appendChild(controls);

    const note = document.createElement('p');
    note.className = 'echo-plate__note';
    note.textContent = isZh
      ? '可拖动的《红线》视觉叙事原型，依据北京站（2026.08.08 · 蛙厂 RMMF 北京798店）现场编排绘制。'
      : 'Interactive visual narrative study of Red Thread (Beijing · 08.08.2026 · RMMF 798).';
    card.appendChild(note);

    section.appendChild(card);

    const essay = createEchoEssay(block);
    if (essay) section.appendChild(essay);

    // Deterministic seeded 48 organic crimson strands
    const strands = [];
    for (let i = 0; i < 48; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const s2 = Math.sin(i * 78.233 + 1.7) * 24634.6345;
      const r2 = s2 - Math.floor(s2);
      const s3 = Math.sin(i * 39.425 + 4.3) * 19283.1234;
      const r3 = s3 - Math.floor(s3);
      strands.push({
        idx: i,
        yBase: 0.14 + r1 * 0.72,
        amp: 0.08 + r2 * 0.34,
        freq1: 1.1 + r3 * 2.4,
        freq2: 2.3 + r1 * 3.1,
        phase: r2 * Math.PI * 2,
        speed: 0.45 + r3 * 0.85,
        width: i === 0 ? 2.1 : (0.7 + r1 * 1.35),
        alpha: i === 0 ? 0.95 : (0.28 + r2 * 0.52),
        redShift: Math.floor(r3 * 46)
      });
    }

    const slider = controls.querySelector('.echo-redthread__slider');
    const playBtn = titleBar.querySelector('.echo-redthread__play');
    const phaseEl = controls.querySelector('.echo-rt-phase');
    const titleEl = controls.querySelector('.echo-rt-title');
    const descEl = controls.querySelector('.echo-rt-desc');
    const pips = Array.from(controls.querySelectorAll('.echo-rt-pip'));

    let t = 0.72;
    let autoPlaying = false;
    let cw = 960, ch = 480;

    function getPhaseIdx(val) {
      if (val < 0.25) return 0;
      if (val < 0.58) return 1;
      if (val < 0.85) return 2;
      return 3;
    }

    function syncReadout() {
      const idx = getPhaseIdx(t);
      const ph = phases[idx];
      phaseEl.textContent = ph.num;
      titleEl.textContent = ph.title;
      descEl.textContent = ph.desc;
      pips.forEach((p, i) => p.classList.toggle('is-active', i === idx));
      slider.style.setProperty('--rt-pct', `${(t * 100).toFixed(1)}%`);
    }

    function resizeCanvas() {
      const rect = canvasWrap.getBoundingClientRect();
      if (rect.width <= 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cw = Math.round(rect.width);
      ch = Math.round(rect.height || rect.width * 0.5);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFrame(timeSec) {
      const ctx = canvas.getContext('2d');
      if (!ctx || cw <= 0 || ch <= 0) return;

      ctx.fillStyle = '#070708';
      ctx.fillRect(0, 0, cw, ch);

      const cx = cw * 0.5;
      const cy = ch * 0.58;

      // Ambient crimson core glow peaking at Phase 3, fading to solitary faint red light at Phase 4
      const ruptureEnergy = t < 0.85
        ? Math.max(0, Math.min(1, (t - 0.2) / 0.55))
        : Math.max(0.14, 1 - ((t - 0.85) / 0.15) * 0.84);
      const glowR = cw * (0.22 + ruptureEnergy * 0.34);
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowR);
      grad.addColorStop(0, `rgba(185, 31, 41, ${(0.06 + ruptureEnergy * 0.24).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(140, 18, 28, ${(0.02 + ruptureEnergy * 0.1).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(7, 7, 8, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);

      const calm = t >= 0.85 ? (t - 0.85) / 0.15 : 0;
      const chaosFade = 1 - Math.pow(calm, 0.72);
      const activeCount = t < 0.25
        ? 1
        : Math.min(strands.length, Math.round(1 + ((Math.min(t, 0.82) - 0.25) / 0.57) * (strands.length - 1)));

      // Draw crimson threads
      for (let i = 0; i < activeCount; i++) {
        const st = strands[i];
        const isFirst = i === 0;
        const enterRatio = isFirst
          ? Math.min(1, t / 0.22 + 0.12)
          : Math.min(1, Math.max(0, (t - 0.22 - (i / strands.length) * 0.42) / 0.18));
        if (enterRatio <= 0.01) continue;

        const ampScale = isFirst
          ? (0.04 + Math.max(0, Math.min(1, (t - 0.18) / 0.52)) * 0.85) * (1 - calm * 0.94)
          : (0.28 + ruptureEnergy * 0.95) * chaosFade;

        const alpha = isFirst
          ? (0.45 + 0.5 * (1 - calm * 0.55))
          : st.alpha * enterRatio * chaosFade;
        if (alpha <= 0.015) continue;

        const rCol = Math.min(235, 165 + st.redShift);
        const gCol = Math.min(54, 18 + Math.floor(st.redShift * 0.4));
        const bCol = Math.min(62, 24 + Math.floor(st.redShift * 0.4));

        ctx.beginPath();
        ctx.strokeStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = isFirst ? (1.4 + (1 - calm) * 0.8) : st.width;

        const xStart = isFirst ? cw * (0.5 - 0.5 * enterRatio) : 0;
        const xEnd = isFirst ? cw * (0.5 + 0.5 * enterRatio) : cw;
        const steps = 64;
        const baseY = isFirst ? ch * (0.56 + calm * 0.18) : ch * st.yBase;

        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const x = xStart + u * (xEnd - xStart);
          const wave1 = Math.sin(u * Math.PI * 2 * st.freq1 + st.phase + timeSec * st.speed * 0.55);
          const wave2 = Math.cos(u * Math.PI * 2 * st.freq2 - st.phase * 0.6 + timeSec * st.speed * 0.35);
          const env = 0.35 + 0.65 * Math.sin(u * Math.PI);
          const y = baseY + (wave1 * 0.65 + wave2 * 0.35) * ch * st.amp * ampScale * env;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Solitary Performer Silhouette at Center (bows deeply in Phase 04!)
      const figScale = Math.min(cw / 960, ch / 460) * 0.92;
      const bowAngle = calm * 0.58; // radians (~33 deg graceful bow)
      const figX = cx;
      const figY = ch * 0.78;

      ctx.save();
      ctx.translate(figX, figY);
      ctx.scale(figScale, figScale);

      // Subtle rim glow behind silhouette
      ctx.fillStyle = '#080809';
      ctx.strokeStyle = `rgba(185, 31, 41, ${(0.35 + ruptureEnergy * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.6;

      // Legs (anchored)
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(-16, 48);
      ctx.lineTo(-5, 48);
      ctx.lineTo(-2, 4);
      ctx.lineTo(2, 4);
      ctx.lineTo(5, 48);
      ctx.lineTo(16, 48);
      ctx.lineTo(13, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upper torso + head (rotates gently forward into bow in Phase 4)
      ctx.save();
      ctx.rotate(bowAngle);
      ctx.beginPath();
      ctx.roundRect(-21, -56, 42, 60, 12);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -76, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    slider.addEventListener('input', () => {
      autoPlaying = false;
      playBtn.textContent = isZh ? '▶ 播放叙事演进' : '▶ PLAY ARC';
      t = Number(slider.value) / 1000;
      syncReadout();
    });

    // Direct canvas horizontal scrub
    let cDrag = false;
    function scrubCanvas(clientX) {
      const rect = canvasWrap.getBoundingClientRect();
      if (rect.width <= 0) return;
      autoPlaying = false;
      playBtn.textContent = isZh ? '▶ 播放叙事演进' : '▶ PLAY ARC';
      t = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      slider.value = String(Math.round(t * 1000));
      syncReadout();
    }
    canvasWrap.addEventListener('pointerdown', (e) => {
      cDrag = true;
      canvasWrap.setPointerCapture(e.pointerId);
      scrubCanvas(e.clientX);
    });
    canvasWrap.addEventListener('pointermove', (e) => { if (cDrag) scrubCanvas(e.clientX); });
    canvasWrap.addEventListener('pointerup', () => { cDrag = false; });
    canvasWrap.addEventListener('pointercancel', () => { cDrag = false; });

    pips.forEach((pip, idx) => {
      pip.addEventListener('click', () => {
        autoPlaying = false;
        playBtn.textContent = isZh ? '▶ 播放叙事演进' : '▶ PLAY ARC';
        t = phases[idx].target;
        slider.value = String(Math.round(t * 1000));
        syncReadout();
      });
    });

    playBtn.addEventListener('click', () => {
      autoPlaying = !autoPlaying;
      if (autoPlaying && t >= 0.98) t = 0;
      playBtn.textContent = autoPlaying
        ? (isZh ? '❚❚ 暂停演进' : '❚❚ PAUSE')
        : (isZh ? '▶ 播放叙事演进' : '▶ PLAY ARC');
    });

    compareAnimators.push((dt, phase) => {
      if (autoPlaying) {
        t += (dt || 0.016) * 0.072;
        if (t >= 1) {
          t = 1;
          autoPlaying = false;
          playBtn.textContent = isZh ? '↺ 重播叙事演进' : '↺ REPLAY ARC';
        }
        slider.value = String(Math.round(t * 1000));
        syncReadout();
      }
      drawFrame(phase);
    });

    const onResize = () => { resizeCanvas(); drawFrame(comparePhase); };
    window.addEventListener('resize', onResize, { passive: true });
    activeCleanups.push(() => { window.removeEventListener('resize', onResize); });

    syncReadout();
    requestAnimationFrame(() => { resizeCanvas(); drawFrame(0); });
    return section;
  }

  /* ==========================================================================
     BESPOKE INTERACTIVE BLOCKS — WUUHAA! CARNIVAL 2026 KINETIC & LINEUP SYSTEM
     Palette: NIGHT STAGE (#0a0b0e) · CARNIVAL GOLD (#f5cf24) · CYAN (#26e6ff) · CORAL (#ff5c4d)
     ========================================================================== */
  function createWuuhFrameworkBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block wuuh-block wuuh-framework';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const nodes = block.nodes || [
      {
        id: 'music', num: '01', en: 'MUSIC', zh: '音乐演出', color: '#f5cf24',
        note: { zh: '流行、摇滚与说唱的多元声场，撑起专业大型演唱会的视听骨架。', en: 'Pop, rock, and hip-hop sonic architecture anchoring arena-grade live musicality.' }
      },
      {
        id: 'variety', num: '02', en: 'VARIETY', zh: '综艺内容', color: '#ff8a3d',
        note: { zh: '将《五哈》六季积累的人物关系与熟悉默契，自然转译进户外舞台语境。', en: 'Six seasons of shared chemistry and storylines translated effortlessly to the live stage.' }
      },
      {
        id: 'performance', num: '03', en: 'PERFORMANCE', zh: '舞台表演', color: '#26e6ff',
        note: { zh: '戏剧感与现场爆发力并置，让每位艺人拥有鲜明而独立的舞台人格。', en: 'Theatrical presence and live energy giving every artist a distinct spatial voice.' }
      },
      {
        id: 'interaction', num: '04', en: 'INTERACTION', zh: '现场互动', color: '#c5f71c',
        note: { zh: '四万余名观众不再只是旁观者，而是与舞台实时共振的共同参与者。', en: '40,000+ spectators becoming active co-creators in a shared outdoor celebration.' }
      },
      {
        id: 'visuals', num: '05', en: 'VISUALS', zh: '视觉艺术', color: '#6b9bff',
        note: { zh: '从黑金工业拱门到复古街机、治愈星夜，同一座舞台随曲风瞬间切换世界观。', en: 'From golden carnival arches to retro arcades and starry skies — shifting visual worlds on one stage.' }
      },
      {
        id: 'humour', num: '06', en: 'HUMOUR', zh: '娱乐表达', color: '#ff5c72',
        note: { zh: '保留《五哈》独有的松弛感、自嘲幽默与不可预期的即兴快乐。', en: 'Preserving the relaxed wit, spontaneity, and unpredictable joy unique to the show.' }
      }
    ];

    const card = document.createElement('div');
    card.className = 'wuuh-plate wuuh-framework__plate';

    const topMeta = document.createElement('div');
    topMeta.className = 'wuuh-plate__top';
    topMeta.innerHTML = `
      <span class="wuuh-plate__kicker">${block.fig || 'CREATIVE FRAMEWORK / WUUHAA 2026'}</span>
      <div class="wuuh-framework__top-ops">
        <span class="wuuh-live-badge"><i class="wuuh-live-dot"></i>${isZh ? '动态共生 · KINETIC ORBIT' : 'KINETIC ORBIT · LIVE'}</span>
        <button type="button" class="wuuh-motion-btn" aria-pressed="false">${isZh ? '❚❚ 暂停流动' : '❚❚ PAUSE'}</button>
      </div>
    `;
    card.appendChild(topMeta);

    const stageWrap = document.createElement('div');
    stageWrap.className = 'wuuh-framework__stage';
    const canvas = document.createElement('canvas');
    canvas.className = 'wuuh-framework__canvas';
    stageWrap.appendChild(canvas);
    card.appendChild(stageWrap);

    const pillsRow = document.createElement('div');
    pillsRow.className = 'wuuh-framework__pills';
    const pillEls = [];
    const allPill = document.createElement('button');
    allPill.type = 'button';
    allPill.className = 'wuuh-dim-pill is-active';
    allPill.textContent = isZh ? 'ALL · 全景共生' : 'ALL · SYMBIOSIS';
    pillsRow.appendChild(allPill);

    nodes.forEach((nd, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wuuh-dim-pill';
      btn.style.setProperty('--node-col', nd.color);
      btn.innerHTML = `<span class="wuuh-dim-pill__num">${nd.num}</span><span>${isZh ? nd.zh : nd.en}</span>`;
      pillsRow.appendChild(btn);
      pillEls.push(btn);
    });
    card.appendChild(pillsRow);

    const foot = document.createElement('div');
    foot.className = 'wuuh-framework__foot';
    foot.innerHTML = `
      <div class="wuuh-framework__motto">
        <strong>One Stage. Many Forms.</strong>
        <span>${isZh ? '一座舞台，多种表达。' : 'Six creative dimensions converging on one live stage.'}</span>
      </div>
      <p class="wuuh-framework__active-note"></p>
    `;
    card.appendChild(foot);
    section.appendChild(card);

    const essay = createEchoEssay(block);
    if (essay) section.appendChild(essay);

    const motionBtn = topMeta.querySelector('.wuuh-motion-btn');
    const noteEl = foot.querySelector('.wuuh-framework__active-note');

    let focusedIdx = -1; // -1 = all
    let hoveredIdx = -1;
    let paused = false;
    let orbitClock = 0;
    let cw = 960, ch = 540;
    let hitNodes = [];

    const defaultNote = isZh
      ? '六大内容维度围绕 WUUHAA 核心舞台缓慢流动、交汇与重组；悬停或点击任一节点可观察其能量联结。'
      : 'Six creative forces orbit, converge, and recombine around the central stage. Hover or select any node to trace its resonance.';

    function syncReadout() {
      const active = focusedIdx >= 0 ? focusedIdx : hoveredIdx;
      allPill.classList.toggle('is-active', focusedIdx === -1);
      pillEls.forEach((p, i) => p.classList.toggle('is-active', i === focusedIdx));
      if (active >= 0 && nodes[active]) {
        const nd = nodes[active];
        noteEl.textContent = `${nd.num} · ${nd.en} ${nd.zh} — ${App.loc(nd.note)}`;
      } else {
        noteEl.textContent = defaultNote;
      }
    }

    function resizeCanvas() {
      const rect = stageWrap.getBoundingClientRect();
      if (rect.width <= 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cw = Math.round(rect.width);
      ch = Math.round(rect.height || rect.width * 0.56);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawSigil(ctx, id, x, y, r, color, tSec) {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 1.65;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (id === 'music') {
        // 5 kinetic harmonic spectrum bars
        const xs = [-10, -5, 0, 5, 10];
        xs.forEach((bx, i) => {
          const h = r * (0.34 + 0.44 * (0.5 + 0.5 * Math.sin(tSec * 2.6 + i * 1.15)));
          ctx.beginPath();
          ctx.moveTo(bx, -h);
          ctx.lineTo(bx, h);
          ctx.stroke();
        });
      } else if (id === 'variety') {
        // Broadcast viewfinder frame + live pulsing core
        const s = r * 0.54;
        const c = s * 0.42;
        ctx.beginPath();
        ctx.moveTo(-s, -s + c); ctx.lineTo(-s, -s); ctx.lineTo(-s + c, -s);
        ctx.moveTo(s - c, -s); ctx.lineTo(s, -s); ctx.lineTo(s, -s + c);
        ctx.moveTo(s, s - c); ctx.lineTo(s, s); ctx.lineTo(s - c, s);
        ctx.moveTo(-s + c, s); ctx.lineTo(-s, s); ctx.lineTo(-s, s - c);
        ctx.stroke();
        const pr = 3.2 + Math.sin(tSec * 3.1) * 1.1;
        ctx.beginPath();
        ctx.arc(0, 0, pr, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'performance') {
        // Proscenium spotlight beam prism
        const s = r * 0.62;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.85);
        ctx.lineTo(-s * 0.82, s * 0.68);
        ctx.lineTo(s * 0.82, s * 0.68);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -s * 0.85, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, s * 0.68, s * 0.36, Math.PI, 0);
        ctx.stroke();
      } else if (id === 'interaction') {
        // Interlocking triple audience resonance rings
        const d = r * 0.28;
        const rr = r * 0.36;
        ctx.beginPath(); ctx.arc(-d, 0, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(d, 0, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (id === 'visuals') {
        // Counter-rotating nested isometric diamond frames
        const s1 = r * 0.62;
        const s2 = r * 0.36;
        ctx.save();
        ctx.rotate(Math.sin(tSec * 0.7) * 0.18);
        ctx.beginPath();
        ctx.moveTo(0, -s1); ctx.lineTo(s1, 0); ctx.lineTo(0, s1); ctx.lineTo(-s1, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.rotate(-Math.sin(tSec * 0.7) * 0.25);
        ctx.beginPath();
        ctx.moveTo(0, -s2); ctx.lineTo(s2, 0); ctx.lineTo(0, s2); ctx.lineTo(-s2, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      } else {
        // Humour: kinetic asymmetrical 4-point starburst + playful orbital dot
        const s = r * 0.6;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(0, 0, s, 0);
        ctx.quadraticCurveTo(0, 0, 0, s);
        ctx.quadraticCurveTo(0, 0, -s, 0);
        ctx.quadraticCurveTo(0, 0, 0, -s);
        ctx.stroke();
        const a = tSec * 1.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawFrame(tSec) {
      const ctx = canvas.getContext('2d');
      if (!ctx || cw <= 0 || ch <= 0) return;

      const cx = cw * 0.5;
      const cy = ch * 0.5;
      const unit = Math.min(cw * 0.52, ch * 0.54);
      const orbitRx = Math.min(cw * 0.345, unit * 1.18);
      const orbitRy = Math.min(ch * 0.335, unit * 0.78);
      const coreR = Math.max(46, Math.min(76, unit * 0.285));
      const nodeR = Math.max(22, Math.min(31, unit * 0.112));
      const activeIdx = focusedIdx >= 0 ? focusedIdx : hoveredIdx;

      // Deep stage backdrop with warm golden ambient center bloom
      ctx.fillStyle = '#090a0c';
      ctx.fillRect(0, 0, cw, ch);

      const bgGrad = ctx.createRadialGradient(cx, cy, coreR * 0.3, cx, cy, Math.max(orbitRx, orbitRy) * 1.38);
      bgGrad.addColorStop(0, 'rgba(245, 207, 36, 0.14)');
      bgGrad.addColorStop(0.45, 'rgba(245, 207, 36, 0.035)');
      bgGrad.addColorStop(1, 'rgba(9, 10, 12, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Architectural calibrated stage rings & crosshair ticks
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 207, 36, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, orbitRx, orbitRy, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([3, 7]);
      ctx.strokeStyle = 'rgba(244, 243, 237, 0.09)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, orbitRx * 0.64, orbitRy * 0.64, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle degree calibration ticks around outer ellipse
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2 + tSec * 0.015;
        const major = i % 6 === 0;
        const x1 = cx + Math.cos(ang) * (orbitRx + 14);
        const y1 = cy + Math.sin(ang) * (orbitRy + 12);
        const x2 = cx + Math.cos(ang) * (orbitRx + (major ? 22 : 17));
        const y2 = cy + Math.sin(ang) * (orbitRy + (major ? 19 : 15));
        ctx.strokeStyle = major ? 'rgba(245, 207, 36, 0.28)' : 'rgba(244, 243, 237, 0.08)';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();

      // Compute smoothly orbiting 6 node positions
      const positions = nodes.map((nd, idx) => {
        const baseAng = -Math.PI / 2 + (idx / nodes.length) * Math.PI * 2;
        const drift = orbitClock * 0.115 + Math.sin(orbitClock * 0.45 + idx * 1.3) * 0.035;
        const ang = baseAng + drift;
        const breathe = 1 + Math.sin(orbitClock * 0.8 + idx * 1.1) * 0.024;
        return {
          idx,
          nd,
          ang,
          x: cx + Math.cos(ang) * orbitRx * breathe,
          y: cy + Math.sin(ang) * orbitRy * breathe
        };
      });
      hitNodes = positions.map((p) => ({ idx: p.idx, x: p.x, y: p.y, r: nodeR + 22 }));

      // Recombination cross-chords between neighbouring & opposite dimensions
      const pairs = [[0, 4], [1, 3], [2, 5], [0, 1], [3, 4], [4, 5]];
      pairs.forEach(([a, b], pIdx) => {
        const pa = positions[a];
        const pb = positions[b];
        const isRel = activeIdx === a || activeIdx === b;
        const waveAlpha = 0.05 + 0.07 * (0.5 + 0.5 * Math.sin(tSec * 0.85 + pIdx * 1.4));
        const alpha = activeIdx >= 0 ? (isRel ? 0.38 : 0.03) : waveAlpha;
        const midX = (pa.x + pb.x) * 0.5 + (cx - (pa.x + pb.x) * 0.5) * 0.22;
        const midY = (pa.y + pb.y) * 0.5 + (cy - (pa.y + pb.y) * 0.5) * 0.22;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.quadraticCurveTo(midX, midY, pb.x, pb.y);
        ctx.strokeStyle = isRel ? pa.nd.color : `rgba(245, 207, 36, ${alpha.toFixed(3)})`;
        ctx.globalAlpha = isRel ? 0.42 : 1;
        ctx.lineWidth = isRel ? 1.3 : 0.9;
        ctx.stroke();
        ctx.globalAlpha = 1;
      });

      // Curved Bezier energy filaments & travelling light packets between each node and WUUHAA core
      positions.forEach((p, idx) => {
        const isFocus = activeIdx === idx;
        const isDim = activeIdx >= 0 && !isFocus;
        const perpX = -(p.y - cy) * 0.16;
        const perpY = (p.x - cx) * 0.16;
        const ctrlX = (cx + p.x) * 0.5 + perpX * Math.sin(tSec * 0.5 + idx);
        const ctrlY = (cy + p.y) * 0.5 + perpY * Math.sin(tSec * 0.5 + idx);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(ctrlX, ctrlY, p.x, p.y);
        ctx.strokeStyle = isFocus ? p.nd.color : 'rgba(245, 207, 36, 0.26)';
        ctx.globalAlpha = isDim ? 0.12 : (isFocus ? 0.85 : 0.45);
        ctx.lineWidth = isFocus ? 1.8 : 1.05;
        ctx.setLineDash(isFocus ? [] : [4, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Travelling luminous energy packet along Bezier curve
        if (!isDim) {
          const u = ((tSec * 0.32 + idx * 0.19) % 1);
          const inv = 1 - u;
          const px = inv * inv * cx + 2 * inv * u * ctrlX + u * u * p.x;
          const py = inv * inv * cy + 2 * inv * u * ctrlY + u * u * p.y;
          ctx.globalAlpha = isFocus ? 1 : 0.82;
          ctx.fillStyle = p.nd.color;
          ctx.beginPath();
          ctx.arc(px, py, isFocus ? 3.6 : 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // Central Radiant WUUHAA! LIVE STAGE Core + 36-bar EQ spectrum halo
      ctx.save();
      const eqBars = 36;
      for (let i = 0; i < eqBars; i++) {
        const a = (i / eqBars) * Math.PI * 2 - tSec * 0.08;
        const amp = 4 + 12 * Math.pow(0.5 + 0.5 * Math.sin(tSec * 2.4 + i * 0.9), 2);
        const r0 = coreR + 6;
        const r1 = coreR + 6 + amp;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(245, 207, 36, 0.65)' : 'rgba(245, 207, 36, 0.26)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }

      const coreGrad = ctx.createRadialGradient(cx - coreR * 0.2, cy - coreR * 0.25, coreR * 0.1, cx, cy, coreR);
      coreGrad.addColorStop(0, '#ffe359');
      coreGrad.addColorStop(0.65, '#f5cf24');
      coreGrad.addColorStop(1, '#d9a411');
      ctx.shadowColor = 'rgba(245, 207, 36, 0.42)';
      ctx.shadowBlur = 36;
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Subtle inner technical ring on core
      ctx.strokeStyle = 'rgba(9, 10, 12, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR - 7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#090a0c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `italic 800 ${Math.round(coreR * 0.34)}px "Space Grotesk", sans-serif`;
      ctx.fillText('WUUHAA!', cx, cy - coreR * 0.12);
      ctx.font = `600 ${Math.max(9, Math.round(coreR * 0.145))}px "JetBrains Mono", monospace`;
      ctx.fillStyle = 'rgba(9, 10, 12, 0.72)';
      ctx.fillText('LIVE STAGE', cx, cy + coreR * 0.25);
      ctx.restore();

      // Render 6 Orbiting Content Dimension Nodes & Typography
      positions.forEach((p, idx) => {
        const isFocus = activeIdx === idx;
        const isDim = activeIdx >= 0 && !isFocus;
        const r = nodeR * (isFocus ? 1.14 : 1);

        ctx.save();
        ctx.globalAlpha = isDim ? 0.3 : 1;

        // Outer luminous halo when focused
        if (isFocus) {
          const halo = ctx.createRadialGradient(p.x, p.y, r * 0.5, p.x, p.y, r * 1.9);
          halo.addColorStop(0, p.nd.color);
          halo.addColorStop(1, 'rgba(9, 10, 12, 0)');
          ctx.globalAlpha = 0.24;
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 1.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        // Node glass disk
        ctx.fillStyle = isFocus ? '#141519' : '#0d0e12';
        ctx.strokeStyle = isFocus ? p.nd.color : 'rgba(245, 207, 36, 0.45)';
        ctx.lineWidth = isFocus ? 2 : 1.25;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Bespoke geometric sigil
        drawSigil(ctx, p.nd.id, p.x, p.y, r * 0.72, isFocus ? p.nd.color : '#f5cf24', tSec);

        // Clean label pill positioned outward/below node
        const lblY = p.y + r + 17;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `600 ${cw < 560 ? 10 : 11.5}px "JetBrains Mono", monospace`;
        ctx.fillStyle = isFocus ? p.nd.color : '#f4f3ed';
        ctx.fillText(p.nd.en, p.x, lblY);

        ctx.font = `500 ${cw < 560 ? 10.5 : 12}px "Noto Sans SC", "Inter", sans-serif`;
        ctx.fillStyle = isFocus ? '#f4f3ed' : 'rgba(244, 243, 237, 0.62)';
        ctx.fillText(p.nd.zh, p.x, lblY + 17);

        ctx.restore();
      });
    }

    // Canvas hit-testing for hover & click
    function findNodeAt(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      for (let i = 0; i < hitNodes.length; i++) {
        const hn = hitNodes[i];
        if (Math.hypot(x - hn.x, y - hn.y) <= hn.r) return hn.idx;
      }
      return -1;
    }

    const onPtrMove = (e) => {
      const hit = findNodeAt(e.clientX, e.clientY);
      if (hit !== hoveredIdx) {
        hoveredIdx = hit;
        canvas.style.cursor = hit >= 0 ? 'pointer' : 'default';
        syncReadout();
      }
    };
    const onPtrLeave = () => {
      if (hoveredIdx !== -1) {
        hoveredIdx = -1;
        canvas.style.cursor = 'default';
        syncReadout();
      }
    };
    const onCanvasClick = (e) => {
      const hit = findNodeAt(e.clientX, e.clientY);
      if (hit >= 0) {
        focusedIdx = focusedIdx === hit ? -1 : hit;
        syncReadout();
      } else if (focusedIdx !== -1) {
        focusedIdx = -1;
        syncReadout();
      }
    };

    canvas.addEventListener('pointermove', onPtrMove);
    canvas.addEventListener('pointerleave', onPtrLeave);
    canvas.addEventListener('click', onCanvasClick);

    allPill.addEventListener('click', () => { focusedIdx = -1; syncReadout(); });
    pillEls.forEach((p, idx) => {
      p.addEventListener('click', () => {
        focusedIdx = focusedIdx === idx ? -1 : idx;
        syncReadout();
      });
      p.addEventListener('mouseenter', () => { hoveredIdx = idx; syncReadout(); });
      p.addEventListener('mouseleave', () => { hoveredIdx = -1; syncReadout(); });
    });

    motionBtn.addEventListener('click', () => {
      paused = !paused;
      motionBtn.setAttribute('aria-pressed', String(paused));
      motionBtn.textContent = paused
        ? (isZh ? '▶ 恢复流动' : '▶ RESUME')
        : (isZh ? '❚❚ 暂停流动' : '❚❚ PAUSE');
    });

    compareAnimators.push((dt, phase) => {
      if (!paused && hoveredIdx === -1) {
        orbitClock += Math.min(0.05, dt || 0.016);
      }
      drawFrame(phase);
    });

    const onResize = () => { resizeCanvas(); drawFrame(comparePhase); };
    window.addEventListener('resize', onResize, { passive: true });
    activeCleanups.push(() => {
      canvas.removeEventListener('pointermove', onPtrMove);
      canvas.removeEventListener('pointerleave', onPtrLeave);
      canvas.removeEventListener('click', onCanvasClick);
      window.removeEventListener('resize', onResize);
    });

    syncReadout();
    requestAnimationFrame(() => { resizeCanvas(); drawFrame(0); });
    return section;
  }

  /* ---------- 2. WUUHAA FESTIVAL LINEUP POSTER (MONUMENTAL BILLING + GENRE SPECTRUM) ---------- */
  function createWuuhLineupBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block wuuh-block wuuh-lineup';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const cast = block.originalCast || [];
    const days = block.days || [];
    const genres = block.genres || ['POP', 'HIP-HOP', 'ROCK', 'VARIETY'];

    const card = document.createElement('div');
    card.className = 'wuuh-plate wuuh-lineup__plate';

    const stripe = document.createElement('div');
    stripe.className = 'wuuh-hazard-bar';
    card.appendChild(stripe);

    const topMeta = document.createElement('div');
    topMeta.className = 'wuuh-plate__top';
    topMeta.innerHTML = `
      <span class="wuuh-plate__kicker">${block.fig || 'WUUHAA — THE LINEUP'}</span>
      <span class="wuuh-plate__meta">${block.dateTag || 'NANJING · 2026.10.31 — 11.01'}</span>
    `;
    card.appendChild(topMeta);

    // Tier 1: THE ORIGINAL CAST
    const castWrap = document.createElement('div');
    castWrap.className = 'wuuh-cast';
    const castLabel = document.createElement('div');
    castLabel.className = 'wuuh-cast__label';
    castLabel.innerHTML = `<span>THE ORIGINAL CAST</span><em>${isZh ? '五哈兄弟团 · 领衔集结' : 'ORIGINAL ENSEMBLE'}</em>`;
    castWrap.appendChild(castLabel);

    const castGrid = document.createElement('div');
    castGrid.className = 'wuuh-cast__grid';
    const allArtistEls = [];

    cast.forEach((a, idx) => {
      const cell = document.createElement('div');
      cell.className = 'wuuh-cast__item';
      const gs = (a.genres || ['VARIETY']).map((g) => String(g).toUpperCase());
      cell.dataset.genres = gs.join(',');
      cell.innerHTML = `
        <div class="wuuh-cast__item-top">
          <span class="wuuh-cast__idx">${String(idx + 1).padStart(2, '0')}</span>
          <span class="wuuh-cast__tags">${gs.join(' · ')}</span>
        </div>
        <div class="wuuh-cast__zh">${a.zh || ''}</div>
        <div class="wuuh-cast__en">${a.en || ''}</div>
      `;
      castGrid.appendChild(cell);
      allArtistEls.push(cell);
    });
    castWrap.appendChild(castGrid);
    card.appendChild(castWrap);

    // Tier 2: DAY 01 / DAY 02 GUEST BILLING
    if (days.length) {
      const daysGrid = document.createElement('div');
      daysGrid.className = 'wuuh-days';
      days.forEach((day) => {
        const col = document.createElement('div');
        col.className = 'wuuh-day';
        const dHead = document.createElement('div');
        dHead.className = 'wuuh-day__head';
        dHead.innerHTML = `<strong>${day.label || ''}</strong><span>${day.date || ''}</span>`;
        col.appendChild(dHead);

        const list = document.createElement('div');
        list.className = 'wuuh-day__list';
        (day.artists || []).forEach((a) => {
          const row = document.createElement('div');
          row.className = 'wuuh-day__row';
          const gs = (a.genres || ['POP']).map((g) => String(g).toUpperCase());
          row.dataset.genres = gs.join(',');
          row.innerHTML = `
            <div class="wuuh-day__names">
              <span class="wuuh-day__zh">${a.zh || ''}</span>
              ${a.en ? `<span class="wuuh-day__en">${a.en}</span>` : ''}
            </div>
            <span class="wuuh-day__genre">${gs.join(' / ')}</span>
          `;
          list.appendChild(row);
          allArtistEls.push(row);
        });
        col.appendChild(list);
        daysGrid.appendChild(col);
      });
      card.appendChild(daysGrid);
    }

    // Bottom Interactive Genre Spectrum Bar
    const genreBar = document.createElement('div');
    genreBar.className = 'wuuh-genres';
    const genreHint = document.createElement('span');
    genreHint.className = 'wuuh-genres__hint';
    genreHint.textContent = isZh ? '按风格筛选阵容' : 'FILTER BY SPECTRUM';
    genreBar.appendChild(genreHint);

    const chipsWrap = document.createElement('div');
    chipsWrap.className = 'wuuh-genres__chips';
    let activeGenre = '';
    const chipBtns = [];

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'wuuh-genre-chip is-active';
    allBtn.textContent = isZh ? 'ALL 全部' : 'ALL';
    chipsWrap.appendChild(allBtn);

    genres.forEach((g) => {
      const code = String(g).toUpperCase();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wuuh-genre-chip';
      btn.dataset.genre = code;
      btn.textContent = code;
      chipsWrap.appendChild(btn);
      chipBtns.push(btn);
    });
    genreBar.appendChild(chipsWrap);
    card.appendChild(genreBar);

    function applyGenre(g) {
      activeGenre = g;
      allBtn.classList.toggle('is-active', !g);
      chipBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.genre === g));
      card.classList.toggle('has-genre-filter', !!g);
      allArtistEls.forEach((el) => {
        const list = (el.dataset.genres || '').split(',');
        const hit = !g || list.includes(g);
        el.classList.toggle('is-match', hit && !!g);
        el.classList.toggle('is-dim', !hit && !!g);
      });
    }

    allBtn.addEventListener('click', () => applyGenre(''));
    chipBtns.forEach((b) => {
      b.addEventListener('click', () => {
        const code = b.dataset.genre || '';
        applyGenre(activeGenre === code ? '' : code);
      });
    });

    section.appendChild(card);
    return section;
  }

  /* ==========================================================================
     BESPOKE ARCHITECTURAL & CURATORIAL BLOCKS — MUSEUM OF ART PUDONG (MAP)
     Palette: ARCHITECTURAL OBSIDIAN (#090e0c) · SAGE CAD (#8fa89a) · STONE (#edf1ee)
     ========================================================================== */
  function createMapElevationBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block map-block map-elevation';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const card = document.createElement('div');
    card.className = 'map-plate map-elevation__plate';

    const topMeta = document.createElement('div');
    topMeta.className = 'map-plate__top';
    topMeta.innerHTML = `
      <span class="map-plate__kicker">${block.fig || 'ARCHITECTURAL CONTEXT / MAP'}</span>
      <span class="map-plate__hint">${isZh ? 'JEAN NOUVEL · 让·努维尔设计 · 悬停查看楼层镜厅' : 'DESIGNED BY JEAN NOUVEL · HOVER BAYS'}</span>
    `;
    card.appendChild(topMeta);

    const stats = block.dimensions || [
      { val: '55m', label: { zh: '镜厅长度', en: 'MIRROR HALL LENGTH' } },
      { val: '12m', label: { zh: '三层镜厅高度', en: '3F GALLERY HEIGHT' } },
      { val: '6m', label: { zh: '二层镜厅高度', en: '2F GALLERY HEIGHT' } }
    ];
    const dimsRow = document.createElement('div');
    dimsRow.className = 'map-dims';
    stats.forEach((st) => {
      const cell = document.createElement('div');
      cell.className = 'map-dims__cell';
      cell.innerHTML = `<strong>${st.val}</strong><span>${App.loc(st.label)}</span>`;
      dimsRow.appendChild(cell);
    });
    card.appendChild(dimsRow);

    // Isometric West Elevation Architectural CAD Drawing
    const mullions3F = Array.from({ length: 13 }, (_, i) => {
      const x = 136 + i * 44;
      return `<line x1="${x}" y1="104" x2="${x}" y2="206" stroke="rgba(165,194,178,0.22)" stroke-width="1" />`;
    }).join('');
    const mullions2F = Array.from({ length: 13 }, (_, i) => {
      const x = 136 + i * 44;
      return `<line x1="${x}" y1="222" x2="${x}" y2="274" stroke="rgba(165,194,178,0.22)" stroke-width="1" />`;
    }).join('');

    const svgWrap = document.createElement('div');
    svgWrap.className = 'map-elevation__cad';
    svgWrap.innerHTML = `
      <svg class="map-svg" viewBox="0 0 950 398" role="img" aria-label="Museum of Art Pudong West Elevation Architectural CAD Diagram">
        <defs>
          <linearGradient id="mapGlassBay" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="rgba(158,191,173,0.14)" />
            <stop offset="50%" stop-color="rgba(218,238,227,0.24)" />
            <stop offset="100%" stop-color="rgba(158,191,173,0.14)" />
          </linearGradient>
        </defs>

        <!-- Isometric Building Monolith -->
        <polygon points="86,74 176,22 830,22 740,74" fill="rgba(143,168,154,0.04)" stroke="rgba(165,194,178,0.42)" stroke-width="1.2" />
        <polygon points="740,74 830,22 830,264 740,316" fill="rgba(143,168,154,0.03)" stroke="rgba(165,194,178,0.34)" stroke-width="1.2" />
        <rect x="86" y="74" width="654" height="242" fill="rgba(14,23,19,0.72)" stroke="rgba(165,194,178,0.52)" stroke-width="1.3" />

        <!-- Top 55M Dimension Line -->
        <line x1="108" y1="62" x2="716" y2="62" stroke="rgba(184,206,193,0.68)" stroke-width="1.1" />
        <line x1="103" y1="54" x2="115" y2="70" stroke="rgba(184,206,193,0.68)" stroke-width="1.1" />
        <line x1="710" y1="54" x2="722" y2="70" stroke="rgba(184,206,193,0.68)" stroke-width="1.1" />
        <text x="413" y="48" text-anchor="middle" class="map-cad-dim">55 M</text>

        <!-- Interactive 3F Mirror Hall Bay (12M) -->
        <g class="map-bay is-active" data-bay="3f" tabindex="0" role="button">
          <rect x="114" y="104" width="598" height="102" fill="url(#mapGlassBay)" stroke="rgba(184,206,193,0.62)" stroke-width="1.2" />
          ${mullions3F}
          <text x="413" y="160" text-anchor="middle" class="map-cad-bay-lbl">MIRROR HALL / 3F</text>
        </g>

        <!-- Interactive 2F Mirror Hall Bay (6M) -->
        <g class="map-bay" data-bay="2f" tabindex="0" role="button">
          <rect x="114" y="222" width="598" height="52" fill="url(#mapGlassBay)" stroke="rgba(184,206,193,0.55)" stroke-width="1.2" />
          ${mullions2F}
          <text x="413" y="253" text-anchor="middle" class="map-cad-bay-lbl map-cad-bay-lbl--sm">MIRROR HALL / 2F</text>
        </g>

        <!-- Right 12M & 6M Dimension Brackets -->
        <line x1="716" y1="104" x2="862" y2="104" stroke="rgba(184,206,193,0.45)" stroke-width="1" stroke-dasharray="4 4" />
        <line x1="716" y1="206" x2="862" y2="206" stroke="rgba(184,206,193,0.45)" stroke-width="1" stroke-dasharray="4 4" />
        <line x1="856" y1="104" x2="856" y2="206" stroke="rgba(184,206,193,0.72)" stroke-width="1.1" />
        <text x="872" y="160" class="map-cad-dim">12 M</text>

        <line x1="716" y1="222" x2="862" y2="222" stroke="rgba(184,206,193,0.45)" stroke-width="1" stroke-dasharray="4 4" />
        <line x1="716" y1="274" x2="862" y2="274" stroke="rgba(184,206,193,0.45)" stroke-width="1" stroke-dasharray="4 4" />
        <line x1="856" y1="222" x2="856" y2="274" stroke="rgba(184,206,193,0.72)" stroke-width="1.1" />
        <text x="872" y="253" class="map-cad-dim">6 M</text>

        <!-- Huangpu River Architectural Topography -->
        <g class="map-river-lines">
          <path class="map-river-1" d="M 42 336 Q 260 330 460 338 T 878 336" fill="none" stroke="rgba(165,194,178,0.28)" stroke-width="1.1" />
          <path class="map-river-2" d="M 42 354 Q 280 361 480 352 T 878 355" fill="none" stroke="rgba(165,194,178,0.2)" stroke-width="1" />
          <path class="map-river-3" d="M 42 372 Q 250 366 470 374 T 878 370" fill="none" stroke="rgba(165,194,178,0.14)" stroke-width="1" />
        </g>
        <text x="460" y="362" text-anchor="middle" class="map-cad-river-lbl">HUANGPU RIVER</text>
      </svg>
    `;
    card.appendChild(svgWrap);

    const bayInfo = document.createElement('div');
    bayInfo.className = 'map-elevation__foot';
    const bayText = document.createElement('span');
    bayText.className = 'map-elevation__bay-note';
    const footSpecs = document.createElement('div');
    footSpecs.className = 'map-elevation__specs';
    (block.tags || [
      { zh: '55米镜面走廊', en: '55M MIRROR CORRIDOR' },
      { zh: '面向黄浦江与外滩', en: 'FACING HUANGPU RIVER & THE BUND' },
      { zh: '夜间公共艺术场景', en: 'NIGHTTIME PUBLIC ART INTERFACE' }
    ]).forEach((tg) => {
      const sp = document.createElement('span');
      sp.textContent = App.loc(tg);
      footSpecs.appendChild(sp);
    });
    bayInfo.append(bayText, footSpecs);
    card.appendChild(bayInfo);

    const note = document.createElement('p');
    note.className = 'map-plate__note';
    note.textContent = isZh
      ? 'WEST ELEVATION / 西侧建筑立面概念图 · 尺寸来自浦东美术馆及上海市文化和旅游局公开资料，展示镜厅建筑尺度。'
      : 'WEST ELEVATION CONCEPT · Architectural dimensions sourced from Museum of Art Pudong public documentation.';
    card.appendChild(note);

    section.appendChild(card);

    const essay = createEchoEssay(block);
    if (essay) section.appendChild(essay);

    const bayEls = Array.from(svgWrap.querySelectorAll('.map-bay'));
    const bayDescs = {
      '3f': isZh ? 'MIRROR HALL / 3F（高 12m · 宽 55m）— 主裸眼 3D 视窗空间，面向外滩万国建筑群的巨型取景框。' : 'MIRROR HALL / 3F (12m × 55m) — Primary naked-eye 3D theatrical aperture facing The Bund.',
      '2f': isZh ? 'MIRROR HALL / 2F（高 6m · 宽 55m）— 与三层联动叙事的下层镜厅，实时倒映与延展建筑地平线。' : 'MIRROR HALL / 2F (6m × 55m) — Lower twin mirror plane extending spatial depth and ground continuity.'
    };
    function selectBay(key) {
      bayEls.forEach((el) => el.classList.toggle('is-active', el.dataset.bay === key));
      bayText.textContent = bayDescs[key] || bayDescs['3f'];
    }
    bayEls.forEach((el) => {
      el.addEventListener('mouseenter', () => selectBay(el.dataset.bay));
      el.addEventListener('click', () => selectBay(el.dataset.bay));
    });
    selectBay('3f');

    const rv1 = svgWrap.querySelector('.map-river-1');
    const rv2 = svgWrap.querySelector('.map-river-2');
    compareAnimators.push((dt, phase) => {
      if (rv1 && rv2) {
        const d1 = Math.sin(phase * 0.7) * 5;
        const d2 = Math.cos(phase * 0.55) * 4.5;
        rv1.setAttribute('d', `M 42 336 Q 260 ${(330 + d1).toFixed(1)} 460 ${(338 - d1 * 0.5).toFixed(1)} T 878 336`);
        rv2.setAttribute('d', `M 42 354 Q 280 ${(361 - d2).toFixed(1)} 480 ${(352 + d2 * 0.5).toFixed(1)} T 878 355`);
      }
    });

    return section;
  }

  /* ---------- 2. MAP THREE SCALES OF VIEWING (FIG. 01 — IMAGE / ARCHITECTURE / CITY) ---------- */
  function createMapScalesBlock(block, galleryPool) {
    const section = document.createElement('section');
    section.className = 'ed-block map-block map-scales';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const scales = block.scales || [];
    const card = document.createElement('div');
    card.className = 'map-plate map-scales__plate';

    const topMeta = document.createElement('div');
    topMeta.className = 'map-plate__top';
    topMeta.innerHTML = `
      <span class="map-plate__kicker">${block.fig || 'FIG. 01 — THREE SCALES OF VIEWING'}</span>
      <span class="map-plate__hint">${isZh ? '点击三个尺度切换实拍对照' : 'SELECT SCALE TO INSPECT LIVE CORRESPONDENCE'}</span>
    `;
    card.appendChild(topMeta);

    const split = document.createElement('div');
    split.className = 'map-scales__split';

    // Left: Architectural 3-Strata CAD Schematic
    const cadCol = document.createElement('div');
    cadCol.className = 'map-scales__cad';
    cadCol.innerHTML = `
      <svg class="map-svg" viewBox="0 0 540 430" role="img" aria-label="Three Scales of Viewing Schematic">
        <!-- 01 / THE IMAGE -->
        <g class="map-scale-band is-active" data-sidx="0" tabindex="0" role="button">
          <rect x="20" y="16" width="500" height="96" class="map-scale-box" />
          <path d="M 20 44 Q 145 20 270 46 T 520 42" fill="none" stroke="rgba(184,206,193,0.45)" stroke-width="1" />
          <path d="M 20 66 Q 155 42 280 68 T 520 62" fill="none" stroke="rgba(184,206,193,0.34)" stroke-width="1" />
          <path d="M 20 88 Q 165 64 290 90 T 520 84" fill="none" stroke="rgba(184,206,193,0.24)" stroke-width="1" />
          <text x="24" y="132" class="map-cad-band-lbl">01 / THE IMAGE</text>
        </g>

        <!-- 02 / THE ARCHITECTURE -->
        <g class="map-scale-band" data-sidx="1" tabindex="0" role="button">
          <rect x="82" y="162" width="376" height="92" class="map-scale-box" />
          <rect x="96" y="176" width="348" height="44" fill="rgba(165,194,178,0.16)" stroke="rgba(184,206,193,0.42)" stroke-width="0.9" />
          <rect x="96" y="226" width="348" height="20" fill="rgba(165,194,178,0.12)" stroke="rgba(184,206,193,0.35)" stroke-width="0.9" />
          <line x1="20" y1="254" x2="520" y2="254" stroke="rgba(184,206,193,0.35)" stroke-width="1" />
          ${echoFigureSvg(44, 240, 0.18, '#b8cec1')}
          ${echoFigureSvg(60, 240, 0.18, '#b8cec1')}
          ${echoFigureSvg(480, 240, 0.18, '#b8cec1')}
          ${echoFigureSvg(496, 240, 0.18, '#b8cec1')}
          <text x="24" y="274" class="map-cad-band-lbl">02 / THE ARCHITECTURE</text>
        </g>

        <!-- 03 / THE CITY -->
        <g class="map-scale-band" data-sidx="2" tabindex="0" role="button">
          <rect x="34" y="330" width="34" height="52" fill="rgba(143,168,154,0.12)" stroke="rgba(184,206,193,0.28)" />
          <rect x="78" y="314" width="38" height="68" fill="rgba(143,168,154,0.12)" stroke="rgba(184,206,193,0.28)" />
          <rect x="198" y="302" width="22" height="80" fill="rgba(143,168,154,0.12)" stroke="rgba(184,206,193,0.28)" />
          <rect x="298" y="308" width="34" height="74" fill="rgba(143,168,154,0.12)" stroke="rgba(184,206,193,0.28)" />
          <rect x="344" y="336" width="26" height="46" fill="rgba(143,168,154,0.12)" stroke="rgba(184,206,193,0.28)" />
          <rect x="448" y="340" width="28" height="42" fill="rgba(143,168,154,0.12)" stroke="rgba(184,206,193,0.28)" />
          <rect x="484" y="316" width="26" height="66" fill="rgba(143,168,154,0.12)" stroke="rgba(184,206,193,0.28)" />
          <!-- Highlighted MAP Mirror Hall along the riverfront -->
          <rect x="128" y="352" width="112" height="30" class="map-scale-box map-scale-box--map" />
          <rect x="136" y="359" width="96" height="14" fill="rgba(218,238,227,0.52)" />
          <line x1="20" y1="382" x2="520" y2="382" stroke="rgba(184,206,193,0.42)" stroke-width="1" />
          <path d="M 20 396 Q 270 390 520 396" fill="none" stroke="rgba(165,194,178,0.24)" />
          <path d="M 20 408 Q 270 414 520 408" fill="none" stroke="rgba(165,194,178,0.16)" />
          <text x="24" y="426" class="map-cad-band-lbl">03 / THE CITY</text>
        </g>
      </svg>
    `;

    // Right: Real Photography Live Correspondence Frame
    const photoCol = document.createElement('div');
    photoCol.className = 'map-scales__viewer';
    const frameWrap = document.createElement('div');
    frameWrap.className = 'map-scales__frame ed-frame--clickable';
    const scaleImgs = [];
    const scaleModalPool = [];
    scales.forEach((sc, idx) => {
      const src = App.resolveMediaUrl(sc.url);
      const cap = `${sc.num || '0' + (idx + 1)} / ${sc.en || ''} — ${App.loc(sc.caption) || App.loc(sc.desc)}`;
      scaleModalPool.push({ src, caption: cap });
      if (Array.isArray(galleryPool)) galleryPool.push({ src, caption: cap });
      const img = document.createElement('img');
      img.src = src;
      img.alt = cap;
      img.loading = idx === 0 ? 'eager' : 'lazy';
      img.className = 'map-scales__img' + (idx === 0 ? ' is-active' : '');
      frameWrap.appendChild(img);
      scaleImgs.push(img);
    });
    const badgeOverlay = document.createElement('span');
    badgeOverlay.className = 'map-scales__badge';
    frameWrap.appendChild(badgeOverlay);
    photoCol.appendChild(frameWrap);

    const activeCaption = document.createElement('p');
    activeCaption.className = 'map-scales__caption';
    photoCol.appendChild(activeCaption);

    split.append(cadCol, photoCol);
    card.appendChild(split);

    // Bottom 3-Column Scale Tabs
    const tabsRow = document.createElement('div');
    tabsRow.className = 'map-scales__tabs';
    const tabBtns = [];
    scales.forEach((sc, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'map-scale-tab' + (idx === 0 ? ' is-active' : '');
      btn.innerHTML = `
        <span class="map-scale-tab__num">${sc.num || '0' + (idx + 1)}</span>
        <strong>${sc.en || ''}</strong>
        <em>${sc.zh || ''}</em>
        <p>${App.loc(sc.desc)}</p>
      `;
      tabsRow.appendChild(btn);
      tabBtns.push(btn);
    });
    card.appendChild(tabsRow);

    const note = document.createElement('p');
    note.className = 'map-plate__note';
    note.textContent = isZh
      ? '三种观看尺度的建筑空间关系图解，右侧同步呈现原始 3K 裸眼 3D 影像、美术馆近景与黄浦江城市天际线实拍。'
      : 'Three viewing scales pairing architectural schematics with original 3K imagery, building façade, and urban skyline captures.';
    card.appendChild(note);

    section.appendChild(card);

    const bands = Array.from(cadCol.querySelectorAll('.map-scale-band'));
    let curIdx = 0;
    function setScale(idx) {
      curIdx = idx;
      bands.forEach((b, i) => b.classList.toggle('is-active', i === idx));
      tabBtns.forEach((b, i) => b.classList.toggle('is-active', i === idx));
      scaleImgs.forEach((im, i) => im.classList.toggle('is-active', i === idx));
      const sc = scales[idx];
      if (sc) {
        badgeOverlay.textContent = `${sc.num || '0' + (idx + 1)} / ${sc.en || ''} · ${sc.zh || ''}`;
        activeCaption.textContent = App.loc(sc.caption) || App.loc(sc.desc);
      }
    }
    bands.forEach((b, idx) => {
      b.addEventListener('click', () => setScale(idx));
      b.addEventListener('mouseenter', () => setScale(idx));
    });
    tabBtns.forEach((b, idx) => {
      b.addEventListener('click', () => setScale(idx));
    });
    frameWrap.addEventListener('click', () => {
      if (scaleModalPool.length) openStillModal(scaleModalPool, curIdx);
    });
    setScale(0);

    return section;
  }

  /* ---------- 3. MAP FOUR CHAPTERS STORYBOARD JOURNEY ---------- */
  function createMapChaptersBlock(block, galleryPool) {
    const section = document.createElement('section');
    section.className = 'ed-block map-block map-chapters';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const chapters = block.chapters || [];
    const navBar = document.createElement('div');
    navBar.className = 'map-chapters__nav';
    const rowEls = [];

    chapters.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'map-ch-pill';
      btn.innerHTML = `<span>${ch.num || '0' + (idx + 1)}</span><strong>${App.loc(ch.title)}</strong>`;
      btn.addEventListener('click', () => {
        const target = rowEls[idx];
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      navBar.appendChild(btn);
    });
    section.appendChild(navBar);

    const stack = document.createElement('div');
    stack.className = 'map-chapters__stack';

    chapters.forEach((ch, idx) => {
      const row = document.createElement('article');
      row.className = 'map-chapter-card';

      const info = document.createElement('div');
      info.className = 'map-chapter-card__info';
      info.innerHTML = `
        <div class="map-chapter-card__kicker">
          <span class="map-chapter-card__num">CHAPTER ${ch.num || '0' + (idx + 1)}</span>
          <span class="map-chapter-card__tag">${App.loc(ch.tag)}</span>
        </div>
        <h3 class="map-chapter-card__title">${App.loc(ch.title)}</h3>
        <p class="map-chapter-card__body">${App.loc(ch.body)}</p>
      `;

      const media = document.createElement('div');
      media.className = 'map-chapter-card__media';

      // Primary ultrawide still or seamless motion loop
      if (ch.loopUrl) {
        const loopFig = createImageFigure({
          url: ch.loopUrl,
          aspect: Number(ch.loopAspect) || 2.97,
          caption: ch.loopCaption
        }, 2.97, 'map-chapter-loop', galleryPool);
        media.appendChild(loopFig);
      }

      if (Array.isArray(ch.stills) && ch.stills.length) {
        const stillsGrid = document.createElement('div');
        stillsGrid.className = 'map-chapter-stills' + (ch.stills.length === 1 ? ' is-single' : '');
        ch.stills.forEach((st) => {
          stillsGrid.appendChild(createImageFigure(st, Number(st.aspect) || 2.357, '', galleryPool));
        });
        media.appendChild(stillsGrid);
      }

      row.append(info, media);
      stack.appendChild(row);
      rowEls.push(row);
    });

    section.appendChild(stack);
    return section;
  }

  /* ---------- 4. MAP MUSEUM WALL-LABEL EXHIBITION ARCHIVE (LOUVRE & PICASSO) ---------- */
  function createMapExhibitionBlock(block, galleryPool) {
    const section = document.createElement('section');
    section.className = 'ed-block map-block map-exhibition';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const collections = block.collections || [];
    collections.forEach((col) => {
      const colWrap = document.createElement('div');
      colWrap.className = 'map-collection';

      // Exhibition Monograph Header Plaque
      const colHead = document.createElement('div');
      colHead.className = 'map-collection__head';
      const titleBox = document.createElement('div');
      titleBox.className = 'map-collection__titles';
      titleBox.innerHTML = `
        <div class="map-collection__kickers">
          <span>${col.collectionTag || ''}</span>
          <em>${col.exhibitionNum || ''}</em>
        </div>
        <h3 class="map-collection__en">${col.titleEn || ''}</h3>
        <div class="map-collection__zh">${col.titleZh || ''}</div>
        <p class="map-collection__intro">${App.loc(col.intro)}</p>
      `;

      const statsBox = document.createElement('div');
      statsBox.className = 'map-collection__stats';
      (col.stats || []).forEach((st) => {
        const sEl = document.createElement('div');
        sEl.className = 'map-collection__stat';
        sEl.innerHTML = `<strong>${st.val}</strong><span>${App.loc(st.label)}</span>`;
        statsBox.appendChild(sEl);
      });

      colHead.append(titleBox, statsBox);
      colWrap.appendChild(colHead);

      // 2x2 Museum Wall-Label Grid
      const grid = document.createElement('div');
      grid.className = 'map-art-grid';

      (col.artworks || []).forEach((art) => {
        const card = document.createElement('article');
        card.className = 'map-art-card';

        const mat = document.createElement('div');
        mat.className = 'map-art-card__mat ed-frame--clickable' + (art.compact ? ' is-compact' : '');
        const artSrc = App.resolveMediaUrl(art.url);
        const img = document.createElement('img');
        img.src = artSrc;
        img.alt = art.titleZh || art.titleEn || '';
        img.loading = 'lazy';
        mat.appendChild(img);

        const compareItems = [{
          src: artSrc,
          caption: `${art.kicker || ''} · ${art.titleZh || ''} (${art.titleEn || ''}) — ${art.collection || ''}`
        }];
        if (art.mirrorUrl) {
          compareItems.push({
            src: App.resolveMediaUrl(art.mirrorUrl),
            caption: `${isZh ? '浦东美术馆镜厅裸眼 3D 演绎' : 'MAP Mirror Hall 3D Reinterpretation'} · ${art.titleZh || art.titleEn}`
          });
        }
        mat.addEventListener('click', () => openStillModal(compareItems, 0));

        const label = document.createElement('div');
        label.className = 'map-art-card__label';
        const descPrimary = isZh ? (art.descZh || '') : (art.descEn || '');
        const descSecondary = isZh ? (art.descEn || '') : (art.descZh || '');

        label.innerHTML = `
          <div class="map-art-card__kicker">${art.kicker || ''}</div>
          <h4 class="map-art-card__zh">${art.titleZh || ''}</h4>
          <div class="map-art-card__en">${art.titleEn || ''}</div>
          <div class="map-art-card__meta">${App.loc(art.meta)}</div>
          <p class="map-art-card__desc">${descPrimary}</p>
          ${descSecondary ? `<p class="map-art-card__desc-alt">${descSecondary}</p>` : ''}
          <div class="map-art-card__foot">
            <span class="map-art-card__credit">${art.collection || ''}</span>
            ${art.mirrorUrl ? `<button type="button" class="map-art-card__btn">${isZh ? '镜厅 3D 对照 ↗' : '3D Mirror Frame ↗'}</button>` : ''}
          </div>
        `;

        const cmpBtn = label.querySelector('.map-art-card__btn');
        if (cmpBtn) {
          cmpBtn.addEventListener('click', () => openStillModal(compareItems, 1));
        }

        card.append(mat, label);
        grid.appendChild(card);
      });

      colWrap.appendChild(grid);
      section.appendChild(colWrap);
    });

    return section;
  }

  /* ==========================================================================
     BESPOKE INTERACTIVE BLOCKS — PECHOIN 《生活像个盒子》 ONE-TAKE SYSTEM
     Palette: LACQUER BLACK (#0c0b09) · ANTIQUE GOLD (#d8b46c) · PLASTER (#f0ebe1)
     ========================================================================== */
  function createBoxProductionBlock(block, galleryPool) {
    const section = document.createElement('section');
    section.className = 'ed-block box-block box-production';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const stats = block.stats || [
      { value: '20', en: 'HOURS OF REHEARSAL', zh: '小时预演' },
      { value: '18', en: 'HOURS OF SHOOTING', zh: '小时拍摄' },
      { value: '05', en: 'MOVABLE HOUSES', zh: '个移动房屋' },
      { value: '08', en: 'MOVABLE SET PIECES', zh: '个移动景片' }
    ];

    // 1. Monumental 4-Column Production Telemetry Strip
    const statsGrid = document.createElement('div');
    statsGrid.className = 'box-stats';
    stats.forEach((st, idx) => {
      const cell = document.createElement('div');
      cell.className = 'box-stat';
      cell.innerHTML = `
        <span class="box-stat__idx">0${idx + 1}</span>
        <strong class="box-stat__val">${st.value || ''}</strong>
        <span class="box-stat__en">${st.en || ''}</span>
        <span class="box-stat__zh">${st.zh || ''}</span>
      `;
      statsGrid.appendChild(cell);
    });
    section.appendChild(statsGrid);

    // 2. Manifesto ("148 People. One Take. Zero Cuts.") + Director Essay Split
    const manifestoWrap = document.createElement('div');
    manifestoWrap.className = 'box-manifesto';
    const lines = block.manifestoLines || ['148 People.', 'One Take.', 'Zero Cuts.'];
    const essayZh = (block.essay && block.essay.zh) || '';
    const essayEn = (block.essay && block.essay.en) || '';
    manifestoWrap.innerHTML = `
      <div class="box-manifesto__left">
        <span class="box-manifesto__kicker">${isZh ? '真一镜到底 · 零隐藏剪辑' : 'UNBROKEN SINGLE TAKE · ZERO HIDDEN CUTS'}</span>
        <div class="box-manifesto__headline">
          ${lines.map((ln, i) => `<span class="box-manifesto__line${i === lines.length - 1 ? ' is-accent' : ''}">${ln}</span>`).join('')}
        </div>
        <div class="box-manifesto__ruler" aria-hidden="true">
          <span>TC 00:00:40:00</span>
          <i class="box-manifesto__wire"></i>
          <span>0 CUTS</span>
          <i class="box-manifesto__wire"></i>
          <span>TC 00:04:01:00</span>
        </div>
      </div>
      <div class="box-manifesto__right">
        <p class="box-manifesto__body">${isZh ? essayZh : essayEn}</p>
        ${(isZh ? essayEn : essayZh) ? `<p class="box-manifesto__alt${isZh ? '' : ' is-zh'}">${isZh ? essayEn : essayZh}</p>` : ''}
      </div>
    `;
    section.appendChild(manifestoWrap);

    // 3. Interactive Soundstage Choreography Schematic + Synced Live CinemaScope Monitor
    const stations = block.stations || [];
    if (stations.length) {
      const plate = document.createElement('div');
      plate.className = 'box-plate box-choreo';

      const topBar = document.createElement('div');
      topBar.className = 'box-plate__top';
      topBar.innerHTML = `
        <span class="box-plate__kicker">${block.fig || 'FIG. 01 — ONE-TAKE SOUNDSTAGE CHOREOGRAPHY / 调度概念图解'}</span>
        <div class="box-plate__ops">
          <span class="box-plate__badge"><i class="box-live-dot"></i>${isZh ? '5 座移动房屋 · 8 组移动景片' : '5 MOVABLE HOUSES · 8 SET PIECES'}</span>
          <button type="button" class="box-trace-btn" aria-pressed="false">${isZh ? '▶ 自动推演一镜到底' : '▶ TRACE ONE TAKE'}</button>
        </div>
      `;
      plate.appendChild(topBar);

      const split = document.createElement('div');
      split.className = 'box-choreo__split';

      // Left: Architectural Soundstage Box Floorplan SVG
      const svgWrap = document.createElement('div');
      svgWrap.className = 'box-choreo__blueprint';
      svgWrap.innerHTML = `
        <svg class="box-svg" viewBox="0 0 880 436" role="img" aria-label="Single-take soundstage choreography floorplan">
          <defs>
            <radialGradient id="boxCamGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#e7c67d" stop-opacity="0.88" />
              <stop offset="50%" stop-color="#d8b46c" stop-opacity="0.28" />
              <stop offset="100%" stop-color="#d8b46c" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="boxFovGrad" x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stop-color="#d8b46c" stop-opacity="0.26" />
              <stop offset="100%" stop-color="#d8b46c" stop-opacity="0" />
            </linearGradient>
          </defs>

          <!-- Outer Soundstage Rigging Perimeter -->
          <rect x="28" y="20" width="824" height="332" rx="4" fill="#0d0c09" stroke="rgba(216,180,108,0.22)" stroke-width="1" stroke-dasharray="6 6" />
          <text x="42" y="38" class="box-svg-mono-sm">SOUNDSTAGE GRID · OVERHEAD LIGHTING RIG &amp; GREEN SCREEN</text>
          <text x="838" y="38" text-anchor="end" class="box-svg-mono-sm">148 CREW · 0 CUTS</text>

          <!-- Subtle Overhead Studio Lamp Markers -->
          <g fill="rgba(216,180,108,0.34)">
            <rect x="120" y="22" width="16" height="4" rx="1" />
            <rect x="260" y="22" width="16" height="4" rx="1" />
            <rect x="432" y="22" width="16" height="4" rx="1" />
            <rect x="604" y="22" width="16" height="4" rx="1" />
            <rect x="744" y="22" width="16" height="4" rx="1" />
          </g>

          <!-- 5 MOVABLE HOUSES (matching real open-top diorama architecture) -->
          <!-- H04: Back-Left Playroom & Moon-Window Gallery -->
          <g class="box-house" data-house="3">
            <rect x="54" y="54" width="372" height="126" rx="2" class="box-house__bg" />
            <circle cx="292" cy="84" r="14" fill="none" stroke="rgba(216,108,88,0.55)" stroke-width="1.4" />
            <text x="70" y="76" class="box-house__kicker">HOUSE 04</text>
            <text x="70" y="96" class="box-house__title">${isZh ? '游乐室 · 圆窗长廊' : 'PLAYROOM & GALLERY'}</text>
          </g>

          <!-- H03: Back-Right Mahjong Parlor -->
          <g class="box-house" data-house="2">
            <rect x="454" y="54" width="372" height="126" rx="2" class="box-house__bg" />
            <rect x="610" y="96" width="36" height="36" rx="2" fill="none" stroke="rgba(216,180,108,0.28)" stroke-width="1" />
            <text x="810" y="76" text-anchor="end" class="box-house__kicker">HOUSE 03</text>
            <text x="810" y="96" text-anchor="end" class="box-house__title">${isZh ? '麻将房 · 格栅空间' : 'MAHJONG PARLOR'}</text>
          </g>

          <!-- H01: Front-Left Bedroom & Kitchen Wing -->
          <g class="box-house" data-house="0">
            <rect x="54" y="206" width="194" height="122" rx="2" class="box-house__bg" />
            <rect x="74" y="274" width="52" height="36" rx="2" fill="none" stroke="rgba(216,180,108,0.28)" stroke-width="1" />
            <text x="70" y="228" class="box-house__kicker">HOUSE 01</text>
            <text x="70" y="248" class="box-house__title">${isZh ? '卧室 · 起点魔盒' : 'BEDROOM · START'}</text>
          </g>

          <!-- H05: Center Courtyard & Moon-Gate Reunion -->
          <g class="box-house" data-house="4">
            <rect x="274" y="206" width="332" height="122" rx="2" class="box-house__bg" />
            <text x="440" y="228" text-anchor="middle" class="box-house__kicker">HOUSE 05</text>
            <text x="440" y="248" text-anchor="middle" class="box-house__title">${isZh ? '中庭团聚 · 月洞门' : 'COURTYARD & MOON-GATE'}</text>
          </g>

          <!-- H02: Front-Right Living Room -->
          <g class="box-house" data-house="1">
            <rect x="632" y="206" width="194" height="122" rx="2" class="box-house__bg" />
            <rect x="742" y="276" width="60" height="22" rx="2" fill="none" stroke="rgba(216,180,108,0.28)" stroke-width="1" />
            <text x="810" y="228" text-anchor="end" class="box-house__kicker">HOUSE 02</text>
            <text x="810" y="248" text-anchor="end" class="box-house__title">${isZh ? '客厅 · 争执与逆转' : 'LIVING ROOM'}</text>
          </g>

          <!-- Front Moon-Gate Wall Facade -->
          <g class="box-moongate">
            <line x1="274" y1="328" x2="394" y2="328" stroke="#d8b46c" stroke-width="3" />
            <line x1="486" y1="328" x2="606" y2="328" stroke="#d8b46c" stroke-width="3" />
            <path d="M 394 328 A 46 22 0 0 1 486 328" fill="none" stroke="#e8c882" stroke-width="2" stroke-dasharray="4 3" />
            <text x="440" y="347" text-anchor="middle" class="box-svg-mono-sm">MOON-GATE PORTAL · 月洞门景片</text>
          </g>

          <!-- 8 MOVABLE SET PIECES ON FLOOR TRACKS (W1..W8) -->
          <g class="box-tracks" stroke="rgba(216,180,108,0.22)" stroke-width="1" stroke-dasharray="3 4">
            <line x1="258" y1="204" x2="258" y2="334" />
            <line x1="620" y1="204" x2="620" y2="334" />
            <line x1="440" y1="54" x2="440" y2="196" />
            <line x1="54" y1="193" x2="246" y2="193" />
            <line x1="274" y1="193" x2="606" y2="193" />
            <line x1="632" y1="193" x2="826" y2="193" />
            <line x1="38" y1="210" x2="38" y2="324" />
            <line x1="842" y1="210" x2="842" y2="324" />
          </g>
          <g class="box-walls">
            <rect class="box-wall" data-wall="0" x="255" y="218" width="6" height="62" rx="2" />
            <rect class="box-wall" data-wall="1" x="617" y="218" width="6" height="62" rx="2" />
            <rect class="box-wall" data-wall="2" x="437" y="66" width="6" height="72" rx="2" />
            <rect class="box-wall" data-wall="3" x="108" y="190" width="84" height="6" rx="2" />
            <rect class="box-wall" data-wall="4" x="386" y="190" width="108" height="6" rx="2" />
            <rect class="box-wall" data-wall="5" x="676" y="190" width="84" height="6" rx="2" />
            <rect class="box-wall" data-wall="6" x="35" y="232" width="6" height="58" rx="2" />
            <rect class="box-wall" data-wall="7" x="839" y="232" width="6" height="58" rx="2" />
          </g>

          <!-- Crane Pullback Overhead FOV Frustum (lights up at Station 06!) -->
          <polygon class="box-crane-fov" points="440,396 54,54 826,54" fill="url(#boxFovGrad)" opacity="0" />

          <!-- UNBROKEN CONTINUOUS ONE-TAKE CAMERA TRAJECTORY -->
          <path class="box-path-ghost" d="M 152 284 C 280 284, 340 296, 440 292 C 550 288, 630 284, 718 282 C 742 240, 710 156, 636 134 C 520 124, 370 124, 240 134 C 240 210, 340 278, 440 282 L 440 396" fill="none" stroke="rgba(216,180,108,0.22)" stroke-width="2" stroke-dasharray="5 5" />
          <path class="box-path-live" d="M 152 284 C 280 284, 340 296, 440 292 C 550 288, 630 284, 718 282 C 742 240, 710 156, 636 134 C 520 124, 370 124, 240 134 C 240 210, 340 278, 440 282 L 440 396" fill="none" stroke="#e4c278" stroke-width="2.6" stroke-linecap="round" />

          <!-- Station Nodes (6 Interactive Anchors along the Unbroken Path) -->
          <g class="box-nodes">
            ${[
              { x: 152, y: 284, n: '01', tc: '00:54' },
              { x: 718, y: 282, n: '02', tc: '01:07' },
              { x: 636, y: 134, n: '03', tc: '01:30' },
              { x: 240, y: 134, n: '04', tc: '02:11' },
              { x: 440, y: 282, n: '05', tc: '03:38' },
              { x: 440, y: 396, n: '06', tc: '04:00' }
            ].map((pt, i) => `
              <g class="box-node${i === 0 ? ' is-active' : ''}" data-station="${i}" tabindex="0" role="button" aria-label="Station ${pt.n} ${pt.tc}">
                <circle cx="${pt.x}" cy="${pt.y}" r="15" class="box-node__halo" />
                <circle cx="${pt.x}" cy="${pt.y}" r="10" class="box-node__dot" />
                <text x="${pt.x}" y="${pt.y + 3.5}" text-anchor="middle" class="box-node__num">${pt.n}</text>
                <text x="${pt.x + (i >= 4 ? 22 : 0)}" y="${pt.y + (i >= 4 ? 4 : 26)}" text-anchor="${i >= 4 ? 'start' : 'middle'}" class="box-node__tc">${pt.tc}</text>
              </g>
            `).join('')}
          </g>

          <!-- Live Animated Camera Reticle -->
          <g class="box-cam-marker" transform="translate(152, 284)">
            <circle r="24" fill="url(#boxCamGlow)" />
            <circle r="6" fill="#fff6e0" stroke="#0c0b09" stroke-width="1.5" />
          </g>

          <!-- Bottom Legend inside SVG -->
          <g transform="translate(36, 424)">
            <circle cx="5" cy="-3" r="4" fill="#e4c278" />
            <text x="16" y="0" class="box-svg-legend">${isZh ? '连续摄影机路径 (0 剪辑)' : 'UNBROKEN CAMERA PATH (0 CUTS)'}</text>
            <rect x="236" y="-6" width="16" height="5" rx="1.5" fill="#d8b46c" />
            <text x="260" y="0" class="box-svg-legend">${isZh ? '可滑动移动景片 (×8)' : 'MOVABLE SET PIECES (×8)'}</text>
            <rect x="448" y="-8" width="12" height="10" rx="1" fill="none" stroke="rgba(216,180,108,0.65)" stroke-width="1.2" />
            <text x="468" y="0" class="box-svg-legend">${isZh ? '实景移动房屋 (×5)' : 'MOVABLE HOUSES (×5)'}</text>
          </g>
        </svg>
      `;

      // Right: Synced CinemaScope Live Monitor
      const monitor = document.createElement('div');
      monitor.className = 'box-choreo__monitor';
      monitor.innerHTML = `
        <div class="box-monitor__head">
          <span class="box-monitor__rec"><i></i>ONE-TAKE MONITOR</span>
          <span class="box-monitor__tc"></span>
        </div>
        <button type="button" class="box-monitor__frame" aria-label="${isZh ? '放大查看该时间码剧照' : 'Inspect CinemaScope still'}">
          <img class="box-monitor__img" src="" alt="" />
          <span class="box-monitor__zoom">${isZh ? '点击全屏 ↗' : 'INSPECT ↗'}</span>
        </button>
        <div class="box-monitor__info">
          <div class="box-monitor__kicker"></div>
          <h3 class="box-monitor__title"></h3>
          <p class="box-monitor__desc"></p>
        </div>
      `;

      split.append(svgWrap, monitor);
      plate.appendChild(split);

      // Bottom 6-station clickable timecode scrubber rail
      const rail = document.createElement('div');
      rail.className = 'box-choreo__rail';
      const railBtns = stations.map((st, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'box-rail-btn' + (idx === 0 ? ' is-active' : '');
        btn.innerHTML = `
          <span class="box-rail-btn__tc">${st.tcShort || st.tc || ''}</span>
          <strong class="box-rail-btn__lbl">${App.loc(st.shortLabel) || App.loc(st.title)}</strong>
        `;
        rail.appendChild(btn);
        return btn;
      });
      plate.appendChild(rail);
      section.appendChild(plate);

      // Interactive Wiring
      const traceBtn = topBar.querySelector('.box-trace-btn');
      const livePath = svgWrap.querySelector('.box-path-live');
      const camMarker = svgWrap.querySelector('.box-cam-marker');
      const craneFov = svgWrap.querySelector('.box-crane-fov');
      const houseEls = Array.from(svgWrap.querySelectorAll('.box-house'));
      const nodeEls = Array.from(svgWrap.querySelectorAll('.box-node'));
      const wallEls = Array.from(svgWrap.querySelectorAll('.box-wall'));

      const monTc = monitor.querySelector('.box-monitor__tc');
      const monFrame = monitor.querySelector('.box-monitor__frame');
      const monImg = monitor.querySelector('.box-monitor__img');
      const monKicker = monitor.querySelector('.box-monitor__kicker');
      const monTitle = monitor.querySelector('.box-monitor__title');
      const monDesc = monitor.querySelector('.box-monitor__desc');

      // Register all 6 station stills into lightbox gallery
      const stationGallery = stations.map((st) => ({
        src: App.resolveMediaUrl(st.url),
        caption: `${st.tc || ''} · ${App.loc(st.title)} — ${App.loc(st.desc)}`
      }));

      // Path progress milestones corresponding to the 6 station anchors
      const milestones = [0.0, 0.315, 0.485, 0.725, 0.918, 1.0];
      // Movable set-piece shift offsets [dx, dy] per station (demonstrating live rolling walls)
      const wallStates = [
        [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
        [[0, 34], [0, -24], [0, 0], [22, 0], [0, 0], [0, 0], [0, 18], [0, -18]],
        [[0, 10], [0, 34], [0, -26], [0, 0], [0, 0], [32, 0], [0, 0], [0, 26]],
        [[0, 0], [0, 0], [0, 34], [-28, 0], [-36, 0], [0, 0], [0, -22], [0, 0]],
        [[0, -18], [0, -18], [0, 0], [0, 0], [36, 0], [-24, 0], [0, 22], [0, -22]],
        [[0, 30], [0, 30], [0, 30], [-34, 0], [42, 0], [34, 0], [0, -24], [0, 24]]
      ];

      let activeIdx = 0;
      let pathLen = 1400;
      let curProgress = 0;
      let targetProgress = 0;
      let autoTrace = false;
      let autoTimer = 0;

      function initPathMetrics() {
        try {
          pathLen = livePath.getTotalLength() || 1400;
          livePath.style.strokeDasharray = `${pathLen}`;
          livePath.style.strokeDashoffset = `${pathLen * (1 - curProgress)}`;
        } catch (_) {}
      }

      function applyProgressVisual(p) {
        const clamped = Math.max(0, Math.min(1, p));
        livePath.style.strokeDashoffset = `${(pathLen * (1 - clamped)).toFixed(1)}`;
        try {
          const pt = livePath.getPointAtLength(pathLen * clamped);
          camMarker.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
        } catch (_) {}
        const fovOp = clamped > 0.92 ? Math.min(1, (clamped - 0.92) / 0.08) : 0;
        craneFov.setAttribute('opacity', fovOp.toFixed(3));
      }

      function setStation(idx, fromUser) {
        if (fromUser) {
          autoTrace = false;
          traceBtn.setAttribute('aria-pressed', 'false');
          traceBtn.textContent = isZh ? '▶ 自动推演一镜到底' : '▶ TRACE ONE TAKE';
        }
        activeIdx = Math.max(0, Math.min(stations.length - 1, idx));
        targetProgress = milestones[activeIdx] != null ? milestones[activeIdx] : activeIdx / Math.max(1, stations.length - 1);

        const st = stations[activeIdx];
        monTc.textContent = `TC ${st.tc || ''}`;
        monImg.src = App.resolveMediaUrl(st.url);
        monImg.alt = App.loc(st.title) || '';
        monKicker.textContent = App.loc(st.kicker) || '';
        monTitle.textContent = App.loc(st.title) || '';
        monDesc.textContent = App.loc(st.desc) || '';

        railBtns.forEach((b, i) => b.classList.toggle('is-active', i === activeIdx));
        nodeEls.forEach((n, i) => n.classList.toggle('is-active', i === activeIdx));
        houseEls.forEach((h) => {
          const hid = Number(h.dataset.house);
          const lit = activeIdx === 5 ? true : hid === activeIdx;
          h.classList.toggle('is-active', lit);
        });

        const ws = wallStates[activeIdx] || wallStates[0];
        wallEls.forEach((w, i) => {
          const [dx, dy] = ws[i] || [0, 0];
          w.style.transform = `translate(${dx}px, ${dy}px)`;
          w.classList.toggle('is-shifted', dx !== 0 || dy !== 0);
        });
      }

      railBtns.forEach((btn, i) => btn.addEventListener('click', () => setStation(i, true)));
      nodeEls.forEach((node, i) => {
        node.addEventListener('click', () => setStation(i, true));
        node.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setStation(i, true);
          }
        });
      });
      monFrame.addEventListener('click', () => openStillModal(stationGallery, activeIdx));

      traceBtn.addEventListener('click', () => {
        autoTrace = !autoTrace;
        autoTimer = 0;
        traceBtn.setAttribute('aria-pressed', String(autoTrace));
        traceBtn.textContent = autoTrace
          ? (isZh ? '❚❚ 暂停推演' : '❚❚ PAUSE TRACE')
          : (isZh ? '▶ 自动推演一镜到底' : '▶ TRACE ONE TAKE');
        if (autoTrace && activeIdx === stations.length - 1) {
          setStation(0, false);
        }
      });

      compareAnimators.push((dt) => {
        const step = Math.min(0.12, (dt || 0.016) * 5.2);
        if (Math.abs(targetProgress - curProgress) > 0.0008) {
          curProgress += (targetProgress - curProgress) * step;
          applyProgressVisual(curProgress);
        }
        if (autoTrace) {
          autoTimer += dt || 0.016;
          if (autoTimer >= 2.2) {
            autoTimer = 0;
            if (activeIdx < stations.length - 1) {
              setStation(activeIdx + 1, false);
            } else {
              autoTrace = false;
              traceBtn.setAttribute('aria-pressed', 'false');
              traceBtn.textContent = isZh ? '↺ 重播一镜到底' : '↺ REPLAY TAKE';
            }
          }
        }
      });

      requestAnimationFrame(() => {
        initPathMetrics();
        setStation(0, false);
        curProgress = milestones[0];
        applyProgressVisual(curProgress);
      });
    }

    return section;
  }

  function createBoxCollaborationsBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block box-block box-collab';
    const isZh = App.state.lang === 'zh';

    const items = block.items || [];
    const headerRow = document.createElement('div');
    headerRow.className = 'box-collab__header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'box-collab__titles';
    titleWrap.innerHTML = `
      <div class="ed-index">${block.index || '04 / CREATIVE COLLABORATIONS · 2017'}</div>
      <h2 class="box-collab__headline">${App.loc(block.heading) || 'Art. Fashion. Design.'}</h2>
      ${App.loc(block.subhead) ? `<p class="box-collab__sub">${App.loc(block.subhead)}</p>` : ''}
    `;

    const filters = [
      { id: 'all', zh: '全部 (06)', en: 'ALL (06)' },
      { id: 'fashion', zh: '时装与道具', en: 'FASHION & OBJECTS' },
      { id: 'art', zh: '绘画艺术', en: 'FINE ART' },
      { id: 'design', zh: '家具与木作', en: 'WOODWORK & FURNITURE' }
    ];

    const filterBar = document.createElement('div');
    filterBar.className = 'box-collab__filters';
    const filterBtns = filters.map((f, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'box-filter-pill' + (idx === 0 ? ' is-active' : '');
      btn.dataset.filter = f.id;
      btn.textContent = isZh ? f.zh : f.en;
      filterBar.appendChild(btn);
      return btn;
    });

    headerRow.append(titleWrap, filterBar);
    section.appendChild(headerRow);

    const grid = document.createElement('div');
    grid.className = 'box-collab__grid';

    const cards = items.map((item) => {
      const card = document.createElement('article');
      card.className = 'box-collab-card';
      card.dataset.group = item.group || 'design';
      card.innerHTML = `
        <span class="box-collab-card__corner box-collab-card__corner--tl" aria-hidden="true"></span>
        <span class="box-collab-card__corner box-collab-card__corner--br" aria-hidden="true"></span>
        <div class="box-collab-card__top">
          <span class="box-collab-card__kicker">${item.kicker || ''}</span>
          <span class="box-collab-card__num">${item.num || ''}</span>
        </div>
        <div class="box-collab-card__main">
          <h3 class="box-collab-card__brand">${item.brand || ''}</h3>
          <div class="box-collab-card__creator">${App.loc(item.creator) || ''}</div>
        </div>
        <div class="box-collab-card__foot">
          <span class="box-collab-card__role">${App.loc(item.role) || ''}</span>
        </div>
      `;
      grid.appendChild(card);
      return card;
    });

    section.appendChild(grid);

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = btn.dataset.filter;
        filterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        cards.forEach((c) => {
          const match = g === 'all' || c.dataset.group === g;
          c.classList.toggle('is-dimmed', !match);
          c.classList.toggle('is-highlighted', g !== 'all' && match);
        });
      });
    });

    return section;
  }

  /* ==========================================================================
     BESPOKE INTERACTIVE BLOCKS — BEINGMATE KERUIXIN 《科学喂养》
     Palette: STUDIO CREAM (#f4efe6) · TAILORED IRIS (#6d52d4) · TAUPE (#8c7f6b)
     ========================================================================== */
  function createKxFashionBlock(block, galleryPool) {
    const section = document.createElement('section');
    section.className = 'ed-block kx-block kx-fashion';
    const isZh = App.state.lang === 'zh';

    const layout = document.createElement('div');
    layout.className = 'kx-lookbook';

    const left = document.createElement('div');
    left.className = 'kx-lookbook__sticky';

    const swatches = block.swatches || [
      { hex: '#f4efe6', name: isZh ? '棚拍奶油白' : 'STUDIO CREAM' },
      { hex: '#6d52d4', name: isZh ? '定制鸢尾紫' : 'TAILORED IRIS' },
      { hex: '#8c7f6b', name: isZh ? '科学暖灰褐' : 'SCIENCE TAUPE' }
    ];

    const bodyZh = (block.essay && block.essay.zh) || '';
    const bodyEn = (block.essay && block.essay.en) || '';

    left.innerHTML = `
      <div class="ed-index">${block.index || '02 / FASHION × PARENTING'}</div>
      <h2 class="kx-lookbook__heading">${App.loc(block.heading) || ''}</h2>
      ${App.loc(block.pullquote) ? `<blockquote class="kx-lookbook__quote">${App.loc(block.pullquote)}</blockquote>` : ''}
      <p class="kx-lookbook__body">${isZh ? bodyZh : bodyEn}</p>
      ${(isZh ? bodyEn : bodyZh) ? `<p class="kx-lookbook__alt${isZh ? '' : ' is-zh'}">${isZh ? bodyEn : bodyZh}</p>` : ''}
      <div class="kx-swatches">
        <span class="kx-swatches__label">${isZh ? '时装色彩体系 · VISUAL KEY' : 'EDITORIAL PALETTE · VISUAL KEY'}</span>
        <div class="kx-swatches__row">
          ${swatches.map((sw) => `
            <div class="kx-swatch">
              <i class="kx-swatch__dot" style="background:${sw.hex}"></i>
              <span class="kx-swatch__name">${sw.name}</span>
              <span class="kx-swatch__hex">${sw.hex.toUpperCase()}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    const right = document.createElement('div');
    right.className = 'kx-lookbook__plates';

    const items = block.items || [];
    items.forEach((it) => {
      const fig = createImageFigure(it, Number(it.aspect) || 1.778, it.span === 2 ? 'kx-plate--wide' : 'kx-plate--half', galleryPool);
      right.appendChild(fig);
    });

    layout.append(left, right);
    section.appendChild(layout);
    return section;
  }

  function createKxTypeStageBlock(block, galleryPool) {
    const section = document.createElement('section');
    section.className = 'ed-block kx-block kx-type';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const essayZh = (block.essay && block.essay.zh) || '';
    const essayEn = (block.essay && block.essay.en) || '';
    if (essayZh || essayEn) {
      const essayWrap = document.createElement('div');
      essayWrap.className = 'kx-type__essay';
      essayWrap.innerHTML = `
        <p class="kx-type__essay-main">${isZh ? essayZh : essayEn}</p>
        ${(isZh ? essayEn : essayZh) ? `<p class="kx-type__essay-alt${isZh ? '' : ' is-zh'}">${isZh ? essayEn : essayZh}</p>` : ''}
      `;
      section.appendChild(essayWrap);
    }

    const modes = block.modes || [];
    if (!modes.length) return section;

    const plate = document.createElement('div');
    plate.className = 'kx-stage-plate';

    const topBar = document.createElement('div');
    topBar.className = 'kx-stage-plate__top';
    topBar.innerHTML = `
      <span class="kx-stage-plate__kicker">${block.fig || 'FIG. 01 — FOUR SPATIAL MORPHOLOGIES OF TYPE / 文字的四种空间形态'}</span>
      <div class="kx-stage-plate__ops">
        <span class="kx-stage-badge"><i class="kx-stage-dot"></i>${isZh ? '3D 视差交互 · 移动光标探索纵深' : '3D PARALLAX · MOVE CURSOR'}</span>
        <button type="button" class="kx-motion-btn" aria-pressed="false">${isZh ? '❚❚ 暂停动效' : '❚❚ PAUSE MOTION'}</button>
      </div>
    `;
    plate.appendChild(topBar);

    const split = document.createElement('div');
    split.className = 'kx-stage-split';

    // Left: Interactive 3D Kinetic Typography Architectural Viewport
    const viewport = document.createElement('div');
    viewport.className = 'kx-viewport';
    viewport.dataset.mode = modes[0].id || 'wall';

    const scene = document.createElement('div');
    scene.className = 'kx-scene';

    // Layer 0: WALL (Angled Architectural Typographic Backdrop)
    const wallRows = [
      '可睿欣 · 适度水解 · 12±2.5% · 专利OPO · 随机对照研究 · 双核心HMOs · ',
      '48h用户反馈 · 乳铁蛋白 · 双益生菌 · Bb-12+HN019 · 营养吸收 · 科学配方 · ',
      '专利防潮锁鲜 · 鲜活工艺 · A2β-酪蛋白 · 舒适低敏 · 小分子 · 严检溯源 · ',
      '1700mg/100g · 6.7g/100g · 100mg/100g · 480亿双活菌 · 精准喂养新时代 · '
    ];
    const layerWall = document.createElement('div');
    layerWall.className = 'kx-morph kx-morph--wall is-active';
    layerWall.innerHTML = `
      <div class="kx-wall-plane kx-wall-plane--left">
        ${wallRows.concat(wallRows).map((txt, i) => `<div class="kx-wall-line${i % 2 ? ' is-iris' : ''}"><span>${txt}${txt}</span></div>`).join('')}
      </div>
      <div class="kx-wall-plane kx-wall-plane--right">
        ${wallRows.slice().reverse().concat(wallRows).map((txt, i) => `<div class="kx-wall-line${i % 2 === 0 ? ' is-iris' : ''}"><span>${txt}${txt}</span></div>`).join('')}
      </div>
      <div class="kx-stage-tag">01 / WALL ARCHITECTURE · 信息墙面</div>
    `;

    // Layer 1: BURST (Radial Starburst Parenting Anxieties Parting Around Duo)
    const burstWords = [
      '吐奶胀气', '便便不规律', '食欲波动', '夜间哭闹',
      '吸收困扰', '敏感不适', '成长曲线', '科学喂养',
      '配方焦虑', '奶源溯源', '工艺严检', '双益生菌'
    ];
    const layerBurst = document.createElement('div');
    layerBurst.className = 'kx-morph kx-morph--burst';
    layerBurst.innerHTML = `
      <svg class="kx-burst-svg" viewBox="0 0 640 380" role="img" aria-label="Radial starburst kinetic typography">
        <g transform="translate(320, 190)">
          ${burstWords.map((w, i) => {
            const ang = (i * 30) - 90;
            const isIris = i % 3 === 0;
            return `
              <g transform="rotate(${ang})">
                <text x="64" y="4" class="kx-burst-txt${isIris ? ' is-iris' : ''}">${w} · ${w} · ${w}</text>
              </g>
            `;
          }).join('')}
          <circle r="54" class="kx-burst-core" />
          <text y="-5" text-anchor="middle" class="kx-burst-core-lbl">BREAK</text>
          <text y="13" text-anchor="middle" class="kx-burst-core-sub">THE NOISE</text>
        </g>
      </svg>
      <div class="kx-stage-tag">02 / RADIAL BURST · 放射破局</div>
    `;

    // Layer 2: CORRIDOR (True 3D Vanishing-Point Typography Runway)
    const layerCorridor = document.createElement('div');
    layerCorridor.className = 'kx-morph kx-morph--corridor';
    layerCorridor.innerHTML = `
      <div class="kx-corr-space">
        <div class="kx-corr-wall kx-corr-wall--left">
          <div class="kx-corr-track">
            <span class="is-taupe">Bb-12 + HN019</span>
            <span class="is-iris">1700mg/100g</span>
            <span class="is-taupe">100mg/100g</span>
            <span class="is-iris">双核心 HMOs</span>
            <span class="is-taupe">Bb-12 + HN019</span>
            <span class="is-iris">1700mg/100g</span>
          </div>
        </div>
        <div class="kx-corr-wall kx-corr-wall--right">
          <div class="kx-corr-track">
            <span class="is-iris">6.7g 专利 OPO</span>
            <span class="is-taupe">12±2.5% 适度水解</span>
            <span class="is-iris">1 : 1.5 黄金配比</span>
            <span class="is-taupe">精准科学喂养</span>
            <span class="is-iris">6.7g 专利 OPO</span>
            <span class="is-taupe">12±2.5% 适度水解</span>
          </div>
        </div>
        <div class="kx-corr-floor">
          <span>排便状态 · 胀气情况 · 吐奶情况 · 睡眠状态 · 体重增长</span>
        </div>
        <div class="kx-corr-horizon"></div>
      </div>
      <div class="kx-stage-tag">03 / DEPTH CORRIDOR · 纵深通道</div>
    `;

    // Layer 3: VORTEX (Concentric Counter-Rotating Typographic Rings)
    const layerVortex = document.createElement('div');
    layerVortex.className = 'kx-morph kx-morph--vortex';
    layerVortex.innerHTML = `
      <svg class="kx-vortex-svg" viewBox="0 0 640 380" role="img" aria-label="Concentric orbiting kinetic typography">
        <defs>
          <path id="kxRing1" d="M 320,190 m -158,0 a 158,158 0 1,1 316,0 a 158,158 0 1,1 -316,0" />
          <path id="kxRing2" d="M 320,190 m -112,0 a 112,112 0 1,1 224,0 a 112,112 0 1,1 -224,0" />
          <path id="kxRing3" d="M 320,190 m -68,0 a 68,68 0 1,1 136,0 a 68,68 0 1,1 -136,0" />
        </defs>
        <g class="kx-ring-spin kx-ring-spin--1">
          <text class="kx-vortex-txt kx-vortex-txt--outer" dominant-baseline="central">
            <textPath href="#kxRing1" textLength="978" lengthAdjust="spacing">48小时黄金便便 · 48小时黄金便便 · 48小时黄金便便 · 48小时黄金便便 · 48小时黄金便便 · </textPath>
          </text>
        </g>
        <g class="kx-ring-spin kx-ring-spin--2">
          <text class="kx-vortex-txt kx-vortex-txt--mid" dominant-baseline="central">
            <textPath href="#kxRing2" textLength="692" lengthAdjust="spacing">鲜活工艺 · 科学配方 · 鲜活工艺 · 科学配方 · 鲜活工艺 · 科学配方 · 鲜活工艺 · </textPath>
          </text>
        </g>
        <g class="kx-ring-spin kx-ring-spin--3">
          <text class="kx-vortex-txt kx-vortex-txt--inner" dominant-baseline="central">
            <textPath href="#kxRing3" textLength="418" lengthAdjust="spacing">舒适低敏 · 小分子 · 舒适低敏 · 小分子 · 舒适低敏 · </textPath>
          </text>
        </g>
        <circle cx="320" cy="190" r="34" class="kx-vortex-core" />
        <text x="320" y="194" text-anchor="middle" class="kx-vortex-core-txt">48h</text>
      </svg>
      <div class="kx-stage-tag">04 / KINETIC VORTEX · 环绕旋涡</div>
    `;

    scene.append(layerWall, layerBurst, layerCorridor, layerVortex);
    viewport.appendChild(scene);

    // Right: Synced Real 4K Film Frame Monitor
    const monitor = document.createElement('div');
    monitor.className = 'kx-type-ref';
    monitor.innerHTML = `
      <div class="kx-type-ref__head">
        <span class="kx-type-ref__tag">FILM FRAME MATCH</span>
        <span class="kx-type-ref__tc"></span>
      </div>
      <button type="button" class="kx-type-ref__frame" aria-label="${isZh ? '放大查看对应成片静帧' : 'Inspect corresponding film frame'}">
        <img class="kx-type-ref__img" src="" alt="" />
        <span class="kx-type-ref__zoom">${isZh ? '成片 4K 对照 ↗' : 'INSPECT 4K ↗'}</span>
      </button>
      <div class="kx-type-ref__info">
        <div class="kx-type-ref__kicker"></div>
        <h3 class="kx-type-ref__title"></h3>
        <p class="kx-type-ref__desc"></p>
      </div>
    `;

    split.append(viewport, monitor);
    plate.appendChild(split);

    // Bottom 4-Mode Selector Tabs
    const tabsRow = document.createElement('div');
    tabsRow.className = 'kx-mode-tabs';
    const tabBtns = modes.map((m, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kx-mode-tab' + (idx === 0 ? ' is-active' : '');
      btn.innerHTML = `
        <span class="kx-mode-tab__num">${m.num || ('0' + (idx + 1))}</span>
        <strong class="kx-mode-tab__title">${App.loc(m.tabLabel) || App.loc(m.title)}</strong>
        <span class="kx-mode-tab__sub">${m.enShort || ''}</span>
      `;
      tabsRow.appendChild(btn);
      return btn;
    });
    plate.appendChild(tabsRow);
    section.appendChild(plate);

    // Interactive Wiring
    const morphLayers = [layerWall, layerBurst, layerCorridor, layerVortex];
    const motionBtn = topBar.querySelector('.kx-motion-btn');
    const refTc = monitor.querySelector('.kx-type-ref__tc');
    const refFrame = monitor.querySelector('.kx-type-ref__frame');
    const refImg = monitor.querySelector('.kx-type-ref__img');
    const refKicker = monitor.querySelector('.kx-type-ref__kicker');
    const refTitle = monitor.querySelector('.kx-type-ref__title');
    const refDesc = monitor.querySelector('.kx-type-ref__desc');

    const modeGallery = modes.map((m) => ({
      src: App.resolveMediaUrl(m.url),
      caption: `${m.tc || ''} · ${App.loc(m.title)} — ${App.loc(m.desc)}`
    }));

    let activeIdx = 0;
    let paused = false;
    let targetRx = 0, targetRy = 0, curRx = 0, curRy = 0;

    function setMode(idx) {
      activeIdx = Math.max(0, Math.min(modes.length - 1, idx));
      const m = modes[activeIdx];
      viewport.dataset.mode = m.id || 'wall';
      morphLayers.forEach((el, i) => el.classList.toggle('is-active', i === activeIdx));
      tabBtns.forEach((b, i) => b.classList.toggle('is-active', i === activeIdx));

      refTc.textContent = m.tc || '';
      refImg.src = App.resolveMediaUrl(m.url);
      refImg.alt = App.loc(m.title) || '';
      refKicker.textContent = App.loc(m.kicker) || '';
      refTitle.textContent = App.loc(m.title) || '';
      refDesc.textContent = App.loc(m.desc) || '';
    }

    tabBtns.forEach((btn, idx) => btn.addEventListener('click', () => setMode(idx)));
    refFrame.addEventListener('click', () => openStillModal(modeGallery, activeIdx));

    motionBtn.addEventListener('click', () => {
      paused = !paused;
      plate.classList.toggle('is-paused', paused);
      motionBtn.setAttribute('aria-pressed', String(paused));
      motionBtn.textContent = paused
        ? (isZh ? '▶ 恢复动效' : '▶ RESUME')
        : (isZh ? '❚❚ 暂停动效' : '❚❚ PAUSE MOTION');
    });

    const onPointerMove = (e) => {
      const rect = viewport.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetRy = nx * 8;
      targetRx = -ny * 6;
    };
    const onPointerLeave = () => {
      targetRx = 0;
      targetRy = 0;
    };
    viewport.addEventListener('pointermove', onPointerMove, { passive: true });
    viewport.addEventListener('pointerleave', onPointerLeave, { passive: true });
    activeCleanups.push(() => {
      viewport.removeEventListener('pointermove', onPointerMove);
      viewport.removeEventListener('pointerleave', onPointerLeave);
    });

    compareAnimators.push((dt) => {
      const k = Math.min(0.14, (dt || 0.016) * 7);
      curRx += (targetRx - curRx) * k;
      curRy += (targetRy - curRy) * k;
      scene.style.transform = `rotateX(${curRx.toFixed(2)}deg) rotateY(${curRy.toFixed(2)}deg)`;
    });

    setMode(0);
    return section;
  }

  /* ==========================================================================
     BESPOKE INTERACTIVE BLOCKS — M O T H (SPICE / 香料乐队 · 2014)
     Palette: DARKROOM (#07080a) · XENON (#eaeef2) · VERMILION (#e85224) · CYAN (#5fd4ff)
     ========================================================================== */
  function createMothOriginBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block moth-block moth-origin';
    const isZh = App.state.lang === 'zh';

    const head = createEchoHeader(block);
    if (head) section.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'moth-origin__grid';

    // Left: Interactive Phototaxis Light & Force-Vector Study Canvas
    const plate = document.createElement('div');
    plate.className = 'moth-canvas-plate';
    plate.innerHTML = `
      <div class="moth-canvas-plate__top">
        <span class="moth-canvas-plate__fig">${block.fig || 'FIG. 01 — PHOTOTAXIS · 趋光受力图谱'}</span>
        <button type="button" class="moth-motion-btn" aria-pressed="false">${isZh ? '❚❚ 暂停光场' : '❚❚ PAUSE'}</button>
      </div>
      <div class="moth-canvas-wrap">
        <canvas class="moth-canvas" aria-label="Interactive phototaxis light beam simulation"></canvas>
      </div>
      <div class="moth-canvas-plate__foot">
        <span>EP: 《受力分析 Pt.1》 · VERSION III</span>
        <span>${isZh ? '移动光标牵引光源 · SEEKING LIGHT' : 'MOVE CURSOR TO GUIDE LIGHT BEAM'}</span>
      </div>
    `;

    // Right: Director Origin Essay & Instruction-Manual Specs
    const essayZh = (block.essay && block.essay.zh) || '';
    const essayEn = (block.essay && block.essay.en) || '';
    const specs = block.specs || [
      { k: 'ARTIST / 乐队', v: isZh ? '香料 SPICE · 杭州' : 'SPICE · Hangzhou' },
      { k: 'EP / 专辑', v: isZh ? '《受力分析 Pt.1》' : 'Force Analysis Pt.1' },
      { k: 'GENRE / 风格', v: isZh ? '说明书摇滚 · 电子 / 后摇' : 'Instruction-Manual Rock' },
      { k: 'MILESTONE / 节点', v: isZh ? '个人首支 MV · 寻光计划首片' : 'First MV · Seeking Light #01' }
    ];

    const copyCol = document.createElement('div');
    copyCol.className = 'moth-origin__copy';
    copyCol.innerHTML = `
      <div class="moth-origin__badge">NO. 01 · MY FIRST MUSIC VIDEO</div>
      <p class="moth-origin__body">${isZh ? essayZh : essayEn}</p>
      ${(isZh ? essayEn : essayZh) ? `<p class="moth-origin__alt${isZh ? '' : ' is-zh'}">${isZh ? essayEn : essayZh}</p>` : ''}
      <div class="moth-spec-grid">
        ${specs.map((sp) => `
          <div class="moth-spec-cell">
            <span class="moth-spec-cell__k">${sp.k}</span>
            <strong class="moth-spec-cell__v">${App.loc(sp.v)}</strong>
          </div>
        `).join('')}
      </div>
    `;

    grid.append(plate, copyCol);
    section.appendChild(grid);

    // Phototaxis Interactive Canvas Engine
    const canvasWrap = plate.querySelector('.moth-canvas-wrap');
    const canvas = plate.querySelector('.moth-canvas');
    const motionBtn = plate.querySelector('.moth-motion-btn');

    let cw = 520, ch = 390;
    let paused = false;
    let targetLx = 0.5, targetLy = 0.36;
    let lx = 0.5, ly = 0.36;
    let clock = 0;

    // 34 deterministic phototactic particles orbiting & drawn toward the xenon mirrorball
    const moths = [];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      const r = 0.14 + ((i * 37) % 100) / 100 * 0.34;
      moths.push({
        x: 0.5 + Math.cos(a) * r,
        y: 0.42 + Math.sin(a) * r * 0.8,
        vx: (Math.sin(i * 7.3) * 0.04),
        vy: (Math.cos(i * 5.1) * 0.04),
        orbitDir: i % 2 === 0 ? 1 : -1,
        prefR: 0.08 + ((i * 23) % 100) / 100 * 0.24,
        size: 1.5 + (i % 3) * 0.75,
        vermilion: i % 7 === 0,
        wingPhase: i * 1.3
      });
    }

    function resizeCanvas() {
      const rect = canvasWrap.getBoundingClientRect();
      if (rect.width <= 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cw = Math.round(rect.width);
      ch = Math.round(rect.height || rect.width * 0.75);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFrame(dt) {
      const ctx = canvas.getContext('2d');
      if (!ctx || cw <= 0 || ch <= 0) return;
      const step = Math.min(0.05, dt || 0.016);
      if (!paused) clock += step;

      lx += (targetLx - lx) * Math.min(0.15, step * 5);
      ly += (targetLy - ly) * Math.min(0.15, step * 5);
      const px = lx * cw;
      const py = ly * ch;

      // Deep darkroom canvas
      ctx.fillStyle = '#07080b';
      ctx.fillRect(0, 0, cw, ch);

      // Subtle force-analysis coordinate grid (《受力分析 Pt.1》)
      ctx.save();
      ctx.strokeStyle = 'rgba(234, 238, 242, 0.06)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(0, py); ctx.lineTo(cw, py);
      ctx.moveTo(px, 0); ctx.lineTo(px, ch);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let r = 64; r <= 240; r += 64) {
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Sweeping volumetric cyan & vermilion mirrorball rays
      ctx.save();
      for (let i = 0; i < 12; i++) {
        const ang = clock * 0.22 + (i / 12) * Math.PI * 2;
        const spread = 0.055 + (i % 3) * 0.018;
        const len = Math.max(cw, ch) * 0.85;
        const grad = ctx.createLinearGradient(px, py, px + Math.cos(ang) * len, py + Math.sin(ang) * len);
        if (i % 4 === 0) {
          grad.addColorStop(0, 'rgba(232, 82, 36, 0.20)');
          grad.addColorStop(0.5, 'rgba(232, 82, 36, 0.05)');
          grad.addColorStop(1, 'rgba(232, 82, 36, 0)');
        } else {
          grad.addColorStop(0, 'rgba(95, 212, 255, 0.20)');
          grad.addColorStop(0.55, 'rgba(95, 212, 255, 0.045)');
          grad.addColorStop(1, 'rgba(95, 212, 255, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(ang - spread) * len, py + Math.sin(ang - spread) * len);
        ctx.lineTo(px + Math.cos(ang + spread) * len, py + Math.sin(ang + spread) * len);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Core Xenon Glow
      const coreGlow = ctx.createRadialGradient(px, py, 2, px, py, Math.min(cw, ch) * 0.36);
      coreGlow.addColorStop(0, 'rgba(240, 248, 255, 0.92)');
      coreGlow.addColorStop(0.14, 'rgba(95, 212, 255, 0.36)');
      coreGlow.addColorStop(0.45, 'rgba(95, 212, 255, 0.08)');
      coreGlow.addColorStop(1, 'rgba(7, 8, 11, 0)');
      ctx.fillStyle = coreGlow;
      ctx.fillRect(0, 0, cw, ch);

      // Update & render phototactic moth particles + subtle force vectors
      moths.forEach((m, idx) => {
        if (!paused) {
          const dx = lx - m.x;
          const dy = ly - m.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const radialForce = (dist - m.prefR) * 1.45;
          const tangX = (-dy / dist) * m.orbitDir * 0.28;
          const tangY = (dx / dist) * m.orbitDir * 0.28;
          m.vx = m.vx * 0.96 + ((dx / dist) * radialForce + tangX) * step;
          m.vy = m.vy * 0.96 + ((dy / dist) * radialForce + tangY) * step;
          m.x += m.vx * step * 1.4;
          m.y += m.vy * step * 1.4;
        }
        const mx = m.x * cw;
        const my = m.y * ch;
        const wing = 2.6 + Math.abs(Math.sin(clock * 11 + m.wingPhase)) * 3.8;
        const headAng = Math.atan2(m.vy, m.vx);

        // Subtle force vector hairline on select particles
        if (idx % 6 === 0) {
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(px, py);
          ctx.strokeStyle = m.vermilion ? 'rgba(232, 82, 36, 0.16)' : 'rgba(95, 212, 255, 0.12)';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }

        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(headAng);
        ctx.strokeStyle = m.vermilion ? 'rgba(232, 82, 36, 0.92)' : 'rgba(220, 240, 255, 0.85)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-m.size, -wing);
        ctx.lineTo(m.size * 1.4, 0);
        ctx.lineTo(-m.size, wing);
        ctx.stroke();
        ctx.restore();
      });

      // Calibrated Mirrorball Reticle + Physics Force Labels
      ctx.save();
      ctx.strokeStyle = 'rgba(234, 238, 242, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = 'rgba(234, 238, 242, 0.56)';
      ctx.fillText('F₁ · LIGHT SOURCE', Math.min(cw - 118, px + 16), Math.max(18, py - 12));
      ctx.fillStyle = 'rgba(232, 82, 36, 0.86)';
      ctx.fillText('M O T H  //  2014', 14, ch - 14);
      ctx.restore();
    }

    const onMove = (e) => {
      const rect = canvasWrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetLx = Math.max(0.14, Math.min(0.86, (e.clientX - rect.left) / rect.width));
      targetLy = Math.max(0.16, Math.min(0.82, (e.clientY - rect.top) / rect.height));
    };
    const onLeave = () => { targetLx = 0.5; targetLy = 0.36; };
    canvasWrap.addEventListener('pointermove', onMove, { passive: true });
    canvasWrap.addEventListener('pointerleave', onLeave, { passive: true });

    motionBtn.addEventListener('click', () => {
      paused = !paused;
      motionBtn.setAttribute('aria-pressed', String(paused));
      motionBtn.textContent = paused
        ? (isZh ? '▶ 恢复光场' : '▶ RESUME')
        : (isZh ? '❚❚ 暂停光场' : '❚❚ PAUSE');
    });

    const onResize = () => { resizeCanvas(); drawFrame(0); };
    window.addEventListener('resize', onResize, { passive: true });
    activeCleanups.push(() => {
      window.removeEventListener('resize', onResize);
      canvasWrap.removeEventListener('pointermove', onMove);
      canvasWrap.removeEventListener('pointerleave', onLeave);
    });

    compareAnimators.push((dt) => drawFrame(dt));
    requestAnimationFrame(() => { resizeCanvas(); drawFrame(0); });
    return section;
  }

  function createMothArchiveBlock(block) {
    const section = document.createElement('section');
    section.className = 'ed-block moth-block moth-archive';
    const isZh = App.state.lang === 'zh';

    const plate = document.createElement('div');
    plate.className = 'moth-archive__plate';

    const stats = block.stats || [
      { value: '2,000+', en: 'INDEPENDENT ARTISTS', zh: '参与评选的独立音乐人' },
      { value: '16', en: 'RECORDS', zh: '制作唱片' },
      { value: '15', en: 'MUSIC VIDEOS', zh: '制作MV', tag: isZh ? '首支影片 ·《MOTH》' : 'NO. 01 · MOTH' },
      { value: '50', en: 'LIVE SHOWS', zh: '现场演出' }
    ];

    const heroStat = block.heroStat || {
      value: '400M',
      en: 'MUSIC & VIDEO PLAYS',
      zh: '近4亿次累计音乐试听与MV播放'
    };

    const essayZh = (block.essay && block.essay.zh) || '';
    const essayEn = (block.essay && block.essay.en) || '';

    plate.innerHTML = `
      <div class="moth-archive__head">
        <div class="moth-archive__titles">
          <div class="moth-archive__kicker">CHINESE INDEPENDENT MUSIC / ARCHIVE</div>
          <h2 class="moth-archive__title">
            <span class="moth-archive__zh">寻光计划</span>
            <span class="moth-archive__en">XIAMI MUSIC · SEEKING LIGHT PROJECT</span>
          </h2>
        </div>
        <div class="moth-archive__year" aria-label="2014">2014</div>
      </div>

      <div class="moth-archive__grid">
        ${stats.map((st, idx) => `
          <div class="moth-arch-cell${st.tag ? ' is-featured' : ''}">
            <div class="moth-arch-cell__top">
              <span class="moth-arch-cell__idx">0${idx + 1}</span>
              ${st.tag ? `<span class="moth-arch-cell__tag">${st.tag}</span>` : ''}
            </div>
            <strong class="moth-arch-cell__val">${st.value}</strong>
            <span class="moth-arch-cell__en">${st.en}</span>
            <span class="moth-arch-cell__zh">${st.zh}</span>
          </div>
        `).join('')}
      </div>

      <div class="moth-archive__climax">
        <strong class="moth-archive__climax-val">${heroStat.value}</strong>
        <div class="moth-archive__climax-meta">
          <span class="moth-archive__climax-en">${heroStat.en}</span>
          <span class="moth-archive__climax-zh">${heroStat.zh}</span>
        </div>
      </div>

      <div class="moth-archive__foot">
        <p class="moth-archive__body">${isZh ? essayZh : essayEn}</p>
        ${(isZh ? essayEn : essayZh) ? `<p class="moth-archive__alt${isZh ? '' : ' is-zh'}">${isZh ? essayEn : essayZh}</p>` : ''}
      </div>
    `;

    section.appendChild(plate);
    return section;
  }

  /* ---------- RENDER FULL PROJECT DETAIL PAGE ---------- */
  function render(project, onOpenNext) {
    cleanup();
    const s = App.state;
    s.activeProject = project;
    s.detailTheme = project.canvasTheme === 'light' ? 'light' : 'dark';
    if (rootEl) {
      if (project.palette) rootEl.dataset.palette = project.palette;
      else rootEl.removeAttribute('data-palette');
    }
    applyTheme(s.detailTheme);

    const awards = App.getAwards(project);
    const isAwarded = awards.length > 0;
    const primaryMetal = isAwarded ? App.getAwardMetal(awards[0]) : 'gold';
    rootEl.classList.toggle('is-awarded', isAwarded);
    rootEl.classList.toggle('is-award-silver', isAwarded && primaryMetal === 'silver');

    rootEl.innerHTML = '';
    rootEl.scrollTop = 0;

    const container = document.createElement('div');
    container.className = 'detail-container';

    // 1. HERO & FLEXIBLE CREDITS MATRIX
    const hero = document.createElement('header');
    hero.className = 'detail-hero';

    const heroTop = document.createElement('div');
    heroTop.className = 'detail-hero__top';

    const topMetaParts = [
      App.loc(project.catLabel),
      project.year ? String(project.year) : '',
      App.loc(project.formatSpec)
    ].filter(Boolean);

    const topMetaSpan = document.createElement('span');
    topMetaSpan.textContent = topMetaParts.join(' · ');
    heroTop.appendChild(topMetaSpan);

    const defaultBadge = isAwarded ? App.t('metaAwardBadge') : App.t('metaDemoTag');
    const badgeText = project.badge === undefined ? defaultBadge : App.loc(project.badge);
    if (badgeText) {
      const badgeEl = document.createElement('span');
      badgeEl.className = 'detail-demo-pill' + (isAwarded ? (' detail-demo-pill--award' + (primaryMetal === 'silver' ? ' detail-demo-pill--silver' : '')) : '');
      if (isAwarded) {
        badgeEl.innerHTML = App.laurelSvg(19);
        const bTxt = document.createElement('span');
        bTxt.textContent = badgeText;
        badgeEl.appendChild(bTxt);
      } else {
        badgeEl.textContent = badgeText;
      }
      heroTop.appendChild(badgeEl);
    }

    const titleGroup = document.createElement('div');
    titleGroup.className = 'detail-title-group';

    const primaryTitle = project[s.lang] || project.zh || project.en || '';
    const secondaryTitle = s.lang === 'zh' ? (project.en || '') : (project.zh || '');

    const title = document.createElement('h1');
    title.className = 'detail-title';
    title.textContent = primaryTitle;
    titleGroup.appendChild(title);

    if (secondaryTitle && secondaryTitle.trim().toLowerCase() !== primaryTitle.trim().toLowerCase()) {
      const sub = document.createElement('div');
      sub.className = 'detail-subtitle';
      sub.textContent = secondaryTitle;
      titleGroup.appendChild(sub);
    }

    hero.append(heroTop, titleGroup);

    // DEDICATED PRESTIGE AWARD HONOR PLAQUE (DISTINGUISHED VISUAL HIERARCHY)
    if (isAwarded) {
      const awardPlaque = document.createElement('div');
      awardPlaque.className = 'detail-awards';

      awards.forEach((aw) => {
        const awMetal = App.getAwardMetal(aw);
        const row = document.createElement('div');
        row.className = 'award-plaque' + (awMetal === 'silver' ? ' award-plaque--silver' : '');

        const crest = document.createElement('div');
        crest.className = 'award-plaque__crest';
        crest.innerHTML = App.laurelSvg(92, { hero: true, year: aw.year || '' });

        const body = document.createElement('div');
        body.className = 'award-plaque__body';

        const kicker = document.createElement('div');
        kicker.className = 'award-plaque__kicker';
        kicker.textContent = [aw.year, App.loc(aw.festival)].filter(Boolean).join(' · ');

        const honor = document.createElement('div');
        honor.className = 'award-plaque__honor';
        honor.textContent = App.loc(aw.honor) || App.loc(aw.festival);

        body.append(kicker, honor);

        const otherHonor = s.lang === 'zh' ? (aw.honor?.en || '') : (aw.honor?.zh || '');
        if (otherHonor && otherHonor.trim().toLowerCase() !== honor.textContent.trim().toLowerCase()) {
          const sub = document.createElement('div');
          sub.className = 'award-plaque__sub';
          sub.textContent = otherHonor;
          body.appendChild(sub);
        }

        row.append(crest, body);

        const tierText = App.loc(aw.tier);
        if (tierText) {
          const tier = document.createElement('span');
          tier.className = 'award-plaque__tier';
          tier.textContent = tierText;
          row.appendChild(tier);
        }

        awardPlaque.appendChild(row);
      });

      hero.appendChild(awardPlaque);
    }

    const descText = App.loc(project.desc);
    const rolesList = (project.roles && project.roles[s.lang] && project.roles[s.lang].length)
      ? project.roles[s.lang]
      : ((project.roles && (project.roles.zh || project.roles.en)) || []);

    if (descText || rolesList.length) {
      const leadRow = document.createElement('div');
      leadRow.className = 'detail-lead-row';

      const desc = document.createElement('p');
      desc.className = 'detail-desc';
      desc.textContent = descText;
      leadRow.appendChild(desc);

      if (rolesList.length) {
        const rolesWrap = document.createElement('div');
        rolesWrap.className = 'detail-roles-wrap';
        rolesList.forEach((role) => {
          const chip = document.createElement('span');
          chip.className = 'detail-role-chip';
          chip.textContent = role;
          rolesWrap.appendChild(chip);
        });
        leadRow.appendChild(rolesWrap);
      }

      hero.appendChild(leadRow);
    }

    const validCredits = (project.credits || []).filter((cr) => App.loc(cr.label) || App.loc(cr.value));
    if (validCredits.length) {
      const creditsGrid = document.createElement('div');
      creditsGrid.className = 'detail-credits';
      const totalSpan = validCredits.reduce((acc, cr) => acc + (cr.wide ? 2 : 1), 0);
      const hasWide = validCredits.some((cr) => cr.wide);
      const creditCols = !hasWide && totalSpan === 6
        ? 3
        : (!hasWide && totalSpan === 5 ? 5 : Math.min(4, Math.max(1, totalSpan)));
      creditsGrid.style.setProperty('--credit-cols', String(creditCols));
      validCredits.forEach((cr) => {
        const cell = document.createElement('div');
        cell.className = 'credit-cell' + (cr.wide ? ' credit-cell--wide' : '');
        const lbl = document.createElement('span');
        lbl.className = 'credit-cell__label';
        lbl.textContent = App.loc(cr.label);
        const val = document.createElement('span');
        val.className = 'credit-cell__val';
        val.textContent = App.loc(cr.value);
        cell.append(lbl, val);
        creditsGrid.appendChild(cell);
      });
      hero.appendChild(creditsGrid);
    }

    const validExhibitions = (project.exhibitions || []).filter((ex) => ex && (App.loc(ex.title) || App.loc(ex.venue)));
    if (validExhibitions.length) {
      const exBox = document.createElement('div');
      exBox.className = 'detail-exhibitions';
      const exLbl = document.createElement('span');
      exLbl.className = 'detail-exhibitions__label';
      exLbl.textContent = App.loc(project.exhibitionsLabel) || App.t('metaExhibitions');
      const exList = document.createElement('div');
      exList.className = 'detail-exhibitions__list';
      validExhibitions.forEach((ex) => {
        const row = document.createElement('div');
        row.className = 'exhibition-item';

        const dateEl = document.createElement('span');
        dateEl.className = 'exhibition-item__date';
        dateEl.textContent = ex.date || '';

        const mainEl = document.createElement('div');
        mainEl.className = 'exhibition-item__main';
        const titleText = App.loc(ex.title);
        const altTitle = s.lang === 'zh' ? (ex.title?.en || '') : (ex.title?.zh || '');
        const tEl = document.createElement('div');
        tEl.className = 'exhibition-item__title';
        tEl.textContent = titleText;
        mainEl.appendChild(tEl);
        if (altTitle && altTitle.trim().toLowerCase() !== titleText.trim().toLowerCase()) {
          const subEl = document.createElement('div');
          subEl.className = 'exhibition-item__alt';
          subEl.textContent = altTitle;
          mainEl.appendChild(subEl);
        }

        const venueWrap = document.createElement('div');
        venueWrap.className = 'exhibition-item__place';
        const venueText = App.loc(ex.venue);
        if (venueText) {
          const vEl = document.createElement('span');
          vEl.className = 'exhibition-item__venue';
          vEl.textContent = venueText;
          venueWrap.appendChild(vEl);
        }
        const cityText = App.loc(ex.city);
        if (cityText) {
          const cEl = document.createElement('span');
          cEl.className = 'exhibition-item__city';
          cEl.textContent = cityText;
          venueWrap.appendChild(cEl);
        }

        row.append(dateEl, mainEl, venueWrap);
        exList.appendChild(row);
      });
      exBox.append(exLbl, exList);
      hero.appendChild(exBox);
    }

    const validMetrics = (project.metrics || []).filter((m) => m && (App.loc(m.value) || App.loc(m.label)));
    if (validMetrics.length) {
      const isRich = validMetrics.length > 1 || validMetrics.some((m) => m.featured || App.loc(m.sub));
      const nonFeaturedCount = validMetrics.filter((m) => !m.featured).length;
      const metBox = document.createElement('div');
      metBox.className = 'detail-metrics' + (isRich ? ' detail-metrics--rich' : '');
      const metLbl = document.createElement('span');
      metLbl.className = 'detail-metrics__label';
      metLbl.textContent = App.loc(project.metricsLabel) || App.t('metaMetrics');
      const metGrid = document.createElement('div');
      metGrid.className = 'detail-metrics__grid' + (isRich ? ' detail-metrics__grid--rich' : '');
      if (isRich) {
        const subCols = nonFeaturedCount === 0
          ? 1
          : (nonFeaturedCount === 4 ? 2 : Math.min(3, Math.max(1, nonFeaturedCount)));
        metGrid.style.setProperty('--metric-cols', String(subCols));
      }
      validMetrics.forEach((m) => {
        const item = document.createElement('div');
        item.className = 'metric-item' + (m.featured ? ' metric-item--featured' : '');
        const val = document.createElement('span');
        val.className = 'metric-item__val';
        val.textContent = App.loc(m.value);
        item.appendChild(val);

        const lblText = App.loc(m.label);
        const subText = App.loc(m.sub);
        if (isRich) {
          const metaWrap = document.createElement('div');
          metaWrap.className = 'metric-item__meta';
          if (lblText) {
            const lbl = document.createElement('span');
            lbl.className = 'metric-item__label';
            lbl.textContent = lblText;
            metaWrap.appendChild(lbl);
          }
          if (subText) {
            const sub = document.createElement('span');
            sub.className = 'metric-item__sub';
            sub.textContent = subText;
            metaWrap.appendChild(sub);
          }
          if (metaWrap.childNodes.length) item.appendChild(metaWrap);
        } else if (lblText) {
          const lbl = document.createElement('span');
          lbl.className = 'metric-item__label';
          lbl.textContent = lblText;
          item.appendChild(lbl);
        }
        metGrid.appendChild(item);
      });
      metBox.append(metLbl, metGrid);
      hero.appendChild(metBox);
    }

    const recognitionText = App.loc(project.recognition);
    if (recognitionText) {
      const recBox = document.createElement('div');
      recBox.className = 'detail-recognition';
      const recLbl = document.createElement('span');
      recLbl.className = 'detail-recognition__label';
      recLbl.textContent = App.t('metaRecognition');
      const recVal = document.createElement('p');
      recVal.className = 'detail-recognition__text';
      recVal.textContent = recognitionText;
      recBox.append(recLbl, recVal);
      hero.appendChild(recBox);
    }

    const validWatch = (project.watchLinks || []).filter((wl) => wl && wl.url && App.loc(wl.name));
    if (validWatch.length) {
      const watchBox = document.createElement('div');
      watchBox.className = 'detail-watch';
      const watchLbl = document.createElement('span');
      watchLbl.className = 'detail-watch__label';
      watchLbl.textContent = App.t('metaWatch');
      const watchList = document.createElement('div');
      watchList.className = 'detail-watch__list';
      validWatch.forEach((wl) => {
        const a = document.createElement('a');
        a.className = 'watch-link';
        a.href = wl.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        const icon = document.createElement('span');
        icon.className = 'watch-link__play';
        icon.textContent = '▶';
        const txt = document.createElement('span');
        txt.textContent = App.loc(wl.name);
        const arr = document.createElement('span');
        arr.className = 'press-link__arrow';
        arr.textContent = '↗';
        a.append(icon, txt, arr);
        watchList.appendChild(a);
      });
      watchBox.append(watchLbl, watchList);
      hero.appendChild(watchBox);
    }

    const validPress = (project.press || []).filter((pr) => pr && pr.url && App.loc(pr.name));
    if (validPress.length) {
      const pressBox = document.createElement('div');
      pressBox.className = 'detail-press';
      const pressLbl = document.createElement('span');
      pressLbl.className = 'detail-press__label';
      pressLbl.textContent = App.loc(project.pressLabel) || App.t('metaPress');
      const pressList = document.createElement('div');
      pressList.className = 'detail-press__list';
      validPress.forEach((pr) => {
        const a = document.createElement('a');
        a.className = 'press-link';
        a.href = pr.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        const txt = document.createElement('span');
        txt.textContent = App.loc(pr.name);
        const arr = document.createElement('span');
        arr.className = 'press-link__arrow';
        arr.textContent = '↗';
        a.append(txt, arr);
        pressList.appendChild(a);
      });
      pressBox.append(pressLbl, pressList);
      hero.appendChild(pressBox);
    }

    container.appendChild(hero);

    // 2. MODULAR EDITORIAL BLOCKS STACK
    const blocksWrap = document.createElement('div');
    blocksWrap.className = 'detail-blocks';
    const editorialGallery = [];

    (project.blocks || []).forEach((block) => {
      switch (block.type) {
        case 'image-full': {
          const sec = document.createElement('section');
          sec.className = 'ed-block';
          sec.appendChild(createImageFigure(block, block.aspect === 'auto' ? 'auto' : (Number(block.aspect) || 1.778), 'ed-image-full', editorialGallery));
          blocksWrap.appendChild(sec);
          break;
        }
        case 'compare': {
          blocksWrap.appendChild(createCompareBlock(block));
          break;
        }
        case 'contact-sheet': {
          blocksWrap.appendChild(createContactSheetBlock(block));
          break;
        }
        case 'video': {
          blocksWrap.appendChild(createVideoBlock(block));
          break;
        }
        case 'soundtrack': {
          blocksWrap.appendChild(createSoundtrackBlock(block));
          break;
        }
        case 'spatial-contraction': {
          blocksWrap.appendChild(createSpatialContractionBlock(block));
          break;
        }
        case 'echo-mirror': {
          blocksWrap.appendChild(createEchoMirrorBlock(block));
          break;
        }
        case 'echo-loop': {
          blocksWrap.appendChild(createEchoLoopBlock(block));
          break;
        }
        case 'echo-stage-curtain': {
          blocksWrap.appendChild(createEchoStageCurtainBlock(block));
          break;
        }
        case 'echo-optical': {
          blocksWrap.appendChild(createEchoOpticalBlock(block));
          break;
        }
        case 'echo-research': {
          blocksWrap.appendChild(createEchoResearchBlock(block, editorialGallery));
          break;
        }
        case 'echo-lifecycle': {
          blocksWrap.appendChild(createEchoLifecycleBlock(block));
          break;
        }
        case 'echo-pgm': {
          blocksWrap.appendChild(createEchoPgmBlock(block));
          break;
        }
        case 'echo-red-thread': {
          blocksWrap.appendChild(createEchoRedThreadBlock(block));
          break;
        }
        case 'wuuh-framework': {
          blocksWrap.appendChild(createWuuhFrameworkBlock(block));
          break;
        }
        case 'wuuh-lineup': {
          blocksWrap.appendChild(createWuuhLineupBlock(block));
          break;
        }
        case 'map-elevation': {
          blocksWrap.appendChild(createMapElevationBlock(block));
          break;
        }
        case 'map-scales': {
          blocksWrap.appendChild(createMapScalesBlock(block, editorialGallery));
          break;
        }
        case 'map-chapters': {
          blocksWrap.appendChild(createMapChaptersBlock(block, editorialGallery));
          break;
        }
        case 'map-exhibition': {
          blocksWrap.appendChild(createMapExhibitionBlock(block, editorialGallery));
          break;
        }
        case 'box-production': {
          blocksWrap.appendChild(createBoxProductionBlock(block, editorialGallery));
          break;
        }
        case 'box-collaborations': {
          blocksWrap.appendChild(createBoxCollaborationsBlock(block));
          break;
        }
        case 'kx-fashion': {
          blocksWrap.appendChild(createKxFashionBlock(block, editorialGallery));
          break;
        }
        case 'kx-type-stage': {
          blocksWrap.appendChild(createKxTypeStageBlock(block, editorialGallery));
          break;
        }
        case 'moth-origin': {
          blocksWrap.appendChild(createMothOriginBlock(block));
          break;
        }
        case 'moth-archive': {
          blocksWrap.appendChild(createMothArchiveBlock(block));
          break;
        }
        case 'cast': {
          const groups = (block.groups || []).filter((g) => g && Array.isArray(g.members) && g.members.length);
          if (!groups.length) break;
          const isCompact = !!block.compact;
          const sec = document.createElement('section');
          sec.className = 'ed-block ed-cast' + (isCompact ? ' ed-cast--compact' : '');
          const headText = App.loc(block.heading);
          if (block.index || headText) {
            const head = document.createElement('div');
            head.className = 'ed-chapter-head';
            if (block.index) {
              const idx = document.createElement('div');
              idx.className = 'ed-index';
              idx.textContent = block.index;
              head.appendChild(idx);
            }
            if (headText) {
              const h = document.createElement('h2');
              h.className = 'ed-heading';
              h.textContent = headText;
              head.appendChild(h);
            }
            sec.appendChild(head);
          }

          if (isCompact) {
            const sheet = document.createElement('div');
            sheet.className = 'cast-sheet';

            const cols = document.createElement('div');
            cols.className = 'cast-sheet__cols';

            groups.forEach((grp, gIdx) => {
              const dept = document.createElement('div');
              dept.className = 'cast-dept';

              const dHead = document.createElement('div');
              dHead.className = 'cast-dept__head';

              const dTitleRow = document.createElement('div');
              dTitleRow.className = 'cast-dept__title-row';
              const dNum = document.createElement('span');
              dNum.className = 'cast-dept__num';
              dNum.textContent = grp.num || String(gIdx + 1).padStart(2, '0');
              const dTitle = document.createElement('h3');
              dTitle.className = 'cast-dept__title';
              dTitle.textContent = App.loc(grp.title);
              dTitleRow.append(dNum, dTitle);
              dHead.appendChild(dTitleRow);

              const unitText = App.loc(grp.unit);
              if (unitText) {
                const dUnit = document.createElement('div');
                dUnit.className = 'cast-dept__unit';
                dUnit.textContent = unitText;
                dHead.appendChild(dUnit);
              }
              dept.appendChild(dHead);

              const list = document.createElement('dl');
              list.className = 'cast-dept__list';
              grp.members.forEach((m) => {
                const roleText = App.loc(m.role);
                const nameText = App.loc(m.name);
                if (!roleText && !nameText) return;
                const row = document.createElement('div');
                row.className = 'cast-dept__row' + (m.highlight ? ' is-highlight' : '');
                const dt = document.createElement('dt');
                dt.className = 'cast-dept__role';
                dt.textContent = roleText;
                const dd = document.createElement('dd');
                dd.className = 'cast-dept__name';
                dd.textContent = nameText;
                row.append(dt, dd);
                list.appendChild(row);
              });

              dept.appendChild(list);
              cols.appendChild(dept);
            });

            sheet.appendChild(cols);

            const notes = (block.notes || []).filter((n) => n && (App.loc(n.label) || App.loc(n.text)));
            if (notes.length) {
              const foot = document.createElement('div');
              foot.className = 'cast-sheet__notes';
              notes.forEach((n) => {
                const item = document.createElement('div');
                item.className = 'cast-sheet__note';
                const lbl = App.loc(n.label);
                if (lbl) {
                  const sLbl = document.createElement('span');
                  sLbl.className = 'cast-sheet__note-label';
                  sLbl.textContent = lbl;
                  item.appendChild(sLbl);
                }
                const txt = App.loc(n.text);
                if (txt) {
                  const sTxt = document.createElement('span');
                  sTxt.className = 'cast-sheet__note-text';
                  sTxt.textContent = txt;
                  item.appendChild(sTxt);
                }
                foot.appendChild(item);
              });
              sheet.appendChild(foot);
            }

            sec.appendChild(sheet);
            blocksWrap.appendChild(sec);
            break;
          }

          const wrap = document.createElement('div');
          wrap.className = 'cast-groups';
          wrap.style.setProperty('--cast-cols', String(Math.min(2, groups.length)));

          groups.forEach((grp, gIdx) => {
            const card = document.createElement('div');
            card.className = 'cast-group' + (grp.wide ? ' cast-group--wide' : '');

            const gHead = document.createElement('div');
            gHead.className = 'cast-group__head';

            const gLeft = document.createElement('div');
            gLeft.className = 'cast-group__title-wrap';
            const gNum = document.createElement('span');
            gNum.className = 'cast-group__num';
            gNum.textContent = grp.num || String(gIdx + 1).padStart(2, '0');
            const gTitle = document.createElement('h3');
            gTitle.className = 'cast-group__title';
            gTitle.textContent = App.loc(grp.title);
            gLeft.append(gNum, gTitle);

            const gRight = document.createElement('div');
            gRight.className = 'cast-group__meta';
            const unitText = App.loc(grp.unit);
            if (unitText) {
              const unitPill = document.createElement('span');
              unitPill.className = 'cast-group__unit';
              unitPill.textContent = unitText;
              gRight.appendChild(unitPill);
            }
            const cnt = document.createElement('span');
            cnt.className = 'cast-group__count';
            cnt.textContent = String(grp.members.length).padStart(2, '0');
            gRight.appendChild(cnt);

            gHead.append(gLeft, gRight);
            card.appendChild(gHead);

            const roster = document.createElement('div');
            roster.className = 'cast-roster';
            grp.members.forEach((m) => {
              const roleText = App.loc(m.role);
              const nameText = App.loc(m.name);
              const subText = App.loc(m.sub);
              if (!roleText && !nameText) return;
              const cell = document.createElement('div');
              cell.className =
                'cast-member' +
                (m.highlight ? ' cast-member--highlight' : '') +
                (m.wide ? ' cast-member--wide' : '');

              if (roleText) {
                const roleEl = document.createElement('div');
                roleEl.className = 'cast-member__role';
                roleEl.textContent = roleText;
                cell.appendChild(roleEl);
              }

              if (nameText) {
                const nameEl = document.createElement('div');
                nameEl.className = 'cast-member__name';
                nameEl.textContent = nameText;
                cell.appendChild(nameEl);
              }

              if (subText) {
                const subEl = document.createElement('div');
                subEl.className = 'cast-member__sub';
                subEl.textContent = subText;
                cell.appendChild(subEl);
              }

              roster.appendChild(cell);
            });

            card.appendChild(roster);
            wrap.appendChild(card);
          });

          sec.appendChild(wrap);
          blocksWrap.appendChild(sec);
          break;
        }
        case 'workflow': {
          const steps = (block.steps || []).filter((st) => st && (st.num || App.loc(st.title) || App.loc(st.desc)));
          if (!steps.length) break;
          const sec = document.createElement('section');
          sec.className = 'ed-block ed-workflow';
          const headText = App.loc(block.heading);
          if (block.index || headText) {
            const head = document.createElement('div');
            head.className = 'ed-chapter-head';
            if (block.index) {
              const idx = document.createElement('div');
              idx.className = 'ed-index';
              idx.textContent = block.index;
              head.appendChild(idx);
            }
            if (headText) {
              const h = document.createElement('h2');
              h.className = 'ed-heading';
              h.textContent = headText;
              head.appendChild(h);
            }
            sec.appendChild(head);
          }

          const grid = document.createElement('div');
          const wfCols = steps.length === 5 ? 5 : Math.min(4, Math.max(1, steps.length));
          grid.className = 'wf-grid' + (wfCols === 5 ? ' wf-grid--5' : '');
          grid.style.setProperty('--wf-cols', String(wfCols));
          steps.forEach((st, idx) => {
            const card = document.createElement('div');
            card.className = 'wf-step';

            const top = document.createElement('div');
            top.className = 'wf-step__top';
            const num = document.createElement('span');
            num.className = 'wf-step__num';
            num.textContent = st.num || String(idx + 1).padStart(2, '0');
            top.appendChild(num);
            if (idx < steps.length - 1) {
              const arr = document.createElement('span');
              arr.className = 'wf-step__arrow';
              arr.textContent = '→';
              top.appendChild(arr);
            }
            card.appendChild(top);

            const tText = App.loc(st.title);
            if (tText) {
              const title = document.createElement('h3');
              title.className = 'wf-step__title';
              title.textContent = tText;
              card.appendChild(title);
            }
            const dText = App.loc(st.desc);
            if (dText) {
              const desc = document.createElement('p');
              desc.className = 'wf-step__desc';
              desc.textContent = dText;
              card.appendChild(desc);
            }
            grid.appendChild(card);
          });
          sec.appendChild(grid);
          blocksWrap.appendChild(sec);
          break;
        }
        case 'statement': {
          const txt = App.loc(block.text);
          if (!txt) break;
          const sec = document.createElement('section');
          sec.className = 'ed-block ed-statement';
          const q = document.createElement('p');
          q.className = 'ed-statement__text';
          q.textContent = txt;
          sec.appendChild(q);
          blocksWrap.appendChild(sec);
          break;
        }
        case 'chapter': {
          const sec = document.createElement('section');
          sec.className = 'ed-block';
          const headText = App.loc(block.heading);
          if (block.index || headText) {
            const head = document.createElement('div');
            head.className = 'ed-chapter-head';
            if (block.index) {
              const idx = document.createElement('div');
              idx.className = 'ed-index';
              idx.textContent = block.index;
              head.appendChild(idx);
            }
            if (headText) {
              const h = document.createElement('h2');
              h.className = 'ed-heading';
              h.textContent = headText;
              head.appendChild(h);
            }
            sec.appendChild(head);
          }

          const cols = (block.columns || []).filter((col) => App.loc(col));
          if (cols.length) {
            const bodyGrid = document.createElement('div');
            bodyGrid.className = 'ed-body-grid';
            bodyGrid.style.setProperty('--body-cols', String(Math.min(3, cols.length)));
            cols.forEach((col) => {
              const p = document.createElement('p');
              p.className = 'ed-body-p';
              p.textContent = App.loc(col);
              bodyGrid.appendChild(p);
            });
            sec.appendChild(bodyGrid);
          }
          blocksWrap.appendChild(sec);
          break;
        }
        case 'image-pair': {
          const items = block.items || [];
          const sec = document.createElement('section');
          sec.className = 'ed-block ed-pair';
          sec.style.setProperty('--pair-cols', String(Math.min(3, Math.max(1, items.length))));
          items.forEach((it) => sec.appendChild(createImageFigure(it, it.aspect || 1.5, '', editorialGallery)));
          blocksWrap.appendChild(sec);
          break;
        }
        case 'image-asymmetric': {
          const sec = document.createElement('section');
          const ratioClass = block.ratio === '35-65' ? 'ed-asym--35-65' : 'ed-asym--70-30';
          sec.className = `ed-block ed-asym ${ratioClass}`;
          (block.items || []).forEach((it) => sec.appendChild(createImageFigure(it, it.aspect || 1.35, '', editorialGallery)));
          blocksWrap.appendChild(sec);
          break;
        }
        case 'sticky-split': {
          const sec = document.createElement('section');
          sec.className = 'ed-block ed-sticky-split';

          const left = document.createElement('div');
          left.className = 'ed-sticky-left';
          if (block.index) {
            const idx = document.createElement('div');
            idx.className = 'ed-index';
            idx.textContent = block.index;
            left.appendChild(idx);
          }
          const headText = App.loc(block.heading);
          if (headText) {
            const h = document.createElement('h2');
            h.className = 'ed-heading';
            h.textContent = headText;
            left.appendChild(h);
          }
          const bodyText = App.loc(block.body);
          if (bodyText) {
            const p = document.createElement('p');
            p.className = 'ed-body-p';
            p.textContent = bodyText;
            left.appendChild(p);
          }
          const specs = (block.specs || []).filter(Boolean);
          if (specs.length) {
            const ul = document.createElement('ul');
            ul.className = 'ed-spec-list';
            specs.forEach((sp) => {
              const li = document.createElement('li');
              li.textContent = sp;
              ul.appendChild(li);
            });
            left.appendChild(ul);
          }

          const right = document.createElement('div');
          right.className = 'ed-sticky-right';
          (block.images || []).forEach((it) => right.appendChild(createImageFigure(it, it.aspect || 1.33, '', editorialGallery)));

          sec.append(left, right);
          blocksWrap.appendChild(sec);
          break;
        }
      }
    });

    container.appendChild(blocksWrap);

    // 2.5 RELATED WORKS CROSS-LINK STRIP
    const pool = App.getVisibleProjects();
    const relatedProjects = (project.relatedIds || [])
      .map((rid) => pool.find((p) => p.id === rid && p.id !== project.id))
      .filter(Boolean);
    if (relatedProjects.length) {
      const relSec = document.createElement('section');
      relSec.className = 'detail-related';
      const relLbl = document.createElement('div');
      relLbl.className = 'detail-related__label';
      relLbl.textContent = App.t('metaRelated');
      const relGrid = document.createElement('div');
      relGrid.className = 'detail-related__grid';
      relatedProjects.forEach((rp) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'related-card';

        const thumb = document.createElement('div');
        thumb.className = 'related-card__thumb';
        const img = document.createElement('img');
        img.src = App.Art.getPlateUrl(rp.art, 1.6, rp.coverUrl);
        img.alt = rp[s.lang] || rp.zh || rp.en || '';
        img.loading = 'lazy';
        thumb.appendChild(img);

        const meta = document.createElement('div');
        meta.className = 'related-card__meta';
        const kicker = document.createElement('span');
        kicker.className = 'related-card__kicker';
        kicker.textContent = [App.loc(rp.catLabel), rp.year ? String(rp.year) : ''].filter(Boolean).join(' · ');
        const title = document.createElement('div');
        title.className = 'related-card__title';
        title.textContent = rp[s.lang] || rp.zh || rp.en || '';
        meta.append(kicker, title);
        const subTitle = s.lang === 'zh' ? (rp.en || '') : (rp.zh || '');
        if (subTitle && subTitle.trim().toLowerCase() !== title.textContent.trim().toLowerCase()) {
          const sub = document.createElement('span');
          sub.className = 'related-card__sub';
          sub.textContent = subTitle;
          meta.appendChild(sub);
        }

        const arr = document.createElement('span');
        arr.className = 'related-card__arrow';
        arr.textContent = '↗';

        card.append(thumb, meta, arr);
        card.addEventListener('click', () => {
          if (onOpenNext) onOpenNext(rp);
        });
        relGrid.appendChild(card);
      });
      relSec.append(relLbl, relGrid);
      container.appendChild(relSec);
    }

    rootEl.appendChild(container);

    // 3. MAGNETIC NEXT PROJECT PORTAL (cycles cleanly through visible projects)
    const curIdx = pool.findIndex((p) => p.id === project.id);
    const nextProj = pool[(curIdx + 1 + pool.length) % pool.length];

    if (nextProj && nextProj.id !== project.id) {
      const nextAwards = App.getAwards(nextProj);
      const portal = document.createElement('button');
      portal.type = 'button';
      portal.className = 'next-portal' + (nextAwards.length ? ' next-portal--awarded' : '');
      const nextPreviewSrc = App.Art.getPlateUrl(nextProj.art, 1.6, nextProj.coverUrl);
      const nextTitleText = nextProj[s.lang] || nextProj.zh || nextProj.en || '';
      const nextRoles = (nextProj.roles && nextProj.roles[s.lang]) || (nextProj.roles && (nextProj.roles.zh || nextProj.roles.en)) || [];

      const inner = document.createElement('div');
      inner.className = 'next-portal__inner';

      const infoCol = document.createElement('div');
      const kicker = document.createElement('div');
      kicker.className = 'next-portal__kicker';
      kicker.textContent = `${App.t('nextProjectLabel')} · ${App.t('nextProjectCta')}`;
      if (nextAwards.length) {
        const awChip = document.createElement('span');
        awChip.className = 'next-portal__award' + (App.getAwardMetal(nextAwards[0]) === 'silver' ? ' next-portal__award--silver' : '');
        awChip.innerHTML = App.laurelSvg(17);
        const awTxt = document.createElement('span');
        awTxt.textContent = App.formatAwardShort(nextAwards[0]);
        awChip.appendChild(awTxt);
        kicker.appendChild(awChip);
      }
      const nt = document.createElement('div');
      nt.className = 'next-portal__title';
      nt.textContent = nextTitleText;
      const nr = document.createElement('div');
      nr.className = 'next-portal__roles';
      nr.textContent = [App.loc(nextProj.catLabel), nextRoles.join(' / ')].filter(Boolean).join(' · ');
      infoCol.append(kicker, nt, nr);

      const previewBox = document.createElement('div');
      previewBox.className = 'next-portal__preview';
      const previewImg = document.createElement('img');
      previewImg.src = nextPreviewSrc;
      previewImg.alt = nextTitleText;
      previewBox.appendChild(previewImg);

      inner.append(infoCol, previewBox);
      portal.appendChild(inner);
      portal.addEventListener('click', () => {
        if (onOpenNext) onOpenNext(nextProj);
      });
      rootEl.appendChild(portal);
    }
  }

  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    App.state.detailTheme = t;
    if (rootEl) rootEl.dataset.theme = t;
    if (App.state.route === 'detail') {
      document.body.dataset.chrome = t;
    }
    document.querySelectorAll('.theme-btn').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.theme === t);
    });
  }

  function tick(dt) {
    if (App.state.route !== 'detail') return;
    comparePhase += dt;
    for (let i = 0; i < compareAnimators.length; i++) {
      compareAnimators[i](dt, comparePhase);
    }
  }

  return {
    init,
    render,
    applyTheme,
    cleanup,
    tick,
    stepStill,
    closeStillModal
  };
})();
