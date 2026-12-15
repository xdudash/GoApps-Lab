// Spot — five penalties, then five in goal.
// The keeper commits before the ball is struck and telegraphs it with a lean.
// Without that tell the shooting half is a coin toss, and a coin toss is not a
// skill game.

const ACC = '#35D07F', RED = '#FF5A5A', WHITE = '#fff';
const ROUNDS = 5;
const COMMIT_LEAD = 150;        // ms the lean precedes the dive
const ZONES = ['L', 'C', 'R'];

const zoneOf = nx => nx < 0.36 ? 0 : nx < 0.64 ? 1 : 2;

/** A seeded opponent: a preferred corner, a committing bias, a reaction spread.
 *  The shape is identical to what a real recorded opponent will produce. */
function opponent(rng) {
  return {
    favourite: Math.floor(rng() * 3),
    bias: 0.35 + rng() * 0.4,
    power: 0.55 + rng() * 0.4,
    height: 0.25 + rng() * 0.55,
    spread: rng()
  };
}
const pick = (o, rng) => rng() < o.bias ? o.favourite : Math.floor(rng() * 3);

export const GAME = {
  id: 'spot', name: 'Spot',

  modes: [
    { id: 'duel', name: 'Duel',
      tagline: 'Five penalties, then five in goal. Most goals and saves wins.' },
    { id: 'shootout', name: 'Shootout',
      tagline: 'Sudden death. One shot, one save, round after round until you slip.',
      curve: { floor: 0, ceil: 12 } }
  ],

  missions: [
    { id: 'spot-4', text: 'Score four of five penalties in a Duel',
      test: (run, g) => g.mode === 'duel' && g.custom.goals >= 4 },
    { id: 'spot-save3', text: 'Save three of five in a Duel',
      test: (run, g) => g.mode === 'duel' && g.custom.saves >= 3 },
    { id: 'spot-perfect', text: 'Finish a Duel with nine or more of ten',
      test: (run, g) => g.mode === 'duel' && (g.custom.goals + g.custom.saves) >= 9 },
    { id: 'spot-round5', text: 'Survive five rounds of a Shootout',
      test: (run, g) => g.mode === 'shootout' && g.custom.round >= 5 }
  ],

  rules: 'Five penalties, then five in goal. Watch the keeper lean — and hide your own.',
  hint: 'Drag from the ball to shoot',
  metricLabelShort: 'goals + saves',
  curve: { floor: 2, ceil: 9 },
  useAccuracy: false,
  countdown: false,

  init(g) {
    g.custom.shootout = g.mode === 'shootout';
    g.custom.phase = 'shoot';
    g.custom.round = 0;
    g.custom.out = false;
    g.custom.goals = 0;
    g.custom.saves = 0;
    g.custom.log = [];
    g.custom.keepers = Array.from({ length: ROUNDS }, () => opponent(g.rng));
    g.custom.shooters = Array.from({ length: ROUNDS }, () => opponent(g.rng));
    this._setup(g);
  },

  _goal(g) {
    const w = Math.min(g.w * 0.94, 460), h = w * 0.46;
    return { x: (g.w - w) / 2, y: g.h * 0.13, w, h };
  },

  _setup(g) {
    const C = g.custom;
    // The last advance runs before done() is polled; there is no round to set up.
    if (C.out) { C.locked = true; return; }
    if (!C.shootout && C.phase === 'keep' && C.round >= ROUNDS) { C.locked = true; return; }
    if (C.shootout && C.round >= C.keepers.length) { C.locked = true; return; }
    C.drag = null; C.ball = null; C.result = null; C.committed = null;
    C.leanAt = 0; C.locked = false;
    if (C.phase === 'shoot') {
      C.keeperZone = pick(C.keepers[C.round], g.rng);
      C.leanAt = 0;
    } else {
      const s = C.shooters[C.round];
      C.shotZone = pick(s, g.rng);
      C.shotPower = s.power;
      C.shotHeight = s.height;
      C.strikeAt = g.now + 1500;
      C.dive = null;
    }
  },

  down(g, p) {
    const C = g.custom;
    if (C.locked) return;
    if (C.phase === 'shoot') {
      C.drag = { a: p, b: p };
      if (!C.leanAt) C.leanAt = g.now + 420;      // the keeper shows his side
    } else {
      if (g.now >= C.strikeAt) return;             // too late to commit
      C.dive = zoneOf(p.x / g.w);
      C.diveAt = g.now;
      g.buzz(8);
    }
  },
  move(g, p) { if (g.custom.phase === 'shoot' && g.custom.drag && !g.custom.locked) g.custom.drag.b = p; },

  up(g) {
    const C = g.custom;
    if (C.phase !== 'shoot' || !C.drag || C.locked) return;
    const { a, b } = C.drag;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 30) { C.drag = null; return; }

    const G = this._goal(g);
    const power = Math.max(0.45, Math.min(1, len / (g.h * 0.42)));
    let tx = a.x + dx * 3.1, ty = a.y + dy * 3.1;
    if (power > 0.8) tx += (g.rng() - 0.5) * G.w * 0.07 * (power - 0.8) / 0.2;
    tx = Math.max(G.x + 6, Math.min(G.x + G.w - 6, tx));
    ty = Math.max(G.y + 6, Math.min(G.y + G.h - 6, ty));

    const nx = (tx - G.x) / G.w, ny = (ty - G.y) / G.h;
    const zone = zoneOf(nx);
    const onTarget = dy < -20;
    const saved = onTarget && this._resolve(zone, C.keeperZone, power, nx, ny);
    const scored = onTarget && !saved;
    if (scored) C.goals++;
    C.lastOk = scored;
    C.result = !onTarget ? 'OFF TARGET' : (saved ? 'SAVED' : 'GOAL');
    C.log.push({ phase: 'shoot', ok: scored });
    C.ball = { x: a.x, y: a.y, tx, ty, t: g.now, flight: 620 - 240 * power };
    C.locked = true;
    g.snd.strike(power);
    g.fx.shake(4 + power * 5, 180);
    setTimeout(() => {
      if (!onTarget) return;
      scored ? g.snd.good() : g.snd.bad();
      g.fx.burst(tx, ty, scored ? 24 : 12, scored ? ACC : RED, 0.3);
    }, 620 - 240 * power);
    g.buzz(scored ? [10, 40, 10] : 20);
    setTimeout(() => this._advance(g), 1500);
  },

  /** Guessing the right side is not automatically a save. */
  _resolve(zone, keeperZone, power, nx, ny) {
    if (zone !== keeperZone) return false;
    const flight = 620 - 240 * power;
    const reach = 0.52 + 0.48 * Math.min(1, flight / 520);
    const cornerness = Math.max(Math.abs(nx - 0.5) * 2, 1 - ny);
    const needed = 0.45 + 0.5 * cornerness;
    return reach > needed;
  },

  _advance(g) {
    const C = g.custom;
    if (C.shootout) {
      // Shoot, then keep, then the round is over. A miss either way ends it.
      if (C.phase === 'shoot') {
        if (!C.lastOk) { C.out = true; this._setup(g); return; }
        C.phase = 'keep';
      } else {
        if (!C.lastOk) { C.out = true; this._setup(g); return; }
        C.phase = 'shoot';
        C.round++;
      }
      this._setup(g);
      return;
    }
    C.round++;
    if (C.phase === 'shoot' && C.round >= ROUNDS) { C.phase = 'keep'; C.round = 0; }
    this._setup(g);
  },

  update(g) {
    const C = g.custom;
    if (C.phase !== 'keep' || C.locked) return;
    if (g.now >= C.strikeAt) {
      const saved = C.dive != null && this._resolve(C.shotZone, C.dive, C.shotPower, 0.5, C.shotHeight);
      if (saved) C.saves++;
      C.lastOk = saved;
      C.result = saved ? 'SAVED' : 'GOAL';
      C.log.push({ phase: 'keep', ok: saved });
      const G = this._goal(g);
      C.ball = {
        x: g.w / 2, y: g.h - 70,
        tx: G.x + G.w * (0.2 + C.shotZone * 0.3), ty: G.y + G.h * (1 - C.shotHeight),
        t: g.now, flight: 620 - 240 * C.shotPower
      };
      C.locked = true;
      g.snd.strike(C.shotPower);
      setTimeout(() => {
        saved ? g.snd.good() : g.snd.bad();
        g.fx.burst(C.ball.tx, C.ball.ty, saved ? 20 : 14, saved ? ACC : RED, 0.28);
        g.fx.shake(saved ? 5 : 8, 200);
      }, 620 - 240 * C.shotPower);
      setTimeout(() => this._advance(g), 1500);
    }
  },

  draw(g, c) {
    const C = g.custom;
    const G = this._goal(g);

    const grass = c.createLinearGradient(0, 0, 0, g.h);
    grass.addColorStop(0, '#0A1A10'); grass.addColorStop(1, '#06120A');
    c.fillStyle = grass; c.fillRect(0, 0, g.w, g.h);
    // mown stripes
    c.fillStyle = 'rgba(255,255,255,.012)';
    for (let i = 0; i < 8; i += 2) c.fillRect(0, g.h * (i / 8), g.w, g.h / 8);
    c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 2;
    c.strokeRect(G.x - 30, G.y, G.w + 60, g.h * 0.52);
    c.beginPath(); c.arc(g.w / 2, g.h - 70, 3, 0, 7);
    c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();

    c.strokeStyle = '#E8EAED'; c.lineWidth = 5;
    c.strokeRect(G.x, G.y, G.w, G.h);
    // net mesh
    c.strokeStyle = 'rgba(232,234,237,.1)'; c.lineWidth = 1;
    for (let i = 1; i < 14; i++) {
      const x = G.x + G.w * i / 14;
      c.beginPath(); c.moveTo(x, G.y); c.lineTo(x, G.y + G.h); c.stroke();
    }
    for (let i = 1; i < 6; i++) {
      const y = G.y + G.h * i / 6;
      c.beginPath(); c.moveTo(G.x, y); c.lineTo(G.x + G.w, y); c.stroke();
    }

    // keeper
    const showLean = C.phase === 'shoot' ? (C.leanAt && g.now >= C.leanAt) : false;
    const kz = C.phase === 'shoot' ? C.keeperZone : C.dive;
    let kx = G.x + G.w / 2;
    if (C.phase === 'shoot' && (showLean || C.locked)) kx = G.x + G.w * (0.22 + C.keeperZone * 0.28);
    else if (C.phase === 'keep' && C.dive != null) kx = G.x + G.w * (0.22 + C.dive * 0.28);
    const kh = G.h * 0.62;
    const ky = G.y + G.h - kh;
    const lean = (kx - (G.x + G.w / 2)) / (G.w / 2);
    c.save();
    c.translate(kx, ky + kh);
    c.rotate(lean * 0.22);
    c.fillStyle = ACC;
    c.beginPath(); c.roundRect(-11, -kh, 22, kh, 7); c.fill();
    // arms, raised toward the side he has committed to
    c.lineWidth = 7; c.lineCap = 'round'; c.strokeStyle = ACC;
    c.beginPath();
    c.moveTo(-9, -kh * 0.72); c.lineTo(-9 - 22, -kh * (0.72 + lean * 0.18) - 10);
    c.moveTo(9, -kh * 0.72);  c.lineTo(9 + 22, -kh * (0.72 - lean * 0.18) - 10);
    c.stroke();
    c.fillStyle = 'rgba(7,20,12,.6)';
    c.beginPath(); c.arc(0, -kh + 10, 7, 0, 7); c.fill();
    c.restore();

    // ball
    if (C.ball) {
      const p = Math.min(1, (g.now - C.ball.t) / C.ball.flight);
      const x = C.ball.x + (C.ball.tx - C.ball.x) * p;
      const y = C.ball.y + (C.ball.ty - C.ball.y) * p - Math.sin(p * Math.PI) * 22;
      c.fillStyle = 'rgba(0,0,0,.35)';
      c.beginPath(); c.ellipse(x, g.h - 64, 10 * (1 - p * 0.6), 4, 0, 0, 7); c.fill();
      c.fillStyle = WHITE; c.beginPath(); c.arc(x, y, 9 - p * 2.5, 0, 7); c.fill();
      c.fillStyle = 'rgba(0,0,0,.25)';
      c.beginPath(); c.arc(x - 2, y - 2, 3, 0, 7); c.fill();
    } else {
      c.fillStyle = 'rgba(0,0,0,.35)';
      c.beginPath(); c.ellipse(g.w / 2, g.h - 64, 10, 4, 0, 0, 7); c.fill();
      c.fillStyle = WHITE; c.beginPath(); c.arc(g.w / 2, g.h - 70, 9, 0, 7); c.fill();
    }

    if (C.phase === 'shoot' && C.drag && !C.locked) {
      const { a, b } = C.drag;
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.setLineDash([6, 6]);
      c.beginPath(); c.moveTo(a.x, a.y);
      c.lineTo(a.x + (b.x - a.x) * 3.1, a.y + (b.y - a.y) * 3.1); c.stroke();
      c.setLineDash([]);
    }

    if (C.phase === 'keep' && !C.locked) {
      const left = Math.max(0, C.strikeAt - g.now);
      const frac = left / 1500;
      c.fillStyle = '#22262D'; c.fillRect(G.x, g.h - 36, G.w, 5);
      c.fillStyle = left < 400 ? RED : ACC;
      c.fillRect(G.x, g.h - 36, G.w * frac, 5);
      c.fillStyle = '#8A8F98'; c.font = '600 12px Inter, sans-serif'; c.textAlign = 'center';
      c.fillText(C.dive == null ? 'Tap a side before the strike' : `Committed ${ZONES[C.dive]}`,
                 g.w / 2, g.h - 48);
    }

    if (C.result) {
      c.fillStyle = C.result === 'GOAL'
        ? (C.phase === 'shoot' ? ACC : RED)
        : (C.phase === 'shoot' ? RED : ACC);
      c.font = '800 32px Inter, sans-serif'; c.textAlign = 'center';
      c.fillText(C.result, g.w / 2, g.h * 0.76);
    }
  },

  hud(g) {
    const C = g.custom;
    if (C.shootout) {
      return [
        { v: `${C.round + 1}`, k: 'ROUND' },
        { v: C.phase === 'shoot' ? 'SHOOTING' : 'KEEPING', k: 'PHASE' },
        { v: `${C.goals}+${C.saves}`, k: 'GOALS+SAVES' }
      ];
    }
    return [
      { v: `${Math.min(C.round + 1, ROUNDS)}/${ROUNDS}`, k: C.phase === 'shoot' ? 'PENALTY' : 'SAVE' },
      { v: C.phase === 'shoot' ? 'SHOOTING' : 'KEEPING', k: 'PHASE' },
      { v: `${C.goals}+${C.saves}`, k: 'GOALS+SAVES' }
    ];
  },
  progress(g) {
    const C = g.custom;
    if (C.shootout) return Math.min(1, C.round / 12);
    return (C.phase === 'shoot' ? C.round : ROUNDS + C.round) / (ROUNDS * 2);
  },
  done(g) {
    const C = g.custom;
    if (C.shootout) return !!C.out;
    return C.phase === 'keep' && C.round >= ROUNDS;
  },
  metric(g) {
    const C = g.custom;
    return C.shootout ? C.round : C.goals + C.saves;
  },
  metricLabel(g) {
    const C = g.custom;
    if (C.shootout) return `${C.round} round${C.round === 1 ? '' : 's'} survived`;
    return `${C.goals} scored · ${C.saves} saved`;
  },
  breakdown(g) {
    const C = g.custom;
    if (C.shootout) {
      return [
        { name: 'Rounds survived', value: String(C.round), frac: Math.min(1, C.round / 12) },
        { name: 'Scored', value: String(C.goals), frac: Math.min(1, C.goals / 12) },
        { name: 'Saved', value: String(C.saves), frac: Math.min(1, C.saves / 12) }
      ];
    }
    return [
      { name: 'Conversion', value: `${C.goals}/${ROUNDS}`, frac: C.goals / ROUNDS },
      { name: 'Save rate', value: `${C.saves}/${ROUNDS}`, frac: C.saves / ROUNDS },
      { name: 'Total', value: `${C.goals + C.saves}/10`, frac: (C.goals + C.saves) / 10 }
    ];
  },

  /** Rewarded: what the keepers you faced actually preferred. */
  rewardDetail(g) {
    const C = g.custom;
    const names = ['left', 'centre', 'right'];
    const rows = C.keepers.map((k, i) =>
      `<div class="bar-t"><span>Keeper ${i + 1}</span>
       <span>favours ${names[k.favourite]} · ${(k.bias * 100).toFixed(0)}% of the time</span></div>`
    ).join('');
    return `<div class="label">OPPONENT TENDENCIES</div>
      <div style="margin-top:12px">${rows}</div>
      <p class="small muted" style="margin-top:12px">A keeper who favours a corner
      commits to it before you strike. The lean is visible 150 ms before the dive.</p>`;
  },

  /** A keeper shifting along his line. */
  homeArt(c, w, h, t) {
    const gw = Math.min(w - 36, 300), gh = gw * 0.42;
    const gx = (w - gw) / 2, gy = h - gh - 16;
    c.fillStyle = 'rgba(255,255,255,.012)';
    for (let i = 0; i < 6; i += 2) c.fillRect(0, h * (i / 6), w, h / 6);
    c.strokeStyle = '#E8EAED'; c.lineWidth = 4;
    c.strokeRect(gx, gy, gw, gh);
    c.strokeStyle = 'rgba(232,234,237,.1)'; c.lineWidth = 1;
    for (let i = 1; i < 11; i++) {
      const x = gx + gw * i / 11;
      c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy + gh); c.stroke();
    }
    for (let i = 1; i < 5; i++) {
      const y = gy + gh * i / 5;
      c.beginPath(); c.moveTo(gx, y); c.lineTo(gx + gw, y); c.stroke();
    }
    const lean = Math.sin(t / 1300);
    const kx = gx + gw / 2 + lean * gw * 0.26;
    const kh = gh * 0.62;
    c.save();
    c.translate(kx, gy + gh);
    c.rotate(lean * 0.2);
    c.fillStyle = ACC;
    c.beginPath(); c.roundRect(-8, -kh, 16, kh, 5); c.fill();
    c.strokeStyle = ACC; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-6, -kh * 0.72); c.lineTo(-24, -kh * 0.78 - lean * 8);
    c.moveTo(6, -kh * 0.72);  c.lineTo(24, -kh * 0.78 + lean * 8);
    c.stroke();
    c.restore();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(w / 2, h - 7, 5, 0, 7); c.fill();
  },
};
