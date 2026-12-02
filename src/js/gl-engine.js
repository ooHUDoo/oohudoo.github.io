/* ============================================================================
   UNIFIED SINGLE-CANVAS WEBGL ENGINE
   ============================================================================ */
App.GL = (() => {
  let canvas, gl, derivExt, anisoExt;
  let progBg, progSwarm, progGrid, progList, progLiquid;
  let quadBuf, cardMesh;
  const textures = new Map();

  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
  }

  function createProgram(vsSource, fsSource) {
    const vs = compileShader(gl.VERTEX_SHADER, vsSource);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  function createSubdividedMesh(segs) {
    const verts = [];
    const indices = [];
    for (let y = 0; y <= segs; y++) {
      for (let x = 0; x <= segs; x++) {
        verts.push(x / segs, y / segs);
      }
    }
    const stride = segs + 1;
    for (let y = 0; y < segs; y++) {
      for (let x = 0; x < segs; x++) {
        const i0 = y * stride + x;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        indices.push(i0, i1, i2, i1, i3, i2);
      }
    }
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return { vbo, ibo, count: indices.length };
  }

  function uploadCanvasTexture(sourceCanvas) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (anisoExt) {
      const maxAniso = gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, maxAniso));
    }
    return tex;
  }

  function init() {
    canvas = document.getElementById('gl-canvas');
    gl = canvas.getContext('webgl', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: false
    });
    if (!gl) {
      document.body.style.background = '#c5f71c';
      return false;
    }

    derivExt = gl.getExtension('OES_standard_derivatives');
    anisoExt =
      gl.getExtension('EXT_texture_filter_anisotropic') ||
      gl.getExtension('MOZ_EXT_texture_filter_anisotropic') ||
      gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');

    const hasDeriv = !!derivExt;
    progBg = createProgram(App.Shaders.bgVS, App.Shaders.bgFS);
    progSwarm = createProgram(App.Shaders.swarmVS, App.Shaders.swarmFS(hasDeriv));
    progGrid = createProgram(App.Shaders.gridVS, App.Shaders.gridFS(hasDeriv));
    progList = createProgram(App.Shaders.listPreviewVS, App.Shaders.listPreviewFS(hasDeriv));
    progLiquid = createProgram(App.Shaders.liquidVS, App.Shaders.liquidFS);

    quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    cardMesh = createSubdividedMesh(30);

    // Pre-build high-res MIPMAP textures for all projects (supports real coverUrl override too!)
    PROJECTS.forEach((p) => {
      const c = App.Art.createGLTextureCanvas(p);
      const tex = uploadCanvasTexture(c);
      textures.set(p.id, tex);

      if (p.coverUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            const natAspect = img.naturalWidth / img.naturalHeight;
            p.aspect = Math.max(0.62, Math.min(1.85, natAspect));
            const pot = document.createElement('canvas');
            pot.width = 1024;
            pot.height = 1024;
            const ctx = pot.getContext('2d');
            // Center-cover crop matched to p.aspect so real photos never distort
            const srcAspect = img.naturalWidth / img.naturalHeight;
            let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
            if (srcAspect > p.aspect) {
              sw = img.naturalHeight * p.aspect;
              sx = (img.naturalWidth - sw) * 0.5;
            } else {
              sh = img.naturalWidth / p.aspect;
              sy = (img.naturalHeight - sh) * 0.5;
            }
            ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 1024, 1024);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pot);
            gl.generateMipmap(gl.TEXTURE_2D);
            if (App.Works && App.Works.buildGridLayout) App.Works.buildGridLayout();
          }
        };
        img.src = App.resolveMediaUrl(p.coverUrl);
      }
    });

    return true;
  }

  function resize(w, h, dpr) {
    if (!gl) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function bindQuad(prog) {
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }

  function bindCardMesh(prog) {
    const loc = gl.getAttribLocation(prog, 'aGridUv');
    gl.bindBuffer(gl.ARRAY_BUFFER, cardMesh.vbo);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cardMesh.ibo);
  }

  function renderBackground(timeSec) {
    const s = App.state;
    gl.useProgram(progBg);
    gl.disable(gl.BLEND);
    bindQuad(progBg);
    gl.uniform1f(gl.getUniformLocation(progBg, 'uTime'), timeSec);
    gl.uniform2f(gl.getUniformLocation(progBg, 'uRes'), canvas.width, canvas.height);
    gl.uniform1f(gl.getUniformLocation(progBg, 'uDpr'), s.dpr);
    const ox = s.route === 'home' ? s.flockCenterX : 0.5;
    const oy = s.route === 'home' ? s.flockCenterY : 0.5;
    gl.uniform2f(gl.getUniformLocation(progBg, 'uRippleOrigin'), ox, oy);
    gl.uniform1f(gl.getUniformLocation(progBg, 'uRippleIntensity'), s.rippleIntensity);
    gl.uniform1f(gl.getUniformLocation(progBg, 'uScrollVel'), s.scrollVel);
    gl.uniform1f(gl.getUniformLocation(progBg, 'uModeList'), s.route === 'works' && s.worksMode === 'list' ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(progBg, 'uIsHome'), s.route === 'home' ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function renderSwarm(drawList, timeSec) {
    const s = App.state;
    gl.useProgram(progSwarm);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    bindCardMesh(progSwarm);

    const uRes = gl.getUniformLocation(progSwarm, 'uRes');
    const uCardCenter = gl.getUniformLocation(progSwarm, 'uCardCenter');
    const uCardSize = gl.getUniformLocation(progSwarm, 'uCardSize');
    const uTilt = gl.getUniformLocation(progSwarm, 'uTilt');
    const uHover = gl.getUniformLocation(progSwarm, 'uHover');
    const uEntry = gl.getUniformLocation(progSwarm, 'uEntry');
    const uRippleOrigin = gl.getUniformLocation(progSwarm, 'uRippleOrigin');
    const uTime = gl.getUniformLocation(progSwarm, 'uTime');
    const uAspect = gl.getUniformLocation(progSwarm, 'uAspect');
    const uDof = gl.getUniformLocation(progSwarm, 'uDof');
    const uAlpha = gl.getUniformLocation(progSwarm, 'uAlpha');
    const uChroma = gl.getUniformLocation(progSwarm, 'uChroma');
    const uTex = gl.getUniformLocation(progSwarm, 'uTex');

    gl.uniform2f(uRes, s.width, s.height);
    gl.uniform1f(uEntry, s.entrySpring);
    gl.uniform2f(uRippleOrigin, s.flockCenterX, s.flockCenterY);
    gl.uniform1f(uTime, timeSec);
    gl.uniform1f(uChroma, s.chromaticStrength);
    gl.uniform1i(uTex, 0);

    for (let i = 0; i < drawList.length; i++) {
      const card = drawList[i];
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(card.project.id));
      gl.uniform2f(uCardCenter, card.sx, card.sy);
      gl.uniform2f(uCardSize, card.sw, card.sh);
      gl.uniform3f(uTilt, card.pitch, card.yaw, card.roll);
      gl.uniform1f(uHover, card.hover);
      gl.uniform1f(uAspect, card.project.aspect);
      gl.uniform1f(uDof, card.dof);
      gl.uniform1f(uAlpha, card.alpha);
      gl.drawElements(gl.TRIANGLES, cardMesh.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  function renderGrid(gridCards, dt) {
    const s = App.state;
    gl.useProgram(progGrid);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    bindCardMesh(progGrid);

    const uRes = gl.getUniformLocation(progGrid, 'uRes');
    const uCardCenter = gl.getUniformLocation(progGrid, 'uCardCenter');
    const uCardSize = gl.getUniformLocation(progGrid, 'uCardSize');
    const uFisheye = gl.getUniformLocation(progGrid, 'uFisheye');
    const uScrollVel = gl.getUniformLocation(progGrid, 'uScrollVel');
    const uHover = gl.getUniformLocation(progGrid, 'uHover');
    const uEntry = gl.getUniformLocation(progGrid, 'uEntry');
    const uChroma = gl.getUniformLocation(progGrid, 'uChroma');
    const uAlpha = gl.getUniformLocation(progGrid, 'uAlpha');
    const uAspect = gl.getUniformLocation(progGrid, 'uAspect');
    const uTex = gl.getUniformLocation(progGrid, 'uTex');

    gl.uniform2f(uRes, s.width, s.height);
    gl.uniform1f(uFisheye, s.fisheyeStrength);
    gl.uniform1f(uScrollVel, s.scrollVel);
    gl.uniform1f(uEntry, s.entrySpring);
    gl.uniform1f(uChroma, s.chromaticStrength);
    gl.uniform1i(uTex, 0);

    for (let i = 0; i < gridCards.length; i++) {
      const card = gridCards[i];
      const cy = card.cy - s.scrollCurrent;
      if (cy + card.h < -240 || cy - card.h > s.height + 240) continue;

      const targetHover = i === s.hoveredGridIndex ? 1.0 : 0.0;
      card.hover += (targetHover - card.hover) * Math.min(1, dt * 11);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(card.project.id));
      gl.uniform2f(uCardCenter, card.cx, cy);
      gl.uniform2f(uCardSize, card.w, card.h);
      gl.uniform1f(uHover, card.hover);
      gl.uniform1f(uAlpha, 1.0);
      gl.uniform1f(uAspect, card.project.aspect);
      gl.drawElements(gl.TRIANGLES, cardMesh.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  function renderListPreviews(dt) {
    const s = App.state;
    if (s.listPreviews.length === 0) return;

    gl.useProgram(progList);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    bindCardMesh(progList);

    const uRes = gl.getUniformLocation(progList, 'uRes');
    const uSize = gl.getUniformLocation(progList, 'uSize');
    const uCenter = gl.getUniformLocation(progList, 'uCenter');
    const uScale = gl.getUniformLocation(progList, 'uScale');
    const uWarp = gl.getUniformLocation(progList, 'uWarp');
    const uDir = gl.getUniformLocation(progList, 'uDir');
    const uFisheye = gl.getUniformLocation(progList, 'uFisheye');
    const uAlpha = gl.getUniformLocation(progList, 'uAlpha');
    const uAspect = gl.getUniformLocation(progList, 'uAspect');
    const uChroma = gl.getUniformLocation(progList, 'uChroma');
    const uTex = gl.getUniformLocation(progList, 'uTex');

    const W = s.width;
    const H = s.height;
    gl.uniform2f(uRes, W, H);
    gl.uniform1f(uFisheye, s.fisheyeStrength);
    gl.uniform1f(uChroma, s.chromaticStrength);
    gl.uniform1i(uTex, 0);

    const baseW = Math.max(220, Math.min(340, W * 0.21));
    const gap = 36;
    const toRemove = new Set();

    for (let i = 0; i < s.listPreviews.length; i++) {
      const item = s.listPreviews[i];
      const aspect = item.project.aspect || 1.778;
      let w = baseW;
      let h = w / aspect;
      if (h > baseW * 1.05) {
        h = baseW * 1.05;
        w = h * aspect;
      }

      if (!item.exiting || Number.isNaN(item.cx) || Number.isNaN(item.cy)) {
        const flipX = s.mouseX + gap + w > W - 16;
        const rawTx = flipX ? s.mouseX - gap - w * 0.5 : s.mouseX + gap + w * 0.5;
        let rawTy = s.mouseY + gap + h * 0.5;
        if (rawTy + h * 0.5 > H - 16) {
          rawTy = s.mouseY - gap - h * 0.5;
        }
        const tx = Math.max(w * 0.5 + 16, Math.min(W - w * 0.5 - 16, rawTx));
        const ty = Math.max(h * 0.5 + 16, Math.min(H - h * 0.5 - 16, rawTy));

        if (Number.isNaN(item.cx) || Number.isNaN(item.cy)) {
          item.cx = tx;
          item.cy = ty;
        } else {
          const posLerp = Math.min(1, dt * 14);
          item.cx += (tx - item.cx) * posLerp;
          item.cy += (ty - item.cy) * posLerp;
        }
      }

      const warpRate = item.exiting ? 10 : 7.5;
      const alphaRate = item.exiting ? 11 : 12;
      item.warp += (item.targetWarp - item.warp) * Math.min(1, dt * warpRate);
      item.scale += (item.targetScale - item.scale) * Math.min(1, dt * 9);
      item.alpha += (item.targetAlpha - item.alpha) * Math.min(1, dt * alphaRate);

      if (!item.exiting && item.warp < 0.0015) item.warp = 0;
      if (item.exiting && item.alpha < 0.02) {
        toRemove.add(item);
        continue;
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(item.project.id));
      gl.uniform2f(uSize, w, h);
      gl.uniform2f(uCenter, item.cx, item.cy);
      gl.uniform1f(uScale, item.scale);
      gl.uniform1f(uWarp, item.warp);
      gl.uniform1f(uDir, item.dir || 1);
      gl.uniform1f(uAlpha, item.alpha * 0.96);
      gl.uniform1f(uAspect, aspect);
      gl.drawElements(gl.TRIANGLES, cardMesh.count, gl.UNSIGNED_SHORT, 0);
    }

    if (toRemove.size) {
      s.listPreviews = s.listPreviews.filter((it) => !toRemove.has(it));
    }
  }

  function renderLiquidOverlay(timeSec) {
    const s = App.state;
    if (s.loadingStage === 'done') return;

    gl.useProgram(progLiquid);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    bindQuad(progLiquid);

    gl.uniform2f(gl.getUniformLocation(progLiquid, 'uRes'), canvas.width, canvas.height);
    gl.uniform1f(gl.getUniformLocation(progLiquid, 'uTime'), timeSec);
    gl.uniform2f(gl.getUniformLocation(progLiquid, 'uPointer'), s.smoothPointerX, s.smoothPointerY);
    gl.uniform2f(gl.getUniformLocation(progLiquid, 'uOrbit'), s.liquidYaw, s.liquidPitch);
    gl.uniform1f(gl.getUniformLocation(progLiquid, 'uMorphMode'), s.morphMode);
    gl.uniform1f(gl.getUniformLocation(progLiquid, 'uInhale'), s.inhaleProgress);
    gl.uniform1f(gl.getUniformLocation(progLiquid, 'uBurst'), s.burstProgress);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  return {
    init,
    resize,
    renderBackground,
    renderSwarm,
    renderGrid,
    renderListPreviews,
    renderLiquidOverlay
  };
})();
