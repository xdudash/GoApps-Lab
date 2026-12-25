// Claim — juice. Particles live in island coordinates (1 unit = 1 tile) so they
// stay put on the ground while the camera follows the player.
export function createFx() {
  const parts = [], floats = [];
  let shake = 0, shakeMag = 0, flash = 0, flashColor = '#fff';
  return {
    shake(mag = 6, ms = 240) { if (mag >= shakeMag || shake <= 0) { shake = ms; shakeMag = mag; } },
    flash(color = '#fff', ms = 180) { flash = ms; flashColor = color; },
    /** confetti-like chips that pop up and settle */
    pop(x, y, color, n = 6, speed = 4) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random());
        parts.push({ x, y, z: 0, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 3 + Math.random() * 5,
          r: 0.12 + Math.random() * 0.16, color, life: 0.6 + Math.random() * 0.5, age: 0, sq: Math.random() < 0.5 });
      }
    },
    ring(x, y, color, max = 3) { parts.push({ ring: true, x, y, color, max, life: 0.5, age: 0 }); },
    float(x, y, text, color = '#fff', big = false) { floats.push({ x, y, text, color, big, life: 1.1, age: 0 }); },
    update(dt) {
      if (shake > 0) shake = Math.max(0, shake - dt * 1000);
      if (flash > 0) flash = Math.max(0, flash - dt * 1000);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.age += dt;
        if (p.age >= p.life) { parts.splice(i, 1); continue; }
        if (!p.ring) {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96;
          p.z += p.vz * dt; p.vz -= 18 * dt;
          if (p.z < 0) { p.z = 0; p.vz *= -0.35; }
        }
      }
      for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.age += dt; if (f.age >= f.life) floats.splice(i, 1); }
    },
    offset() {
      if (shake <= 0) return [0, 0];
      const k = shake / 240 * shakeMag;
      return [(Math.random() - 0.5) * k, (Math.random() - 0.5) * k];
    },
    /** world pass: called with the camera transform, unit = one tile */
    drawWorld(c) {
      for (const p of parts) {
        const k = 1 - p.age / p.life;
        if (p.ring) {
          c.globalAlpha = k * 0.8; c.strokeStyle = p.color; c.lineWidth = 0.18;
          c.beginPath(); c.arc(p.x, p.y, 0.4 + (1 - k) * p.max, 0, 7); c.stroke();
        } else {
          c.globalAlpha = Math.min(1, k * 1.6);
          c.fillStyle = 'rgba(0,0,0,.18)';
          c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.5, 0, 0, 7); c.fill();
          c.fillStyle = p.color;
          if (p.sq) c.fillRect(p.x - p.r, p.y - p.z * 0.25 - p.r, p.r * 2, p.r * 2);
          else { c.beginPath(); c.arc(p.x, p.y - p.z * 0.25, p.r, 0, 7); c.fill(); }
        }
      }
      c.globalAlpha = 1;
    },
    /** screen pass: text floats, mapped from tiles by toScreen */
    drawScreen(c, toScreen, w, h) {
      for (const f of floats) {
        const k = f.age / f.life, [sx, sy] = toScreen(f.x, f.y);
        const e = 1 - Math.pow(1 - Math.min(1, k * 3), 3);
        c.globalAlpha = k < 0.75 ? 1 : (1 - k) / 0.25;
        c.font = `900 ${f.big ? 22 : 15}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 4; c.strokeStyle = 'rgba(16,22,38,.55)';
        const y = sy - 10 - e * 26;
        c.strokeText(f.text, sx, y); c.fillStyle = f.color; c.fillText(f.text, sx, y);
      }
      c.globalAlpha = 1;
      if (flash > 0) { c.globalAlpha = flash / 180 * 0.35; c.fillStyle = flashColor; c.fillRect(0, 0, w, h); c.globalAlpha = 1; }
    }
  };
}
