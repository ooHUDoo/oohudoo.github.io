/* ============================================================================
   UNIFIED GLSL SHADER LIBRARY (5 PROGRAMS ON ONE ZERO-FLICKER WEBGL CANVAS)
   1. Acid-Green Background + Dynamic Centroid-Tracking ArcMatrix Ripples
   2. Home 3D Swarm Cards (Perspective, Low-Freq Wave Resonance, DOF, Pearl Rim)
   3. Works Grid Cards (Unified Spherical Fisheye + Zero-Aliasing SDF + Chroma)
   4. Works List Preview (Dead-Center Reverse-Fisheye Curved Optical Glass)
   5. Cool-White 3D Pearlescent Liquid SDF Loading + ArcMatrix Acid Ripple Burst
   ============================================================================ */
App.Shaders = {
  bgVS: `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `,

  bgFS: `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uDpr;
    uniform vec2 uRippleOrigin; // live swarm centroid in [0..1] screen UV!
    uniform float uRippleIntensity;
    uniform float uScrollVel;
    uniform float uModeList;
    uniform float uIsHome;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    // Evaluate the ArcMatrix luminous optical wave field at any screen UV
    // Returns: x = concentric ring crest, y = ArcMatrix hyperbolic wing wave, z = radial center glow, w = radial dist
    vec4 sampleArcWave(vec2 uv, vec2 origin, float aspect, float t, float isHome) {
      vec2 p = (uv - origin) * vec2(aspect, 1.0);
      float r = length(p);

      // ArcMatrix-style symmetric hyperbolic-elliptical wave field:
      // Combines concentric expanding shock rings with graceful horizontal optical bow-arcs (Fig 2!)
      float speed = mix(0.85, 1.18, isHome);
      float freq = mix(8.2, 11.4, isHome);

      // Gentle breathing radial distortion so rings feel acoustic and organic
      float anisoR = length(vec2(p.x * 0.92, p.y * 1.12));
      float waveA = 0.5 + 0.5 * sin(anisoR * freq - t * speed);
      float waveB = 0.5 + 0.5 * sin(anisoR * (freq * 1.92) - t * (speed * 1.48) + 1.35);

      float ringCrest = pow(waveA, 2.3) * 0.72 + pow(waveB, 3.6) * 0.42;

      // Signature ArcMatrix dual symmetrical wing-arcs pinching horizontally through the flock centroid
      float bowDist = abs(p.y) - (0.045 + 0.44 * p.x * p.x);
      float wingBand = exp(-abs(bowDist) * 7.2) * smoothstep(0.03, 0.24, abs(p.x));
      float wingRipples = pow(0.5 + 0.5 * sin(abs(bowDist) * 26.0 - t * 2.1 + r * 4.0), 2.4);
      float arcWing = (wingBand * 0.75 + wingBand * wingRipples * 0.65);

      // Smooth fade envelope around centroid -> edges
      float envelope = smoothstep(0.015, 0.14, r) * (1.0 - smoothstep(0.55, 1.32, r));
      float centerGlow = exp(-r * r * 5.2);

      return vec4(ringCrest * envelope, arcWing * (1.0 - smoothstep(0.52, 1.22, r)), centerGlow, r);
    }

    void main() {
      vec2 uv = vUv;
      float aspect = uRes.x / max(uRes.y, 1.0);
      vec2 origin = vec2(uRippleOrigin.x, 1.0 - uRippleOrigin.y);

      // Vivid Acid Chartreuse base gradient
      vec3 acidCore = vec3(0.790, 0.976, 0.135);   // luminous acid lime
      vec3 acidBase = vec3(0.745, 0.955, 0.095);   // signature acid green
      vec3 acidEdge = vec3(0.665, 0.892, 0.055);   // deeper outer corner
      float screenR = length((uv - 0.5) * vec2(aspect, 1.0));
      vec3 smoothBg = mix(acidCore, acidEdge, smoothstep(0.08, 1.15, screenR));

      if (uIsHome > 0.5) {
        // =====================================================================
        // HOME: PIXEL-GRID HALFTONE MATRIX ARCMATRIX OPTICAL RIPPLE GRADIENT
        // High-fashion smooth iridescent-lime gradient built from a crisp pixel grid!
        // =====================================================================
        float cellPx = max(4.5, 5.5 * uDpr);
        vec2 cellIdx = floor(gl_FragCoord.xy / cellPx);
        vec2 cellUv = (cellIdx + 0.5) * cellPx / uRes;
        vec2 cellLocal = fract(gl_FragCoord.xy / cellPx) - 0.5; // [-0.5 .. 0.5]

        // Evaluate wave field at BOTH quantized pixel-grid cell center & continuous UV
        vec4 qWave = sampleArcWave(cellUv, origin, aspect, uTime, 1.0);
        vec4 cWave = sampleArcWave(uv, origin, aspect, uTime, 1.0);

        float intensity = clamp(uRippleIntensity, 0.0, 2.0);
        float qEnergy = clamp((qWave.x * 1.12 + qWave.y * 0.92 + qWave.z * 0.85) * intensity, 0.0, 1.35);
        float cEnergy = clamp((cWave.x * 0.95 + cWave.y * 0.78 + cWave.z * 0.80) * intensity, 0.0, 1.25);

        // Multi-stop ArcMatrix luxury optical gradient:
        // Deep acid -> cool seafoam-mint shoulder -> electric lime-cream -> radiant pearl white!
        vec3 mintTint   = vec3(0.58, 0.94, 0.74);  // crisp editorial mint-cyan undertone
        vec3 limeBright = vec3(0.89, 1.00, 0.42);  // electric luminous lime
        vec3 pearlWhite = vec3(0.985, 1.00, 0.935);// radiant warm-white wave peak
        vec3 cyanGlint  = vec3(0.84, 0.99, 0.97);  // restrained optical cyan glint

        // Quantized cell color (gives each pixel tile its own luminous editorial shade!)
        vec3 cellCol = mix(acidBase, mintTint, smoothstep(0.10, 0.44, qWave.x) * (1.0 - smoothstep(0.42, 0.82, qEnergy)) * 0.58);
        cellCol = mix(cellCol, limeBright, smoothstep(0.18, 0.62, qEnergy) * 0.78);
        cellCol = mix(cellCol, pearlWhite, smoothstep(0.44, 1.05, qEnergy) * 0.92);
        cellCol = mix(cellCol, cyanGlint, smoothstep(0.32, 0.85, qWave.y) * 0.34);

        // Smooth ambient undertone behind the pixel matrix
        vec3 ambientCol = mix(smoothBg, limeBright, cEnergy * 0.42);
        ambientCol = mix(ambientCol, pearlWhite, smoothstep(0.50, 1.15, cEnergy) * 0.46);

        // Crisp square-dot Pixel Matrix geometry:
        // Pixel tile size swells organically on bright wave crests & thins out in calm zones,
        // preserving razor-clean hairline grid channels between adjacent pixel cells!
        float cheb = max(abs(cellLocal.x), abs(cellLocal.y)); // square pixel cell distance
        float circ = length(cellLocal);
        float shapeDist = mix(cheb, circ, 0.28); // refined softly-squared optical pixel!

        // Tile radius modulates from subtle architectural micro-pixels (0.20) up to dense glowing tiles (0.44)
        float tileRadius = mix(0.20, 0.435, clamp(qEnergy * 0.88, 0.0, 1.0));
        float pixelMask = 1.0 - smoothstep(tileRadius - 0.06, tileRadius + 0.04, shapeDist);

        // Delicate recessed micro-grid seam between pixel blocks so grid texture always reads crisply
        float gridSeam = smoothstep(0.42, 0.495, cheb);
        vec3 seamTint = mix(acidEdge * 0.93, mintTint * 0.86, clamp(qEnergy * 0.65, 0.0, 1.0));

        // Compose pixel matrix tiles over luminous ambient wave gradient
        vec3 col = mix(ambientCol, cellCol, pixelMask * (0.48 + 0.52 * clamp(qEnergy * 1.15, 0.0, 1.0)));
        col = mix(col, seamTint, gridSeam * (0.14 + 0.22 * clamp(qEnergy, 0.0, 1.0)) * min(intensity, 1.2));

        // Subtle crisp center beacon glow directly under moving swarm centroid
        col += vec3(0.08, 0.09, 0.06) * qWave.z * min(intensity, 1.2);

        float grain = (hash21(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.018;
        col += grain;
        gl_FragColor = vec4(col, 1.0);
        return;
      }

      // WORKS PAGE: clean breathing acid-green optical field with delicate pixel micro-texture
      vec4 wWave = sampleArcWave(uv, origin, aspect, uTime, 0.0);
      float boost = mix(1.0, 0.72, uModeList) + min(abs(uScrollVel) * 0.008, 0.35);
      vec3 col = smoothBg;
      col = mix(col, vec3(0.96, 1.0, 0.87), wWave.x * 0.30 * boost);
      col = mix(col, vec3(0.84, 1.0, 0.94), wWave.y * 0.22 * boost);
      col += vec3(0.09, 0.11, 0.05) * wWave.z;

      float grain = (hash21(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.022;
      col += grain;
      gl_FragColor = vec4(col, 1.0);
    }
  `,

  /* Home 3D Swarm Constellation Cards */
  swarmVS: `
    precision highp float;
    attribute vec2 aGridUv;

    uniform vec2 uRes;
    uniform vec2 uCardCenter;  // projected 2D screen pixels
    uniform vec2 uCardSize;    // projected pixel size
    uniform vec3 uTilt;        // (pitchX, yawY, rollZ) radians
    uniform float uHover;      // 0 -> 1 smooth lift
    uniform float uEntry;      // 0 -> 1 burst scatter
    uniform vec2 uRippleOrigin;// live swarm centroid [0..1]
    uniform float uTime;

    varying vec2 vUv;
    varying float vRippleCrest;

    void main() {
      float pad = 0.026;
      vec2 uv = mix(vec2(-pad), vec2(1.0 + pad), aGridUv);
      vUv = uv;

      // Local 3D plane point centered at 0
      vec3 lp = vec3((uv - 0.5) * uCardSize, 0.0);

      // Apply smooth local axial rotation (dampened when hovered for crisp legibility)
      float damp = 1.0 - uHover * 0.76;
      float rx = uTilt.x * damp;
      float ry = uTilt.y * damp;
      float rz = uTilt.z * damp;

      // Roll Z
      float cz = cos(rz), sz = sin(rz);
      lp.xy = mat2(cz, -sz, sz, cz) * lp.xy;
      // Yaw Y
      float cy = cos(ry), sy = sin(ry);
      lp.xz = mat2(cy, -sy, sy, cy) * lp.xz;
      // Pitch X
      float cx = cos(rx), sx = sin(rx);
      lp.yz = mat2(cx, -sx, sx, cx) * lp.yz;

      // Local perspective foreshortening
      float persp = 920.0 / max(420.0, 920.0 - lp.z);
      vec2 localPx = lp.xy * persp * (1.0 + uHover * 0.22);

      // Centrifugal burst outward from viewport center on entry
      vec2 screenCenter = uRes * 0.5;
      vec2 relCenter = vec2(uCardCenter.x - screenCenter.x, screenCenter.y - uCardCenter.y);
      float burstEase = mix(0.06, 1.0, uEntry);
      vec2 px = relCenter * burstEase + localPx * mix(0.28, 1.0, uEntry);

      vec2 ndc = px / (uRes * 0.5);

      // Low-frequency ArcMatrix ripple resonance sweeping over card!
      float aspect = uRes.x / max(uRes.y, 1.0);
      vec2 uvScreen = ndc * 0.5 + 0.5;
      vec2 origin = vec2(uRippleOrigin.x, 1.0 - uRippleOrigin.y);
      vec2 dVec = (uvScreen - origin) * vec2(aspect, 1.0);
      float r = length(dVec);
      float crest = pow(0.5 + 0.5 * sin(r * 9.2 - uTime * 1.08), 4.0) * smoothstep(0.04, 0.24, r);
      vRippleCrest = crest;

      // Subtle breathing outward push as wave sweeps across card
      ndc += normalize(dVec + vec2(0.0001)) * crest * 0.0065 * (1.0 - uHover * 0.7);

      gl_Position = vec4(ndc, 0.0, 1.0);
    }
  `,

  swarmFS(hasDeriv) {
    return `
      ${hasDeriv ? '#extension GL_OES_standard_derivatives : enable' : ''}
      precision highp float;

      uniform sampler2D uTex;
      uniform float uAspect;
      uniform float uHover;
      uniform float uDof;      // depth-of-field blur amount (0 front/hover, up to 1 back)
      uniform float uAlpha;
      uniform float uChroma;
      uniform float uTime;

      varying vec2 vUv;
      varying float vRippleCrest;

      float sdRoundedBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      void main() {
        vec2 p = vUv - 0.5;
        vec2 pBox = vec2(p.x * uAspect, p.y);
        vec2 halfBox = vec2(0.5 * uAspect, 0.5);
        float radius = 0.036;

        float sdf = sdRoundedBox(pBox, halfBox, radius);
        ${hasDeriv ? 'float aa = max(fwidth(sdf), 0.0014);' : 'float aa = 0.0032;'}
        float edgeAlpha = 1.0 - smoothstep(-aa * 0.85, aa * 0.85, sdf);
        if (edgeAlpha <= 0.001) discard;

        // Micro liquid-glass edge refraction when ArcMatrix ripple sweeps past card
        float edgeDist = smoothstep(-0.16, 0.0, sdf);
        vec2 refractUv = vUv + normalize(p + vec2(0.0001)) * (vRippleCrest * edgeDist * 0.012);

        // Soft cinematic DOF for deep background cards — snaps razor sharp on Hover!
        float blur = uDof * (1.0 - uHover) * 0.011;
        vec3 col;
        if (blur > 0.0006) {
          vec3 acc = texture2D(uTex, clamp(refractUv, 0.002, 0.998)).rgb * 0.32;
          acc += texture2D(uTex, clamp(refractUv + vec2(blur, blur * 0.7), 0.002, 0.998)).rgb * 0.17;
          acc += texture2D(uTex, clamp(refractUv + vec2(-blur, blur * 0.7), 0.002, 0.998)).rgb * 0.17;
          acc += texture2D(uTex, clamp(refractUv + vec2(blur, -blur * 0.7), 0.002, 0.998)).rgb * 0.17;
          acc += texture2D(uTex, clamp(refractUv + vec2(-blur, -blur * 0.7), 0.002, 0.998)).rgb * 0.17;
          col = acc;
        } else {
          float ca = uChroma * (0.0012 + uHover * 0.0028 + vRippleCrest * 0.003);
          vec2 dir = normalize(p + vec2(0.0001));
          float rC = texture2D(uTex, clamp(refractUv + dir * ca, 0.002, 0.998)).r;
          float gC = texture2D(uTex, clamp(refractUv, 0.002, 0.998)).g;
          float bC = texture2D(uTex, clamp(refractUv - dir * ca, 0.002, 0.998)).b;
          col = vec3(rC, gC, bC);
        }

        // Restrained pearlescent thin-film rim halo on hover + subtle wave pulse
        float rimMask = smoothstep(-0.028, -0.002, sdf) * edgeAlpha;
        float iridPhase = vUv.x * 1.4 + vUv.y * 0.8 + uTime * 0.5;
        vec3 pearl = 0.62 + 0.38 * cos(6.28318 * (iridPhase + vec3(0.0, 0.33, 0.67)));
        col = mix(col, pearl, rimMask * (uHover * 0.72 + vRippleCrest * 0.18));

        // Gentle brightness lift on focused card
        col *= (1.0 + uHover * 0.08);

        gl_FragColor = vec4(col, edgeAlpha * uAlpha);
      }
    `;
  },

  /* Works Grid Cards — Unified Spherical Fisheye */
  gridVS: `
    precision highp float;
    attribute vec2 aGridUv;

    uniform vec2 uRes;
    uniform vec2 uCardCenter;
    uniform vec2 uCardSize;
    uniform float uFisheye;
    uniform float uScrollVel;
    uniform float uHover;
    uniform float uEntry;

    varying vec2 vUv;
    varying float vRadius;
    varying float vVel;

    void main() {
      float pad = 0.024;
      vec2 uv = mix(vec2(-pad), vec2(1.0 + pad), aGridUv);
      vUv = uv;

      vec2 localPx = (uv - 0.5) * uCardSize * (1.0 + uHover * 0.038);
      vec2 centerFromMid = vec2(
        uCardCenter.x - uRes.x * 0.5,
        uRes.y * 0.5 - uCardCenter.y
      );

      float springScale = mix(0.65, 1.0, uEntry);
      vec2 px = centerFromMid * springScale + localPx * mix(0.8, 1.0, uEntry);
      vec2 ndc = px / (uRes * 0.5);

      float velNorm = clamp(abs(uScrollVel) * 0.014, 0.0, 0.24);
      ndc *= (1.0 + velNorm * 0.42);

      float aspect = uRes.x / max(uRes.y, 1.0);
      vec2 pPhys = vec2(ndc.x * aspect, ndc.y);
      float maxR2 = aspect * aspect + 1.0;
      float rn2 = dot(pPhys, pPhys) / maxR2;

      float k = uFisheye * 1.45;
      float centerBoost = 1.0 + 0.16 * uFisheye;
      float denom = sqrt(1.0 + k * rn2);
      vec2 warped = (ndc * centerBoost) / denom;

      warped.y -= clamp(uScrollVel * 0.0014, -0.09, 0.09) * rn2 * (0.4 + uFisheye * 0.6);

      vRadius = sqrt(rn2);
      vVel = velNorm;
      gl_Position = vec4(warped, 0.0, 1.0);
    }
  `,

  gridFS(hasDeriv) {
    return `
      ${hasDeriv ? '#extension GL_OES_standard_derivatives : enable' : ''}
      precision highp float;

      uniform sampler2D uTex;
      uniform float uChroma;
      uniform float uHover;
      uniform float uAlpha;
      uniform float uAspect;

      varying vec2 vUv;
      varying float vRadius;
      varying float vVel;

      float sdRoundedBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      void main() {
        vec2 p = vUv - 0.5;
        vec2 pBox = vec2(p.x * uAspect, p.y);
        vec2 halfBox = vec2(0.5 * uAspect, 0.5);
        float radius = 0.032;

        float sdf = sdRoundedBox(pBox, halfBox, radius);
        ${hasDeriv ? 'float aa = max(fwidth(sdf), 0.0014);' : 'float aa = 0.0032;'}
        float edgeAlpha = 1.0 - smoothstep(-aa * 0.85, aa * 0.85, sdf);
        if (edgeAlpha <= 0.001) discard;

        vec2 dir = normalize(vUv - 0.5 + vec2(0.0001));
        float caAmount = uChroma * (0.0012 + pow(vRadius, 1.75) * 0.0075 + vVel * 0.011);

        float rCol = texture2D(uTex, clamp(vUv + dir * caAmount, 0.002, 0.998)).r;
        float gCol = texture2D(uTex, clamp(vUv, 0.002, 0.998)).g;
        float bCol = texture2D(uTex, clamp(vUv - dir * caAmount, 0.002, 0.998)).b;
        vec3 col = vec3(rCol, gCol, bCol);

        float hoverLift = uHover * 0.075;
        col = col * (1.0 + hoverLift) + vec3(hoverLift * 0.25);

        float rimMask = smoothstep(-0.022, -0.002, sdf) * edgeAlpha;
        vec3 pearlRim = mix(vec3(0.65, 0.95, 1.0), vec3(1.0, 0.72, 0.95), vUv.x);
        col = mix(col, pearlRim, rimMask * uHover * 0.45);

        gl_FragColor = vec4(col, edgeAlpha * uAlpha);
      }
    `;
  },

  /* Works List Preview — Dead-Center Reverse-Fisheye Curved Optical Glass */
  listPreviewVS: `
    precision highp float;
    attribute vec2 aGridUv;

    uniform vec2 uRes;
    uniform vec2 uSize;
    uniform vec2 uCenter;
    uniform float uScale;
    uniform float uWarp;
    uniform float uDir;
    uniform float uFisheye;

    varying vec2 vUv;
    varying float vWarp;

    void main() {
      float pad = 0.03;
      vec2 uv = mix(vec2(-pad), vec2(1.0 + pad), aGridUv);
      vUv = uv;

      vec2 c = uv - 0.5;
      float r2 = dot(c, c);
      float k = uWarp * (0.48 + uFisheye * 0.42);
      vec2 sz = uSize * uScale;
      vec2 local = c * sz;
      local.y *= (1.0 + k * (0.35 + 1.45 * r2));
      local.x += c.x * sz.x * k * (0.28 + 0.95 * c.y * c.y);
      local.x += (c.y * c.y - 0.12) * uDir * k * 0.55 * sz.x;
      vec2 px = vec2(uCenter.x + local.x, uCenter.y - local.y);
      gl_Position = vec4(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0, 0.0, 1.0);
      vWarp = uWarp;
    }
  `,

  listPreviewFS(hasDeriv) {
    return `
      ${hasDeriv ? '#extension GL_OES_standard_derivatives : enable' : ''}
      precision highp float;

      uniform sampler2D uTex;
      uniform float uAlpha;
      uniform float uAspect;
      uniform float uChroma;

      varying vec2 vUv;
      varying float vWarp;

      float sdRoundedBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      void main() {
        vec2 p = vUv - 0.5;
        float r2 = dot(p, p);
        vec2 refrUv = vUv + p * (r2 * vWarp * 0.22);

        vec2 pBox = vec2(p.x * uAspect, p.y);
        vec2 halfBox = vec2(0.5 * uAspect, 0.5);
        float sdf = sdRoundedBox(pBox, halfBox, 0.022);
        ${hasDeriv ? 'float aa = max(fwidth(sdf), 0.0014);' : 'float aa = 0.003;'}
        float mask = 1.0 - smoothstep(-aa * 0.85, aa * 0.85, sdf);
        if (mask <= 0.001) discard;

        vec3 col;
        float blur = vWarp * 0.024;
        vec2 blurDir = vec2(1.0, p.y * 0.65) * blur;

        if (blur > 0.0005) {
          float ca = vWarp * (0.004 + uChroma * 0.012);
          vec3 acc = vec3(0.0);
          for (int i = -3; i <= 3; i++) {
            float fi = float(i) / 3.0;
            vec2 tap = refrUv + blurDir * fi;
            float r = texture2D(uTex, clamp(tap + vec2(ca, 0.0), 0.002, 0.998)).r;
            float g = texture2D(uTex, clamp(tap, 0.002, 0.998)).g;
            float b = texture2D(uTex, clamp(tap - vec2(ca, 0.0), 0.002, 0.998)).b;
            acc += vec3(r, g, b);
          }
          col = acc / 7.0;
        } else {
          col = texture2D(uTex, clamp(vUv, 0.002, 0.998)).rgb;
        }

        col += vec3(0.88, 0.96, 1.0) * (vWarp * 0.08 * smoothstep(0.0, 0.5, abs(p.x)));
        gl_FragColor = vec4(col, mask * uAlpha);
      }
    `;
  },

  /* Cool-White 3D Pearlescent Liquid SDF Loading + ArcMatrix Acid Ripple Burst */
  liquidVS: `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `,

  liquidFS: `
    precision highp float;
    varying vec2 vUv;

    uniform vec2 uRes;
    uniform float uTime;
    uniform vec2 uPointer;
    uniform vec2 uOrbit;
    uniform float uMorphMode;
    uniform float uInhale;
    uniform float uBurst;

    mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
    }

    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    float sdLiquidRibbon(vec3 p, float t) {
      vec3 q = p;
      q.y -= sin(q.x * 1.45 + t * 0.9) * 0.24;
      q.z += cos(q.x * 1.15 - t * 0.7) * 0.26;
      q.xy *= rot(0.18 + sin(t * 0.55) * 0.14);

      vec3 a = q;
      a.y += 0.10 * sin(a.z * 2.6 + t);
      float dCrest = length(vec2(length(a.xz * vec2(0.76, 1.18)) - 0.82, a.y * 2.15)) - 0.26;

      vec3 b = q - vec3(0.52, 0.28, -0.12);
      b.xz *= rot(-0.45);
      b.xy *= rot(0.38);
      float dWing = length(vec2(length(b.xy * vec2(0.75, 1.55)) - 0.42, b.z * 2.2)) - 0.19;

      vec3 c = q - vec3(-0.36, -0.26, 0.14);
      c.yz *= rot(0.42);
      float dSkirt = length(vec2(length(c.xz * vec2(0.9, 1.25)) - 0.36, c.y * 1.9)) - 0.17;

      float d = smin(dCrest, dWing, 0.36);
      d = smin(d, dSkirt, 0.34);
      d += 0.022 * sin(q.x * 4.5 + q.y * 3.0 - t * 1.6) * cos(q.z * 3.5 + t);
      return d * 0.78;
    }

    float sdLiquidTorus(vec3 p, float t) {
      vec3 q = p;
      q.xz *= rot(t * 0.35);
      q.xy *= rot(0.45 + sin(t * 0.5) * 0.2);
      float angle = atan(q.z, q.x);
      float rad = 0.78 + 0.12 * sin(angle * 3.0 + t * 1.4);
      vec2 tor = vec2(length(q.xz) - rad, q.y + 0.12 * cos(angle * 2.0 - t * 1.2));
      float tube = 0.24 + 0.055 * sin(angle * 4.0 - t * 2.0);
      return (length(tor) - tube) * 0.82;
    }

    float sdMetaballs(vec3 p, float t) {
      vec3 c1 = vec3(sin(t * 0.95) * 0.62, cos(t * 0.75) * 0.34, sin(t * 0.6) * 0.35);
      vec3 c2 = vec3(cos(t * 0.85 + 1.8) * 0.64, sin(t * 1.05) * 0.36, cos(t * 0.7) * 0.32);
      vec3 c3 = vec3(sin(t * 0.7 + 3.6) * 0.48, cos(t * 0.9 + 2.1) * 0.44, -sin(t * 0.8) * 0.4);
      vec3 c4 = vec3(0.0, sin(t * 1.2) * 0.18, 0.0);

      float d = length(p - c1) - 0.40;
      d = smin(d, length(p - c2) - 0.36, 0.44);
      d = smin(d, length(p - c3) - 0.34, 0.44);
      d = smin(d, length(p - c4) - 0.42, 0.48);
      return d * 0.85;
    }

    float mapScene(vec3 p) {
      float inhaleScale = mix(1.0, 0.24, pow(uInhale, 1.55));
      vec3 q = p / inhaleScale;

      float spinBoost = 1.0 + uInhale * 3.2;
      q.xz *= rot(uOrbit.x + uPointer.x * 0.55 + uTime * 0.24 * spinBoost);
      q.yz *= rot(uOrbit.y + uPointer.y * 0.38 + sin(uTime * 0.42) * 0.14);

      float w0 = 0.0, w1 = 0.0, w2 = 0.0;
      if (uMorphMode < -0.5) {
        float cyc = mod(uTime * 0.24, 3.0);
        if (cyc < 1.0) {
          float f = smoothstep(0.15, 0.85, cyc);
          w0 = 1.0 - f; w1 = f;
        } else if (cyc < 2.0) {
          float f = smoothstep(0.15, 0.85, cyc - 1.0);
          w1 = 1.0 - f; w2 = f;
        } else {
          float f = smoothstep(0.15, 0.85, cyc - 2.0);
          w2 = 1.0 - f; w0 = f;
        }
      } else if (uMorphMode < 0.5) {
        w0 = 1.0;
      } else if (uMorphMode < 1.5) {
        w1 = 1.0;
      } else {
        w2 = 1.0;
      }

      float d = 0.0;
      if (w0 > 0.001) d += w0 * sdLiquidRibbon(q, uTime);
      if (w1 > 0.001) d += w1 * sdLiquidTorus(q, uTime);
      if (w2 > 0.001) d += w2 * sdMetaballs(q, uTime);

      if (uInhale > 0.001) {
        d = mix(d, length(q) - 0.65, smoothstep(0.25, 1.0, uInhale));
      }
      return d * inhaleScale;
    }

    vec3 calcNormal(vec3 p) {
      const vec2 e = vec2(0.0022, -0.0022);
      return normalize(
        e.xyy * mapScene(p + e.xyy) +
        e.yyx * mapScene(p + e.yyx) +
        e.yxy * mapScene(p + e.yxy) +
        e.xxx * mapScene(p + e.xxx)
      );
    }

    vec3 pastelIridescence(float phase) {
      vec3 raw = 0.5 + 0.5 * cos(6.28318 * (phase + vec3(0.02, 0.30, 0.60)));
      return mix(vec3(0.82, 0.93, 1.0), raw * 0.58 + 0.42, 0.88);
    }

    void main() {
      float aspect = uRes.x / max(uRes.y, 1.0);
      vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
      float distFromCenter = length(p);

      vec3 labBg = mix(vec3(0.968, 0.976, 0.990), vec3(0.910, 0.928, 0.955), smoothstep(0.0, 1.05, distFromCenter));
      vec3 ro = vec3(0.0, 0.0, 3.25);
      vec3 rd = normalize(vec3(p, -1.48));
      vec3 col = labBg;

      float b = dot(ro, rd);
      float c = dot(ro, ro) - 2.35 * 2.35;
      float disc = b * b - c;

      if (disc > 0.0 && uBurst < 0.72) {
        float t = max(0.0, -b - sqrt(disc));
        float tMax = -b + sqrt(disc);
        float minD = 999.0;
        bool hit = false;

        for (int i = 0; i < 48; i++) {
          vec3 pos = ro + rd * t;
          float d = mapScene(pos);
          minD = min(minD, d);
          if (d < 0.0018) { hit = true; break; }
          t += d;
          if (t > tMax) break;
        }

        if (hit) {
          vec3 pos = ro + rd * t;
          vec3 N = calcNormal(pos);
          vec3 V = -rd;
          float ndotv = max(dot(N, V), 0.0);

          vec3 L1 = normalize(vec3(-0.65, 0.82, 0.75));
          vec3 L2 = normalize(vec3(0.85, 0.15, 0.55));
          vec3 L3 = normalize(vec3(0.0, -0.9, 0.45));

          float diff1 = max(dot(N, L1) * 0.55 + 0.45, 0.0);
          float diff2 = max(dot(N, L2), 0.0);
          float diff3 = max(dot(N, L3), 0.0);

          vec3 body = vec3(0.955, 0.968, 0.992) * (0.78 + 0.24 * diff1);
          body += vec3(0.76, 0.94, 1.0) * diff2 * 0.18;
          body += vec3(1.0, 0.82, 0.95) * diff3 * 0.20;

          float fresnel = pow(1.0 - ndotv, 1.65);
          float foldPhase = (1.0 - ndotv) * 1.15 + N.y * 0.48 + N.x * 0.32 + pos.z * 0.22 + uTime * 0.12;
          vec3 irid = pastelIridescence(foldPhase);
          vec3 iridEdge = pastelIridescence(foldPhase + 0.34);

          float iridAmount = clamp(0.26 + fresnel * 0.78 + uInhale * 0.35, 0.0, 0.95);
          vec3 surf = mix(body, irid * 0.96 + 0.06, iridAmount * 0.72);
          surf = mix(surf, iridEdge, pow(fresnel, 2.2) * 0.65);

          vec3 H1 = normalize(L1 + V);
          vec3 H2 = normalize(L2 + V);
          surf += vec3(1.0) * pow(max(dot(N, H1), 0.0), 42.0) * 0.72;
          surf += iridEdge * pow(max(dot(N, H2), 0.0), 18.0) * 0.28;

          float rimFeather = smoothstep(0.0, 0.22, ndotv);
          vec3 rimTint = mix(vec3(0.68, 0.89, 1.0), vec3(0.98, 0.74, 0.94), 0.5 + 0.5 * N.y);
          surf = mix(rimTint, surf, rimFeather);
          surf = mix(surf, vec3(0.96, 1.0, 0.85), smoothstep(0.55, 1.0, uInhale));

          col = surf;
        } else {
          float aura = exp(-minD * 20.0);
          vec3 auraCol = mix(vec3(0.84, 0.94, 1.0), vec3(0.99, 0.86, 0.97), 0.5 + 0.5 * p.y);
          col = mix(col, auraCol, aura * 0.34);
        }
      }

      float overlayAlpha = 1.0;
      if (uBurst > 0.0001) {
        float maxDist = length(vec2(aspect * 0.5, 0.5)) * 1.32;
        float waveR = pow(uBurst, 0.78) * maxDist;

        float innerFade = smoothstep(waveR - 0.16, waveR + 0.02, distFromCenter);
        overlayAlpha = innerFade;

        float ringMain = exp(-pow((distFromCenter - waveR) / 0.055, 2.0));
        float ringLead = exp(-pow((distFromCenter - (waveR + 0.085)) / 0.04, 2.0));
        float ringTrail = exp(-pow((distFromCenter - (waveR - 0.095)) / 0.05, 2.0));

        vec3 acidWave = vec3(0.77, 0.97, 0.11);
        vec3 cyanWave = vec3(0.62, 0.97, 0.98);
        vec3 waveCol = acidWave * ringMain * 1.1 + cyanWave * ringLead * 0.65 + vec3(1.0) * ringTrail * 0.85;

        col = mix(col, vec3(0.96, 1.0, 0.84), ringMain * 0.75);
        col += waveCol * (1.0 - smoothstep(0.72, 1.0, uBurst));

        float crestAlpha = (ringMain * 0.88 + ringLead * 0.42 + ringTrail * 0.36) * (1.0 - smoothstep(0.75, 1.0, uBurst));
        overlayAlpha = clamp(max(overlayAlpha, crestAlpha), 0.0, 1.0);
      }

      gl_FragColor = vec4(col, overlayAlpha);
    }
  `
};
