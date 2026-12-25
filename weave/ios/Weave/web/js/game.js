import { mulberry32 } from './rng.js';
// Weave — the traffic sequence is identical for every player that day.
// The generator is a pure function of (seed, formation index) and the
// simulation runs on a fixed 120 Hz accumulator, so the same seed produces the
// same road on every device. That is the product's only claim; it has to hold.

const ACC = '#FF4D8D';
const LANES = 5;
const STEP = 1000 / 120;
// Metres between formations. The screen shows about 46 m of road, so at 42 m
// there was one row of traffic on screen at a time and the first car arrived
// eleven seconds in: an empty road is not a driving game. At 19 m there are
// always two or three rows in view and the first one is there in two seconds.
const SPACING = 19;

/** Pure: (seed, index) -> formation. No state, so web and Flutter can be
 *  compared value by value. */
function formation(seed, index) {
  const r = mulberry32((seed ^ (index * 2654435761)) >>> 0);
  r(); r();
  // The first formation is empty and the next few hold a single car: the
  // player gets a second to find the controls before the road fills up.
  if (index < 1) return { lanes: [], offset: 0, speedDelta: 0, index };
  const difficulty = Math.min(1, index * SPACING / 4200);
  // Rows are closer now, so at most three of five lanes are ever blocked:
  // there are always two ways through, and the skill is choosing early.
  const blocked = index < 5 ? 1 : 1 + Math.floor(difficulty * 1.7 + r() * 0.75);
  const lanes = [];
  const pool = [0, 1, 2, 3, 4];
  for (let i = 0; i < Math.min(blocked, LANES - 2); i++) {
    lanes.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  }
  return { lanes, offset: (r() - 0.5) * 0.5, speedDelta: (r() - 0.5) * 0.3, index };
}

