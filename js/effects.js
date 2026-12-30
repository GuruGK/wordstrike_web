/* =====================================================================
   WORD STRIKE — Particle bursts, Lightning arcs, Confetti & Callouts
   ===================================================================== */

window.FX = (() => {
  const canvas = document.getElementById('fxCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const particles = [];
  let rafId = null;

  const COLORS = ['#fff36b', '#ffd41e', '#ff47c2', '#cf63ff', '#9e3cff', '#ffffff', '#2ee67a'];

  function resize() {
    if (!canvas) return;
    canvas.width = window.innerWidth * window.devicePixelRatio;
    canvas.height = window.innerHeight * window.devicePixelRatio;
    if (ctx) ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function ensureLoop() {
    if (rafId || !ctx) return;
    const step = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= p.drag;
        p.rot += p.vRot;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.shape === 'star') {
          drawStar(ctx, 0, 0, 5, p.size, p.size * 0.45);
          ctx.fill();
        } else if (p.shape === 'confetti') {
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (particles.length > 0) {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = null;
      }
    };
    rafId = requestAnimationFrame(step);
  }

  function drawStar(c, cx, cy, spikes, outerR, innerR) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    c.beginPath();
    c.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      c.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      c.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    c.lineTo(cx, cy - outerR);
    c.closePath();
  }

  function burstAt(x, y, count = 18, opts = {}) {
    if (!ctx) return;
    const speed = opts.speed || 5.5;
    const shapes = opts.shapes || ['star', 'circle'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
      const spd = speed * (0.45 + Math.random() * 0.95);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - (opts.lift || 1.2),
        gravity: opts.gravity !== undefined ? opts.gravity : 0.16,
        drag: 0.965,
        size: (opts.size || 6) * (0.65 + Math.random() * 0.7),
        color: (opts.colors || COLORS)[Math.floor(Math.random() * (opts.colors || COLORS).length)],
        shape: shapes[Math.floor(Math.random() * shapes.length)],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        life: 1,
        decay: 0.018 + Math.random() * 0.02
      });
    }
    ensureLoop();
  }

  function burstElement(el, count = 16, opts = {}) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    burstAt(r.left + r.width / 2, r.top + r.height / 2, count, opts);
  }

  function confettiShower(count = 110) {
    if (!ctx) return;
    const w = window.innerWidth;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 2.8 + Math.random() * 4.2,
        gravity: 0.06,
        drag: 0.992,
        size: 6 + Math.random() * 5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        shape: i % 4 === 0 ? 'star' : 'confetti',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.2,
        life: 1,
        decay: 0.005 + Math.random() * 0.005
      });
    }
    ensureLoop();
  }

  function floatScore(x, y, text, color = '#fff36b') {
    const el = document.createElement('div');
    el.className = 'float-score';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  let calloutTimer = null;
  function callout(text) {
    const el = document.getElementById('calloutBanner');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth; // restart animation
    el.classList.add('show');
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => el.classList.remove('show'), 1200);
  }

  function shakeBoard(big = false) {
    const shell = document.getElementById('boardShell');
    if (!shell) return;
    shell.classList.remove('shake', 'big-shake');
    void shell.offsetWidth;
    shell.classList.add(big ? 'big-shake' : 'shake');
    setTimeout(() => shell.classList.remove('shake', 'big-shake'), 580);
  }

  function drawStrikeLines(svgEl, gridEl, indices, isBlast = false) {
    if (!svgEl || !gridEl) return;
    svgEl.innerHTML = '';
    if (!indices || indices.length < 2) return;

    const svgRect = svgEl.getBoundingClientRect();
    if (!svgRect.width || !svgRect.height) return;

    const pts = indices.map(idx => {
      const cell = gridEl.children[idx];
      if (!cell) return null;
      const r = cell.getBoundingClientRect();
      return {
        x: ((r.left + r.width / 2 - svgRect.left) / svgRect.width) * 100,
        y: ((r.top + r.height / 2 - svgRect.top) / svgRect.height) * 100
      };
    }).filter(Boolean);

    if (pts.length < 2) return;

    // Build jagged lightning polyline between consecutive selected tiles
    const dParts = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (i === 0) dParts.push(`M ${a.x.toFixed(2)} ${a.y.toFixed(2)}`);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const segs = isBlast ? 5 : 3;
      for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const jitter = isBlast ? 3.2 : 1.1;
        const nx = a.x + dx * t + (Math.random() - 0.5) * jitter * 2;
        const ny = a.y + dy * t + (Math.random() - 0.5) * jitter * 2;
        dParts.push(`L ${nx.toFixed(2)} ${ny.toFixed(2)}`);
      }
      dParts.push(`L ${b.x.toFixed(2)} ${b.y.toFixed(2)}`);
    }
    const d = dParts.join(' ');
    const NS = 'http://www.w3.org/2000/svg';

    if (isBlast) {
      const blast = document.createElementNS(NS, 'path');
      blast.setAttribute('d', d);
      blast.setAttribute('class', 'strike-line-blast');
      svgEl.appendChild(blast);
      setTimeout(() => {
        if (blast.parentNode === svgEl) blast.remove();
      }, 600);
    } else {
      const glow = document.createElementNS(NS, 'path');
      glow.setAttribute('d', d);
      glow.setAttribute('class', 'strike-line-glow');
      const core = document.createElementNS(NS, 'path');
      core.setAttribute('d', d);
      core.setAttribute('class', 'strike-line-core');
      svgEl.appendChild(glow);
      svgEl.appendChild(core);
    }
  }

  return {
    burstAt,
    burstElement,
    confettiShower,
    floatScore,
    callout,
    shakeBoard,
    drawStrikeLines
  };
})();
