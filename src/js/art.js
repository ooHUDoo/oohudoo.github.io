/* ============================================================================
   HIGH-RESOLUTION PROCEDURAL EDITORIAL ARTWORK & DEMO COMPARE RENDERER
   Supports both bespoke procedural director stills AND real user media URLs!
   ============================================================================ */
App.Art = (() => {
  const dataUrlCache = new Map();

  function addGrain(ctx, w, h, alpha = 14) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    let seed = 1337;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const n = ((seed & 255) - 128) * (alpha / 128);
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
  }

  function drawArtwork(ctx, w, h, artKey, label = '', phase = 0) {
    ctx.save();
    const s = Math.sin(phase);
    const c = Math.cos(phase);

    switch (artKey) {
      case 'helmet':
      case 'helmetWide': {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#ff4d12');
        bg.addColorStop(0.65, '#e83008');
        bg.addColorStop(1, '#8c1205');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const cx = w * (0.5 + s * 0.02);
        const cy = h * 0.44;
        const rad = Math.min(w, h) * 0.34;
        const glow = ctx.createRadialGradient(cx - rad * 0.35, cy, 8, cx, cy, rad * 2.1);
        glow.addColorStop(0, 'rgba(255, 206, 130, 0.56)');
        glow.addColorStop(0.5, 'rgba(255, 70, 20, 0.08)');
        glow.addColorStop(1, 'rgba(0,0,0,0.42)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#090707';
        ctx.beginPath();
        ctx.arc(cx, cy, rad, Math.PI * 0.88, Math.PI * 2.18);
        ctx.quadraticCurveTo(cx + rad * 1.15, cy + rad * 0.85, cx + rad * 1.45, h + 10);
        ctx.lineTo(cx - rad * 1.35, h + 10);
        ctx.quadraticCurveTo(cx - rad * 1.1, cy + rad * 1.1, cx - rad * 0.65, cy + rad * 0.62);
        ctx.quadraticCurveTo(cx - rad * 0.95, cy + rad * 0.3, cx - rad * 0.98, cy + rad * 0.05);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 224, 190, 0.86)';
        ctx.lineWidth = Math.max(3, rad * 0.024);
        ctx.beginPath();
        ctx.arc(cx - rad * 0.36, cy + rad * 0.05, rad * 0.86, Math.PI * 0.64, Math.PI * 1.32);
        ctx.stroke();

        const rim = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad * 0.5);
        rim.addColorStop(0, 'rgba(255,255,255,0.92)');
        rim.addColorStop(0.35, 'rgba(255,165,90,0.55)');
        rim.addColorStop(1, 'rgba(255,60,20,0)');
        ctx.strokeStyle = rim;
        ctx.lineWidth = Math.max(5, rad * 0.048);
        ctx.beginPath();
        ctx.arc(cx, cy, rad * 0.95, Math.PI * 1.05, Math.PI * 1.85);
        ctx.stroke();

        const bounce = ctx.createRadialGradient(cx - rad * 0.55, cy + rad * 0.2, 4, cx - rad * 0.5, cy + rad * 0.2, rad * 0.62);
        bounce.addColorStop(0, 'rgba(255, 118, 56, 0.82)');
        bounce.addColorStop(1, 'rgba(255, 60, 20, 0)');
        ctx.fillStyle = bounce;
        ctx.fillRect(0, 0, w, h);

        if (artKey === 'helmetWide') {
          // Subtle anamorphic letterbox flare streak
          const flare = ctx.createLinearGradient(0, cy - rad * 0.25, w, cy - rad * 0.25);
          flare.addColorStop(0, 'rgba(255,180,100,0)');
          flare.addColorStop(0.5, 'rgba(255,220,170,0.45)');
          flare.addColorStop(1, 'rgba(255,180,100,0)');
          ctx.fillStyle = flare;
          ctx.fillRect(0, cy - rad * 0.25, w, 3);
        }
        break;
      }

      case 'helmetPreviz': {
        // 3D Pre-Viz wireframe camera blocking matching helmetWide exact silhouette!
        ctx.fillStyle = '#0e1116';
        ctx.fillRect(0, 0, w, h);

        // Technical viewport grid
        ctx.strokeStyle = 'rgba(130, 175, 220, 0.14)';
        ctx.lineWidth = 1;
        const step = Math.round(w / 18);
        for (let x = 0; x < w; x += step) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        for (let y = 0; y < h; y += step) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }

        // Camera safe-frame reticles
        ctx.strokeStyle = 'rgba(197, 247, 28, 0.45)';
        ctx.strokeRect(w * 0.08, h * 0.1, w * 0.84, h * 0.8);

        const cx = w * (0.5 + s * 0.02);
        const cy = h * 0.44;
        const rad = Math.min(w, h) * 0.34;

        // Wireframe clay helmet mesh
        ctx.fillStyle = 'rgba(65, 82, 104, 0.38)';
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#8ef3ff';
        ctx.lineWidth = 1.5;
        for (let i = -4; i <= 4; i++) {
          ctx.beginPath();
          ctx.ellipse(cx, cy, Math.max(4, Math.abs(rad * Math.cos(i * 0.32))), rad, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let j = -3; j <= 3; j++) {
          const yOff = (j / 4) * rad;
          const rx = Math.sqrt(Math.max(1, rad * rad - yOff * yOff));
          ctx.beginPath();
          ctx.ellipse(cx, cy + yOff, rx, rx * 0.24, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Key light vector diagram
        ctx.strokeStyle = '#c5f71c';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(w * 0.16, h * 0.16);
        ctx.lineTo(cx - rad * 0.4, cy - rad * 0.3);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#c5f71c';
        ctx.font = `500 ${Math.round(h * 0.026)}px "JetBrains Mono", monospace`;
        ctx.fillText('CAM A · 18MM ANAMORPHIC · F/2.0 · KEY LIGHT 3200K', w * 0.1, h * 0.16);
        ctx.fillText('PRE-VIZ WIREFRAME // BLOCKING PASS 04', w * 0.1, h * 0.86);
        break;
      }

      case 'lasers':
      case 'lasersWide':
      case 'stageLiveCapture': {
        ctx.fillStyle = '#05070c';
        ctx.fillRect(0, 0, w, h);

        const haze = ctx.createRadialGradient(w * 0.5, h * 0.3, 18, w * 0.5, h * 0.46, w * 0.68);
        haze.addColorStop(0, 'rgba(130, 245, 255, 0.38)');
        haze.addColorStop(0.45, 'rgba(40, 95, 255, 0.16)');
        haze.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = haze;
        ctx.fillRect(0, 0, w, h);

        // Perspective LED stage floor
        ctx.strokeStyle = 'rgba(140, 245, 255, 0.24)';
        ctx.lineWidth = 1.5;
        const horizon = h * 0.67;
        for (let i = -9; i <= 9; i++) {
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + i * (w * 0.036), horizon);
          ctx.lineTo(w * 0.5 + i * (w * 0.19), h);
          ctx.stroke();
        }
        for (let j = 0; j < 7; j++) {
          const y = horizon + Math.pow(j / 6, 1.8) * (h - horizon);
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }

        // Giant LED backdrop wall glowing in perspective
        const ledW = w * 0.72;
        const ledH = h * 0.46;
        const ledX = (w - ledW) * 0.5;
        const ledY = horizon - ledH;
        const wallGrad = ctx.createLinearGradient(ledX, ledY, ledX + ledW, ledY + ledH);
        wallGrad.addColorStop(0, 'rgba(15, 25, 45, 0.92)');
        wallGrad.addColorStop(0.5, 'rgba(28, 65, 88, 0.72)');
        wallGrad.addColorStop(1, 'rgba(15, 22, 35, 0.92)');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(ledX, ledY, ledW, ledH);

        // Glowing kinetic rings projected on LED wall
        ctx.strokeStyle = 'rgba(197, 247, 28, 0.58)';
        ctx.lineWidth = 2.5;
        for (let k = 1; k <= 5; k++) {
          ctx.beginPath();
          ctx.ellipse(w * 0.5, ledY + ledH * 0.5, ledW * (0.09 * k + s * 0.012), ledH * (0.14 * k), 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Piercing physical laser cones from upper truss
        const origins = [0.18, 0.34, 0.5, 0.66, 0.82];
        origins.forEach((ox, idx) => {
          const sway = s * (idx - 2) * 0.028;
          const grad = ctx.createLinearGradient(w * ox, 0, w * (0.5 + (ox - 0.5) * 1.9 + sway), h * 0.94);
          grad.addColorStop(0, 'rgba(235, 255, 255, 0.94)');
          grad.addColorStop(0.32, idx % 2 === 0 ? 'rgba(95, 238, 255, 0.46)' : 'rgba(197, 247, 28, 0.46)');
          grad.addColorStop(1, 'rgba(20, 40, 120, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(w * ox - 4, 0);
          ctx.lineTo(w * ox + 4, 0);
          ctx.lineTo(w * (0.5 + (ox - 0.5) * 2.1 + sway) + 52, h);
          ctx.lineTo(w * (0.5 + (ox - 0.5) * 2.1 + sway) - 52, h);
          ctx.closePath();
          ctx.fill();
        });

        // Performer silhouette + arena crowd foreground for Live Capture
        ctx.fillStyle = '#040507';
        ctx.beginPath();
        ctx.arc(w * 0.5, horizon - 32, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(w * 0.5 - 9, horizon - 20, 18, 52);

        if (artKey === 'stageLiveCapture') {
          ctx.fillStyle = '#030406';
          for (let i = 0; i < 48; i++) {
            const px = (i / 47) * w;
            const r = 12 + ((i * 17) % 14);
            ctx.beginPath();
            ctx.arc(px, h - 8 - (i % 3) * 6, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }

      case 'stageMasterFeed': {
        // Pure Ultra-Clean 3D LED Master Feed (14400x2160 calibration + Notch generative graphic)
        ctx.fillStyle = '#07090e';
        ctx.fillRect(0, 0, w, h);

        // LED cabinet tile grid
        ctx.strokeStyle = 'rgba(197, 247, 28, 0.14)';
        ctx.lineWidth = 1;
        const cols = 16;
        const rows = 9;
        for (let i = 0; i <= cols; i++) {
          ctx.beginPath(); ctx.moveTo((w / cols) * i, 0); ctx.lineTo((w / cols) * i, h); ctx.stroke();
        }
        for (let j = 0; j <= rows; j++) {
          ctx.beginPath(); ctx.moveTo(0, (h / rows) * j); ctx.lineTo(w, (h / rows) * j); ctx.stroke();
        }

        // Exact matching generative vector rings + wireframe laser geometry
        const cy = h * 0.44;
        for (let k = 1; k <= 7; k++) {
          ctx.strokeStyle = k % 2 === 0 ? '#c5f71c' : '#8ef3ff';
          ctx.lineWidth = k === 4 ? 3.5 : 1.8;
          ctx.beginPath();
          ctx.ellipse(w * 0.5, cy, w * (0.065 * k + s * 0.012), h * (0.075 * k), 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Horizontal frequency waveform across LED canvas
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const t = (x / w) * Math.PI * 8 + phase * 2.0;
          const amp = Math.sin((x / w) * Math.PI) * h * 0.08;
          const y = cy + Math.sin(t) * amp;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Technical LED pixel-map HUD corners
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2;
        ctx.strokeRect(w * 0.04, h * 0.08, w * 0.92, h * 0.84);
        ctx.fillStyle = '#c5f71c';
        ctx.font = `600 ${Math.round(h * 0.025)}px "JetBrains Mono", monospace`;
        ctx.fillText('LED CANVAS A // 14400×2160 · 60FPS · NOTCH MASTER OUT', w * 0.06, h * 0.14);
        ctx.fillStyle = '#8ef3ff';
        ctx.fillText('SMPTE LTC LOCK // DMX UNIVERSE 01–16 ACTIVE', w * 0.06, h * 0.88);
        break;
      }

      case 'iridescentOrb':
      case 'iridescentWide': {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0a0b12');
        bg.addColorStop(0.62, '#10131e');
        bg.addColorStop(1, '#050609');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const rad = Math.min(w, h) * 0.27;
        const cx = w * 0.5;
        const cy = h * 0.45;
        const halo = ctx.createRadialGradient(cx, cy, rad * 0.5, cx, cy, rad * 2.1);
        halo.addColorStop(0, 'rgba(255, 175, 240, 0.52)');
        halo.addColorStop(0.45, 'rgba(130, 240, 255, 0.22)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.clip();

        const orbGrad = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
        orbGrad.addColorStop(0, '#ffffff');
        orbGrad.addColorStop(0.24, '#aef5ff');
        orbGrad.addColorStop(0.48, '#f8b9f2');
        orbGrad.addColorStop(0.72, '#9fa8ff');
        orbGrad.addColorStop(0.92, '#c5f71c');
        orbGrad.addColorStop(1, '#181a28');
        ctx.fillStyle = orbGrad;
        ctx.fillRect(0, 0, w, h);

        const fold = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, 8, cx + rad * 0.1, cy + rad * 0.1, rad * 1.15);
        fold.addColorStop(0, 'rgba(255,255,255,0.96)');
        fold.addColorStop(0.4, 'rgba(240, 248, 255, 0.35)');
        fold.addColorStop(0.72, 'rgba(30, 35, 60, 0.52)');
        fold.addColorStop(1, 'rgba(255, 195, 242, 0.85)');
        ctx.fillStyle = fold;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        for (let i = 0; i < 14; i++) {
          const ry = h * 0.74 + i * (h * 0.017);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(180, 238, 255, 0.16)' : 'rgba(255, 178, 238, 0.12)';
          const rw = w * (0.44 - i * 0.022);
          ctx.fillRect((w - rw) * 0.5 + Math.sin(i * 1.4 + phase) * 14, ry, rw, 3.5);
        }
        break;
      }

      case 'orbNormalPass': {
        ctx.fillStyle = '#0e1022';
        ctx.fillRect(0, 0, w, h);
        const rad = Math.min(w, h) * 0.27;
        const cx = w * 0.5;
        const cy = h * 0.45;
        const normGrad = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, 6, cx, cy, rad);
        normGrad.addColorStop(0, '#80fffe');
        normGrad.addColorStop(0.45, '#8a7aff');
        normGrad.addColorStop(0.85, '#ff45ba');
        normGrad.addColorStop(1, '#261466');
        ctx.fillStyle = normGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.2;
        for (let i = -3; i <= 3; i++) {
          ctx.beginPath();
          ctx.ellipse(cx, cy, Math.max(4, Math.abs(rad * Math.cos(i * 0.38))), rad, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.font = `500 ${Math.round(h * 0.025)}px "JetBrains Mono", monospace`;
        ctx.fillText('GLSL NORMAL PASS // SDF RAYMARCHING STEP=48', w * 0.06, h * 0.14);
        break;
      }

      case 'flutedGlass':
      case 'flutedWide':
      case 'flutedClean': {
        ctx.fillStyle = '#0d1016';
        ctx.fillRect(0, 0, w, h);

        const a1 = ctx.createRadialGradient(w * (0.38 + s * 0.04), h * 0.46, 20, w * 0.38, h * 0.46, w * 0.42);
        a1.addColorStop(0, '#ffae42');
        a1.addColorStop(0.5, '#ff4d2e');
        a1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = a1;
        ctx.fillRect(0, 0, w, h);

        const a2 = ctx.createRadialGradient(w * (0.68 - s * 0.04), h * 0.56, 15, w * 0.68, h * 0.56, w * 0.42);
        a2.addColorStop(0, '#99f3ff');
        a2.addColorStop(0.55, '#2b67ff');
        a2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = a2;
        ctx.fillRect(0, 0, w, h);

        // Clean silhouette figure in middle
        ctx.fillStyle = 'rgba(10, 12, 18, 0.72)';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.36, Math.min(w, h) * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.72, Math.min(w, h) * 0.19, Math.min(w, h) * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();

        if (artKey !== 'flutedClean') {
          const ribs = artKey === 'flutedWide' ? 34 : 24;
          const ribW = w / ribs;
          for (let i = 0; i < ribs; i++) {
            const x = i * ribW;
            const g = ctx.createLinearGradient(x, 0, x + ribW, 0);
            g.addColorStop(0, 'rgba(255,255,255,0.22)');
            g.addColorStop(0.25, 'rgba(0,0,0,0.38)');
            g.addColorStop(0.6, 'rgba(255,255,255,0.06)');
            g.addColorStop(0.85, 'rgba(255,255,255,0.34)');
            g.addColorStop(1, 'rgba(0,0,0,0.52)');
            ctx.fillStyle = g;
            ctx.fillRect(x, 0, ribW, h);
          }
        }
        break;
      }

      case 'monolith':
      case 'monolithWide': {
        ctx.fillStyle = '#090a0d';
        ctx.fillRect(0, 0, w, h);

        const uv = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, w * 0.54);
        uv.addColorStop(0, 'rgba(197, 247, 28, 0.42)');
        uv.addColorStop(0.45, 'rgba(122, 62, 255, 0.34)');
        uv.addColorStop(1, 'rgba(5,6,10,0)');
        ctx.fillStyle = uv;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#14171d';
        ctx.fillRect(w * 0.16, h * 0.08, w * 0.68, h * 0.82);
        ctx.fillStyle = '#060709';
        ctx.fillRect(w * 0.26, h * 0.16, w * 0.48, h * 0.74);

        const led = ctx.createLinearGradient(w * 0.45, h * 0.2, w * 0.55, h * 0.86);
        led.addColorStop(0, '#f4ffba');
        led.addColorStop(0.5, '#c5f71c');
        led.addColorStop(1, '#79d900');
        ctx.fillStyle = led;
        ctx.fillRect(w * 0.465, h * 0.20, w * 0.07, h * 0.66);

        const spill = ctx.createLinearGradient(0, h * 0.86, 0, h);
        spill.addColorStop(0, 'rgba(197, 247, 28, 0.48)');
        spill.addColorStop(1, 'rgba(197, 247, 28, 0)');
        ctx.fillStyle = spill;
        ctx.beginPath();
        ctx.moveTo(w * 0.46, h * 0.86);
        ctx.lineTo(w * 0.54, h * 0.86);
        ctx.lineTo(w * 0.70, h);
        ctx.lineTo(w * 0.30, h);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'spotBeam':
      case 'spotBeamWide': {
        ctx.fillStyle = '#070708';
        ctx.fillRect(0, 0, w, h);

        const beam = ctx.createLinearGradient(w * 0.1, 0, w * 0.82, h);
        beam.addColorStop(0, 'rgba(255,255,255,0.96)');
        beam.addColorStop(0.55, 'rgba(210,215,225,0.45)');
        beam.addColorStop(1, 'rgba(255,255,255,0.02)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(w * 0.08, 0);
        ctx.lineTo(w * 0.30, 0);
        ctx.lineTo(w * 0.94, h);
        ctx.lineTo(w * 0.50, h);
        ctx.closePath();
        ctx.fill();

        const streak = ctx.createLinearGradient(0, h * 0.24, w, h * 0.24);
        streak.addColorStop(0, 'rgba(255,255,255,0)');
        streak.addColorStop(0.24, 'rgba(255,255,255,0.92)');
        streak.addColorStop(0.55, 'rgba(200,225,255,0.35)');
        streak.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = streak;
        ctx.fillRect(0, h * 0.235, w, 5);

        ctx.fillStyle = '#050506';
        ctx.beginPath();
        ctx.ellipse(w * 0.56, h * 0.72, Math.min(w, h) * 0.1, h * 0.24, -0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(w * 0.535, h * 0.47, Math.min(w, h) * 0.06, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'moire': {
        ctx.fillStyle = '#08090d';
        ctx.fillRect(0, 0, w, h);
        ctx.lineWidth = 3;
        for (let i = 1; i <= 28; i++) {
          ctx.strokeStyle = i % 3 === 0 ? 'rgba(197, 247, 28, 0.78)' : 'rgba(235, 242, 255, 0.62)';
          ctx.beginPath();
          ctx.arc(w * 0.44, h * 0.48, i * (Math.min(w, h) * 0.022), 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(72, 130, 255, 0.65)';
          ctx.beginPath();
          ctx.arc(w * 0.57, h * 0.52, i * (Math.min(w, h) * 0.022), 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }

      case 'afterimage':
      case 'afterimageWide': {
        ctx.fillStyle = '#09060b';
        ctx.fillRect(0, 0, w, h);

        const trails = [
          { dx: -0.19, color: 'rgba(62, 232, 255, 0.34)', scale: 0.92 },
          { dx: -0.11, color: 'rgba(120, 145, 255, 0.44)', scale: 0.96 },
          { dx: -0.04, color: 'rgba(255, 68, 178, 0.64)', scale: 1.0 },
          { dx: 0.04, color: 'rgba(255, 42, 72, 0.88)', scale: 1.04 },
          { dx: 0.12, color: 'rgba(255, 224, 196, 0.96)', scale: 1.08 }
        ];
        const unit = Math.min(w, h) * 0.25;
        trails.forEach((t) => {
          ctx.save();
          ctx.translate(w * (0.5 + t.dx), h * 0.56);
          ctx.scale(t.scale, t.scale);
          ctx.fillStyle = t.color;
          ctx.beginPath();
          ctx.arc(0, -unit * 0.76, unit * 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-unit * 0.32, -unit * 0.44);
          ctx.quadraticCurveTo(0, -unit * 0.62, unit * 0.36, -unit * 0.38);
          ctx.lineTo(unit * 0.56, unit * 1.15);
          ctx.lineTo(-unit * 0.52, unit * 1.15);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
        break;
      }

      case 'swissKinetic':
      case 'swissWide': {
        ctx.fillStyle = '#eff2ec';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#0b0d09';
        for (let i = 0; i < 14; i++) {
          const y = h * 0.07 + i * (h * 0.064);
          const barH = Math.max(6, h * 0.015 + Math.sin(i * 0.65) * (h * 0.01));
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.bezierCurveTo(w * 0.35, y - h * 0.05, w * 0.65, y + h * 0.055, w, y - h * 0.01);
          ctx.lineTo(w, y + barH - h * 0.01);
          ctx.bezierCurveTo(w * 0.65, y + h * 0.055 + barH, w * 0.35, y - h * 0.05 + barH, 0, y + barH);
          ctx.closePath();
          ctx.fill();
        }

        ctx.fillStyle = '#c5f71c';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.21, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0b0d09';
        ctx.font = `700 ${Math.round(Math.min(w, h) * 0.06)}px "Space Grotesk", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('09 / KINETIC', w * 0.5, h * 0.5);
        break;
      }

      case 'broadcast': {
        ctx.fillStyle = '#090a0d';
        ctx.fillRect(0, 0, w, h);
        const cols = ['#e6eaf0', '#c5f71c', '#45e7ff', '#31d66b', '#f24bd6', '#ff3b30', '#2b4eff'];
        const bw = w / cols.length;
        cols.forEach((col, idx) => {
          ctx.fillStyle = col;
          ctx.fillRect(idx * bw, h * 0.14, bw + 1, h * 0.56);
        });
        ctx.fillStyle = '#090a0d';
        ctx.fillRect(0, h * 0.36, w, h * 0.12);
        ctx.fillStyle = '#ffffff';
        ctx.font = `600 ${Math.round(h * 0.045)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('NO SIGNAL // CH-10 · 24FPS', w * 0.5, h * 0.435);
        for (let i = 0; i < 10; i++) {
          const v = Math.round((i / 9) * 235);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect((w / 10) * i, h * 0.72, w / 10 + 1, h * 0.16);
        }
        break;
      }

      case 'haloStage': {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.45, w * 0.65);
        bg.addColorStop(0, '#361c78');
        bg.addColorStop(0.55, '#120b28');
        bg.addColorStop(1, '#05040a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.shadowColor = '#b48bff';
        ctx.shadowBlur = 42;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(8, h * 0.022);
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.42, w * 0.30, h * 0.13, -0.05, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#040307';
        ctx.fillRect(0, h * 0.80, w, h * 0.22);
        for (let i = 0; i < 42; i++) {
          const cx = (i / 41) * w;
          const r = 13 + ((i * 19) % 14);
          ctx.beginPath();
          ctx.arc(cx, h * 0.80 - (i % 3) * 5, r, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'parallelChrome': {
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.54);
        sky.addColorStop(0, '#070b1f');
        sky.addColorStop(0.65, '#192a6e');
        sky.addColorStop(1, '#b8d8ff');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h * 0.54);

        const ground = ctx.createLinearGradient(0, h * 0.54, 0, h);
        ground.addColorStop(0, '#eef4ff');
        ground.addColorStop(0.18, '#7e8fa8');
        ground.addColorStop(0.55, '#1d2230');
        ground.addColorStop(1, '#07090f');
        ctx.fillStyle = ground;
        ctx.fillRect(0, h * 0.54, w, h * 0.46);

        const drawSlab = (x, y, sw, sh) => {
          const g = ctx.createLinearGradient(x, y, x + sw, y + sh);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.35, '#8ee8ff');
          g.addColorStop(0.5, '#14192a');
          g.addColorStop(0.75, '#f6b2eb');
          g.addColorStop(1, '#dce9ff');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, sw, sh);
        };
        drawSlab(w * 0.20, h * 0.20, w * 0.16, h * 0.52);
        drawSlab(w * 0.46, h * 0.14, w * 0.18, h * 0.58);
        drawSlab(w * 0.72, h * 0.25, w * 0.12, h * 0.42);
        break;
      }

      default: {
        // Contact Sheet variations (csStage1..8, csFilm1..8)
        const isStage = artKey.startsWith('csStage');
        const idx = parseInt(artKey.replace(/\D/g, ''), 10) || 1;
        const hues = isStage
          ? ['#8ef3ff', '#c5f71c', '#45d4ff', '#ffffff', '#c5f71c', '#a985ff', '#f5b3ff', '#8ef3ff']
          : ['#ff4d12', '#ff8b3d', '#ff2d46', '#f2e8dc', '#58c4ff', '#ffffff', '#ff642e', '#9da6b8'];
        const accent = hues[(idx - 1) % hues.length];

        ctx.fillStyle = idx === 4 && !isStage ? '#140808' : '#08090d';
        ctx.fillRect(0, 0, w, h);

        const gx = w * (0.25 + ((idx * 17) % 50) / 100);
        const gy = h * (0.32 + ((idx * 23) % 36) / 100);
        const rad = Math.max(w, h) * 0.58;
        const glow = ctx.createRadialGradient(gx, gy, 10, gx, gy, rad);
        glow.addColorStop(0, accent);
        glow.addColorStop(0.42, isStage ? 'rgba(30, 50, 110, 0.34)' : 'rgba(130, 16, 12, 0.35)');
        glow.addColorStop(1, 'rgba(5, 6, 9, 0.96)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        // Distinct geometric stage/cinema composition per frame
        if (idx % 3 === 1) {
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(w * 0.5, h * 0.48, w * 0.28, h * 0.18, (idx - 1) * 0.2, 0, Math.PI * 2);
          ctx.stroke();
        } else if (idx % 3 === 2) {
          ctx.fillStyle = 'rgba(255,255,255,0.82)';
          ctx.fillRect(0, h * 0.48, w, 3);
          ctx.fillStyle = '#060709';
          ctx.beginPath();
          ctx.arc(w * 0.5, h * 0.52, h * 0.22, 0, Math.PI * 2);
          ctx.fill();
        } else {
          for (let b = 0; b < 5; b++) {
            ctx.fillStyle = b === 2 ? accent : 'rgba(255,255,255,0.22)';
            ctx.fillRect(w * (0.18 + b * 0.15), h * 0.14, w * 0.04, h * 0.72);
          }
        }
        break;
      }
    }

    if (label) {
      ctx.fillStyle = 'rgba(255,255,255,0.46)';
      ctx.font = `500 ${Math.max(12, Math.round(h * 0.022))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(label, 22, h - 22);
    }

    ctx.restore();
  }

  // Generate 1024x1024 Power-Of-Two WebGL texture backing canvas (for crisp MIPMAPs!)
  function createGLTextureCanvas(project) {
    const texSize = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = texSize;
    canvas.height = texSize;
    const ctx = canvas.getContext('2d');
    const vw = project.aspect >= 1 ? 900 : 720;
    const vh = Math.round(vw / project.aspect);
    ctx.save();
    ctx.scale(texSize / vw, texSize / vh);
    drawArtwork(ctx, vw, vh, project.art, project.en);
    ctx.restore();
    addGrain(ctx, texSize, texSize, 12);
    return canvas;
  }

  // Generate aspect-accurate DataURL for Detail page plates, Contact Sheets, Next Portal
  function getPlateUrl(artKey, aspect = 1.6, customUrl = '') {
    if (customUrl) return App.resolveMediaUrl(customUrl);
    const cacheKey = `${artKey}_${aspect.toFixed(2)}`;
    if (dataUrlCache.has(cacheKey)) return dataUrlCache.get(cacheKey);

    const w = aspect >= 1.5 ? 1280 : 960;
    const h = Math.max(360, Math.round(w / aspect));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    drawArtwork(ctx, w, h, artKey, '');
    addGrain(ctx, w, h, 10);

    const url = canvas.toDataURL('image/jpeg', 0.9);
    dataUrlCache.set(cacheKey, url);
    return url;
  }

  return { drawArtwork, createGLTextureCanvas, getPlateUrl };
})();
