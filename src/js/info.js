/* ============================================================================
   MINIMALIST EDITORIAL INFO & CONTACT VIEW
   HUD. 陈 喆 — Somewhere between image, sound and space.
   ============================================================================ */
App.Info = (() => {
  let rootEl;

  const CONTACT_EMAIL = 'officialhard@gmail.com';
  const PORTRAIT_URL = 'media/info/hud-portrait.webp';

  const FULL_BIO_ZH = [
    '我的创作始于音乐影像，逐渐延伸至商业广告、舞台视觉、现场演出与公共空间艺术。',
    '我对音乐、影像、空间以及它们之间的关系有着持续的兴趣。喜欢在不同的创作领域里寻找新的表达方式，有时从音乐出发，有时从一个视觉符号、一种物理现象，甚至一个看似与项目无关的事物开始。',
    '这些年，我既导演商业影片和音乐录影带，也为现场演出建立视觉语言、设计空间，并逐渐参与到完整的演出叙事中。创作的尺度从一块银幕延伸至整个舞台，乃至城市的建筑立面。',
    '我享受构思一件作品的过程，也享受亲手将它实现的过程。动画、音乐、三维、实时影像与新兴技术，都是我乐于探索的创作媒介。',
    '我始终对未知的表达方式保持好奇。',
    '比起重复一件已经做得不错的事，我更喜欢看看下一次还能做些什么。'
  ];

  const FULL_BIO_EN = [
    'My practice began in music filmmaking and gradually expanded across commercial films, stage visuals, live show direction, and public spatial art.',
    'I remain endlessly fascinated by the interplay between sound, image, and physical space — searching for fresh visual languages across disciplines, starting sometimes from a musical pulse, sometimes from a graphic symbol, a physical phenomenon, or an unexpected reference far outside the brief.',
    'Over the years, I have directed commercial campaigns and music videos while building visual identities, stage architectures, and theatrical narratives for live performances — scaling from a single screen to an arena stage, and onward to city-scale architectural facades.',
    'I love both conceiving a work and building it with my own hands. Animation, music, 3D, real-time imaging, and emerging tools are all mediums I actively explore.',
    'I stay curious about forms of expression not yet tried.',
    'Rather than repeating something that already worked, I would always rather discover what can be built next.'
  ];

  const ORBIT_NODES = [
    {
      id: 'visuals',
      label: 'VISUALS',
      orbit: 1,
      cx: 334,
      cy: 81,
      lx: 312,
      ly: 74,
      anchor: 'end',
      zhTitle: '舞台视觉与动态设计',
      enTitle: 'Stage Visuals & Motion Systems',
      zhDesc: '为大型演唱会、颁奖盛典与现场演出构建完整动态视觉体系与空间叙事语言。',
      enDesc: 'Building cohesive motion identities and spatial visual worlds for arena concerts, galas, and touring productions.'
    },
    {
      id: 'art-tech',
      label: 'ART & TECH',
      orbit: 2,
      cx: 506,
      cy: 81,
      lx: 528,
      ly: 74,
      anchor: 'start',
      zhTitle: '动画、三维与新兴媒介',
      enTitle: 'Animation, 3D & Emerging Media',
      zhDesc: '融合动画、三维、实时影像与 AI 等前沿创作媒介，亲手探索未知的视觉表达方式。',
      enDesc: 'Blending animation, 3D, real-time imaging, and emerging technologies into hands-on visual experiments.'
    },
    {
      id: 'film',
      label: 'FILM',
      orbit: 0,
      cx: 592,
      cy: 230,
      lx: 618,
      ly: 235,
      anchor: 'start',
      zhTitle: '影视广告与品牌影片',
      enTitle: 'Commercial & Brand Films',
      zhDesc: '以一镜到底、实景装置、空间文字与高反差影像风格，重塑商业影片的创意与观赏性。',
      enDesc: 'Directing high-craft commercial films uniting practical architecture, kinetic typography, and tactile visual storytelling.'
    },
    {
      id: 'mv',
      label: 'MV',
      orbit: 1,
      cx: 506,
      cy: 379,
      lx: 528,
      ly: 392,
      anchor: 'start',
      zhTitle: '音乐录影带与音乐影像',
      enTitle: 'Music Videos',
      zhDesc: '创作的起点——从独立摇滚与电子实验到流行唱跳，以情绪与节奏转译音乐内核。',
      enDesc: 'Where it all began — translating independent rock, electronics, and pop into rhythmic, atmospheric visual films.'
    },
    {
      id: 'live',
      label: 'LIVE',
      orbit: 2,
      cx: 334,
      cy: 379,
      lx: 312,
      ly: 392,
      anchor: 'end',
      zhTitle: '巡演总导演与现场演出',
      enTitle: 'Live Performance & Show Direction',
      zhDesc: '介入整场演出的戏剧结构、舞台空间重构、灯光与视听时间码统筹，打造剧场级现场体验。',
      enDesc: 'Directing full touring narratives, theatrical stage transformations, and tightly synchronized live show choreography.'
    },
    {
      id: 'space',
      label: 'SPACE',
      orbit: 0,
      cx: 248,
      cy: 230,
      lx: 222,
      ly: 235,
      anchor: 'end',
      zhTitle: '空间影像与公共艺术',
      enTitle: 'Spatial Media & Public Art',
      zhDesc: '从四面台空间叙事到美术馆建筑立面裸眼 3D，将影像尺度延伸至建筑与城市公共场域。',
      enDesc: 'Extending moving image beyond the screen into gallery architecture, naked-eye 3D facades, and urban nightscapes.'
    }
  ];

  const BRANDS = [
    { name: '养生堂' },
    { name: 'VIVO', pid: 'vivo-v20-every-eye' },
    { name: '立白' },
    { name: 'BiliBili' },
    { name: '百雀羚', pid: 'pechoin-life-is-a-box' },
    { name: '快手' },
    { name: '淘宝', pid: 'wufeng-zaolang' },
    { name: '伊利' },
    { name: '贝因美', pid: 'beingmate-keruixin' },
    { name: '网易云音乐', pid: 'netease-indie-gala' },
    { name: '虾米音乐', pid: 'moth-spice-2014' },
    { name: '咪咕', pid: 'migu-jay-chengluoluo' },
    { name: 'ROKID' },
    { name: 'YOUKU' },
    { name: '爱奇艺' },
    { name: '薇诺娜' },
    { name: '逐本' },
    { name: '英树' },
    { name: '三生花', pid: 'sanshenghua' },
    { name: '李宁' },
    { name: '美特斯邦威' },
    { name: 'INXX' },
    { name: '纳智捷' }
  ];

  const MUSEUMS = [
    { zh: '浦东美术馆', en: 'Museum of Art Pudong', pid: 'map-mirror-hall-2026' },
    { zh: '南艺美术馆', en: 'AMNUA' },
    { zh: '上海当代艺术博物馆', en: 'Power Station of Art' },
    { zh: '今日美术馆', en: 'Today Art Museum' }
  ];

  const FEATURED_ARTISTS = [
    { zh: '周杰伦', en: 'Jay Chou', pid: 'migu-jay-chengluoluo' },
    { zh: '余佳运', en: 'Leo Yu', pid: 'yu-jiayun-45m2' },
    { zh: 'h3R3', en: '刘清云', pid: 'h3r3-echo-2026' },
    { zh: '孟佳', en: 'Jia', pid: 'mengjia-free' },
    { zh: 'KNOWKNOW', en: '', pid: 'knowknow-childhood-remote' },
    { zh: '鬼否', en: 'Griffo', pid: 'griffo-afflatus' },
    { zh: 'WUUHAA', en: '五哈', pid: 'wuuh-carnival-2026' }
  ];

  const MORE_ARTISTS = [
    { name: '尚雯婕' },
    { name: '钟楚曦' },
    { name: '关晓彤' },
    { name: '宋威龙' },
    { name: '曾舜曦' },
    { name: '任嘉伦' },
    { name: 'chace' },
    { name: '乃万' },
    { name: 'CTAFAD' },
    { name: 'tocinoma' },
    { name: '香料 / SPICE', pid: 'moth-spice-2014' }
  ];

  function init() {
    rootEl = document.getElementById('info-view');
  }

  function getProfile() {
    return {
      bio: { zh: FULL_BIO_ZH.slice(), en: FULL_BIO_EN.slice() },
      email: CONTACT_EMAIL,
      portrait: PORTRAIT_URL,
      disciplines: ORBIT_NODES.slice(),
      brands: BRANDS.map((b) => b.name),
      artists: FEATURED_ARTISTS.map((a) => a.zh).concat(MORE_ARTISTS.map((a) => a.name))
    };
  }

  function render() {
    if (!rootEl) return;
    const isZh = App.state.lang === 'zh';
    const portraitSrc = App.resolveMediaUrl(PORTRAIT_URL);
    const contactEmail = CONTACT_EMAIL;

    const visibleIds = new Set((App.getVisibleProjects ? App.getVisibleProjects() : []).map((p) => p.id));
    const linkIfExists = (id) => (id && visibleIds.has(id) ? id : '');

    const fullBioZh = FULL_BIO_ZH;
    const fullBioEn = FULL_BIO_EN;
    const orbitNodes = ORBIT_NODES;
    const brands = BRANDS.map((b) => ({ name: b.name, pid: linkIfExists(b.pid) }));
    const museums = MUSEUMS.map((m) => ({ zh: m.zh, en: m.en, pid: linkIfExists(m.pid) }));
    const featuredArtists = FEATURED_ARTISTS.map((a) => ({ zh: a.zh, en: a.en, pid: linkIfExists(a.pid) }));
    const moreArtists = MORE_ARTISTS.map((a) => ({ name: a.name, pid: linkIfExists(a.pid) }));

    const renderChip = (item) => {
      if (item.pid) {
        return `<button type="button" class="info-chip info-chip--link" data-pid="${item.pid}"><span>${item.name}</span><i aria-hidden="true">↗</i></button>`;
      }
      return `<span class="info-chip">${item.name}</span>`;
    };

    rootEl.innerHTML = `
      <div class="info-inner">
        <!-- 00 / OPENING POETIC STATEMENT -->
        <header class="info-opening">
          <div class="info-kicker">${App.t('infoKicker')}</div>
          <h1 class="info-statement">
            <span class="info-statement__en">Somewhere between image, sound and space.</span>
            <span class="info-statement__zh">游走于影像、声音与空间之间。</span>
          </h1>
        </header>

        <!-- 01 / IDENTITY, SHORT BIO, EXPANDABLE FULL ESSAY + DIRECTOR PORTRAIT -->
        <section class="info-hero-grid">
          <div class="info-identity">
            <div class="info-monogram">
              <span class="info-monogram__hud">HUD.</span>
              <span class="info-monogram__cn">陈 喆</span>
            </div>

            <div class="info-discipline-rail" aria-label="Core disciplines">
              <span>FILM</span>
              <span>MUSIC VIDEO</span>
              <span>LIVE PERFORMANCE</span>
              <span>SPATIAL MEDIA</span>
            </div>

            <div class="info-bio-summary">
              <div class="info-bio-name">${isZh ? 'HUD 陈喆' : 'HUD Chen · 陈喆'}</div>
              <p class="info-bio-lead">${App.t('infoBioLead')}</p>
              <p class="info-bio-body">${App.t('infoBioBody')}</p>
            </div>

            <!-- EXPANDABLE FULL BIO (COLLAPSED BY DEFAULT) -->
            <div class="info-bio-accordion" id="info-bio-accordion">
              <button
                type="button"
                class="info-bio-toggle"
                id="info-bio-toggle"
                aria-expanded="false"
                aria-controls="info-bio-drawer"
              >
                <span class="info-bio-toggle__icon" aria-hidden="true">+</span>
                <span class="info-bio-toggle__text">${App.t('infoExpandBio')}</span>
                <span class="info-bio-toggle__meta">${isZh ? 'DIRECTOR STATEMENT · 06 PARAGRAPHS' : 'FULL STATEMENT · 06 PARAGRAPHS'}</span>
              </button>

              <div class="info-bio-drawer" id="info-bio-drawer" aria-hidden="true">
                <div class="info-bio-drawer__inner">
                  <div class="info-bio-essay">
                    ${(isZh ? fullBioZh : fullBioEn).map((p) => `<p>${p}</p>`).join('')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <figure class="info-portrait">
            <div class="info-portrait__frame">
              <img src="${portraitSrc}" alt="HUD Chen 陈喆 Studio Portrait" />
            </div>
            <figcaption class="info-portrait__cap">
              <span>HUD CHEN · 陈喆</span>
              <span>DIRECTOR &amp; VISUAL ARTIST</span>
            </figcaption>
          </figure>
        </section>

        <!-- 02 / WHAT I DO — INTERACTIVE ATOMIC ORBITAL SYSTEM -->
        <section class="info-section info-whatido">
          <div class="info-section__head">
            <span class="info-section__idx">02 / WHAT I DO</span>
            <span class="info-section__hint">${isZh ? '悬停或点击节点查看创作维度' : 'HOVER OR SELECT ANY ORBIT NODE'}</span>
          </div>

          <div class="info-orbit-plate" id="info-orbit-plate">
            <svg class="info-orbit-svg" viewBox="0 -24 840 508" role="img" aria-label="HUD practice orbital diagram across Visuals, Art and Tech, Film, MV, Live, and Space">
              <defs>
                <path id="infoOrbitPath0" d="M 145,230 A 275,102 0 1,0 695,230 A 275,102 0 1,0 145,230" />
              </defs>

              <!-- Dashed Inner Reference Ring -->
              <circle cx="420" cy="230" r="172" class="info-orbit-dashed" />

              <!-- 3 Intersecting Elliptical Orbits (0°, 60°, -60°) -->
              <g class="info-orbit-group" data-orbit="0">
                <ellipse cx="420" cy="230" rx="275" ry="102" class="info-orbit-ring" />
                <circle r="3.4" class="info-orbit-spark">
                  <animateMotion dur="11s" repeatCount="indefinite"><mpath href="#infoOrbitPath0" /></animateMotion>
                </circle>
              </g>

              <g class="info-orbit-group" data-orbit="1" transform="rotate(60 420 230)">
                <ellipse cx="420" cy="230" rx="275" ry="102" class="info-orbit-ring" />
                <circle r="3.4" class="info-orbit-spark">
                  <animateMotion dur="13.5s" begin="-3.5s" repeatCount="indefinite"><mpath href="#infoOrbitPath0" /></animateMotion>
                </circle>
              </g>

              <g class="info-orbit-group" data-orbit="2" transform="rotate(-60 420 230)">
                <ellipse cx="420" cy="230" rx="275" ry="102" class="info-orbit-ring" />
                <circle r="3.4" class="info-orbit-spark">
                  <animateMotion dur="15s" begin="-7s" repeatCount="indefinite"><mpath href="#infoOrbitPath0" /></animateMotion>
                </circle>
              </g>

              <!-- Central HUD. Core Disc -->
              <g class="info-orbit-core">
                <circle cx="420" cy="230" r="76" class="info-orbit-core__halo" />
                <circle cx="420" cy="230" r="66" class="info-orbit-core__disc" />
                <text x="420" y="241" text-anchor="middle" class="info-orbit-core__txt">HUD.</text>
              </g>

              <!-- 6 Interactive Practice Nodes -->
              ${orbitNodes.map((n, idx) => `
                <g class="info-orbit-node${idx === 2 ? ' is-active' : ''}" data-node-idx="${idx}" data-orbit="${n.orbit}" tabindex="0" role="button" aria-label="${n.label}">
                  <circle cx="${n.cx}" cy="${n.cy}" r="28" fill="transparent" />
                  <circle cx="${n.cx}" cy="${n.cy}" r="18" class="info-orbit-node__halo" />
                  <circle cx="${n.cx}" cy="${n.cy}" r="9.5" class="info-orbit-node__dot" />
                  <text x="${n.lx}" y="${n.ly}" text-anchor="${n.anchor}" class="info-orbit-node__lbl">${n.label}</text>
                </g>
              `).join('')}
            </svg>

            <div class="info-orbit-readout" id="info-orbit-readout">
              <div class="info-orbit-readout__left">
                <span class="info-orbit-readout__tag" id="info-orbit-tag"></span>
                <strong class="info-orbit-readout__title" id="info-orbit-title"></strong>
              </div>
              <p class="info-orbit-readout__desc" id="info-orbit-desc"></p>
            </div>
          </div>
        </section>

        <!-- 03 / SELECTED COLLABORATIONS — BRANDS, MUSEUMS & ARTISTS -->
        <section class="info-section info-collab">
          <div class="info-section__head">
            <span class="info-section__idx">03 / SELECTED COLLABORATIONS · ${isZh ? '合作品牌与艺人' : 'BRANDS, MUSEUMS & ARTISTS'}</span>
            <span class="info-section__hint">${isZh ? '带 ↗ 标注条目可直达对应作品档案' : 'ITEMS MARKED ↗ OPEN ARCHIVE'}</span>
          </div>

          <div class="info-collab-groups">
            <!-- Brands & Platforms -->
            <div class="info-collab-block">
              <h3 class="info-collab-block__title">${isZh ? 'BRANDS & PLATFORMS · 合作品牌与平台' : 'BRANDS & PLATFORMS'}</h3>
              <div class="info-chip-cloud">
                ${brands.map(renderChip).join('')}
              </div>
            </div>

            <!-- Museums & Institutions -->
            <div class="info-collab-block">
              <h3 class="info-collab-block__title">${isZh ? 'MUSEUMS & INSTITUTIONS · 合作美术馆与机构' : 'MUSEUMS & INSTITUTIONS'}</h3>
              <div class="info-museum-grid">
                ${museums.map((m) => {
                  const inner = `
                    <strong class="info-museum-card__zh">${m.zh}</strong>
                    <span class="info-museum-card__en">${m.en}${m.pid ? ' ↗' : ''}</span>
                  `;
                  return m.pid
                    ? `<button type="button" class="info-museum-card info-museum-card--link" data-pid="${m.pid}">${inner}</button>`
                    : `<div class="info-museum-card">${inner}</div>`;
                }).join('')}
              </div>
            </div>

            <!-- Selected Artists & Performances -->
            <div class="info-collab-block">
              <h3 class="info-collab-block__title">${isZh ? 'SELECTED ARTISTS & PERFORMANCES · 合作艺人及演出' : 'SELECTED ARTISTS & PERFORMANCES'}</h3>
              <div class="info-artist-featured">
                ${featuredArtists.map((a) => {
                  const content = `
                    <span class="info-artist-row__primary">${a.zh}</span>
                    ${a.en ? `<span class="info-artist-row__sep">/</span><span class="info-artist-row__secondary">${a.en}</span>` : ''}
                    ${a.pid ? '<span class="info-artist-row__arrow" aria-hidden="true">↗</span>' : ''}
                  `;
                  return a.pid
                    ? `<button type="button" class="info-artist-row info-artist-row--link" data-pid="${a.pid}">${content}</button>`
                    : `<div class="info-artist-row">${content}</div>`;
                }).join('')}
              </div>

              <div class="info-artist-more">
                ${moreArtists.map(renderChip).join('')}
              </div>
            </div>
          </div>
        </section>

        <!-- 04 / CONTACT & INQUIRIES -->
        <section class="info-section info-contact-bar">
          <div class="info-contact-bar__left">
            <div class="info-section__idx">04 / ${App.t('infoContactTitle')}</div>
            <p class="info-contact-note">${App.t('infoContactNote')}</p>
          </div>
          <div class="info-contact-bar__right">
            <a class="info-email-link" href="mailto:${contactEmail}">${contactEmail}</a>
            <button class="pill-btn info-copy-btn" id="info-copy-btn" type="button">${App.t('infoCopyEmail')}</button>
          </div>
        </section>

        <footer class="info-foot">
          <span>© 2026 · HUD CHEN 陈喆</span>
          <span>${App.t('infoDemoFoot')}</span>
        </footer>
      </div>
    `;

    // 1. Expandable Full Bio Toggle (collapsed by default)
    const bioAcc = document.getElementById('info-bio-accordion');
    const bioBtn = document.getElementById('info-bio-toggle');
    const bioDrawer = document.getElementById('info-bio-drawer');
    if (bioAcc && bioBtn && bioDrawer) {
      bioBtn.addEventListener('click', () => {
        const next = !bioAcc.classList.contains('is-open');
        bioAcc.classList.toggle('is-open', next);
        bioBtn.setAttribute('aria-expanded', String(next));
        bioDrawer.setAttribute('aria-hidden', String(!next));
        const icon = bioBtn.querySelector('.info-bio-toggle__icon');
        const txt = bioBtn.querySelector('.info-bio-toggle__text');
        if (icon) icon.textContent = next ? '−' : '+';
        if (txt) txt.textContent = next ? App.t('infoCollapseBio') : App.t('infoExpandBio');
      });
    }

    // 2. Interactive 02 / WHAT I DO Orbital Nodes
    const orbitPlate = document.getElementById('info-orbit-plate');
    const orbitGroups = orbitPlate ? Array.from(orbitPlate.querySelectorAll('.info-orbit-group')) : [];
    const nodeEls = orbitPlate ? Array.from(orbitPlate.querySelectorAll('.info-orbit-node')) : [];
    const tagEl = document.getElementById('info-orbit-tag');
    const titleEl = document.getElementById('info-orbit-title');
    const descEl = document.getElementById('info-orbit-desc');

    function selectOrbitNode(idx) {
      const nd = orbitNodes[idx] || orbitNodes[0];
      nodeEls.forEach((el, i) => el.classList.toggle('is-active', i === idx));
      orbitGroups.forEach((g) => g.classList.toggle('is-active', Number(g.dataset.orbit) === nd.orbit));
      if (tagEl) tagEl.textContent = `0${idx + 1} / ${nd.label}`;
      if (titleEl) titleEl.textContent = isZh ? nd.zhTitle : nd.enTitle;
      if (descEl) descEl.textContent = isZh ? nd.zhDesc : nd.enDesc;
    }

    nodeEls.forEach((el, idx) => {
      el.addEventListener('mouseenter', () => selectOrbitNode(idx));
      el.addEventListener('click', () => selectOrbitNode(idx));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectOrbitNode(idx);
        }
      });
    });
    selectOrbitNode(2); // Default focus: FILM

    // 3. Direct Archive Cross-Links from Collaborations
    rootEl.querySelectorAll('[data-pid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-pid');
        if (pid) window.location.hash = `#project/${pid}`;
      });
    });

    // 4. Copy Email Interaction
    const copyBtn = document.getElementById('info-copy-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(contactEmail).catch(() => {});
        }
        copyBtn.textContent = App.t('infoCopied');
        setTimeout(() => {
          copyBtn.textContent = App.t('infoCopyEmail');
        }, 2000);
      });
    }
  }

  return { init, render, getProfile };
})();
