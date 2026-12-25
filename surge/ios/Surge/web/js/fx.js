// Surge — juice: sparks, shards, rings, floating numbers and shake, in lane
// coordinates. Capped so a 400-unit surge never turns into a slideshow.
const MAX = 700;
export function createFx() {
  const parts = [];
  let shake = 0, mag = 0;
  const push = p => { if (parts.length < MAX) parts.push(p); };
  return {
    shake(m = 5, ms = 220) { if (m >= mag || shake <= 0) { mag = m; shake = ms; } },
    offset() { if (shake <= 0) return [0, 0]; const k = shake / 220; return [(Math.random() - 0.5) * mag * k, (Math.random() - 0.5) * mag * k]; },
    burst(x, y, color, n = 6, speed = 70, life = 0.45) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, s = speed * (0.35 + Math.random());
        push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.7 + Math.random() * 0.6), age: 0, r: 1 + Math.random() * 1.8, color, g: 60 });
      }
    },
    spark(x, y, color) { push({ x, y, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 40, life: 0.3, age: 0, r: 1.3, color, g: 0 }); },
    ring(x, y, color, r = 30, life = 0.45) { push({ x, y, ring: r, life, age: 0, color }); },
    text(x, y, txt, color = '#fff', size = 14) { push({ x, y, vx: 0, vy: -34, life: 0.8, age: 0, txt, color, size, g: 0 }); },
    update(dt) {
      shake = Math.max(0, shake - dt * 1000);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.age += dt;
        if (p.age >= p.life) { parts.splice(i, 1); continue; }
        if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; p.vx *= 0.96; }
      }
    },
    draw(g) {
      for (const p of parts) {
        const k = 1 - p.age / p.life;
        g.globalAlpha = Math.max(0, Math.min(1, k * 1.5));
        if (p.ring) { g.strokeStyle = p.color; g.lineWidth = 2.5 * k + 0.5; g.beginPath(); g.arc(p.x, p.y, p.ring * (1 - k * k) + 4, 0, 7); g.stroke(); }
        else if (p.txt) {
          g.font = `italic 900 ${p.size}px system-ui, -apple-system, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 3.5; g.strokeStyle = 'rgba(20,15,51,.85)'; g.strokeText(p.txt, p.x, p.y); g.fillStyle = p.color; g.fillText(p.txt, p.x, p.y);
        } else { g.fillStyle = p.color; g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
      }
      g.globalAlpha = 1;
    },
    clear() { parts.length = 0; shake = 0; }
  };
}
