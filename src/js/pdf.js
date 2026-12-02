/* ============================================================================
   CLIENT-SIDE 9:16 PORTRAIT PORTFOLIO PDF BUILDER (ZERO-DEPENDENCY)
   Canvas 2D fixed editorial templates -> JPEG -> hand-assembled PDF 1.4
   ============================================================================ */
App.PDF = (() => {
  const PAGE_W = 1080;
  const PAGE_H = 1920;
  const SCALE = 1.25; // 1350 x 2400 raster
  const RASTER_W = Math.round(PAGE_W * SCALE);
  const RASTER_H = Math.round(PAGE_H * SCALE);
  const MEDIA_W = 540;
  const MEDIA_H = 960;
  const JPEG_QUALITY = 0.88;
  const STORAGE_KEY = 'hud_pdf_sel_v1';

  const DISPLAY = '"Space Grotesk", "Noto Sans SC", -apple-system, sans-serif';
  const SANS = '"Inter", "Noto Sans SC", -apple-system, sans-serif';
  const MONO = '"JetBrains Mono", "Noto Sans SC", ui-monospace, monospace';
  const CJK = '"Noto Sans SC", "Inter", sans-serif';

  const COLORS = {
    paper: '#f3f4ef',
    surface: '#e9ebe4',
    acid: '#c5f71c',
    ink: '#0b0d09',
    muted: 'rgba(11, 13, 9, 0.56)',
    mutedAcid: 'rgba(11, 13, 9, 0.64)',
    hairline: 'rgba(11, 13, 9, 0.14)',
    hairlineAcid: 'rgba(11, 13, 9, 0.2)',
    goldDeep: '#9a7322'
  };

  const LAYOUTS = {
    feature: {
      name: 'feature',
      slots: [
        [0, 120, 1080, 608],
        [72, 1300, 460, 259],
        [548, 1300, 460, 259],
        [72, 1575, 460, 259],
        [548, 1575, 460, 259]
      ],
      textRect: { x: 72, y: 772, w: 936, h: 500 },
      maxDescLines: 6,
      showCredits: false
    },
    stack: {
      name: 'stack',
      slots: [
        [72, 150, 936, 624],
        [72, 790, 301.33, 226],
        [389.33, 790, 301.33, 226],
        [706.67, 790, 301.33, 226]
      ],
      textRect: { x: 72, y: 1062, w: 936, h: 770 },
      maxDescLines: 8,
      showCredits: true
    },
    solo: {
      name: 'solo',
      slots: [
        [72, 150, 612, 816],
        [700, 150, 308, 400],
        [700, 566, 308, 400]
      ],
      textRect: { x: 72, y: 1012, w: 936, h: 820 },
      maxDescLines: 9,
      showCredits: true
    }
  };

  const MEDIA_IMG_RE = /^media\/.+\.(webp|jpe?g|png|avif)$/i;
  const TOKEN_RE = /[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+|\s+/g;
  const NO_START_RE = /^[，。、：；！？）」》”.,:;!?)]$/;

  let modalEl = null;
  let openBtn = null;
  let selectedIds = new Set();
  let selectionLoaded = false;
  let pdfLang = null;
  let busy = false;
  let debugUrls = [];
  const imgCache = new Map();

  function isDebug() {
    return typeof location !== 'undefined' && location.search.includes('debug=1');
  }

  function L(val, lang) {
    if (!val) return '';
    if (typeof val === 'string') return val;
    return val[lang] || val.en || val.zh || '';
  }

  function T(key, lang) {
    const dict = I18N[lang] || I18N.en;
    return dict[key] || key;
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- SELECTION PERSISTENCE ---------- */
  function loadSelection() {
    const visible = App.getVisibleProjects();
    const validIds = new Set(visible.map((p) => p.id));
    if (!selectionLoaded) {
      selectionLoaded = true;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw !== null) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            selectedIds = new Set(parsed.filter((id) => validIds.has(id)));
            return;
          }
        }
      } catch (_) {}
      selectedIds = new Set(validIds);
    } else {
      selectedIds.forEach((id) => {
        if (!validIds.has(id)) selectedIds.delete(id);
      });
    }
  }

  function saveSelection() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(selectedIds)));
    } catch (_) {}
  }

  /* ---------- FONT LOADING & CANVAS HELPERS ---------- */
  async function ensureFonts(pageText) {
    if (!document.fonts || !document.fonts.load) return;
    const sample = (pageText || 'HUD 陈喆').slice(0, 4000);
    const specs = [
      '400 24px "Space Grotesk"',
      '500 24px "Space Grotesk"',
      '700 24px "Space Grotesk"',
      '400 24px "Inter"',
      '500 24px "Inter"',
      '600 24px "Inter"',
      '400 20px "JetBrains Mono"',
      '500 20px "JetBrains Mono"',
      '400 24px "Noto Sans SC"',
      '500 24px "Noto Sans SC"',
      '700 24px "Noto Sans SC"',
      '900 24px "Noto Sans SC"'
    ];
    try {
      await Promise.all(specs.map((sp) => document.fonts.load(sp, sample)));
    } catch (_) {}
  }

  function loadImage(url) {
    if (!url) return Promise.resolve(null);
    const resolved = App.resolveMediaUrl(url);
    if (!resolved) return Promise.resolve(null);
    if (imgCache.has(resolved)) return imgCache.get(resolved);
    const p = new Promise((resolve) => {
      const img = new Image();
      if (/^https?:/i.test(resolved) && typeof location !== 'undefined' && !resolved.startsWith(location.origin)) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (img.decode) {
          img.decode().then(() => resolve(img)).catch(() => resolve(img));
        } else {
          resolve(img);
        }
      };
      img.onerror = () => resolve(null);
      img.src = resolved;
    });
    imgCache.set(resolved, p);
    return p;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawCover(ctx, img, x, y, w, h, focusY = 0.5) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      ctx.fillStyle = COLORS.surface;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
      return;
    }
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const boxAspect = w / h;
    const imgAspect = iw / ih;
    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (imgAspect > boxAspect) {
      sw = ih * boxAspect;
      sx = (iw - sw) * 0.5;
    } else {
      sh = iw / boxAspect;
      sy = (ih - sh) * focusY;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    const raw = String(text || '').replace(/\r\n/g, '\n').trim();
    if (!raw) return [];
    const paragraphs = raw.split('\n');
    const lines = [];

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const para = paragraphs[pIdx].trim();
      if (!para) continue;
      const tokens = para.match(TOKEN_RE) || [];
      let cur = '';

      const pushToken = (tok) => {
        if (!cur && /^\s+$/.test(tok)) return;
        const candidate = cur + tok;
        if (ctx.measureText(candidate).width <= maxW) {
          cur = candidate;
          return;
        }
        // Forbidden line-start punctuation: pull last char down with tok if possible
        if (NO_START_RE.test(tok) && cur.length > 1) {
          const prev = cur.slice(0, -1).trimEnd();
          const carried = cur.slice(-1) + tok;
          if (prev && ctx.measureText(carried).width <= maxW) {
            lines.push(prev);
            cur = carried;
            return;
          }
        }
        if (cur) {
          lines.push(cur.trimEnd());
          cur = '';
          if (/^\s+$/.test(tok)) return;
        }
        if (ctx.measureText(tok).width <= maxW) {
          cur = tok;
          return;
        }
        // Break over-long single token by character
        const chars = Array.from(tok);
        for (let ci = 0; ci < chars.length; ci++) {
          const ch = chars[ci];
          if (cur && ctx.measureText(cur + ch).width > maxW) {
            lines.push(cur);
            cur = ch;
          } else {
            cur += ch;
          }
        }
      };

      for (let t = 0; t < tokens.length; t++) {
        pushToken(tokens[t]);
      }
      if (cur.trimEnd()) lines.push(cur.trimEnd());
    }

    if (maxLines && maxLines > 0 && lines.length > maxLines) {
      const out = lines.slice(0, maxLines);
      let last = out[maxLines - 1].trimEnd();
      while (last.length > 0 && ctx.measureText(last + '…').width > maxW) {
        last = last.slice(0, -1).trimEnd();
      }
      out[maxLines - 1] = last + '…';
      return out;
    }
    return lines;
  }

  function ellipsizeLine(ctx, text, maxW) {
    const str = String(text || '').trim();
    if (!str) return '';
    if (ctx.measureText(str).width <= maxW) return str;
    let s = str;
    while (s.length > 0 && ctx.measureText(s + '…').width > maxW) {
      s = s.slice(0, -1).trimEnd();
    }
    return s + '…';
  }

  /* ---------- IMAGE PICKING & LAYOUT SELECTION ---------- */
  function collectCandidates(p) {
    const seen = new Set();
    const out = [];
    const add = (val) => {
      if (typeof val === 'string' && MEDIA_IMG_RE.test(val) && !seen.has(val)) {
        seen.add(val);
        out.push(val);
      }
    };
    if (p.coverUrl) add(p.coverUrl);

    const walk = (node) => {
      if (!node) return;
      if (typeof node === 'string') {
        add(node);
        return;
      }
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) walk(node[i]);
        return;
      }
      if (typeof node === 'object') {
        const keys = Object.keys(node);
        for (let i = 0; i < keys.length; i++) walk(node[keys[i]]);
      }
    };
    if (Array.isArray(p.blocks)) walk(p.blocks);
    return out;
  }

  function pickImages(p, n) {
    if (p.pdf && Array.isArray(p.pdf.images) && p.pdf.images.length) {
      return p.pdf.images.slice(0, n);
    }
    const candidates = collectCandidates(p);
    if (!candidates.length) return [];
    const hero = candidates[0];
    const rest = candidates.slice(1);
    const need = n - 1;
    if (need <= 0 || !rest.length) return [hero];
    if (rest.length <= need) return [hero].concat(rest);

    const picked = [hero];
    for (let i = 0; i < need; i++) {
      const idx = Math.floor(((i + 0.5) * rest.length) / need);
      picked.push(rest[Math.min(rest.length - 1, idx)]);
    }
    return picked;
  }

  function chooseLayout(p) {
    const customImgs = p.pdf && Array.isArray(p.pdf.images) && p.pdf.images.length ? p.pdf.images : null;
    const availCount = customImgs ? customImgs.length : collectCandidates(p).length;

    let key;
    if (p.pdf && p.pdf.layout && LAYOUTS[p.pdf.layout]) {
      key = p.pdf.layout;
    } else if ((p.aspect || 1.778) < 1.25) {
      key = 'solo';
    } else if (p.cat === 'film') {
      key = 'feature';
    } else {
      key = 'stack';
    }

    if (key === 'feature' && availCount < 5) key = 'stack';
    if (key === 'stack' && availCount < 4) key = 'solo';
    return LAYOUTS[key];
  }

  function getProjectDesc(p, lang) {
    const direct = L(p.desc, lang);
    if (direct && direct.trim()) return direct.trim();
    if (Array.isArray(p.blocks)) {
      for (let i = 0; i < p.blocks.length; i++) {
        const b = p.blocks[i];
        if (b && b.type === 'chapter' && Array.isArray(b.columns) && b.columns.length) {
          const fallback = L(b.columns[0], lang);
          if (fallback && fallback.trim()) return fallback.trim();
        }
      }
    }
    return '';
  }

  /* ---------- PAGE 1: PROFILE PAGE (ACID) ---------- */
  async function drawProfilePage(ctx, lang, workCount) {
    const profile = App.Info && App.Info.getProfile ? App.Info.getProfile() : {
      bio: { zh: [], en: [] },
      portrait: 'media/info/hud-portrait.webp',
      disciplines: [],
      brands: [],
      artists: []
    };

    const yearStr = String(new Date().getFullYear());
    const bioLead = T('infoBioLead', lang);
    const bioBody = T('infoBioBody', lang);
    const bioParas = (profile.bio && (profile.bio[lang] || profile.bio.en || profile.bio.zh)) || [];
    const collabStr = (profile.brands || []).concat(profile.artists || []).join(' / ');
    const countLabel = lang === 'zh' ? `精选作品 ${workCount} 部` : `${workCount} SELECTED WORKS`;

    const pageText = [
      'HUD CHEN · 陈喆',
      `PORTFOLIO · ${yearStr}`,
      'HUD. 陈 喆 DIRECTOR & VISUAL ARTIST',
      'FILM · MV · LIVE · SPACE',
      'Somewhere between image, sound and space.',
      '游走于影像、声音与空间之间。',
      bioLead,
      bioBody,
      bioParas.join(' '),
      'WHAT I DO SELECTED COLLABORATIONS',
      (profile.disciplines || []).map((d) => `${d.label} ${lang === 'zh' ? d.zhTitle : d.enTitle}`).join(' '),
      collabStr,
      countLabel
    ].join(' ');

    const [portraitImg] = await Promise.all([
      loadImage(profile.portrait),
      ensureFonts(pageText)
    ]);

    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.textBaseline = 'alphabetic';

    // Acid background
    ctx.fillStyle = COLORS.acid;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Header row (y = 96, hairline y = 124)
    ctx.fillStyle = COLORS.ink;
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('HUD CHEN · 陈喆', 72, 96);
    ctx.textAlign = 'right';
    ctx.fillText(`PORTFOLIO · ${yearStr}`, 1008, 96);

    ctx.strokeStyle = COLORS.hairlineAcid;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(72, 124);
    ctx.lineTo(1008, 124);
    ctx.stroke();

    // Big Display Monogram
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 230px ${DISPLAY}`;
    ctx.fillText('HUD.', 64, 365);

    ctx.font = `900 120px ${CJK}`;
    ctx.fillText('陈 喆', 72, 498);

    ctx.font = `500 24px ${MONO}`;
    ctx.fillStyle = COLORS.mutedAcid;
    ctx.fillText('DIRECTOR & VISUAL ARTIST', 72, 550);

    // Poetic Statement (y ~ 600–780)
    ctx.fillStyle = COLORS.ink;
    ctx.font = `500 46px ${DISPLAY}`;
    const stmtLines = wrapLines(ctx, 'Somewhere between image, sound and space.', 936, 2);
    let sy = 632;
    for (let i = 0; i < stmtLines.length; i++) {
      ctx.fillText(stmtLines[i], 72, sy);
      sy += 56;
    }

    ctx.font = `700 34px ${CJK}`;
    ctx.fillText('游走于影像、声音与空间之间。', 72, Math.min(762, sy + 12));

    ctx.strokeStyle = COLORS.hairlineAcid;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(72, 790);
    ctx.lineTo(1008, 790);
    ctx.stroke();

    // Two Columns from y = 820
    // Left Bio Column (72, 820, 468, ~560 -> maxY 1388)
    const leftX = 72;
    const leftW = 468;
    const leftMaxY = 1388;
    let by = 820;

    ctx.fillStyle = COLORS.ink;
    ctx.font = `600 30px ${SANS}`;
    const leadLines = wrapLines(ctx, bioLead, leftW, 2);
    for (let i = 0; i < leadLines.length; i++) {
      by += 34;
      ctx.fillText(leadLines[i], leftX, by);
    }

    by += 14;
    ctx.font = `500 23px ${SANS}`;
    const bodyLines = wrapLines(ctx, bioBody, leftW, 4);
    for (let i = 0; i < bodyLines.length; i++) {
      by += 33;
      if (by <= leftMaxY) ctx.fillText(bodyLines[i], leftX, by);
    }

    by += 18;
    ctx.font = `400 22px ${SANS}`;
    ctx.fillStyle = 'rgba(11, 13, 9, 0.84)';
    for (let pIdx = 0; pIdx < bioParas.length; pIdx++) {
      const pLines = wrapLines(ctx, bioParas[pIdx], leftW, 0);
      const neededH = pLines.length * 34;
      if (by + neededH > leftMaxY) break;
      for (let li = 0; li < pLines.length; li++) {
        by += 34;
        ctx.fillText(pLines[li], leftX, by);
      }
      by += 14;
    }

    // Right Portrait (580, 820, 428, 570) with focusY = 0.3
    drawCover(ctx, portraitImg, 580, 820, 428, 570, 0.3);

    // WHAT I DO at y = 1440 (2 cols x 3 rows)
    ctx.strokeStyle = COLORS.hairlineAcid;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(72, 1412);
    ctx.lineTo(1008, 1412);
    ctx.stroke();

    ctx.fillStyle = COLORS.mutedAcid;
    ctx.font = `500 16px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('WHAT I DO', 72, 1444);

    const disciplines = (profile.disciplines || []).slice(0, 6);
    const dColW = (936 - 36) / 2;
    const dRowH = 58;
    const dStartY = 1474;
    for (let i = 0; i < disciplines.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const dx = 72 + col * (dColW + 36);
      const dy = dStartY + row * dRowH;
      const item = disciplines[i];
      ctx.fillStyle = COLORS.mutedAcid;
      ctx.font = `500 16px ${MONO}`;
      ctx.fillText(item.label, dx, dy);
      ctx.fillStyle = COLORS.ink;
      ctx.font = `600 22px ${SANS}`;
      const dTitle = lang === 'zh' ? item.zhTitle : item.enTitle;
      ctx.fillText(ellipsizeLine(ctx, dTitle, dColW), dx, dy + 28);
    }

    // SELECTED COLLABORATIONS at y ~ 1660
    ctx.strokeStyle = COLORS.hairlineAcid;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(72, 1648);
    ctx.lineTo(1008, 1648);
    ctx.stroke();

    ctx.fillStyle = COLORS.mutedAcid;
    ctx.font = `500 16px ${MONO}`;
    ctx.fillText('SELECTED COLLABORATIONS', 72, 1678);

    ctx.fillStyle = COLORS.ink;
    ctx.font = `400 20px ${SANS}`;
    const collabLines = wrapLines(ctx, collabStr, 936, 3);
    for (let i = 0; i < collabLines.length; i++) {
      ctx.fillText(collabLines[i], 72, 1712 + i * 30);
    }

    // Bottom Bar at y ~ 1850
    ctx.strokeStyle = COLORS.hairlineAcid;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(72, 1808);
    ctx.lineTo(1008, 1808);
    ctx.stroke();

    ctx.fillStyle = COLORS.ink;
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('FILM · MV · LIVE · SPACE', 72, 1856);

    ctx.textAlign = 'right';
    ctx.fillText(countLabel, 1008, 1856);
    ctx.textAlign = 'left';
  }

  /* ---------- WORK PAGE (GALLERY PAPER) ---------- */
  async function drawWorkPage(ctx, proj, lang, pageNum, totalPages) {
    const layout = chooseLayout(proj);
    const urls = pickImages(proj, layout.slots.length);

    const catKey = { film: 'catFilm', stage: 'catStage', exp: 'catExp' }[proj.cat] || 'catFilm';
    const catName = T(catKey, lang);
    const awards = App.getAwards(proj);
    const awardStr = awards.length
      ? '✦ ' + [awards[0].year, L(awards[0].festival, lang), L(awards[0].honor, lang)].filter(Boolean).join(' · ')
      : '';
    const mainTitle = proj[lang] || proj.en || proj.zh || '';
    const otherLang = lang === 'zh' ? 'en' : 'zh';
    const altTitle = proj[otherLang] || '';
    const showAlt = altTitle && altTitle.trim().toLowerCase() !== mainTitle.trim().toLowerCase();
    const roleList = (proj.roles && (proj.roles[lang] || proj.roles.en || proj.roles.zh)) || [];
    const rolesStr = roleList.length ? `${T('metaRoles', lang)} — ${roleList.join(' · ')}` : '';
    const descStr = getProjectDesc(proj, lang);
    const catLabelStr = L(proj.catLabel, lang);
    const credits = Array.isArray(proj.credits)
      ? proj.credits.map((c) => ({ label: L(c.label, lang), value: L(c.value, lang) })).filter((c) => c.label || c.value)
      : [];

    const pageText = [
      'HUD CHEN — PORTFOLIO',
      'HUD CHEN · 陈喆',
      catName,
      String(proj.year || ''),
      awardStr,
      mainTitle,
      showAlt ? altTitle : '',
      rolesStr,
      descStr,
      catLabelStr,
      credits.slice(0, 6).map((c) => `${c.label} ${c.value}`).join(' ')
    ].join(' ');

    const [loadedImgs] = await Promise.all([
      Promise.all(layout.slots.map((_, i) => loadImage(urls[i] || ''))),
      ensureFonts(pageText)
    ]);

    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.textBaseline = 'alphabetic';

    // Gallery paper background
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Header at y = 72
    ctx.fillStyle = COLORS.muted;
    ctx.font = `500 18px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('HUD CHEN — PORTFOLIO', 72, 72);
    ctx.textAlign = 'right';
    const pgLabel = `${String(pageNum).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`;
    ctx.fillText(pgLabel, 1008, 72);
    ctx.textAlign = 'left';

    // Image slots
    for (let i = 0; i < layout.slots.length; i++) {
      const [sx, sy, sw, sh] = layout.slots[i];
      drawCover(ctx, loadedImgs[i], sx, sy, sw, sh, 0.5);
    }

    // Text block inside layout.textRect
    const tr = layout.textRect;
    const maxY = tr.y + tr.h;
    let curY = tr.y;

    // 1. Acid pill with category name + year beside it
    ctx.font = `500 18px ${MONO}`;
    const pillText = catName.toUpperCase();
    const pillTextW = ctx.measureText(pillText).width;
    const pillW = Math.ceil(pillTextW + 28);
    const pillH = 34;

    roundRectPath(ctx, tr.x, curY, pillW, pillH, 17);
    ctx.fillStyle = COLORS.acid;
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(pillText, tr.x + 14, curY + 23);

    if (proj.year) {
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(String(proj.year), tr.x + pillW + 16, curY + 23);
    }
    curY += pillH + 16;

    // 2. Award line if awarded
    if (awardStr) {
      ctx.fillStyle = COLORS.goldDeep;
      ctx.font = `500 18px ${MONO}`;
      ctx.fillText(ellipsizeLine(ctx, awardStr, tr.w), tr.x, curY + 18);
      curY += 30;
    }

    // 3. Main Title (64px down to 40px by 2px steps until <=2 lines)
    let titleSize = 64;
    let titleLines = [];
    while (titleSize >= 40) {
      ctx.font = `700 ${titleSize}px ${DISPLAY}`;
      titleLines = wrapLines(ctx, mainTitle, tr.w, 0);
      if (titleLines.length <= 2) break;
      titleSize -= 2;
    }
    ctx.font = `700 ${titleSize}px ${DISPLAY}`;
    titleLines = wrapLines(ctx, mainTitle, tr.w, 2);
    const titleLH = Math.round(titleSize * 1.15);
    ctx.fillStyle = COLORS.ink;
    for (let i = 0; i < titleLines.length; i++) {
      curY += titleLH;
      ctx.fillText(titleLines[i], tr.x, curY - Math.round(titleLH * 0.14));
    }
    curY += 8;

    // 4. Other-language title
    if (showAlt && curY + 34 <= maxY) {
      ctx.font = `400 26px ${SANS}`;
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(ellipsizeLine(ctx, altTitle, tr.w), tr.x, curY + 26);
      curY += 38;
    }

    // 5. Roles
    if (rolesStr && curY + 28 <= maxY) {
      ctx.font = `500 18px ${MONO}`;
      ctx.fillStyle = 'rgba(11, 13, 9, 0.72)';
      const rText = lang === 'en' ? rolesStr.toUpperCase() : rolesStr;
      ctx.fillText(ellipsizeLine(ctx, rText, tr.w), tr.x, curY + 18);
      curY += 30;
    }

    // 6. Hairline
    if (curY + 22 <= maxY) {
      curY += 6;
      ctx.strokeStyle = COLORS.hairline;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tr.x, curY);
      ctx.lineTo(tr.x + tr.w, curY);
      ctx.stroke();
      curY += 20;
    }

    // 7. Description
    const descLH = 40;
    if (descStr && curY + descLH <= maxY) {
      ctx.font = `400 25px ${SANS}`;
      ctx.fillStyle = 'rgba(11, 13, 9, 0.88)';
      let availForDesc = maxY - curY;
      // On stack/solo with credits, preserve room for at least 1 credit row if comfortable
      if (layout.showCredits && credits.length && availForDesc > descLH * 4 + 86) {
        availForDesc -= 86;
      }
      const allowedLines = Math.min(layout.maxDescLines, Math.floor(availForDesc / descLH));
      if (allowedLines > 0) {
        const descLines = wrapLines(ctx, descStr, tr.w, allowedLines);
        for (let i = 0; i < descLines.length; i++) {
          ctx.fillText(descLines[i], tr.x, curY + 28);
          curY += descLH;
        }
      }
    }

    // 8. Credits (stack & solo)
    if (layout.showCredits && credits.length) {
      const capped = credits.slice(0, 6);
      const colW = (tr.w - 36) / 2;
      const rowH = 58;
      if (curY + 26 + rowH <= maxY) {
        curY += 12;
        ctx.strokeStyle = COLORS.hairline;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tr.x, curY);
        ctx.lineTo(tr.x + tr.w, curY);
        ctx.stroke();
        curY += 16;

        const maxRows = Math.min(Math.ceil(capped.length / 2), Math.floor((maxY - curY) / rowH));
        for (let r = 0; r < maxRows; r++) {
          const rowY = curY + r * rowH;
          for (let c = 0; c < 2; c++) {
            const idx = r * 2 + c;
            if (idx >= capped.length) break;
            const item = capped[idx];
            const cx = tr.x + c * (colW + 36);
            ctx.font = `500 14px ${MONO}`;
            ctx.fillStyle = COLORS.muted;
            ctx.fillText(ellipsizeLine(ctx, item.label.toUpperCase(), colW), cx, rowY + 15);
            ctx.font = `500 20px ${SANS}`;
            ctx.fillStyle = COLORS.ink;
            ctx.fillText(ellipsizeLine(ctx, item.value, colW), cx, rowY + 42);
          }
        }
      }
    }

    // Footer at y = 1880
    ctx.strokeStyle = COLORS.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(72, 1848);
    ctx.lineTo(1008, 1848);
    ctx.stroke();

    ctx.fillStyle = COLORS.muted;
    ctx.font = `400 16px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('HUD CHEN · 陈喆', 72, 1880);
    if (catLabelStr) {
      ctx.textAlign = 'right';
      ctx.fillText(ellipsizeLine(ctx, catLabelStr, 520), 1008, 1880);
      ctx.textAlign = 'left';
    }

    return layout.name;
  }

  /* ---------- CANVAS -> JPEG & PDF 1.4 WRITER ---------- */
  function canvasToJpegBytes(canvas, quality) {
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('toBlob returned null'));
            return;
          }
          blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject);
        }, 'image/jpeg', quality);
      } catch (err) {
        reject(err);
      }
    });
  }

  function buildPdf(pages) {
    const encoder = new TextEncoder();
    const chunks = [];
    let byteOffset = 0;

    const pushStr = (str) => {
      const u8 = encoder.encode(str);
      chunks.push(u8);
      byteOffset += u8.length;
    };
    const pushBytes = (u8) => {
      chunks.push(u8);
      byteOffset += u8.length;
    };

    const totalObjs = 3 + pages.length * 3;
    const offsets = new Array(totalObjs + 1).fill(0);

    // Header + binary marker comment
    pushStr('%PDF-1.4\n');
    pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    // 1: Catalog
    offsets[1] = byteOffset;
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // 2: Pages
    const kids = pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ');
    offsets[2] = byteOffset;
    pushStr(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>\nendobj\n`);

    // 3: Info
    offsets[3] = byteOffset;
    pushStr('3 0 obj\n<< /Title (HUD Chen Portfolio) /Author (HUD Chen) >>\nendobj\n');

    // Per-page objects
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      const pageObj = 4 + i * 3;
      const contentObj = 5 + i * 3;
      const imgObj = 6 + i * 3;

      const contentStr = `q ${MEDIA_W} 0 0 ${MEDIA_H} 0 0 cm /Im${i} Do Q\n`;
      const contentBytes = encoder.encode(contentStr);

      offsets[pageObj] = byteOffset;
      pushStr(
        `${pageObj} 0 obj\n` +
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${MEDIA_W} ${MEDIA_H}] ` +
        `/Resources << /XObject << /Im${i} ${imgObj} 0 R >> >> ` +
        `/Contents ${contentObj} 0 R >>\nendobj\n`
      );

      offsets[contentObj] = byteOffset;
      pushStr(`${contentObj} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
      pushBytes(contentBytes);
      pushStr('\nendstream\nendobj\n');

      offsets[imgObj] = byteOffset;
      pushStr(
        `${imgObj} 0 obj\n` +
        `<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>\nstream\n`
      );
      pushBytes(pg.bytes);
      pushStr('\nendstream\nendobj\n');
    }

    // XRef table
    const xrefOffset = byteOffset;
    pushStr(`xref\n0 ${totalObjs + 1}\n`);
    pushStr('0000000000 65535 f \n');
    for (let n = 1; n <= totalObjs; n++) {
      pushStr(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
    }

    pushStr(
      `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R /Info 3 0 R >>\n` +
      `startxref\n${xrefOffset}\n%%EOF\n`
    );

    return new Blob(chunks, { type: 'application/pdf' });
  }

  function clearDebugUrls() {
    debugUrls.forEach((u) => {
      try { URL.revokeObjectURL(u); } catch (_) {}
    });
    debugUrls = [];
  }

  function formatDateStamp() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
  }

  /* ---------- GENERATION ORCHESTRATOR ---------- */
  async function generate() {
    if (busy) return;
    const uiLang = App.state.lang;
    const targetLang = pdfLang || uiLang;
    const visible = App.getVisibleProjects();
    const chosen = visible.filter((p) => selectedIds.has(p.id));
    if (!chosen.length) return;

    busy = true;
    clearDebugUrls();
    const existingStrip = modalEl && modalEl.querySelector('.pdf-debug-strip');
    if (existingStrip) existingStrip.remove();

    const genBtn = modalEl.querySelector('#pdf-gen-btn');
    const statusEl = modalEl.querySelector('#pdf-status');
    const barFill = modalEl.querySelector('#pdf-progress-fill');
    if (genBtn) genBtn.disabled = true;

    const totalPages = chosen.length + 1;
    const canvas = document.createElement('canvas');
    canvas.width = RASTER_W;
    canvas.height = RASTER_H;
    const ctx = canvas.getContext('2d');

    const pages = [];
    const debugMeta = [];

    const setProgress = (idx, text) => {
      const pct = Math.round((idx / totalPages) * 100);
      if (barFill) barFill.style.width = `${pct}%`;
      if (statusEl) {
        statusEl.classList.remove('is-error');
        statusEl.textContent = text;
      }
    };

    try {
      // Page 1: Profile
      setProgress(0, `${T('pdfWorking', uiLang)} 1 / ${totalPages}…`);
      await new Promise((r) => setTimeout(r, 0));
      await drawProfilePage(ctx, targetLang, chosen.length);
      const p1Bytes = await canvasToJpegBytes(canvas, JPEG_QUALITY);
      pages.push({ bytes: p1Bytes, w: RASTER_W, h: RASTER_H });
      debugMeta.push('01 · PROFILE');

      // Work pages in website order
      for (let i = 0; i < chosen.length; i++) {
        const pageNum = i + 2;
        setProgress(i + 1, `${T('pdfWorking', uiLang)} ${pageNum} / ${totalPages}…`);
        await new Promise((r) => setTimeout(r, 0));
        const layoutName = await drawWorkPage(ctx, chosen[i], targetLang, pageNum, totalPages);
        const bytes = await canvasToJpegBytes(canvas, JPEG_QUALITY);
        pages.push({ bytes, w: RASTER_W, h: RASTER_H });
        debugMeta.push(`${String(pageNum).padStart(2, '0')} · ${chosen[i].id} (${layoutName})`);
      }

      setProgress(totalPages, T('pdfDone', uiLang));
      const blob = buildPdf(pages);
      const filename = `HUD-Chen-Portfolio-${targetLang.toUpperCase()}-${formatDateStamp()}.pdf`;
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => {
        try { URL.revokeObjectURL(dlUrl); } catch (_) {}
      }, 6000);

      // Debug thumbnail strip when ?debug=1
      if (isDebug() && modalEl) {
        const bodyEl = modalEl.querySelector('.pdf-modal__body');
        if (bodyEl) {
          const strip = document.createElement('div');
          strip.className = 'pdf-debug-strip';
          pages.forEach((pg, idx) => {
            const url = URL.createObjectURL(new Blob([pg.bytes], { type: 'image/jpeg' }));
            debugUrls.push(url);
            const fig = document.createElement('figure');
            fig.className = 'pdf-debug-thumb';
            fig.innerHTML = `<img src="${url}" alt="${escHtml(debugMeta[idx])}" /><figcaption>${escHtml(debugMeta[idx])}</figcaption>`;
            strip.appendChild(fig);
          });
          bodyEl.prepend(strip);
          bodyEl.scrollTop = 0;
        }
      }
    } catch (err) {
      const msg = String((err && (err.name || err.message)) || '');
      const isSecurity = /SecurityError|tainted|cross-origin/i.test(msg);
      if (statusEl) {
        statusEl.classList.add('is-error');
        statusEl.textContent = isSecurity ? T('pdfErrFile', uiLang) : T('pdfErrGeneric', uiLang);
      }
      console.error('PDF generation error:', err);
    } finally {
      busy = false;
      updateModalCounts();
    }
  }

  /* ---------- MODAL RENDERING & EVENTS ---------- */
  function updateModalCounts() {
    if (!modalEl) return;
    const uiLang = App.state.lang;
    const visible = App.getVisibleProjects();
    const selCount = visible.filter((p) => selectedIds.has(p.id)).length;
    const total = visible.length;

    const countEl = modalEl.querySelector('#pdf-count-label');
    if (countEl) {
      countEl.textContent = `${T('pdfSelected', uiLang)} ${selCount} / ${total}`;
    }

    const genBtn = modalEl.querySelector('#pdf-gen-btn');
    if (genBtn) {
      const pagesCount = selCount > 0 ? selCount + 1 : 0;
      genBtn.textContent = selCount > 0
        ? `${T('pdfGenerate', uiLang)} (${pagesCount} ${T('pdfPages', uiLang)})`
        : T('pdfGenerate', uiLang);
      genBtn.disabled = busy || selCount === 0;
    }

    modalEl.querySelectorAll('.pdf-card').forEach((card) => {
      const id = card.dataset.pid;
      const checked = selectedIds.has(id);
      card.classList.toggle('is-selected', checked);
      const cb = card.querySelector('input[type="checkbox"]');
      if (cb) cb.checked = checked;
    });
  }

  function renderModal() {
    if (!modalEl) return;
    loadSelection();
    const uiLang = App.state.lang;
    if (!pdfLang) pdfLang = uiLang;

    const visible = App.getVisibleProjects();
    const sections = [
      { cat: 'film', key: 'catFilm' },
      { cat: 'stage', key: 'catStage' },
      { cat: 'exp', key: 'catExp' }
    ].map((sec) => ({
      cat: sec.cat,
      label: T(sec.key, uiLang),
      items: visible.filter((p) => p.cat === sec.cat)
    })).filter((sec) => sec.items.length > 0);

    modalEl.innerHTML = `
      <div class="pdf-modal__panel" role="document">
        <header class="pdf-modal__head">
          <div class="pdf-modal__titles">
            <h2 class="pdf-modal__title">${escHtml(T('pdfTitle', uiLang))}</h2>
            <p class="pdf-modal__sub">${escHtml(T('pdfSub', uiLang))}</p>
          </div>
          <button type="button" class="pill-btn pdf-modal__close" id="pdf-close-btn" aria-label="${escHtml(T('pdfClose', uiLang))}">
            ✕ ${escHtml(T('pdfClose', uiLang))}
          </button>
        </header>

        <div class="pdf-modal__toolbar">
          <div class="pdf-modal__actions">
            <button type="button" class="pill-btn pdf-tool-btn" id="pdf-select-all">${escHtml(T('pdfSelectAll', uiLang))}</button>
            <button type="button" class="pill-btn pdf-tool-btn" id="pdf-clear-all">${escHtml(T('pdfClear', uiLang))}</button>
            <span class="pdf-modal__count" id="pdf-count-label"></span>
          </div>
          <div class="pdf-lang-group">
            <span class="pdf-lang-label">${escHtml(T('pdfLang', uiLang))}</span>
            <div class="pdf-lang-switch">
              <button type="button" class="pill-btn pdf-lang-btn${pdfLang === 'en' ? ' is-active' : ''}" data-pdf-lang="en">EN</button>
              <button type="button" class="pill-btn pdf-lang-btn${pdfLang === 'zh' ? ' is-active' : ''}" data-pdf-lang="zh">中文</button>
            </div>
          </div>
        </div>

        <div class="pdf-modal__body">
          ${sections.map((sec) => `
            <section class="pdf-section" data-cat="${sec.cat}">
              <div class="pdf-section__head">
                <span class="pdf-section__title">${escHtml(sec.label)} · ${sec.items.length}</span>
                <button type="button" class="pill-btn pdf-section__toggle" data-sec-cat="${sec.cat}">${escHtml(T('pdfSection', uiLang))}</button>
              </div>
              <div class="pdf-grid">
                ${sec.items.map((p) => {
                  const checked = selectedIds.has(p.id);
                  const thumb = App.resolveMediaUrl(p.coverUrl || '');
                  const title = p[uiLang] || p.en || p.zh || '';
                  const meta = [p.year, L(p.catLabel, uiLang)].filter(Boolean).join(' · ');
                  return `
                    <label class="pdf-card${checked ? ' is-selected' : ''}" data-pid="${escHtml(p.id)}">
                      <input type="checkbox" ${checked ? 'checked' : ''} />
                      <div class="pdf-card__thumb">
                        ${thumb ? `<img src="${escHtml(thumb)}" alt="${escHtml(title)}" loading="lazy" />` : '<div class="pdf-card__empty"></div>'}
                        <span class="pdf-card__check" aria-hidden="true">✓</span>
                      </div>
                      <div class="pdf-card__info">
                        <span class="pdf-card__title">${escHtml(title)}</span>
                        <span class="pdf-card__meta">${escHtml(meta)}</span>
                      </div>
                    </label>
                  `;
                }).join('')}
              </div>
            </section>
          `).join('')}
        </div>

        <footer class="pdf-modal__footer">
          <div class="pdf-progress-wrap">
            <div class="pdf-progress-track">
              <div class="pdf-progress-fill" id="pdf-progress-fill"></div>
            </div>
            <div class="pdf-status" id="pdf-status"></div>
          </div>
          <button type="button" class="pill-btn pdf-gen-btn" id="pdf-gen-btn"></button>
        </footer>
      </div>
    `;

    // Wire events
    const closeBtn = modalEl.querySelector('#pdf-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', close);

    const selAllBtn = modalEl.querySelector('#pdf-select-all');
    if (selAllBtn) {
      selAllBtn.addEventListener('click', () => {
        if (busy) return;
        App.getVisibleProjects().forEach((p) => selectedIds.add(p.id));
        saveSelection();
        updateModalCounts();
      });
    }

    const clearBtn = modalEl.querySelector('#pdf-clear-all');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (busy) return;
        selectedIds.clear();
        saveSelection();
        updateModalCounts();
      });
    }

    modalEl.querySelectorAll('.pdf-lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (busy) return;
        pdfLang = btn.dataset.pdfLang;
        modalEl.querySelectorAll('.pdf-lang-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    });

    modalEl.querySelectorAll('.pdf-section__toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (busy) return;
        const cat = btn.dataset.secCat;
        const secItems = App.getVisibleProjects().filter((p) => p.cat === cat);
        const allSelected = secItems.every((p) => selectedIds.has(p.id));
        secItems.forEach((p) => {
          if (allSelected) selectedIds.delete(p.id);
          else selectedIds.add(p.id);
        });
        saveSelection();
        updateModalCounts();
      });
    });

    modalEl.querySelectorAll('.pdf-card input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        if (busy) {
          e.target.checked = selectedIds.has(e.target.closest('.pdf-card').dataset.pid);
          return;
        }
        const id = e.target.closest('.pdf-card').dataset.pid;
        if (e.target.checked) selectedIds.add(id);
        else selectedIds.delete(id);
        saveSelection();
        updateModalCounts();
      });
    });

    const genBtn = modalEl.querySelector('#pdf-gen-btn');
    if (genBtn) genBtn.addEventListener('click', generate);

    updateModalCounts();
  }

  function open() {
    if (!modalEl) return;
    if (!App.state.pdfOpen) {
      pdfLang = App.state.lang;
    }
    App.state.pdfOpen = true;
    document.body.classList.add('pdf-open');
    modalEl.setAttribute('aria-hidden', 'false');
    renderModal();
  }

  function close() {
    if (busy) return;
    App.state.pdfOpen = false;
    document.body.classList.remove('pdf-open');
    if (modalEl) modalEl.setAttribute('aria-hidden', 'true');
    clearDebugUrls();
  }

  function init() {
    modalEl = document.getElementById('pdf-modal');
    openBtn = document.getElementById('pdf-open-btn');

    if (openBtn) {
      openBtn.addEventListener('click', open);
    }

    if (modalEl) {
      modalEl.addEventListener('click', (e) => {
        if (e.target === modalEl) close();
      });
    }

    if (isDebug()) {
      window.__APP = App;
    }
  }

  return { init, open, close };
})();
