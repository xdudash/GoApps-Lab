// Tumble — the home screen motif: marbles pouring into a toy crate, bouncing
// off each other, then the floor opens and the crate empties again.
import { drawMarble, rr } from './art.js';

export function startHomeArt(cv, getSkin) {
  const c = cv.getContext('2d');
  let raf = 0, last = 0, t = 0, spawnT = 0, phase = 'fill', phaseT = 0;
  const balls = [];
  const R = 13;
  function frame(ts) {
    const r = cv.getBoundingClientRect();
    if (!r.width) { raf = requestAnimationFrame(frame); return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) {
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    }
    const W = r.width, H = r.height;
    const dt = last ? Math.min(0.033, (ts - last) / 1000) : 0.016; last = ts; t += dt; phaseT += dt;
    const bw = Math.min(260, W * 0.72), bx = (W - bw) / 2, by = H * 0.38, bh = H - by - 8;
    // spawn
    spawnT -= dt;
    if (phase === 'fill' && spawnT <= 0 && balls.length < 26) {
      balls.push({ x: W / 2 + (Math.random() - 0.5) * bw * 0.5, y: -R, vx: (Math.random() - 0.5) * 80, vy: 0,
                   ci: Math.floor(Math.random() * 8), rot: 0 });
      spawnT = 0.16;
    }
    if (phase === 'fill' && balls.length >= 26 && phaseT > 6.5) { phase = 'drain'; phaseT = 0; }
    if (phase === 'drain' && phaseT > 2.2) { phase = 'fill'; phaseT = 0; balls.length = 0; }
    // physics, a few substeps
    const steps = 3, h = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (const b of balls) {
        b.vy += 1300 * h; b.x += b.vx * h; b.y += b.vy * h; b.rot += b.vx * h / R;
        const inside = b.y > by - R;
        if (inside) {
          if (b.x < bx + R + 6) { b.x = bx + R + 6; b.vx = Math.abs(b.vx) * 0.5; }
          if (b.x > bx + bw - R - 6) { b.x = bx + bw - R - 6; b.vx = -Math.abs(b.vx) * 0.5; }
        }
        const floor = by + bh - R - 8;
        if (phase === 'fill' && b.y > floor) { b.y = floor; b.vy = -Math.abs(b.vy) * 0.35; b.vx *= 0.96; }
      }
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 > 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), o = (2 * R - d) / 2, nx = dx / d, ny = dy / d;
        a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) { const k = -rv * 0.6; a.vx -= nx * k; a.vy -= ny * k; b.vx += nx * k; b.vy += ny * k; }
      }
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    // crate back
    c.fillStyle = 'rgba(70,40,16,.14)'; rr(c, bx + 4, by + 8, bw, bh, 22); c.fill();
    c.fillStyle = '#E9C99E'; rr(c, bx, by, bw, bh, 22); c.fill();
    c.fillStyle = '#F6E3C6'; rr(c, bx + 8, by + 8, bw - 16, bh - 16, 16); c.fill();
    const skin = getSkin();
    for (const b of balls) if (b.y < H + R) drawMarble(c, b.x, b.y, R, b.ci, skin, b.rot);
    // crate front band with the slats
    c.fillStyle = '#D9AE78'; rr(c, bx, by + bh - 34, bw, 34, 14); c.fill();
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(bx + 14, by + bh - 28, bw - 28, 4);
    c.fillStyle = '#B98A55';
    [0.2, 0.5, 0.8].forEach(f => { c.beginPath(); c.arc(bx + bw * f, by + bh - 15, 4, 0, 7); c.fill(); });
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
