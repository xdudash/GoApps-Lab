const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
// Trap — clay shooting. The pattern is placed where you tap, so you have to
// shoot where the clay is going. It opens up with flight time: an early shot
// is tight and must be accurate, a late one is forgiving but the clay is small.

const LIME = '#D8FA3A', RED = '#FF4D4D', CLAY = '#E8803A';
const CLAYS = 25;
const MAX_FLIGHT = 2200;

export const GAME = {
  id: 'trap', name: 'Trap',
  rules: 'Call the clay, then lead it. Two shells per bird, 25 birds a round.',
  hint: 'Shoot ahead of the clay',
  metricLabelShort: 'broken',
  curve: { floor: 4, ceil: 28 },
  useAccuracy: false,
  countdown: false,

  init(g) {
    g.custom.i = 0;
    g.custom.broken = 0;
    g.custom.firstBarrel = 0;
    g.custom.leadErrors = [];
    g.custom.breakTimes = [];
    g.custom.shots = 0;
    g.custom.clay = null;
    g.custom.pending = 0;
    g.custom.shotFx = [];
    g.custom.state = 'ready';
    g.overlay.innerHTML = '<button class="ov-btn" id="callBtn">CALL</button>';
    g.overlay.querySelector('#callBtn').onclick = () => {
      if (g.custom.state !== 'ready') return;
      g.custom.state = 'waiting';
      g.custom.pending = g.now + 200 + g.rng() * 700;
      g.overlay.querySelector('#callBtn').style.visibility = 'hidden';
      g.snd.tick();
    };
  },

  down(g, p) {
    const C = g.custom;
    if (C.state !== 'flight' || C.shots >= 2 || !C.clay) return;
    C.shots++;
    const clay = C.clay;
    const ft = g.now - clay.born;
    const radius = 26 + 42 * Math.min(1, ft / MAX_FLIGHT);
    const dist = Math.hypot(p.x - clay.x, p.y - clay.y);
    const hit = dist <= radius + clay.r;

    // Signed lead error along the flight direction: the one number that tells
    // the player what to change.
    const sp = Math.hypot(clay.vx, clay.vy) || 1;
    const lead = ((p.x - clay.x) * clay.vx + (p.y - clay.y) * clay.vy) / sp;
    C.leadErrors.push(lead);

    C.shotFx.push({ x: p.x, y: p.y, r: radius, t: g.now, hit });
    if (hit) {
      C.broken++;
      if (C.shots === 1) C.firstBarrel++;
      C.breakTimes.push(ft);
      C.clay = null;
      C.state = 'between';
      C.nextAt = g.now + 700;
      g.snd.hit(C.broken % 10);
      g.buzz(12);
    } else {
      g.snd.miss();
      if (C.shots >= 2) { C.state = 'losing'; }
    }
  },

  update(g, dt) {
    const C = g.custom;
    if (C.state === 'waiting' && g.now >= C.pending) {
      const station = C.i % 5;
      const spread = (station - 2) / 2 * 0.30;
      const ang = -Math.PI / 2 + spread + (g.rng() - 0.5) * 0.34;
      const speed = (0.86 + g.rng() * 0.26) * g.w / 1000;
      C.clay = {
        x: g.w / 2, y: g.h - 26, r: 11,
        vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
        born: g.now
      };
      C.shots = 0;
      C.state = 'flight';
    }
    if ((C.state === 'flight' || C.state === 'losing') && C.clay) {
      const k = dt;
      C.clay.x += C.clay.vx * k;
      C.clay.y += C.clay.vy * k;
      C.clay.vy += 0.00055 * g.h / 700 * k;
      C.clay.r = 11 * (1 - 0.45 * Math.min(1, (g.now - C.clay.born) / MAX_FLIGHT));
      const out = C.clay.y > g.h + 30 || C.clay.x < -40 || C.clay.x > g.w + 40 ||
                  g.now - C.clay.born > MAX_FLIGHT + 400;
      if (out) { C.clay = null; C.state = 'between'; C.nextAt = g.now + 500; }
    }
    if (C.state === 'between' && g.now >= C.nextAt) {
      C.i++;
      C.state = 'ready';
      const b = g.overlay.querySelector('#callBtn');
      if (b && C.i < CLAYS) b.style.visibility = 'visible';
    }
    C.shotFx = C.shotFx.filter(f => g.now - f.t < 420);
  },

  draw(g, c) {
    const C = g.custom;
    // horizon
    const hz = g.h * 0.72;
    const grd = c.createLinearGradient(0, 0, 0, hz);
    grd.addColorStop(0, '#0B0D10'); grd.addColorStop(1, '#13171C');
    c.fillStyle = grd; c.fillRect(0, 0, g.w, hz);
    c.fillStyle = '#0E1114'; c.fillRect(0, hz, g.w, g.h - hz);
    c.strokeStyle = '#1C2026'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, hz); c.lineTo(g.w, hz); c.stroke();

    // trap house
    c.fillStyle = '#20262E';
    c.fillRect(g.w / 2 - 26, g.h - 34, 52, 24);

    if (C.clay) {
      c.save();
      c.translate(C.clay.x, C.clay.y);
      c.fillStyle = CLAY;
      c.beginPath(); c.ellipse(0, 0, C.clay.r, C.clay.r * 0.42, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(0,0,0,.35)';
      c.beginPath(); c.ellipse(0, 0, C.clay.r * 0.45, C.clay.r * 0.2, 0, 0, 7); c.fill();
      c.restore();
    }

    for (const f of C.shotFx) {
      const p = (g.now - f.t) / 420;
      c.globalAlpha = (1 - p) * 0.7;
      c.strokeStyle = f.hit ? LIME : RED;
      c.lineWidth = 2;
      c.beginPath(); c.arc(f.x, f.y, f.r * (0.7 + p * 0.5), 0, 7); c.stroke();
      c.globalAlpha = 1;
    }

    c.fillStyle = '#8A8F98'; c.font = '700 11px Inter, sans-serif'; c.textAlign = 'center';
    c.fillText(`STATION ${C.i % 5 + 1}`, g.w / 2, 24);
    if (C.state === 'flight' || C.state === 'losing') {
      c.fillStyle = C.shots === 0 ? LIME : (C.shots === 1 ? '#fff' : '#8A8F98');
      c.textAlign = 'left';
      c.fillText(`SHELLS ${2 - C.shots}`, 14, 24);
    }
  },

  hud(g) {
    const C = g.custom;
    return [
      { v: `${Math.min(C.i + 1, CLAYS)}/${CLAYS}`, k: 'BIRD' },
      { v: String(C.firstBarrel), k: 'FIRST BARREL' },
      { v: String(C.broken), k: 'BROKEN' }
    ];
  },
  progress(g) { return g.custom.i / CLAYS; },
  done(g) { return g.custom.i >= CLAYS; },
  metric(g) { return g.custom.broken + g.custom.firstBarrel * 0.2; },
  metricLabel(g) { return `${g.custom.broken} of ${CLAYS} broken`; },
  breakdown(g) {
    const C = g.custom;
    const bt = C.breakTimes.length ? mean(C.breakTimes) : 0;
    const le = C.leadErrors.length ? mean(C.leadErrors) : 0;
    return [
      { name: 'Broken', value: `${C.broken}/${CLAYS}`, frac: C.broken / CLAYS },
      { name: 'First barrel', value: `${C.firstBarrel}/${CLAYS}`, frac: C.firstBarrel / CLAYS },
      { name: 'Mean break time', value: bt ? `${Math.round(bt)} ms` : '—',
        frac: bt ? Math.max(0, 1 - bt / MAX_FLIGHT) : 0 },
      { name: 'Lead bias', value: `${le > 0 ? 'ahead' : 'behind'} ${Math.abs(le).toFixed(0)} px`,
        frac: Math.max(0, 1 - Math.abs(le) / 90) }
    ];
  },

  /** Rewarded: the shot map — lead bias is the one number worth changing. */
  rewardDetail(g) {
    const C = g.custom;
    const ahead = C.leadErrors.filter(x => x > 0).length;
    const behind = C.leadErrors.length - ahead;
    const avg = C.leadErrors.length ? mean(C.leadErrors) : 0;
    const bt = C.breakTimes.length ? mean(C.breakTimes) : 0;
    return `<div class="label">SHOT MAP</div>
      <div style="margin-top:12px">
        <div class="bar-t"><span>Shots ahead of the bird</span><span>${ahead}</span></div>
        <div class="bar-t"><span>Shots behind it</span><span>${behind}</span></div>
        <div class="bar-t"><span>Average lead</span><span>${avg.toFixed(0)} px</span></div>
        <div class="bar-t"><span>Mean break time</span><span>${bt ? Math.round(bt) : '—'} ms</span></div>
      </div>
      <p class="small muted" style="margin-top:12px">${avg < 0
        ? 'You are shooting behind the bird. Move the tap further along its path.'
        : 'You are leading the bird. Ease the tap back toward it.'}</p>`;
  },
};
