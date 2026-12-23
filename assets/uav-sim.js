/* Interactive Hero Canvas — Computer Vision Feature Matching & Vector Attention Sim
   Click anywhere inside the viewport to retarget the scanning query reticle. */
(() => {
  const canvas = document.getElementById("uav-sim-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const telemetryKpts = document.getElementById("sim-kpts");
  const telemetryMatches = document.getElementById("sim-matches");
  const telemetryHdg = document.getElementById("sim-hdg");

  let w = 0;
  let h = 0;
  let dpr = 1;

  // Embedded visual feature descriptors (normalized 0..1)
  const features = [];
  for (let i = 0; i < 44; i++) {
    const r = Math.random();
    features.push({
      nx: 0.08 + Math.random() * 0.84,
      ny: 0.1 + Math.random() * 0.78,
      kind: r < 0.45 ? "teal" : r < 0.8 ? "indigo" : "sky",
      pulse: Math.random() * Math.PI * 2,
    });
  }

  // Active CV reticle / tracker state
  const tracker = {
    x: 0.25,
    y: 0.66,
    vx: 0,
    vy: 0,
    heading: -0.35,
  };

  const route = [
    { x: 0.24, y: 0.28 },
    { x: 0.74, y: 0.26 },
    { x: 0.76, y: 0.7 },
    { x: 0.26, y: 0.72 },
  ];
  let routeIdx = 0;
  let customTarget = null;
  let trail = [];
  let keyframes = [];
  let lastKeyframeTime = 0;
  const t0 = performance.now();

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(rect.width, 260);
    h = Math.max(rect.height, 210);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setTargetFromPointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const nx = Math.min(Math.max((clientX - rect.left) / rect.width, 0.1), 0.9);
    const ny = Math.min(Math.max((clientY - rect.top) / rect.height, 0.12), 0.86);
    customTarget = { x: nx, y: ny };
  }

  canvas.addEventListener("pointerdown", (e) => setTargetFromPointer(e.clientX, e.clientY));

  function update(dt, elapsed) {
    const target = customTarget || route[routeIdx];
    const dx = target.x - tracker.x;
    const dy = target.y - tracker.y;
    const dist = Math.hypot(dx, dy);

    const maxSpeed = 0.145;
    const desiredVx = dist > 0.001 ? (dx / dist) * Math.min(maxSpeed, dist * 1.35) : 0;
    const desiredVy = dist > 0.001 ? (dy / dist) * Math.min(maxSpeed, dist * 1.35) : 0;

    tracker.vx += (desiredVx - tracker.vx) * Math.min(dt * 4.5, 1);
    tracker.vy += (desiredVy - tracker.vy) * Math.min(dt * 4.5, 1);
    tracker.x += tracker.vx * dt;
    tracker.y += tracker.vy * dt;

    if (Math.hypot(tracker.vx, tracker.vy) > 0.01) {
      tracker.heading = Math.atan2(tracker.vy, tracker.vx);
    }

    if (dist < 0.035) {
      if (customTarget) {
        customTarget = null;
      } else {
        routeIdx = (routeIdx + 1) % route.length;
      }
    }

    trail.push({ x: tracker.x, y: tracker.y });
    if (trail.length > 68) trail.shift();

    if (elapsed - lastKeyframeTime > 1.15) {
      lastKeyframeTime = elapsed;
      const nearby = features
        .filter((f) => Math.hypot((f.nx - tracker.x) * w, (f.ny - tracker.y) * h) < Math.min(w, h) * 0.25)
        .slice(0, 9);
      keyframes.push({ x: tracker.x, y: tracker.y, heading: tracker.heading, pts: nearby, born: elapsed });
      if (keyframes.length > 4) keyframes.shift();
    }
  }

  function drawDotBackdrop() {
    const step = 28;
    ctx.fillStyle = "rgba(148, 163, 184, 0.11)";
    for (let x = step; x < w; x += step) {
      for (let y = step; y < h; y += step) {
        ctx.fillRect(x, y, 1.4, 1.4);
      }
    }

    // Subtle corner viewport brackets
    ctx.strokeStyle = "rgba(45, 212, 191, 0.35)";
    ctx.lineWidth = 1.2;
    const m = 12;
    const c = 11;
    const corners = [
      [m, m, 1, 1],
      [w - m, m, -1, 1],
      [m, h - m, 1, -1],
      [w - m, h - m, -1, -1],
    ];
    ctx.beginPath();
    for (const [cx, cy, sx, sy] of corners) {
      ctx.moveTo(cx, cy + sy * c);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + sx * c, cy);
    }
    ctx.stroke();
  }

  function drawFeaturesAndMatches(elapsed) {
    const fovR = Math.min(w, h) * 0.25;
    const patchW = Math.min(w, h) * 0.28;
    const patchH = patchW * 0.72;

    // Registered feature patch frames
    for (const kf of keyframes) {
      const age = elapsed - kf.born;
      const alpha = Math.max(0.08, 0.26 - age * 0.045);
      ctx.save();
      ctx.translate(kf.x * w, kf.y * h);
      ctx.rotate(kf.heading * 0.12);
      ctx.fillStyle = `rgba(45, 212, 191, ${alpha * 0.18})`;
      ctx.strokeStyle = `rgba(129, 140, 248, ${alpha * 0.9})`;
      ctx.lineWidth = 1;
      ctx.fillRect(-patchW / 2, -patchH / 2, patchW, patchH);
      ctx.strokeRect(-patchW / 2, -patchH / 2, patchW, patchH);
      ctx.restore();
    }

    const activePts = features.filter(
      (f) => Math.hypot((f.nx - tracker.x) * w, (f.ny - tracker.y) * h) < fovR
    );

    const lastKf = keyframes[keyframes.length - 1];
    let matchCount = 0;
    if (lastKf) {
      const shared = activePts.filter((p) => lastKf.pts.includes(p));
      matchCount = shared.length;
      ctx.lineWidth = 1;
      for (const p of shared) {
        const px = p.nx * w;
        const py = p.ny * h;
        const kx = lastKf.x * w;
        const ky = lastKf.y * h;
        ctx.strokeStyle = "rgba(52, 211, 153, 0.36)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(kx, ky);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Weak pairwise neighbor edges inside active window
    ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < activePts.length; i++) {
      for (let j = i + 1; j < activePts.length; j++) {
        const d = Math.hypot((activePts[i].nx - activePts[j].nx) * w, (activePts[i].ny - activePts[j].ny) * h);
        if (d < 68) {
          ctx.beginPath();
          ctx.moveTo(activePts[i].nx * w, activePts[i].ny * h);
          ctx.lineTo(activePts[j].nx * w, activePts[j].ny * h);
          ctx.stroke();
        }
      }
    }

    // Feature keypoints
    for (const f of features) {
      const fx = f.nx * w;
      const fy = f.ny * h;
      const inView = Math.hypot(fx - tracker.x * w, fy - tracker.y * h) < fovR;
      const pulse = 0.72 + 0.28 * Math.sin(elapsed * 2.5 + f.pulse);

      const core =
        f.kind === "teal" ? "#2dd4bf" : f.kind === "indigo" ? "#818cf8" : "#38bdf8";
      const glow =
        f.kind === "teal"
          ? "rgba(45, 212, 191, 0.22)"
          : f.kind === "indigo"
          ? "rgba(129, 140, 248, 0.22)"
          : "rgba(56, 189, 248, 0.22)";

      if (inView) {
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(fx, fy, 8.5 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return { kpts: activePts.length, matches: matchCount };
  }

  function drawPathAndTarget(elapsed) {
    const target = customTarget || route[routeIdx];
    const ux = tracker.x * w;
    const uy = tracker.y * h;
    const tx = target.x * w;
    const ty = target.y * h;

    if (trail.length > 2) {
      const grad = ctx.createLinearGradient(trail[0].x * w, trail[0].y * h, ux, uy);
      grad.addColorStop(0, "rgba(129, 140, 248, 0)");
      grad.addColorStop(0.55, "rgba(56, 189, 248, 0.45)");
      grad.addColorStop(1, "rgba(45, 212, 191, 0.92)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(trail[0].x * w, trail[0].y * h);
      for (let i = 1; i < trail.length; i++) {
        ctx.lineTo(trail[i].x * w, trail[i].y * h);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(ux, uy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);

    const ringR = 11 + Math.sin(elapsed * 4) * 2.4;
    ctx.strokeStyle = customTarget ? "#818cf8" : "#2dd4bf";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(tx, ty, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = customTarget ? "#818cf8" : "#2dd4bf";
    ctx.beginPath();
    ctx.arc(tx, ty, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawReticle(elapsed, stats) {
    const ux = tracker.x * w;
    const uy = tracker.y * h;
    const fovR = Math.min(w, h) * 0.25;

    const scanGrad = ctx.createRadialGradient(ux, uy, 4, ux, uy, fovR);
    scanGrad.addColorStop(0, "rgba(45, 212, 191, 0.16)");
    scanGrad.addColorStop(0.65, "rgba(129, 140, 248, 0.06)");
    scanGrad.addColorStop(1, "rgba(129, 140, 248, 0)");
    ctx.fillStyle = scanGrad;
    ctx.beginPath();
    ctx.arc(ux, uy, fovR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(45, 212, 191, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ux, uy, fovR, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating CV scanner arc
    ctx.strokeStyle = "rgba(56, 189, 248, 0.72)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ux, uy, fovR * 0.42, elapsed * 1.4, elapsed * 1.4 + Math.PI * 0.65);
    ctx.stroke();

    // Center diamond node
    ctx.save();
    ctx.translate(ux, uy);
    ctx.rotate(tracker.heading);
    ctx.fillStyle = "#2dd4bf";
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(0, -6);
    ctx.lineTo(-7, 0);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    const hdgDeg = (((tracker.heading * 180) / Math.PI + 360) % 360).toFixed(0).padStart(3, "0");
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
    const labelX = ux > w * 0.68 ? ux - 94 : ux + 18;
    const labelY = uy < 36 ? uy + 24 : uy - 12;
    ctx.fillText(`vec:${hdgDeg}°`, labelX, labelY);
    ctx.fillStyle = "rgba(52, 211, 153, 0.9)";
    ctx.fillText(`match:${stats.matches}/${stats.kpts}`, labelX, labelY + 13);

    if (telemetryKpts) telemetryKpts.textContent = String(stats.kpts);
    if (telemetryMatches) telemetryMatches.textContent = String(stats.matches);
    if (telemetryHdg) telemetryHdg.textContent = `${hdgDeg}°`;
  }

  let lastFrame = performance.now();
  function frame(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    const elapsed = (now - t0) / 1000;

    update(dt, elapsed);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#080d16";
    ctx.fillRect(0, 0, w, h);

    drawDotBackdrop();
    const stats = drawFeaturesAndMatches(elapsed);
    drawPathAndTarget(elapsed);
    drawReticle(elapsed, stats);

    ctx.font = w < 380 ? '8.5px "JetBrains Mono", monospace' : '9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
    const caption =
      w < 380
        ? "CV FEATURE GRAPH · CLICK TO RETARGET"
        : "SUPERPOINT + LIGHTGLUE CV SIM · CLICK TO RETARGET";
    ctx.fillText(caption, 12, h - 12);

    window.requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", resize);
  window.requestAnimationFrame(frame);
})();
