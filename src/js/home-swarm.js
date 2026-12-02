/* ============================================================================
   HOME 3D SWARM ENGINE (CURL NOISE + BOIDS SEPARATION + CENTROID RIPPLES)
   Strict "Hover-Without-Stopping" Principle: hovered card lifts to frontmost
   layer, sharpens DOF & illuminates pearlescent edge while continuing to drift!
   ============================================================================ */
App.HomeSwarm = (() => {
  let agents = [];
  let drawOrder = [];
  let simTime = 2.4;
  let densityScale = 1;

  // Smooth analytic 3D divergence-free-inspired curl vector field
  function curlField(x, y, z, t) {
    const s = 0.88;
    const fx = Math.sin(y * s + t * 0.55) * Math.cos(z * s - t * 0.35) - Math.cos(z * s * 1.15 + t * 0.42);
    const fy = Math.sin(z * s + t * 0.48) * Math.cos(x * s + t * 0.38) - Math.cos(x * s * 1.1 - t * 0.36);
    const fz = Math.sin(x * s - t * 0.52) * Math.cos(y * s + t * 0.44) - Math.cos(y * s * 1.05 + t * 0.32);
    return { x: fx, y: fy, z: fz };
  }

  function init() {
    agents = [];
    const pool = App.getVisibleProjects();
    const count = Math.min(40, Math.max(pool.length, 12));
    densityScale = Math.min(1, Math.sqrt(18 / count));
    const radiusBoost = Math.min(1.25, Math.cbrt(count / 18));
    for (let i = 0; i < count; i++) {
      const proj = pool[i % pool.length];
      // Golden-angle Fibonacci sphere distribution as initial flock seed
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = (0.85 + (i % 3) * 0.24) * radiusBoost;

      agents.push({
        id: i,
        project: proj,
        x: Math.sin(phi) * Math.cos(theta) * r * 1.45,
        y: Math.cos(phi) * r * 0.72,
        z: Math.sin(phi) * Math.sin(theta) * r * 1.05,
        vx: -Math.sin(theta) * 0.14,
        vy: Math.cos(phi) * 0.05,
        vz: Math.cos(theta) * 0.14,
        phase: i * 1.37,
        sizeScale: 0.84 + ((i * 7) % 5) * 0.065,
        // Projected frame attributes
        sx: 0,
        sy: 0,
        sw: 180,
        sh: 180,
        depth: 0,
        pitch: 0,
        yaw: 0,
        roll: 0,
        dof: 0,
        alpha: 1,
        hover: 0
      });
    }
    drawOrder = agents.slice();
  }

  function step(dt) {
    const s = App.state;
    const speed = s.swarmSpeed;
    simTime += dt * 0.58 * speed;

    // Smooth camera orbit damping from drag + gentle pointer parallax
    s.swarmCamYaw += (s.swarmTargetYaw - s.swarmCamYaw) * Math.min(1, dt * 6);
    s.swarmCamPitch += (s.swarmTargetPitch - s.swarmCamPitch) * Math.min(1, dt * 6);

    const camYaw = s.swarmCamYaw + s.smoothPointerX * 0.18;
    const camPitch = s.swarmCamPitch + s.smoothPointerY * 0.12;
    const cosY = Math.cos(camYaw), sinY = Math.sin(camYaw);
    const cosP = Math.cos(camPitch), sinP = Math.sin(camPitch);

    // Macroscopic flock migration spline (graceful sweeping bird-flock arc so centroid-following ripples visibly glide!)
    const macroX = Math.sin(simTime * 0.46) * 0.78 + Math.cos(simTime * 0.24) * 0.28;
    const macroY = Math.cos(simTime * 0.54) * 0.34 + Math.sin(simTime * 0.31) * 0.16 - 0.05;
    const macroZ = Math.sin(simTime * 0.34) * 0.30;

    const n = agents.length;

    // Step 1: 3D Curl Noise + Boids Separation + Macro Cohesion + Axial Swirl
    // IMPORTANT: Even when hovered, agents NEVER freeze — they keep gliding smoothly!
    for (let i = 0; i < n; i++) {
      const a = agents[i];

      // Vector toward moving macroscopic flock core
      const toCx = macroX - a.x;
      const toCy = macroY - a.y;
      const toCz = macroZ - a.z;

      // Gentle axial orbital swirl around moving flock spine
      const swirlX = -toCz * 0.34;
      const swirlZ = toCx * 0.34;
      const swirlY = Math.sin(simTime * 0.8 + a.phase) * 0.16;

      // 3D Curl turbulence for fluid murmuration curves
      const curl = curlField(a.x * 0.72, a.y * 0.72, a.z * 0.72, simTime);

      // Pairwise Boids separation repulsion so cards breathe gracefully
      let repX = 0, repY = 0, repZ = 0;
      const sepRadius = 0.78 * Math.min(1.28, Math.pow(Math.max(n, 18) / 18, 0.35));
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const b = agents[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dz = a.z - b.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq > 0.0001 && distSq < sepRadius * sepRadius) {
          const dist = Math.sqrt(distSq);
          const push = ((sepRadius - dist) / sepRadius) * 1.04;
          repX += (dx / dist) * push;
          repY += (dy / dist) * push;
          repZ += (dz / dist) * push;
        }
      }

      // Soft elliptical envelope cohesion (wider horizontally, flatter vertically)
      const ax = toCx * 0.28 + swirlX + curl.x * 0.22 + repX * 0.85;
      const ay = toCy * 0.52 + swirlY + curl.y * 0.16 + repY * 0.95;
      const az = toCz * 0.32 + swirlZ + curl.z * 0.22 + repZ * 0.85;

      const stepDt = dt * speed;
      a.vx += ax * stepDt;
      a.vy += ay * stepDt;
      a.vz += az * stepDt;

      // Silky fluid drag + gentle speed clamp for meditative cinema pace
      const drag = Math.exp(-1.55 * stepDt);
      a.vx *= drag;
      a.vy *= drag;
      a.vz *= drag;

      const vLen = Math.hypot(a.vx, a.vy, a.vz);
      const maxSpeed = 0.56;
      if (vLen > maxSpeed) {
        const sc = maxSpeed / vLen;
        a.vx *= sc; a.vy *= sc; a.vz *= sc;
      }

      a.x += a.vx * stepDt;
      a.y += a.vy * stepDt;
      a.z += a.vz * stepDt;
    }

    // Step 2: 3D Perspective Projection + Real-Time Screen Centroid Calculation
    const W = s.width;
    const H = s.height;
    const isMobile = W < 680;
    const baseCardW = (isMobile ? Math.min(W * 0.32, 136) : Math.min(W * 0.142, 206)) * densityScale;
    const scaleX = isMobile ? W * 0.34 : Math.min(W * 0.31, 440);
    const scaleY = isMobile ? H * 0.28 : Math.min(H * 0.30, 290);
    const focal = 3.85;

    let sumScreenX = 0;
    let sumScreenY = 0;

    for (let i = 0; i < n; i++) {
      const a = agents[i];

      // Rotate by camera yaw & pitch
      const rx = a.x * cosY - a.z * sinY;
      const rz0 = a.x * sinY + a.z * cosY;
      const ry = a.y * cosP - rz0 * sinP;
      const rz = a.y * sinP + rz0 * cosP;

      const persp = focal / Math.max(1.35, focal - rz);
      a.sx = W * 0.5 + rx * scaleX * persp;
      a.sy = H * 0.455 + ry * scaleY * persp;
      a.depth = rz; // larger rz = closer to camera

      const w = baseCardW * a.sizeScale * persp;
      a.sw = w;
      a.sh = w / a.project.aspect;

      // Subtle velocity-coupled axial micro-tilts (bird wing banking!)
      const targetYaw = Math.max(-0.55, Math.min(0.55, a.vx * 0.95 + Math.sin(simTime * 0.9 + a.phase) * 0.18));
      const targetPitch = Math.max(-0.42, Math.min(0.42, -a.vy * 0.95 + Math.cos(simTime * 0.7 + a.phase) * 0.14));
      const targetRoll = Math.max(-0.28, Math.min(0.28, a.vx * 0.45 + Math.sin(simTime * 0.6 + a.phase) * 0.1));

      a.yaw += (targetYaw - a.yaw) * Math.min(1, dt * 5);
      a.pitch += (targetPitch - a.pitch) * Math.min(1, dt * 5);
      a.roll += (targetRoll - a.roll) * Math.min(1, dt * 5);

      // Depth-of-field blur (0 in front, soft in rear) + gentle atmospheric alpha
      const depth01 = Math.max(0, Math.min(1, (rz + 1.35) / 2.7)); // 0 far, 1 near
      a.dof = Math.pow(1.0 - depth01, 1.45);
      a.alpha = 0.72 + depth01 * 0.28;

      const isHovered = i === s.hoveredSwarmIndex;
      a.hover += ((isHovered ? 1 : 0) - a.hover) * Math.min(1, dt * 10);

      sumScreenX += a.sx;
      sumScreenY += a.sy;
    }

    // Smooth live swarm centroid for ArcMatrix GPU ripples!
    const targetCx = Math.max(0.18, Math.min(0.82, sumScreenX / (n * W)));
    const targetCy = Math.max(0.18, Math.min(0.76, sumScreenY / (n * H)));
    s.flockCenterX += (targetCx - s.flockCenterX) * Math.min(1, dt * 5);
    s.flockCenterY += (targetCy - s.flockCenterY) * Math.min(1, dt * 5);

    // Sort back-to-front by Z depth, forcing any lifted/hovered card to the ABSOLUTE FRONT LAYER!
    drawOrder.sort((a, b) => {
      const za = a.depth + a.hover * 6.0;
      const zb = b.depth + b.hover * 6.0;
      return za - zb;
    });
  }

  // Exact top-down hit test matching current rendered Z-order — automatically drops hover when card glides away!
  function hitTest(mx, my) {
    const s = App.state;
    if (s.route !== 'home' || s.loadingStage !== 'done' || s.isDraggingSwarm) return -1;

    for (let i = drawOrder.length - 1; i >= 0; i--) {
      const a = drawOrder[i];
      const scale = 1.0 + a.hover * 0.22;
      const hw = a.sw * 0.5 * scale;
      const hh = a.sh * 0.5 * scale;
      if (mx >= a.sx - hw && mx <= a.sx + hw && my >= a.sy - hh && my <= a.sy + hh) {
        return a.id;
      }
    }
    return -1;
  }

  function getAgent(id) {
    return agents[id] || null;
  }

  function getDrawList() {
    return drawOrder;
  }

  return { init, step, hitTest, getAgent, getDrawList };
})();
