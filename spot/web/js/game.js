// Spot — five penalties, then five in goal.
// The keeper commits before the ball is struck and telegraphs it with a lean.
// Without that tell the shooting half is a coin toss, and a coin toss is not a
// skill game.

const LIME = '#D8FA3A', RED = '#FF4D4D', WHITE = '#fff';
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
  rules: 'Five penalties, then five in goal. Watch the keeper lean — and hide your own.',
  hint: 'Drag from the ball to shoot',
  metricLabelShort: 'goals + saves',
  curve: { floor: 2, ceil: 9 },
  useAccuracy: false,
  countdown: false,

  init(g) {
    g.custom.phase = 'shoot';
    g.custom.round = 0;
    g.custom.goals = 0;
    g.custom.saves = 0;
    g.custom.log = [];
    g.custom.keepers = Array.from({ length: ROUNDS }, () => opponent(g.rng));
    g.custom.shooters = Array.from({ length: ROUNDS }, () => opponent(g.rng));
    this._setup(g);
  },

  _goal(g) {
    const w = Math.min(g.w * 0.86, 420), h = w * 0.42;
    return { x: (g.w - w) / 2, y: g.h * 0.16, w, h };
  },

  _setup(g) {
    const C = g.custom;
    // The last advance runs before done() is polled; there is no round to set up.
    if (C.phase === 'keep' && C.round >= ROUNDS) { C.locked = true; return; }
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
    C.result = !onTarget ? 'OFF TARGET' : (saved ? 'SAVED' : 'GOAL');
    C.log.push({ phase: 'shoot', ok: scored });
    C.ball = { x: a.x, y: a.y, tx, ty, t: g.now, flight: 620 - 240 * power };
    C.locked = true;
    scored ? g.snd.hit(6) : g.snd.miss();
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
      C.result = saved ? 'SAVED' : 'GOAL';
      C.log.push({ phase: 'keep', ok: saved });
      const G = this._goal(g);
      C.ball = {
        x: g.w / 2, y: g.h - 70,
        tx: G.x + G.w * (0.2 + C.shotZone * 0.3), ty: G.y + G.h * (1 - C.shotHeight),
        t: g.now, flight: 620 - 240 * C.shotPower
      };
      C.locked = true;
      saved ? g.snd.hit(6) : g.snd.miss();
      setTimeout(() => this._advance(g), 1500);
    }
  },

  draw(g, c) {
    const C = g.custom;
    const G = this._goal(g);

    c.fillStyle = '#0C120D'; c.fillRect(0, 0, g.w, g.h);
    c.strokeStyle = '#1C2A1E'; c.lineWidth = 2;
    c.strokeRect(G.x - 30, G.y, G.w + 60, g.h * 0.52);

    c.strokeStyle = '#E8EAED'; c.lineWidth = 5;
    c.strokeRect(G.x, G.y, G.w, G.h);
    c.strokeStyle = 'rgba(232,234,237,.12)'; c.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const x = G.x + G.w * i / 10;
      c.beginPath(); c.moveTo(x, G.y); c.lineTo(x, G.y + G.h); c.stroke();
    }

    // keeper
    const showLean = C.phase === 'shoot' ? (C.leanAt && g.now >= C.leanAt) : false;
    const kz = C.phase === 'shoot' ? C.keeperZone : C.dive;
    let kx = G.x + G.w / 2;
    if (C.phase === 'shoot' && (showLean || C.locked)) kx = G.x + G.w * (0.22 + C.keeperZone * 0.28);
    else if (C.phase === 'keep' && C.dive != null) kx = G.x + G.w * (0.22 + C.dive * 0.28);
    const kh = G.h * 0.62;
    c.fillStyle = LIME;
    c.beginPath(); c.roundRect(kx - 13, G.y + G.h - kh, 26, kh, 8); c.fill();
    c.fillStyle = 'rgba(13,14,16,.5)';
    c.beginPath(); c.arc(kx, G.y + G.h - kh + 10, 7, 0, 7); c.fill();

    // ball
    if (C.ball) {
      const p = Math.min(1, (g.now - C.ball.t) / C.ball.flight);
      const x = C.ball.x + (C.ball.tx - C.ball.x) * p;
      const y = C.ball.y + (C.ball.ty - C.ball.y) * p - Math.sin(p * Math.PI) * 22;
      c.fillStyle = WHITE; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill();
    } else {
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
      c.fillStyle = left < 400 ? RED : LIME;
      c.fillRect(G.x, g.h - 36, G.w * frac, 5);
      c.fillStyle = '#8A8F98'; c.font = '600 12px Inter, sans-serif'; c.textAlign = 'center';
      c.fillText(C.dive == null ? 'Tap a side before the strike' : `Committed ${ZONES[C.dive]}`,
                 g.w / 2, g.h - 48);
    }

    if (C.result) {
      c.fillStyle = C.result === 'GOAL'
        ? (C.phase === 'shoot' ? LIME : RED)
        : (C.phase === 'shoot' ? RED : LIME);
      c.font = '800 32px Inter, sans-serif'; c.textAlign = 'center';
      c.fillText(C.result, g.w / 2, g.h * 0.76);
    }
  },

  hud(g) {
    const C = g.custom;
    return [
      { v: `${Math.min(C.round + 1, ROUNDS)}/${ROUNDS}`, k: C.phase === 'shoot' ? 'PENALTY' : 'SAVE' },
      { v: C.phase === 'shoot' ? 'SHOOTING' : 'KEEPING', k: 'PHASE' },
      { v: `${C.goals}+${C.saves}`, k: 'GOALS+SAVES' }
    ];
  },
  progress(g) {
    const C = g.custom;
    return (C.phase === 'shoot' ? C.round : ROUNDS + C.round) / (ROUNDS * 2);
  },
  done(g) { return g.custom.phase === 'keep' && g.custom.round >= ROUNDS; },
  metric(g) { return g.custom.goals + g.custom.saves; },
  metricLabel(g) { return `${g.custom.goals} scored · ${g.custom.saves} saved`; },
  breakdown(g) {
    const C = g.custom;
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
};
