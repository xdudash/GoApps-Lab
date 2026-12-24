const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
// Trap — clay shooting. The pattern is placed where you tap, so you have to
// shoot where the clay is going. It opens up with flight time: an early shot
// is tight and must be accurate, a late one is forgiving but the clay is small.

const ACC = '#FF7A2F', RED = '#FF4D4D', CLAY = '#E8803A';
const CLAYS = 25;
const MAX_FLIGHT = 2200;

export const GAME = {
  id: 'trap', name: 'Trap',

  modes: [
    { id: 'singles', name: 'Singles',
      tagline: 'Call each bird. Two shells a bird, 25 birds a round.' },
    { id: 'rapid', name: 'Rapid',
      tagline: 'No calling and one shell a bird. They keep coming, 20 of them.',
      curve: { floor: 2, ceil: 20 } }
  ],

  missions: [
    { id: 'trap-15', text: 'Break 15 birds in a round', test: (run, g) => g.custom.broken >= 15 },
    { id: 'trap-first', text: 'Break 10 birds with the first barrel',
      test: (run, g) => g.custom.firstBarrel >= 10 },
    { id: 'trap-quick', text: 'Break a bird in under 600 ms',
      test: (run, g) => g.custom.breakTimes.some(t => t < 600) },
    { id: 'trap-rapid', text: 'Break 12 in Rapid',
      test: (run, g) => g.mode === 'rapid' && g.custom.broken >= 12 }
  ],

  rules: 'Call the clay, then lead it. Two shells per bird, 25 birds a round.',
  hint: 'Shoot ahead of the clay',
  metricLabelShort: 'broken',
  curve: { floor: 4, ceil: 28 },
  useAccuracy: false,
  countdown: false,

  init(g) {
    g.custom.rapid = g.mode === 'rapid';
    g.custom.total = g.custom.rapid ? 20 : CLAYS;
    g.custom.shells = g.custom.rapid ? 1 : 2;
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
    if (g.custom.rapid) {
      // No calling: the next bird launches on its own.
      g.custom.state = 'waiting';
      g.custom.pending = g.now + 900;
      g.overlay.innerHTML = '';
      return;
    }
    g.overlay.innerHTML = '<button class="ov-btn" id="callBtn">CALL</button>';
    g.overlay.querySelector('#callBtn').onclick = () => {
      if (g.custom.state !== 'ready') return;
      g.custom.state = 'waiting';
      g.custom.pending = g.now + 200 + g.rng() * 700;
      g.overlay.querySelector('#callBtn').style.visibility = 'hidden';
      g.snd.pull();
    };
  },

  down(g, p) {
    const C = g.custom;
    if (C.state !== 'flight' || C.shots >= C.shells || !C.clay) return;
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
    g.snd.shot();
    g.fx.shake(hit ? 5 : 3, 160);
    if (hit) {
      C.broken++;
      if (C.shots === 1) C.firstBarrel++;
      C.breakTimes.push(ft);
      g.fx.burst(clay.x, clay.y, 20, CLAY, 0.3);
      g.fx.burst(clay.x, clay.y, 8, '#fff', 0.2);
      g.fx.float(clay.x, clay.y - 26, `${Math.round(ft)} ms`, ACC);
      C.clay = null;
      C.state = 'between';
      C.nextAt = g.now + 700;
      g.snd.brk();
      g.buzz(12);
    } else {
      g.fx.spray(p.x, p.y, clay.vx, clay.vy, 5, '#5A4635');
      if (C.shots >= C.shells) { C.state = 'losing'; }
    }
  },

  update(g, dt) {
    const C = g.custom;
    if (C.state === 'waiting' && g.now >= C.pending) {
      const station = C.i % 5;
      const spread = (station - 2) / 2 * 0.30;
      const ang = -Math.PI / 2 + spread + (g.rng() - 0.5) * 0.34;
      const speed = (C.rapid ? 1.04 : 0.86 + g.rng() * 0.26) * g.w / 1000;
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
      if (C.rapid) {
        C.state = 'waiting';
        C.pending = g.now + 420;
      } else {
        C.state = 'ready';
        const b = g.overlay.querySelector('#callBtn');
        if (b && C.i < C.total) b.style.visibility = 'visible';
      }
    }
    C.shotFx = C.shotFx.filter(f => g.now - f.t < 420);
  },

  draw(g, c) {
    const C = g.custom;
    // horizon
    const hz = g.h * 0.72;
    const grd = c.createLinearGradient(0, 0, 0, hz);
    grd.addColorStop(0, '#120C08'); grd.addColorStop(0.6, '#241509'); grd.addColorStop(1, '#3A2210');
    c.fillStyle = grd; c.fillRect(0, 0, g.w, hz);
    // low sun on the horizon
    c.fillStyle = 'rgba(255,122,47,.18)';
    c.beginPath(); c.arc(g.w * 0.68, hz, 54, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,170,90,.26)';
    c.beginPath(); c.arc(g.w * 0.68, hz, 26, 0, 7); c.fill();
    c.fillStyle = '#140E09'; c.fillRect(0, hz, g.w, g.h - hz);
    c.strokeStyle = '#3A2210'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, hz); c.lineTo(g.w, hz); c.stroke();

    // trap house
    c.fillStyle = '#2A1F14';
    c.beginPath(); c.roundRect(g.w / 2 - 26, g.h - 34, 52, 24, 5); c.fill();
    c.fillStyle = '#1A120B';
    c.fillRect(g.w / 2 - 8, g.h - 34, 16, 8);

    // station markers along the base
    for (let i = 0; i < 5; i++) {
      const x = g.w * (0.18 + i * 0.16);
      const on = i === C.i % 5;
      c.fillStyle = on ? ACC : '#2A2016';
      c.beginPath(); c.arc(x, g.h - 12, on ? 4.5 : 3, 0, 7); c.fill();
    }

    if (C.clay) {
      // a short motion trail makes the line of flight readable
      const sp = Math.hypot(C.clay.vx, C.clay.vy) || 1;
      for (let i = 1; i <= 5; i++) {
        c.globalAlpha = 0.1 * (6 - i);
        c.fillStyle = CLAY;
        c.beginPath();
        c.ellipse(C.clay.x - C.clay.vx * i * 16, C.clay.y - C.clay.vy * i * 16,
                  C.clay.r * (1 - i * 0.1), C.clay.r * 0.4 * (1 - i * 0.1), 0, 0, 7);
        c.fill();
      }
      c.globalAlpha = 1;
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
      c.strokeStyle = f.hit ? ACC : RED;
      c.lineWidth = 2;
      c.beginPath(); c.arc(f.x, f.y, f.r * (0.7 + p * 0.5), 0, 7); c.stroke();
      c.globalAlpha = 1;
    }

    c.fillStyle = '#8A8F98'; c.font = '700 11px Inter, sans-serif'; c.textAlign = 'center';
    c.fillText(`STATION ${C.i % 5 + 1}`, g.w / 2, 24);
    if (C.state === 'flight' || C.state === 'losing') {
      for (let i = 0; i < C.shells; i++) {
        const spent = i < C.shots;
        c.fillStyle = spent ? '#45351F' : ACC;
        c.beginPath(); c.roundRect(14 + i * 13, 16, 8, 16, 3); c.fill();
      }
    }
  },

  hud(g) {
    const C = g.custom;
    return [
      { v: `${Math.min(C.i + 1, C.total)}/${C.total}`, k: 'BIRD' },
      { v: String(C.firstBarrel), k: 'FIRST BARREL' },
      { v: String(C.broken), k: 'BROKEN' }
    ];
  },
  progress(g) { return g.custom.i / g.custom.total; },
  done(g) { return g.custom.i >= g.custom.total; },
  metric(g) {
    return g.custom.rapid ? g.custom.broken
                          : g.custom.broken + g.custom.firstBarrel * 0.2;
  },
  metricLabel(g) { return `${g.custom.broken} of ${g.custom.total} broken`; },
  breakdown(g) {
    const C = g.custom;
    const bt = C.breakTimes.length ? mean(C.breakTimes) : 0;
    const le = C.leadErrors.length ? mean(C.leadErrors) : 0;
    return [
      { name: 'Broken', value: `${C.broken}/${C.total}`, frac: C.broken / C.total },
      { name: 'First barrel', value: `${C.firstBarrel}/${C.total}`, frac: C.firstBarrel / C.total },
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

  /** A clay crossing a sunset, broken at the top of its arc. */
  homeArt(c, w, h, t) {
    const grd = c.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#140D07'); grd.addColorStop(1, '#3A2210');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,170,90,.22)';
    c.beginPath(); c.arc(w * 0.74, h, 40, 0, 7); c.fill();

    const cycle = (t / 2400) % 1;
    const x = w * (0.12 + cycle * 0.72);
    const y = h * 0.86 - Math.sin(cycle * Math.PI) * h * 0.56;
    if (cycle < 0.62) {
      for (let i = 5; i >= 0; i--) {
        const k = Math.max(0, cycle - i * 0.016);
        const tx = w * (0.12 + k * 0.72);
        const ty = h * 0.86 - Math.sin(k * Math.PI) * h * 0.56;
        c.globalAlpha = 0.12 * (6 - i);
        c.fillStyle = CLAY;
        c.beginPath(); c.ellipse(tx, ty, 7 - i * 0.6, 3 - i * 0.25, 0, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    } else {
      const k = (cycle - 0.62) / 0.38;
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2;
        c.globalAlpha = Math.max(0, 1 - k);
        c.fillStyle = CLAY;
        c.beginPath();
        c.arc(x + Math.cos(a) * k * 52, y + Math.sin(a) * k * 52 + k * k * 30, 2.4, 0, 7);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    c.fillStyle = '#2A1F14';
    c.beginPath(); c.roundRect(w * 0.1 - 16, h - 16, 32, 14, 4); c.fill();
  },
};
