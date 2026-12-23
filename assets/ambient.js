/* Ambient flow-field particle streaks (amber + cyan on near-black canvas) */
(() => {
  const canvas = document.getElementById("ambient-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let rafId = 0;

  const PARTICLE_COUNT = 54;
  const COLORS = [
    "rgba(245, 158, 11, 0.55)",
    "rgba(215, 162, 74, 0.45)",
    "rgba(255, 122, 24, 0.38)",
    "rgba(45, 212, 191, 0.32)",
    "rgba(56, 189, 248, 0.30)",
  ];

  function createParticle(randomAge = true) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    return {
      x,
      y,
      prevX: x,
      prevY: y,
      speed: 0.45 + Math.random() * 0.85,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      life: randomAge ? Math.floor(Math.random() * 140) : 0,
      maxLife: 110 + Math.floor(Math.random() * 130),
      width: 0.8 + Math.random() * 1.15,
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    particles = Array.from({ length: PARTICLE_COUNT }, () => createParticle(true));
  }

  function flowAngle(x, y, t) {
    const s = 0.0024;
    return (
      Math.sin(x * s + t * 0.14) * 1.35 +
      Math.cos(y * s * 1.15 - t * 0.11) * 1.25 +
      Math.sin((x + y) * s * 0.55) * 0.8
    );
  }

  function step(now) {
    const t = now * 0.001;
    // Fade previous trails smoothly without leaving opaque fill
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, 0.055)";
    ctx.fillRect(0, 0, width, height);

    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.prevX = p.x;
      p.prevY = p.y;

      const angle = flowAngle(p.x, p.y, t);
      p.x += Math.cos(angle) * p.speed;
      p.y += Math.sin(angle) * p.speed;
      p.life += 1;

      const fadeIn = Math.min(p.life / 20, 1);
      const fadeOut = Math.max((p.maxLife - p.life) / 30, 0);
      ctx.globalAlpha = Math.min(fadeIn, fadeOut) * 0.9;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.width;
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(p.prevX, p.prevY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      if (p.life >= p.maxLife || p.x < -20 || p.x > width + 20 || p.y < -20 || p.y > height + 20) {
        particles[i] = createParticle(false);
      }
    }
    ctx.globalAlpha = 1;
    rafId = window.requestAnimationFrame(step);
  }

  resize();
  window.addEventListener("resize", resize);

  if (prefersReduced) {
    // Draw a subtle static constellation frame
    for (let k = 0; k < 28; k++) {
      step(k * 16);
      window.cancelAnimationFrame(rafId);
    }
  } else {
    rafId = window.requestAnimationFrame(step);
  }
})();
