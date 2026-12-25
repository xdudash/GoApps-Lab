// Rally — juice: confetti, rings, floating numbers, shake. World-space
// effects are drawn with the city; nothing here touches the DOM.
export function createFx() {
  const parts = [];
  let shake = 0, mag = 0;
  return {
    shake(m = 6, ms = 260) { if (m >= mag || shake <= 0) { mag = m; shake = ms; } },
    offset() {
      if (shake <= 0) return [0, 0];
      const k = shake / 260;
      return [(Math.random() - 0.5) * mag * k, (Math.random() - 0.5) * mag * k];
    },
    burst(x, y, color, n = 8, speed = 90) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, s = speed * (0.4 + Math.random());
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.3, age: 0,
          r: 1.5 + Math.random() * 2, color, rect: Math.random() < 0.5, rot: Math.random() * 6 });
      }
    },
    ring(x, y, color, r = 60) { parts.push({ x, y, ring: r, life: 0.55, age: 0, color }); },
    text(x, y, txt, color = '#22223B', size = 15) { parts.push({ x, y, vx: 0, vy: -38, life: 0.9, age: 0, txt, color, size }); },
    update(dt) {
      shake = Math.max(0, shake - dt * 1000);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.age += dt;
        if (p.age >= p.life) { parts.splice(i, 1); continue; }
        if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }
      }
    },
    drawWorld(g) {
      for (const p of parts) {
        const k = 1 - p.age / p.life;
        g.globalAlpha = Math.max(0, Math.min(1, k * 1.4));
        if (p.ring) {
          g.strokeStyle = p.color; g.lineWidth = 3 * k + 0.5;
          g.beginPath(); g.arc(p.x, p.y, p.ring * (1 - k * k) + 6, 0, 7); g.stroke();
        } else if (p.txt) {
          g.font = `900 ${p.size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(p.txt, p.x, p.y);
          g.fillStyle = p.color; g.fillText(p.txt, p.x, p.y);
        } else {
          g.fillStyle = p.color;
          if (p.rect) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot + p.age * 8); g.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); g.restore(); }
          else { g.beginPath(); g.arc(p.x, p.y, p.r * (0.5 + k * 0.5), 0, 7); g.fill(); }
        }
      }
      g.globalAlpha = 1;
    },
    clear() { parts.length = 0; shake = 0; }
  };
}
