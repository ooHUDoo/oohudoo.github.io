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

  const PAGE_MARGIN_X = 56;
  const CONTENT_W = PAGE_W - PAGE_MARGIN_X * 2; // 968
  const GRID_GAP = 12;
  const TARGET_IMAGES = 9;
  const ULTRAWIDE_ASPECT = 3.1;
  const CINEMASCOPE_ASPECT = 2.15;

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

  function loadImageOnce(resolved, attempt) {
    return new Promise((resolve) => {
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
      const sep = resolved.includes('?') ? '&' : '?';
      img.src = attempt > 0 && !/^data:|^blob:/i.test(resolved)
        ? `${resolved}${sep}_pdfretry=${attempt}`
        : resolved;
    });
  }

  async function loadImage(url) {
    if (!url) return null;
    const resolved = App.resolveMediaUrl(url);
    if (!resolved) return null;
    if (imgCache.has(resolved)) return imgCache.get(resolved);

    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, 140 * attempt));
      }
      const img = await loadImageOnce(resolved, attempt);
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        imgCache.set(resolved, img);
        return img;
      }
    }
    return null;
  }

  async function loadImagesBatched(urls, concurrency = 4) {
    const results = new Array(urls.length).fill(null);
    let cursor = 0;
    const workerCount = Math.min(concurrency, Math.max(1, urls.length));
    const workers = Array.from({ length: workerCount }, async () => {
      while (cursor < urls.length) {
        const idx = cursor++;
        results[idx] = await loadImage(urls[idx]);
      }
    });
    await Promise.all(workers);
    return results;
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
    const primary = [];
    const posterFallbacks = [];
    const add = (val, isVideoPoster = false) => {
      if (typeof val === 'string' && MEDIA_IMG_RE.test(val) && !seen.has(val)) {
        seen.add(val);
        if (isVideoPoster && /\/poster-[^/]+$/i.test(val)) {
          posterFallbacks.push(val);
        } else {
          primary.push(val);
        }
      }
    };
    if (p.coverUrl) add(p.coverUrl, false);

    const walk = (node) => {
      if (!node) return;
      if (typeof node === 'string') {
        add(node, false);
        return;
      }
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) walk(node[i]);
        return;
      }
      if (typeof node === 'object') {
        const isVideoBlock = node.type === 'video';
        const keys = Object.keys(node);
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          if (k === 'posterUrl' && isVideoBlock && typeof node[k] === 'string') {
            add(node[k], true);
          } else {
            walk(node[k]);
          }
        }
      }
    };
    if (Array.isArray(p.blocks)) walk(p.blocks);
    return primary.length >= TARGET_IMAGES ? primary : primary.concat(posterFallbacks);
  }

  function pickImages(p, n = TARGET_IMAGES) {
    if (p.pdf && Array.isArray(p.pdf.images) && p.pdf.images.length) {
      return p.pdf.images.slice(0, n);
    }
    const candidates = collectCandidates(p);
    if (!candidates.length) return [];
    if (candidates.length <= n) return candidates.slice();

    const hero = candidates[0];
    const rest = candidates.slice(1);
    const need = n - 1;
    const picked = [hero];
    for (let i = 0; i < need; i++) {
      const idx = Math.floor(((i + 0.5) * rest.length) / need);
      picked.push(rest[Math.min(rest.length - 1, idx)]);
    }
    return picked;
  }

  /* Interleave ultra-wide LED strips cleanly between standard/widescreen groups
     so solo normal stills are not stranded awkwardly between ribbons. */
  function arrangeItemsForGallery(items) {
    if (items.length <= 2) return items;
    const hero = items[0];
    const rest = items.slice(1);
    const ultras = rest.filter((it) => it.aspect >= ULTRAWIDE_ASPECT);
    if (!ultras.length || ultras.length === rest.length) return items;

    const normals = rest.filter((it) => it.aspect < ULTRAWIDE_ASPECT);
    const out = [hero];
    let ui = 0;
    let ni = 0;
    const step = Math.max(2, Math.floor(normals.length / (ultras.length + 1)));

    while (ni < normals.length || ui < ultras.length) {
      if (ui < ultras.length && (out.length === 1 || ni >= normals.length || (ni > 0 && ni % step === 0))) {
        out.push(ultras[ui++]);
      } else if (ni < normals.length) {
        const take = Math.min(step, normals.length - ni);
        for (let k = 0; k < take; k++) out.push(normals[ni++]);
      } else {
        out.push(ultras[ui++]);
      }
    }
    return out;
  }

  /* Exhaustive justified-row editorial layout optimizer for N <= 9 images.
     Respects each image's natural aspect ratio (ultra-wide LED ribbons always
     full-width, CinemaScope never squeezed into 3-up, portraits justified cleanly). */
  function solveEditorialGallery(rawItems, x0, y0, width, availH, gap) {
    const items = arrangeItemsForGallery(rawItems);
    const n = items.length;
    if (!n) return { slots: [], totalH: 0, maxCrop: 0, colSpec: '0' };

    let best = null;

    function evaluatePartition(rows) {
      const m = rows.length;
      const gapsH = (m - 1) * gap;
      let fixedH = 0;
      let flexNat = 0;
      let flexCount = 0;

      for (let ri = 0; ri < m; ri++) {
        const r = rows[ri];
        if (r.isUltra) {
          fixedH += r.natH;
        } else {
          flexNat += r.natH;
          flexCount++;
        }
      }

      const targetFlex = availH - gapsH - fixedH;
      if (flexCount > 0 && targetFlex <= 110) return;

      // Keep natural proportions: expand at most 1.11x to fill canvas; shrink gracefully if taller
      let scale = 1.0;
      if (flexCount > 0) {
        const ratio = targetFlex / flexNat;
        scale = ratio > 1.0 ? Math.min(ratio, 1.11) : ratio;
      }

      // If multiple ultrawide strips push flex rows down significantly, absorb a tiny bit extra on tall hero row first
      const rowHeights = rows.map((r) => (r.isUltra ? r.natH : r.natH * scale));
      if (flexCount > 1 && scale < 0.88 && !rows[0].isUltra && rows[0].k === 1 && rows[0].natH > 500) {
        const heroCap = Math.min(rows[0].natH * 0.9, 515);
        const restNat = flexNat - rows[0].natH;
        if (restNat > 0) {
          const restScale = Math.min(1.04, (targetFlex - heroCap) / restNat);
          if (restScale > scale) {
            rowHeights[0] = heroCap;
            for (let ri = 1; ri < m; ri++) {
              if (!rows[ri].isUltra) rowHeights[ri] = rows[ri].natH * restScale;
            }
          }
        }
      }

      let maxCrop = 0;
      let sumCrop2 = 0;
      let sizePen = 0;

      for (let ri = 0; ri < m; ri++) {
        const r = rows[ri];
        const h = rowHeights[ri];
        if (!r.isUltra) {
          if (h < 138) sizePen += (138 - h) * 0.55;
          const maxAllowedH = ri === 0 ? 600 : (n <= 6 ? 580 : 500);
          if (h > maxAllowedH) sizePen += (h - maxAllowedH) * 0.42;
        }
        const availW = width - (r.k - 1) * gap;
        for (let ci = 0; ci < r.k; ci++) {
          const a = r.chunk[ci].aspect;
          const w = availW * (a / r.sumA);
          const boxA = w / Math.max(h, 1);
          const crop = 1 - Math.min(a / boxA, boxA / a);
          if (crop > maxCrop) maxCrop = crop;
          sumCrop2 += crop * crop;
        }
      }

      const totalH = rowHeights.reduce((acc, v) => acc + v, 0) + gapsH;
      const fillGap = Math.max(0, (availH - totalH) / Math.max(availH, 1));
      let trioCount = 0;
      let rhythmPen = 0;
      for (let ri = 0; ri < m; ri++) {
        if (rows[ri].k === 3) trioCount++;
        if (ri > 0 && n > 6) {
          const curSolo = rows[ri].k === 1 && !rows[ri].isUltra;
          const prevSolo = rows[ri - 1].k === 1 && !rows[ri - 1].isUltra;
          if (curSolo && prevSolo) rhythmPen += 6.5;
          if (curSolo && rows[ri].chunk[0].aspect < CINEMASCOPE_ASPECT) rhythmPen += 3.5;
        }
      }

      const score =
        sumCrop2 * 360 +
        maxCrop * 98 +
        fillGap * (n >= 7 ? 28 : 68) +
        sizePen +
        trioCount * (n <= 6 ? 6.0 : 1.35) +
        rhythmPen;

      if (!best || score < best.score) {
        best = {
          score,
          rows: rows.slice(),
          rowHeights,
          totalH,
          maxCrop
        };
      }
    }

    function recurse(idx, rows) {
      if (idx === n) {
        evaluatePartition(rows);
        return;
      }
      let maxK = 3;
      if (idx === 0) {
        maxK = items[0].aspect >= 1.35 ? 1 : 2;
      }
      const limit = Math.min(maxK, n - idx);
      for (let k = 1; k <= limit; k++) {
        const chunk = items.slice(idx, idx + k);
        if (k > 1 && chunk.some((it) => it.aspect >= ULTRAWIDE_ASPECT)) continue;
        if (k === 3 && chunk.some((it) => it.aspect >= CINEMASCOPE_ASPECT)) continue;

        let sumA = 0;
        for (let i = 0; i < k; i++) sumA += chunk[i].aspect;
        const availW = width - (k - 1) * gap;
        const natH = availW / sumA;

        if (k > 1) {
          let minW = Infinity;
          for (let i = 0; i < k; i++) {
            const cw = availW * (chunk[i].aspect / sumA);
            if (cw < minW) minW = cw;
          }
          if (minW < 170 || natH < 128) continue;
        }

        const isUltra = k === 1 && chunk[0].aspect >= ULTRAWIDE_ASPECT;
        rows.push({ k, chunk, sumA, natH, isUltra });
        recurse(idx + k, rows);
        rows.pop();
      }
    }

    recurse(0, []);

    // Fallback (should not happen unless extreme aspect combination): clean single/pair rows
    if (!best) {
      const fallbackRows = [];
      let i = 0;
      while (i < n) {
        const k = i === 0 || items[i].aspect >= ULTRAWIDE_ASPECT || i + 1 >= n || items[i + 1].aspect >= ULTRAWIDE_ASPECT ? 1 : 2;
        const chunk = items.slice(i, i + k);
        const sumA = chunk.reduce((acc, it) => acc + it.aspect, 0);
        const availW = width - (k - 1) * gap;
        fallbackRows.push({
          k,
          chunk,
          sumA,
          natH: availW / sumA,
          isUltra: k === 1 && chunk[0].aspect >= ULTRAWIDE_ASPECT
        });
        i += k;
      }
      evaluatePartition(fallbackRows);
    }

    const slots = [];
    let curY = y0;
    for (let ri = 0; ri < best.rows.length; ri++) {
      const r = best.rows[ri];
      const h = best.rowHeights[ri];
      const availW = width - (r.k - 1) * gap;
      let curX = x0;
      for (let ci = 0; ci < r.k; ci++) {
        const item = r.chunk[ci];
        const w = ci === r.k - 1
          ? x0 + width - curX
          : availW * (item.aspect / r.sumA);
        slots.push({
          img: item.img,
          x: curX,
          y: curY,
          w,
          h,
          isUltra: r.isUltra
        });
        curX += w + gap;
      }
      curY += h + gap;
    }

    return {
      slots,
      totalH: best.totalH,
      maxCrop: best.maxCrop,
      colSpec: best.rows.map((r) => r.k).join('-')
    };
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

  /* ---------- WORK PAGE (GALLERY PAPER · 7–9 ASPECT-AWARE VISUAL CONTACT SHEET) ---------- */
  async function drawWorkPage(ctx, proj, lang, pageNum, totalPages) {
    const urls = pickImages(proj, TARGET_IMAGES);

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
      loadImagesBatched(urls, 4),
      ensureFonts(pageText)
    ]);

    const fallbackAspect = Number(proj.aspect) || 1.778;
    const galleryItems = loadedImgs.map((img, i) => {
      const a = img && img.naturalWidth > 0 && img.naturalHeight > 0
        ? img.naturalWidth / img.naturalHeight
        : fallbackAspect;
      return { img, aspect: Math.max(0.55, Math.min(10.5, a)), idx: i };
    });

    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.textBaseline = 'alphabetic';

    // Gallery paper background
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    const x0 = PAGE_MARGIN_X;
    const x1 = PAGE_W - PAGE_MARGIN_X;

    // 1. Slim Running Header (y = 54, hairline y = 70)
    ctx.fillStyle = COLORS.muted;
    ctx.font = `500 15px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('HUD CHEN — PORTFOLIO', x0, 54);
    ctx.textAlign = 'right';
    const pgLabel = `${String(pageNum).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`;
    ctx.fillText(pgLabel, x1, 54);
    ctx.textAlign = 'left';

    ctx.strokeStyle = COLORS.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, 70);
    ctx.lineTo(x1, 70);
    ctx.stroke();

    // 2. Compact Architectural Title Band (minimal footprint so images dominate)
    let curY = 88;

    // 2a. Category pill + Year + inline Award badge on ONE row
    ctx.font = `500 14px ${MONO}`;
    const pillText = catName.toUpperCase();
    const pillW = Math.ceil(ctx.measureText(pillText).width + 22);
    const pillH = 26;

    roundRectPath(ctx, x0, curY, pillW, pillH, 13);
    ctx.fillStyle = COLORS.acid;
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(pillText, x0 + 11, curY + 18);

    let metaRightEdge = x0 + pillW + 12;
    if (proj.year) {
      ctx.fillStyle = COLORS.muted;
      ctx.font = `500 15px ${MONO}`;
      const yrText = String(proj.year);
      ctx.fillText(yrText, metaRightEdge, curY + 18);
      metaRightEdge += ctx.measureText(yrText).width + 18;
    }

    if (awardStr) {
      const availAwardW = x1 - metaRightEdge - 8;
      if (availAwardW > 140) {
        ctx.fillStyle = COLORS.goldDeep;
        ctx.font = `500 14px ${MONO}`;
        ctx.textAlign = 'right';
        ctx.fillText(ellipsizeLine(ctx, awardStr, availAwardW), x1, curY + 18);
        ctx.textAlign = 'left';
      }
    }
    curY += pillH + 12;

    // 2b. Compact Main Title (prefers single crisp line: 42px -> 30px; wraps to 2 lines only if very long)
    let titleSize = 42;
    let titleLines = [];
    while (titleSize >= 30) {
      ctx.font = `700 ${titleSize}px ${DISPLAY}`;
      titleLines = wrapLines(ctx, mainTitle, CONTENT_W, 0);
      if (titleLines.length <= 1) break;
      titleSize -= 2;
    }
    if (titleLines.length > 1) {
      titleSize = 36;
      while (titleSize >= 28) {
        ctx.font = `700 ${titleSize}px ${DISPLAY}`;
        titleLines = wrapLines(ctx, mainTitle, CONTENT_W, 0);
        if (titleLines.length <= 2) break;
        titleSize -= 2;
      }
    }
    ctx.font = `700 ${titleSize}px ${DISPLAY}`;
    titleLines = wrapLines(ctx, mainTitle, CONTENT_W, 2);
    const titleLH = Math.round(titleSize * 1.14);
    ctx.fillStyle = COLORS.ink;
    for (let i = 0; i < titleLines.length; i++) {
      curY += titleLH;
      ctx.fillText(titleLines[i], x0, curY - Math.round(titleLH * 0.14));
    }

    // 2c. Secondary Alt-language title + Roles compactly paired
    curY += 6;
    if (showAlt) {
      ctx.font = `400 19px ${SANS}`;
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(ellipsizeLine(ctx, altTitle, CONTENT_W), x0, curY + 19);
      curY += 26;
    }

    if (rolesStr) {
      ctx.font = `500 14px ${MONO}`;
      ctx.fillStyle = 'rgba(11, 13, 9, 0.72)';
      const rText = lang === 'en' ? rolesStr.toUpperCase() : rolesStr;
      ctx.fillText(ellipsizeLine(ctx, rText, CONTENT_W), x0, curY + 15);
      curY += 22;
    }

    // Subtle divider between Header Band and Visual Gallery
    curY += 10;
    ctx.strokeStyle = COLORS.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, curY);
    ctx.lineTo(x1, curY);
    ctx.stroke();

    const galleryTopY = curY + 16;
    const footerLineY = 1858;
    const galleryBottomMaxY = footerLineY - 18;
    const galleryAvailH = galleryBottomMaxY - galleryTopY;

    // 3. Solve Aspect-Ratio-Aware Editorial Row Layout for up to 9 Images
    const solved = solveEditorialGallery(galleryItems, x0, galleryTopY, CONTENT_W, galleryAvailH, GRID_GAP);

    // If gallery is slightly shorter than available height AND has no extra bottom note,
    // keep top-aligned when there's room for a compact editorial note/credits strip below;
    // otherwise center subtly within the visual stage for balanced margins.
    const leftoverH = galleryAvailH - solved.totalH;
    const showBottomMeta = leftoverH >= 108 && (descStr || credits.length > 0);
    const yShift = !showBottomMeta && leftoverH > 8 ? Math.round(leftoverH * 0.45) : 0;

    for (let i = 0; i < solved.slots.length; i++) {
      const sl = solved.slots[i];
      drawCover(ctx, sl.img, sl.x, sl.y + yShift, sl.w, sl.h, 0.5);
    }

    // 4. Optional Compact Bottom Note / Credits ONLY when natural proportions leave comfortable space
    //    (e.g. projects with fewer than 7 stills or naturally compact CinemaScope rows — zero image cropping!)
    if (showBottomMeta) {
      let noteY = galleryTopY + solved.totalH + 22;
      ctx.strokeStyle = COLORS.hairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, noteY);
      ctx.lineTo(x1, noteY);
      ctx.stroke();
      noteY += 20;

      const noteMaxY = galleryBottomMaxY;
      const showTwoCol = descStr && credits.length > 0 && leftoverH >= 150;

      if (showTwoCol) {
        const leftW = Math.round(CONTENT_W * 0.58);
        const rightX = x0 + leftW + 32;
        const rightW = x1 - rightX;

        // Compact description on left
        ctx.font = `400 18px ${SANS}`;
        ctx.fillStyle = 'rgba(11, 13, 9, 0.78)';
        const lineH = 28;
        const maxDescLines = Math.max(1, Math.min(4, Math.floor((noteMaxY - noteY) / lineH)));
        const dLines = wrapLines(ctx, descStr, leftW, maxDescLines);
        for (let li = 0; li < dLines.length; li++) {
          ctx.fillText(dLines[li], x0, noteY + 18 + li * lineH);
        }

        // Compact credits on right
        const capped = credits.slice(0, 4);
        const rowH = 42;
        const maxRows = Math.max(1, Math.min(capped.length, Math.floor((noteMaxY - noteY) / rowH)));
        for (let r = 0; r < maxRows; r++) {
          const item = capped[r];
          const ry = noteY + r * rowH;
          ctx.font = `500 12px ${MONO}`;
          ctx.fillStyle = COLORS.muted;
          ctx.fillText(ellipsizeLine(ctx, item.label.toUpperCase(), rightW), rightX, ry + 12);
          ctx.font = `500 16px ${SANS}`;
          ctx.fillStyle = COLORS.ink;
          ctx.fillText(ellipsizeLine(ctx, item.value, rightW), rightX, ry + 32);
        }
      } else if (credits.length > 0) {
        const capped = credits.slice(0, 4);
        const cols = Math.min(capped.length, 4);
        const colW = (CONTENT_W - (cols - 1) * 24) / cols;
        for (let c = 0; c < cols; c++) {
          const item = capped[c];
          const cx = x0 + c * (colW + 24);
          ctx.font = `500 12px ${MONO}`;
          ctx.fillStyle = COLORS.muted;
          ctx.fillText(ellipsizeLine(ctx, item.label.toUpperCase(), colW), cx, noteY + 14);
          ctx.font = `500 17px ${SANS}`;
          ctx.fillStyle = COLORS.ink;
          ctx.fillText(ellipsizeLine(ctx, item.value, colW), cx, noteY + 38);
        }
      } else if (descStr) {
        ctx.font = `400 18px ${SANS}`;
        ctx.fillStyle = 'rgba(11, 13, 9, 0.78)';
        const lineH = 28;
        const maxDescLines = Math.max(1, Math.min(3, Math.floor((noteMaxY - noteY) / lineH)));
        const dLines = wrapLines(ctx, descStr, CONTENT_W, maxDescLines);
        for (let li = 0; li < dLines.length; li++) {
          ctx.fillText(dLines[li], x0, noteY + 18 + li * lineH);
        }
      }
    }

    // 5. Slim Running Footer (y = 1886)
    ctx.strokeStyle = COLORS.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, footerLineY);
    ctx.lineTo(x1, footerLineY);
    ctx.stroke();

    ctx.fillStyle = COLORS.muted;
    ctx.font = `400 14px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('HUD CHEN · 陈喆', x0, 1886);

    const frameBadge = `${String(solved.slots.length).padStart(2, '0')} FRAMES`;
    const rightFoot = [catLabelStr, frameBadge].filter(Boolean).join('  ·  ');
    ctx.textAlign = 'right';
    ctx.fillText(ellipsizeLine(ctx, rightFoot, 660), x1, 1886);
    ctx.textAlign = 'left';

    return `${solved.slots.length}f [${solved.colSpec}]`;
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
