// Buée sur la vitre du hero : le visiteur l'essuie avec la souris ou le doigt, elle revient doucement.
export function createFog(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext('2d');
  const tex = document.createElement('canvas');
  const tctx = tex.getContext('2d');
  const mask = document.createElement('canvas');
  const mctx = mask.getContext('2d');
  const SCALE = 0.5; // la buée est floue par nature : demi-résolution suffit

  let w = 0;
  let h = 0;
  let active = true;
  let visible = false;
  let frame = 0;
  let last = null;
  let lastTime = 0;
  const brush = () => (window.innerWidth < 700 ? 60 : 85);

  // Générateur pseudo-aléatoire stable (même buée à chaque redimensionnement)
  const rng = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  function paintTexture() {
    const rnd = rng(7);
    tctx.clearRect(0, 0, w, h);
    const g = tctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(205,218,242,0.30)');
    g.addColorStop(0.5, 'rgba(225,232,246,0.20)');
    g.addColorStop(1, 'rgba(195,208,236,0.34)');
    tctx.fillStyle = g;
    tctx.fillRect(0, 0, w, h);

    // nappes plus denses
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = rnd() * h, r = (70 + rnd() * 200) * SCALE;
      const rg = tctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, `rgba(235,240,250,${0.05 + rnd() * 0.07})`);
      rg.addColorStop(1, 'rgba(235,240,250,0)');
      tctx.fillStyle = rg;
      tctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // micro-gouttelettes
    const n = Math.round((w * h) / 80);
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, r = 0.3 + Math.pow(rnd(), 4) * 1.6;
      tctx.fillStyle = `rgba(255,255,255,${0.08 + rnd() * 0.26})`;
      tctx.beginPath();
      tctx.arc(x, y, r, 0, Math.PI * 2);
      tctx.fill();
    }
    // quelques grosses gouttes avec reflet
    const big = Math.round((w * h) / 5000);
    for (let i = 0; i < big; i++) {
      const x = rnd() * w, y = rnd() * h, r = 1.6 + rnd() * 2.6;
      const dg = tctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
      dg.addColorStop(0, 'rgba(255,255,255,0.7)');
      dg.addColorStop(0.5, 'rgba(220,230,250,0.25)');
      dg.addColorStop(1, 'rgba(10,20,50,0.25)');
      tctx.fillStyle = dg;
      tctx.beginPath();
      tctx.arc(x, y, r, 0, Math.PI * 2);
      tctx.fill();
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const nw = Math.max(1, Math.round(rect.width * SCALE));
    const nh = Math.max(1, Math.round(rect.height * SCALE));
    if (nw === w && nh === h) return;
    w = nw; h = nh;
    [canvas, tex, mask].forEach((c) => { c.width = w; c.height = h; });
    paintTexture();
    draw();
  }

  function stamp(x, y, r) {
    const g = mctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mctx.fillStyle = g;
    mctx.beginPath();
    mctx.arc(x, y, r, 0, Math.PI * 2);
    mctx.fill();
  }

  // Essuie jusqu'au point (coordonnées CSS relatives au canvas), en interpolant le tracé
  function wipeTo(cx, cy) {
    const x = cx * SCALE, y = cy * SCALE, r = brush() * SCALE;
    mctx.globalCompositeOperation = 'source-over';
    if (last) {
      const dx = x - last.x, dy = y - last.y, d = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.ceil(d / (r * 0.25)));
      for (let i = 1; i <= steps; i++) stamp(last.x + (dx * i) / steps, last.y + (dy * i) / steps, r);
    } else {
      stamp(x, y, r);
    }
    last = { x, y };
    lastTime = performance.now();
  }

  function draw() {
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(tex, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(mask, 0, 0);
  }

  function loop() {
    requestAnimationFrame(loop);
    if (!active || !visible) return;
    frame++;
    if (frame % 3 === 0) { // la buée revient
      mctx.globalCompositeOperation = 'destination-out';
      mctx.fillStyle = 'rgba(0,0,0,0.022)';
      mctx.fillRect(0, 0, w, h);
    }
    draw();
  }

  function onMove(clientX, clientY) {
    if (!active || !visible) return;
    const r = canvas.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) { last = null; return; }
    if (performance.now() - lastTime > 140) last = null;
    wipeTo(x, y);
  }

  window.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') onMove(e.clientX, e.clientY); }, { passive: true });
  window.addEventListener('touchstart', (e) => { last = null; const t = e.touches[0]; if (t) onMove(t.clientX, t.clientY); }, { passive: true });
  window.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) onMove(t.clientX, t.clientY); }, { passive: true });

  resize();
  loop();

  return {
    resize,
    setActive(v) { active = v; },
    appear() {
      visible = true;
      if (reduced) { canvas.style.opacity = 1; return; }
      const portrait = window.innerWidth / window.innerHeight < 1.05;
      gsap.to(canvas, { opacity: portrait ? 0.7 : 1, duration: 2.4, ease: 'power2.inOut' });
    },
    // Un premier coup de chiffon automatique, pour montrer qu'on peut essuyer
    demo() {
      if (reduced) return;
      const portrait = window.innerWidth / window.innerHeight < 1.05;
      const p = { t: 0 };
      last = null;
      gsap.to(p, {
        t: 1,
        duration: 1.5,
        ease: 'power2.inOut',
        onUpdate() {
          const r = canvas.getBoundingClientRect();
          const x = portrait ? r.width * (0.1 + 0.8 * p.t) : r.width * (0.56 + 0.36 * p.t);
          const y = portrait
            ? r.height * (0.3 - 0.1 * Math.sin(p.t * Math.PI * 2))
            : r.height * (0.66 - 0.36 * Math.sin(p.t * Math.PI));
          wipeTo(x, y);
        },
        onComplete() { last = null; },
      });
    },
  };
}
