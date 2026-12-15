// Flags — impact feedback: screen shake, particles, floating numbers.
// Feedback is what makes an action feel like it landed. All of it is drawn by
// the game's own loop, so nothing here touches the DOM mid-frame.
const ACCENT = '#6C8CFF';
const BAD = '#FF5C7A';

export function createFx() {
  const parts = [];
  let shake = 0, shakeMag = 0;

  return {
    /** Call inside draw() before anything else; returns the offset applied. */
    begin(c, dt) {
      if (shake > 0) {
        shake = Math.max(0, shake - dt);
        const k = shake / 260;
        const dx = (Math.random() - 0.5) * shakeMag * k;
        const dy = (Math.random() - 0.5) * shakeMag * k;
        c.save();
        c.translate(dx, dy);
        return true;
      }
      return false;
    },
    end(c, shifted) { if (shifted) c.restore(); },

    shake(mag = 7, ms = 260) { shake = ms; shakeMag = mag; },

    burst(x, y, n = 10, color = ACCENT, speed = 0.26) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random());
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                     life: 420 + Math.random() * 260, age: 0, r: 1.6 + Math.random() * 2.4,
                     color, grav: 0.00042 });
      }
    },

    spray(x, y, dirX, dirY, n = 8, color = ACCENT) {
      for (let i = 0; i < n; i++) {
        const spread = (Math.random() - 0.5) * 0.9;
        const a = Math.atan2(dirY, dirX) + spread;
        const s = 0.14 + Math.random() * 0.22;
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                     life: 320 + Math.random() * 220, age: 0, r: 1.2 + Math.random() * 2,
                     color, grav: 0.0006 });
      }
    },

    float(x, y, text, color = ACCENT) {
      parts.push({ x, y, vx: 0, vy: -0.055, life: 820, age: 0, text, color, grav: 0 });
    },

    update(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.age += dt;
        if (p.age >= p.life) { parts.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.grav * dt;
      }
    },

    draw(c) {
      for (const p of parts) {
        const k = 1 - p.age / p.life;
        c.globalAlpha = Math.max(0, k);
        if (p.text) {
          c.fillStyle = p.color;
          c.font = '800 15px Inter, sans-serif';
          c.textAlign = 'center';
          c.fillText(p.text, p.x, p.y);
        } else {
          c.fillStyle = p.color;
          c.beginPath();
          c.arc(p.x, p.y, p.r * (0.4 + k * 0.6), 0, 7);
          c.fill();
        }
      }
      c.globalAlpha = 1;
    },

    get BAD() { return BAD; },
    get ACCENT() { return ACCENT; }
  };
}