export const GAME = {
  id: 'weave', name: 'Weave',

  modes: [
    { id: 'daily', name: 'Open Road',
      tagline: "The traffic is the same for every player today. The ranking is who drove it better." },
    { id: 'rush', name: 'Rush',
      tagline: 'Starts at full speed and keeps climbing. Shorter runs, higher stakes.',
      curve: { floor: 100, ceil: 1800 } }
  ],

  missions: [
    { id: 'weave-1000', text: 'Drive 1000 metres in one run',
      test: run => run.metric >= 1000 },
    { id: 'weave-near', text: 'Collect 20 near misses in one run',
      test: (run, g) => g.custom.near >= 20 },
    { id: 'weave-rush', text: 'Reach 800 metres in Rush',
      test: (run, g) => g.mode === 'rush' && run.metric >= 800 },
    { id: 'weave-nocont', text: 'Pass 1500 metres without continuing',
      test: (run, g) => run.metric >= 1500 && !g.continued }
  ],

  rules: 'One finger. The traffic is the same for every player today — the ranking is who drove it better.',
  hint: 'Drag to steer',
  metricLabelShort: 'distance',
  curve: { floor: 150, ceil: 2600 },
  useAccuracy: false,

  init(g) {
    g.snd.startEngine();
    g.custom.dist = 0;
    g.custom.acc = 0;
    g.custom.carX = 0.5;
    g.custom.targetX = 0.5;
    g.custom.cars = [];
    g.custom.nextIndex = 0;
    g.custom.near = 0;
    g.custom.dead = false;
    g.custom.nearFlash = 0;
  },

  move(g, p) { g.custom.targetX = Math.max(0.06, Math.min(0.94, p.x / g.w)); },
  down(g, p) { g.custom.targetX = Math.max(0.06, Math.min(0.94, p.x / g.w)); },

  update(g, dt) {
    const C = g.custom;
    if (C.dead) return;
    C.acc += dt;
    while (C.acc >= STEP) {
      C.acc -= STEP;
      const h = STEP / 1000;
      // Rush starts where Open Road ends up and keeps going.
      const rush = g.mode === 'rush';
      const difficulty = Math.min(1, (rush ? 0.55 : 0) + C.dist / (rush ? 2600 : 4200));
      const scroll = (rush ? 9.6 : 7.4) + 6.2 * difficulty;
      C.dist += scroll * h;
      if (!C._sndAt || C.dist - C._sndAt > 6) { C._sndAt = C.dist; g.snd.setSpeed(scroll); }

      // steering: constant lateral speed, never scaled by difficulty
      const d = C.targetX - C.carX;
      const maxStep = 1.25 * h;
      C.carX += Math.max(-maxStep, Math.min(maxStep, d));

      while (C.nextIndex * SPACING < C.dist + 120) {
        const f = formation(g.seed, C.nextIndex);
        for (const lane of f.lanes) {
          C.cars.push({
            lane, y: C.nextIndex * SPACING, speed: f.speedDelta,
            off: f.offset, id: C.nextIndex + '-' + lane
          });
        }
        C.nextIndex++;
      }

      const carLane = C.carX * LANES - 0.5;
      for (let i = C.cars.length - 1; i >= 0; i--) {
        const o = C.cars[i];
        o.y -= o.speed * h * 4;            // slow drift: rows never close into a wall
        const rel = o.y - C.dist;                     // metres ahead of the player
        if (rel < -18) { C.cars.splice(i, 1); continue; }
        const laneDist = Math.abs((o.lane + o.off) - carLane);
        if (Math.abs(rel) < 3.2 && laneDist < 0.78) {
          C.dead = true;
          g.snd.crash();
          g.buzz(60);
          g.fx.shake(16, 480);
          g.fx.burst(C.carX * g.w, g.h - 110, 30, ACC, 0.4);
          g.fx.burst(C.carX * g.w, g.h - 110, 16, '#fff', 0.3);
        }
        else if (Math.abs(rel) < 2.4 && laneDist < 1.25 && !o.counted) {
          o.counted = true; C.near++; C.nearFlash = g.now;
          g.snd.whoosh();
          g.fx.float((o.lane + o.off + 0.5) * (g.w / LANES), g.h - 150, 'CLOSE', ACC);
          g.fx.spray(C.carX * g.w, g.h - 120, 0, 1, 4, ACC);
        }
      }
    }
  },

  draw(g, c) {
    const C = g.custom;
    const laneW = g.w / LANES;
    const mPx = g.h / 46;                             // pixels per metre of road

    const rush = g.mode === 'rush';
    const spd = (rush ? 9.6 : 7.4) + 6.2 * Math.min(1, (rush ? 0.55 : 0) + C.dist / (rush ? 2600 : 4200));
    const k = Math.min(1, (spd - 7.4) / 8);
    c.fillStyle = '#0A080C'; c.fillRect(0, 0, g.w, g.h);

    // road edges glow harder as the speed climbs
    const edge = c.createLinearGradient(0, 0, g.w, 0);
    edge.addColorStop(0, `rgba(255,77,141,${(0.05 + k * 0.1).toFixed(3)})`);
    edge.addColorStop(0.1, 'rgba(255,77,141,0)');
    edge.addColorStop(0.9, 'rgba(255,77,141,0)');
    edge.addColorStop(1, `rgba(255,77,141,${(0.05 + k * 0.1).toFixed(3)})`);
    c.fillStyle = edge; c.fillRect(0, 0, g.w, g.h);

    // speed lines: cheap, and the only thing that sells velocity in 2D
    c.strokeStyle = `rgba(255,255,255,${(0.04 + k * 0.08).toFixed(3)})`;
    c.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const sx = ((i * 97 + (C.dist * 60) % 900) % g.w);
      const len = 30 + k * 90;
      const sy = ((i * 211 + (C.dist * 140)) % (g.h + len)) - len;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx, sy + len); c.stroke();
    }

    c.strokeStyle = '#231A26'; c.lineWidth = 2;
    for (let i = 1; i < LANES; i++) {
      const x = i * laneW;
      c.setLineDash([18, 22]);
      c.lineDashOffset = -(C.dist * mPx) % 40;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, g.h); c.stroke();
    }
    c.setLineDash([]);

    const carY = g.h - 110;
    for (const o of C.cars) {
      const rel = o.y - C.dist;
      const y = carY - rel * mPx;
      if (y < -60 || y > g.h + 60) continue;
      const x = (o.lane + o.off + 0.5) * laneW;
      c.fillStyle = '#3A2F3E';
      c.beginPath(); c.roundRect(x - laneW * 0.32, y - 30, laneW * 0.64, 60, 9); c.fill();
      c.fillStyle = '#241D27';
      c.fillRect(x - laneW * 0.22, y - 16, laneW * 0.44, 18);
      // tail lights: the car ahead reads as a car, not a block
      c.fillStyle = 'rgba(255,60,60,.85)';
      c.fillRect(x - laneW * 0.28, y + 22, laneW * 0.14, 5);
      c.fillRect(x + laneW * 0.14, y + 22, laneW * 0.14, 5);
    }

    if (C.nearFlash && g.now - C.nearFlash < 260) {
      // An edge glow, not a full-screen wash: a near miss should register at
      // the periphery without repainting the road.
      const a = (1 - (g.now - C.nearFlash) / 260) * 0.18;
      const grd = c.createRadialGradient(g.w / 2, g.h * 0.7, g.h * 0.42,
                                         g.w / 2, g.h * 0.7, g.h * 0.8);
      grd.addColorStop(0, 'rgba(255,77,141,0)');
      grd.addColorStop(1, `rgba(255,77,141,${a.toFixed(3)})`);
      c.fillStyle = grd; c.fillRect(0, 0, g.w, g.h);
    }

    const px = C.carX * g.w;
    // headlight cone
    if (!C.dead) {
      const cone = c.createLinearGradient(0, carY - 30, 0, carY - 230);
      cone.addColorStop(0, 'rgba(255,77,141,.22)');
      cone.addColorStop(1, 'rgba(255,77,141,0)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(px - laneW * 0.22, carY - 28);
      c.lineTo(px + laneW * 0.22, carY - 28);
      c.lineTo(px + laneW * 0.9, carY - 230);
      c.lineTo(px - laneW * 0.9, carY - 230);
      c.closePath(); c.fill();
    }
    c.save();
    c.shadowColor = ACC; c.shadowBlur = C.dead ? 0 : 16;
    c.fillStyle = C.dead ? '#FF4D4D' : ACC;
    c.beginPath(); c.roundRect(px - laneW * 0.28, carY - 28, laneW * 0.56, 56, 9); c.fill();
    c.restore();
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.fillRect(px - laneW * 0.18, carY - 14, laneW * 0.36, 16);
  },

  hud(g) {
    const C = g.custom;
    return [
      { v: `${Math.round(C.dist)}`, k: 'METRES' },
      { v: String(C.near), k: 'NEAR MISS' },
      { v: `${((g.mode === 'rush' ? 9.6 : 7.4) + 6.2 * Math.min(1, (g.mode === 'rush' ? 0.55 : 0) + C.dist / (g.mode === 'rush' ? 2600 : 4200))).toFixed(1)}`, k: 'SPEED' }
    ];
  },
  progress(g) { return Math.min(1, g.custom.dist / 2600); },
  done(g) { return !!g.custom.dead; },
  metric(g) { return g.custom.dist; },
  metricLabel(g) { return `${Math.round(g.custom.dist)} m · ${g.custom.near} near misses`; },
  breakdown(g) {
    const C = g.custom;
    return [
      { name: 'Distance', value: `${Math.round(C.dist)} m`, frac: Math.min(1, C.dist / 2600) },
      { name: 'Near misses', value: String(C.near), frac: Math.min(1, C.near / 40) },
      { name: 'Top speed', value: `${(7.4 + 6.2 * Math.min(1, C.dist / 4200)).toFixed(1)} m/s`,
        frac: Math.min(1, C.dist / 4200) }
    ];
  },

  /** A rewarded continue, offered once per run and never in the daily. */
  canContinue(g) { return !!g.custom.dead; },
  applyContinue(g) {
    const C = g.custom;
    C.dead = false;
    // clear the road immediately around the player so the revive is survivable
    C.cars = C.cars.filter(o => Math.abs(o.y - C.dist) > 26);
    C.nearFlash = g.now;
  },

  /** The road running underneath, with traffic coming up. */
  homeArt(c, w, h, t) {
    c.fillStyle = '#0A080C'; c.fillRect(0, 0, w, h);
    const laneW = w / 5;
    c.strokeStyle = '#231A26'; c.lineWidth = 2;
    c.setLineDash([14, 18]);
    for (let i = 1; i < 5; i++) {
      c.lineDashOffset = -(t / 7) % 32;
      const x = i * laneW;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
    }
    c.setLineDash([]);
    const cars = [[1, 0.2], [3, 0.62], [0, 0.95]];
    for (const [lane, phase] of cars) {
      const y = ((t / 9 + phase * h * 2) % (h + 70)) - 35;
      const x = (lane + 0.5) * laneW;
      c.fillStyle = '#3A2F3E';
      c.beginPath(); c.roundRect(x - 15, y - 20, 30, 40, 6); c.fill();
      c.fillStyle = 'rgba(255,60,60,.8)';
      c.fillRect(x - 12, y + 14, 8, 3.5); c.fillRect(x + 4, y + 14, 8, 3.5);
    }
    const px = w / 2 + Math.sin(t / 900) * laneW * 1.3;
    const py = h - 30;
    const cone = c.createLinearGradient(0, py, 0, py - 110);
    cone.addColorStop(0, 'rgba(255,77,141,.2)');
    cone.addColorStop(1, 'rgba(255,77,141,0)');
    c.fillStyle = cone;
    c.beginPath();
    c.moveTo(px - 13, py - 18); c.lineTo(px + 13, py - 18);
    c.lineTo(px + 54, py - 110); c.lineTo(px - 54, py - 110);
    c.closePath(); c.fill();
    c.save(); c.shadowColor = ACC; c.shadowBlur = 14;
    c.fillStyle = ACC;
    c.beginPath(); c.roundRect(px - 15, py - 20, 30, 40, 6); c.fill();
    c.restore();
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.fillRect(px - 10, py - 10, 20, 11);
  },
};
