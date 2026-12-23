/* Ambient flow-field particle ribbons (electric teal, sky blue & soft indigo) */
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

  const PARTICLE_COUNT = 52;
  const COLORS = [
    "rgba(45, 212, 191, 0.48)",
    "rgba(56, 189, 248, 0.40)",
    "rgba(129, 140, 248, 0.36)",
    "rgba(52, 211, 153, 0.32)",
    "rgba(94, 234, 212, 0.30)",
  ];

  function createParticle(randomAge = true) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    return {
      x,
      y,
      prevX: x,
      prevY: y,
      speed: 0.42 + Math.random() * 0.78,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      life: randomAge ? Math.floor(Math.random() * 140) : 0,
      maxLife: 120 + Math.floor(Math.random() * 140),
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
    const s = 0.0022;
    return (
      Math.sin(x * s + t * 0.12) * 1.4 +
      Math.cos(y * s * 1.18 - t * 0.09) * 1.2 +
      Math.sin((x - y) * s * 0.5) * 0.75
    );
  }

  function step(now) {
    const t = now * 0.001;
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, 0.052)";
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

      const fadeIn = Math.min(p.life / 22, 1);
      const fadeOut = Math.max((p.maxLife - p.life) / 30, 0);
      ctx.globalAlpha = Math.min(fadeIn, fadeOut) * 0.88;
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
    for (let k = 0; k < 24; k++) {
      step(k * 16);
      window.cancelAnimationFrame(rafId);
    }
  } else {
    rafId = window.requestAnimationFrame(step);
  }
})();
