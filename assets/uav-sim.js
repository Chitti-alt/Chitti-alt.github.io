/* Interactive Hero Canvas — Autonomous UAV Photogrammetry & SuperPoint/LightGlue Simulation
   Click anywhere inside the viewport to place a new survey waypoint. */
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

  // World features representing terrain keypoints (normalized 0..1)
  const features = [];
  for (let i = 0; i < 42; i++) {
    features.push({
      nx: 0.08 + Math.random() * 0.84,
      ny: 0.1 + Math.random() * 0.8,
      kind: Math.random() > 0.35 ? "cyan" : "amber",
      pulse: Math.random() * Math.PI * 2,
      score: 0.55 + Math.random() * 0.45,
    });
  }

  // UAV state (normalized coordinates)
  const uav = {
    x: 0.25,
    y: 0.68,
    vx: 0,
    vy: 0,
    heading: -0.4,
    angle: 0,
  };

  // Waypoint queue (default figure-eight survey route)
  const route = [
    { x: 0.24, y: 0.3 },
    { x: 0.74, y: 0.27 },
    { x: 0.77, y: 0.71 },
    { x: 0.26, y: 0.73 },
  ];
  let routeIdx = 0;
  let customTarget = null;
  let trail = [];
  let keyframes = [];
  let lastKeyframeTime = 0;
  let t0 = performance.now();

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(rect.width, 280);
    h = Math.max(rect.height, 220);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setTargetFromPointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const nx = Math.min(Math.max((clientX - rect.left) / rect.width, 0.1), 0.9);
    const ny = Math.min(Math.max((clientY - rect.top) / rect.height, 0.12), 0.88);
    customTarget = { x: nx, y: ny, life: 1 };
  }

  canvas.addEventListener("pointerdown", (e) => setTargetFromPointer(e.clientX, e.clientY));

  function update(dt, elapsed) {
    const target = customTarget || route[routeIdx];
    const dx = target.x - uav.x;
    const dy = target.y - uav.y;
    const dist = Math.hypot(dx, dy);

    const maxSpeed = 0.145;
    const desiredVx = dist > 0.001 ? (dx / dist) * Math.min(maxSpeed, dist * 1.35) : 0;
    const desiredVy = dist > 0.001 ? (dy / dist) * Math.min(maxSpeed, dist * 1.35) : 0;

    uav.vx += (desiredVx - uav.vx) * Math.min(dt * 4.5, 1);
    uav.vy += (desiredVy - uav.vy) * Math.min(dt * 4.5, 1);
    uav.x += uav.vx * dt;
    uav.y += uav.vy * dt;

    if (Math.hypot(uav.vx, uav.vy) > 0.01) {
      uav.heading = Math.atan2(uav.vy, uav.vx);
    }

    if (dist < 0.035) {
      if (customTarget) {
        customTarget = null;
      } else {
        routeIdx = (routeIdx + 1) % route.length;
      }
    }

    trail.push({ x: uav.x, y: uav.y });
    if (trail.length > 70) trail.shift();

    if (elapsed - lastKeyframeTime > 1.1) {
      lastKeyframeTime = elapsed;
      const nearby = features
        .filter((f) => Math.hypot((f.nx - uav.x) * w, (f.ny - uav.y) * h) < Math.min(w, h) * 0.25)
        .slice(0, 8);
      keyframes.push({ x: uav.x, y: uav.y, heading: uav.heading, pts: nearby, born: elapsed });
      if (keyframes.length > 4) keyframes.shift();
    }
  }

  function drawGrid() {
    const step = 36;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Subtle crosshair corner markers
    ctx.strokeStyle = "rgba(245, 158, 11, 0.22)";
    const m = 12;
    const c = 10;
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

  function drawKeyframesAndMatches(elapsed) {
    const tileW = Math.min(w, h) * 0.28;
    const tileH = tileW * 0.72;

    // Stitched orthomosaic footprint tiles
    for (const kf of keyframes) {
      const age = elapsed - kf.born;
      const alpha = Math.max(0.08, 0.26 - age * 0.045);
      ctx.save();
      ctx.translate(kf.x * w, kf.y * h);
      ctx.rotate(kf.heading * 0.15);
      ctx.fillStyle = `rgba(245, 158, 11, ${alpha * 0.16})`;
      ctx.strokeStyle = `rgba(245, 158, 11, ${alpha * 0.85})`;
      ctx.lineWidth = 1;
      ctx.fillRect(-tileW / 2, -tileH / 2, tileW, tileH);
      ctx.strokeRect(-tileW / 2, -tileH / 2, tileW, tileH);
      ctx.restore();
    }

    // Active LightGlue correspondence arcs between current frame & last keyframe
    const fovR = Math.min(w, h) * 0.24;
    const activePts = features.filter(
      (f) => Math.hypot((f.nx - uav.x) * w, (f.ny - uav.y) * h) < fovR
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
        ctx.strokeStyle = "rgba(139, 208, 160, 0.34)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(kx, ky);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Render terrain SuperPoint nodes
    for (const f of features) {
      const fx = f.nx * w;
      const fy = f.ny * h;
      const inView = Math.hypot(fx - uav.x * w, fy - uav.y * h) < fovR;
      const pulse = 0.7 + 0.3 * Math.sin(elapsed * 2.5 + f.pulse);

      if (inView) {
        ctx.fillStyle =
          f.kind === "cyan" ? "rgba(56, 189, 248, 0.22)" : "rgba(245, 158, 11, 0.22)";
        ctx.beginPath();
        ctx.arc(fx, fy, 8 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = f.kind === "cyan" ? "#38bdf8" : "#f59e0b";
        ctx.beginPath();
        ctx.arc(fx, fy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle =
          f.kind === "cyan" ? "rgba(56, 189, 248, 0.24)" : "rgba(239, 68, 68, 0.22)";
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return { kpts: activePts.length, matches: matchCount };
  }

  function drawPlannedPathAndTarget(elapsed) {
    const target = customTarget || route[routeIdx];
    const ux = uav.x * w;
    const uy = uav.y * h;
    const tx = target.x * w;
    const ty = target.y * h;

    // Flight trail
    if (trail.length > 2) {
      const grad = ctx.createLinearGradient(
        trail[0].x * w,
        trail[0].y * h,
        ux,
        uy
      );
      grad.addColorStop(0, "rgba(245, 158, 11, 0)");
      grad.addColorStop(1, "rgba(245, 158, 11, 0.85)");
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

    // Dashed path to active waypoint
    ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(ux, uy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);

    // Target beacon ring
    const ringR = 11 + Math.sin(elapsed * 4) * 2.5;
    ctx.strokeStyle = customTarget ? "#38bdf8" : "#f59e0b";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(tx, ty, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = customTarget ? "#38bdf8" : "#f59e0b";
    ctx.beginPath();
    ctx.arc(tx, ty, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawUav(elapsed, stats) {
    const ux = uav.x * w;
    const uy = uav.y * h;
    const fovR = Math.min(w, h) * 0.24;

    // Camera nadir scan cone
    const scanGrad = ctx.createRadialGradient(ux, uy, 4, ux, uy, fovR);
    scanGrad.addColorStop(0, "rgba(245, 158, 11, 0.16)");
    scanGrad.addColorStop(0.7, "rgba(56, 189, 248, 0.05)");
    scanGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = scanGrad;
    ctx.beginPath();
    ctx.arc(ux, uy, fovR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(245, 158, 11, 0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ux, uy, fovR, 0, Math.PI * 2);
    ctx.stroke();

    // Quadrotor silhouette
    ctx.save();
    ctx.translate(ux, uy);
    ctx.rotate(uav.heading);

    ctx.strokeStyle = "#f2f4f6";
    ctx.lineWidth = 1.8;
    const arm = 10;
    const angles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75];
    for (const a of angles) {
      const rx = Math.cos(a) * arm;
      const ry = Math.sin(a) * arm;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rx, ry);
      ctx.stroke();

      ctx.strokeStyle = "rgba(245, 158, 11, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx, ry, 4.2, elapsed * 6, elapsed * 6 + Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = "#f2f4f6";
      ctx.lineWidth = 1.8;
    }

    // Center chassis dot (crimson beacon like reference)
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fca5a5";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Forward nose vector
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();
    ctx.restore();

    // Floating micro-telemetry near UAV
    const hdgDeg = (((uav.heading * 180) / Math.PI + 360) % 360).toFixed(0).padStart(3, "0");
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = "rgba(209, 213, 219, 0.82)";
    const labelX = ux > w * 0.7 ? ux - 96 : ux + 18;
    const labelY = uy < 36 ? uy + 24 : uy - 12;
    ctx.fillText(`hdg:${hdgDeg}°`, labelX, labelY);
    ctx.fillStyle = "rgba(139, 208, 160, 0.85)";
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
    ctx.fillStyle = "#0b0e12";
    ctx.fillRect(0, 0, w, h);

    drawGrid();
    const stats = drawKeyframesAndMatches(elapsed);
    drawPlannedPathAndTarget(elapsed);
    drawUav(elapsed, stats);

    // Subtle footer watermark inside canvas
    ctx.font = w < 380 ? '8.5px "JetBrains Mono", monospace' : '9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = "rgba(136, 136, 136, 0.48)";
    const caption =
      w < 380
        ? "DEEPGEO-MAPPER · CLICK TO RETARGET"
        : "DEEPGEO-MAPPER · SUPERPOINT + LIGHTGLUE SIM (CLICK TO RETARGET)";
    ctx.fillText(caption, 12, h - 12);

    window.requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", resize);
  window.requestAnimationFrame(frame);
})();
