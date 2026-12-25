// Claim — one round on one island.
//
// The island is a grid of tiles. Every rival (and the player) is a block that
// moves tile to tile. Leaving your own land lays a trail; reaching your land
// again turns the trail into land and fills everything the loop enclosed.
// Anyone who touches a trail cuts its owner down. The simulation is fixed:
// it only reads the input queue and its own seeded randomness.
import { mulberry32 } from './rng.js';
import { buildGrid } from './levels.js';
import { RIVAL_LOOKS, RIVAL_NAMES, colorGap } from './skins.js';
import { createFx } from './fx.js';
import * as A from './audio.js';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const OPP = d => (d + 2) & 3;
const LAND_H = 0.22, ROCK_H = 0.55;
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, sans-serif';
const PLAYER_SPEED = 6.4;

// ---------- textures: one 2x2-tile pattern per look ----------
function texTile(kind, base, light, dark, px) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const c = cv.getContext('2d'), u = px / 2;          // u = one tile
  c.fillStyle = base; c.fillRect(0, 0, px, px);
  c.globalAlpha = 0.32; c.fillStyle = light; c.strokeStyle = light; c.lineWidth = u * 0.12;
  const line = (pts) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };
  switch (kind) {
    case 'stripes': for (let i = -2; i <= 4; i++) line([i * u * 0.5, px, i * u * 0.5 + px, 0]); break;
    case 'dots': for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.beginPath(); c.arc((x + 0.5 + (y % 2) * 0.5) * u / 2, (y + 0.5) * u / 2, u * 0.09, 0, 7); c.fill(); } break;
    case 'waves': for (let y = 0; y < 4; y++) { c.beginPath(); for (let x = 0; x <= px; x += 2) c.lineTo(x, (y + 0.5) * u / 2 + Math.sin(x / px * Math.PI * 4) * u * 0.08); c.stroke(); } break;
    case 'checker': c.globalAlpha = 0.16; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) c.fillRect(x * u / 2, y * u / 2, u / 2, u / 2); break;
    case 'scales': for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { c.beginPath(); c.arc((x + (y % 2) * 0.5) * u / 2, y * u / 2, u / 4, 0, Math.PI); c.stroke(); } break;
    case 'zigzag': for (let y = 0; y < 4; y++) { const pts = []; for (let x = 0; x <= 8; x++) pts.push(x * px / 8, (y + 0.5) * u / 2 + (x % 2 ? -1 : 1) * u * 0.1); line(pts); } break;
    case 'herring': for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * u / 2, Y = y * u / 2; if ((x + y) % 2) line([X, Y, X + u / 2, Y + u / 2]); else line([X + u / 2, Y, X, Y + u / 2]); } break;
    case 'grid': c.globalAlpha = 0.22; for (let i = 0; i <= 4; i++) { line([i * u / 2, 0, i * u / 2, px]); line([0, i * u / 2, px, i * u / 2]); } break;
    case 'stars': for (const [sx, sy] of [[0.4, 0.5], [1.4, 1.5], [1.2, 0.3], [0.3, 1.4]]) { c.save(); c.translate(sx * u, sy * u); c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? u * 0.06 : u * 0.15, a = k / 10 * Math.PI * 2; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.fill(); c.restore(); } break;
  }
  c.globalAlpha = 0.14; c.fillStyle = dark;
  c.fillRect(0, 0, px, u * 0.04); c.fillRect(0, u, px, u * 0.04);
  return cv;
}

export class Match {
  /**
   * def: a level definition (levels.js). opts: { skin, demo, seed, onEnd }
   */
  constructor(def, opts = {}) {
    this.def = def;
    this.demo = !!opts.demo;
    this.onEnd = opts.onEnd || (() => {});
    this.haptic = opts.haptic || (() => {});
    this.rand = mulberry32(opts.seed != null ? opts.seed : (def.seed || def.n * 977 + 5));
    const N = this.N = def.size;
    this.cells = buildGrid(def);
    this.own = new Uint8Array(N * N);
    this.trail = new Uint8Array(N * N);
    this.gem = new Uint8Array(N * N);
    this.ground = 0;
    for (let i = 0; i < N * N; i++) if (this.cells[i] === 0) this.ground++;
    this.counts = new Int32Array(16);
    this.fx = createFx();
    this.units = [];
    this.time = 0; this.timeLeft = def.time; this.over = false; this.started = false;
    this.slow = 1; this.endAt = 0;
    this.kos = 0; this.gems = 0; this.claimedTotal = 0; this.peak = 0;
    this.tut = def.tutorial ? 0 : -1;    // tutorial step, -1 = none
    this.cam = { x: N / 2, y: N / 2, view: 19 };
    this._bfsD = new Int16Array(N * N); this._bfsF = new Int8Array(N * N); this._q = new Int32Array(N * N);
    this._tex = {}; this._texPx = 0;
    this.miniCv = document.createElement('canvas'); this.miniCv.width = this.miniCv.height = N;
    this._miniT = 0;
    this.threat = 0; this._warned = false;

    const used = new Set();
    if (opts.skin) used.add(opts.skin.color);
    // rivals never wear anything close to the player's colour
    const looks = RIVAL_LOOKS.filter(l => !opts.skin || colorGap(l.color, opts.skin.color) > 150);
    const names = [...RIVAL_NAMES].sort(() => this.rand() - 0.5);
    if (!this.demo) {
      const p = this.addUnit({ name: 'You', look: opts.skin, player: true, speed: PLAYER_SPEED });
      this.player = p;
      this.spawn(p, 0.5, 0.62);
      this.ghost = [p.x, p.y];
    }
    for (let i = 0; i < def.bots; i++) {
      const a = Math.max(0, Math.min(1, def.ai + (this.rand() - 0.5) * 0.25));
      const u = this.addUnit({ name: names[i % names.length], look: looks[i % looks.length], ai: a,
        speed: 5.3 + a * 1.1 + this.rand() * 0.2 });
      this.spawn(u);
    }
    for (let i = 0; i < def.gems; i++) this.dropGem();
    this.paintMini();
    this.pctOf = id => this.counts[id] / this.ground * 100;
  }

  addUnit({ name, look, player = false, ai = 0, speed }) {
    const u = { id: this.units.length + 1, name, look, player, ai, speed, alive: false,
      x: 0, y: 0, dir: 0, t: 0, queue: [], tr: [], exitX: 0, exitY: 0, kos: 0, squash: 0,
      brain: { plan: null, mode: 'home', step: 0 }, respawnAt: 0, born: 0, deaths: 0 };
    this.units.push(u);
    return u;
  }

  // ---------- spawning ----------
  clearAt(cx, cy, r) {
    const N = this.N;
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return false;
      const i = y * N + x;
      if (this.cells[i] || this.own[i] || this.trail[i]) return false;
    }
    return true;
  }
  spawn(u, fx, fy) {
    const N = this.N; let best = null;
    if (fx != null) {
      for (let rad = 0; rad < N && !best; rad++) for (let k = 0; k < 24 && !best; k++) {
        const x = Math.round(fx * N + (this.rand() - 0.5) * rad * 2), y = Math.round(fy * N + (this.rand() - 0.5) * rad * 2);
        if (this.clearAt(x, y, 3)) best = [x, y];
      }
    } else {
      let bestD = -1;
      for (let k = 0; k < 160; k++) {
        const x = 3 + Math.floor(this.rand() * (N - 6)), y = 3 + Math.floor(this.rand() * (N - 6));
        if (!this.clearAt(x, y, 2)) continue;
        let d = 99;
        for (const o of this.units) if (o.alive && o !== u) d = Math.min(d, Math.abs(o.x - x) + Math.abs(o.y - y));
        if (d > bestD) { bestD = d; best = [x, y]; if (d > 14) break; }
      }
    }
    if (!best) return false;
    const [cx, cy] = best;
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
      if (Math.abs(x - cx) === 2 && Math.abs(y - cy) === 2) continue;   // round the corners
      const i = y * N + x;
      if (this.cells[i] === 0 && !this.own[i]) { this.own[i] = u.id; this.counts[u.id]++; this.gem[i] = 0; }
    }
    u.x = cx; u.y = cy; u.t = 0.99; u.tr = []; u.queue = []; u.alive = true; u.born = this.time;
    u.dir = u.player ? 0 : Math.floor(this.rand() * 4);
    u.brain = { plan: null, mode: 'home', step: 0, idle: 0 };
    if (!this.demo) this.fx.ring(cx + 0.5, cy + 0.5, u.look.color, 3);
    return true;
  }
  dropGem() {
    const N = this.N;
    for (let k = 0; k < 40; k++) {
      const x = 2 + Math.floor(this.rand() * (N - 4)), y = 2 + Math.floor(this.rand() * (N - 4)), i = y * N + x;
      if (!this.cells[i] && !this.own[i] && !this.gem[i]) { this.gem[i] = 1; return; }
    }
  }

  // ---------- input ----------
  steer(d) {
    const p = this.player; if (!p || !p.alive || this.over) return;
    if (!this.started) { this.started = true; if (this.tut === 0) this.tut = 1; }
    const last = p.queue.length ? p.queue[p.queue.length - 1] : p.dir;
    if (d === last || d === OPP(last)) return;
    if (p.queue.length < 2) p.queue.push(d);
    this.started = true;
  }

  // ---------- simulation ----------
  update(dtReal) {
    const dt = Math.min(0.05, dtReal) * this.slow;
    this.fx.update(dtReal);
    if (this.endAt) {
      this.endAt -= dtReal;
      if (this.endAt <= 0 && !this._ended) { this._ended = true; this.onEnd(this.result); }
      if (this.slow < 1) this.slow = Math.min(1, this.slow + dtReal * 0.6);
    }
    this.time += dt;
    for (const u of this.units) u.squash = Math.max(0, u.squash - dtReal * 5);
    if (!this.demo && !this.over) {
      if (!this.started) return this.updateCam(dtReal);   // the round waits for the first swipe
      this.timeLeft -= dt;
    }
    for (const u of this.units) {
      if (!u.alive) {
        if (!u.player && u.respawnAt && this.time >= u.respawnAt && !this.over) { u.respawnAt = 0; this.spawn(u); }
        continue;
      }
      u.t += u.speed * dt;
      let guard = 0;
      while (u.t >= 1 && u.alive && guard++ < 3) { u.t -= 1; this.advance(u); }
    }
    // two heads on one tile
    const al = this.units.filter(u => u.alive);
    for (let i = 0; i < al.length; i++) for (let j = i + 1; j < al.length; j++) {
      const a = al[i], b = al[j];
      if (!a.alive || !b.alive || a.x !== b.x || a.y !== b.y) continue;
      const k = a.y * this.N + a.x, ia = this.own[k] === a.id, ib = this.own[k] === b.id;
      if (ia && !ib) this.kill(b, a, 'crash'); else if (ib && !ia) this.kill(a, b, 'crash');
      else { this.kill(a, b, 'crash'); this.kill(b, a, 'crash'); }
    }
    if (this.rand() < dt * 0.12) this.dropGem();
    if (!this.demo && !this.over) this.checkEnd();
    this.updateThreat();
    this.updateCam(dtReal);
    this._miniT -= dtReal;
    if (this._miniT <= 0) { this._miniT = 0.2; this.paintMini(); }
  }

  advance(u) {
    const N = this.N;
    if (u.player) {
      while (u.queue.length) {
        const d = u.queue.shift();
        if (d !== u.dir && d !== OPP(u.dir)) { u.dir = d; u.squash = 1; A.turn(); u.legs = (u.legs || 0) + 1; u.legAt = u.tr.length; break; }
      }
    } else this.think(u);
    const nx = u.x + DX[u.dir], ny = u.y + DY[u.dir];
    if (nx < 0 || ny < 0 || nx >= N || ny >= N || this.cells[ny * N + nx]) {
      return this.kill(u, null, this.cells[ny * N + nx] === 1 ? 'rock' : 'shore');
    }
    const fromOwn = this.own[u.y * N + u.x] === u.id;
    u.x = nx; u.y = ny;
    const i = ny * N + nx;
    if (this.trail[i] === u.id) return this.kill(u, u, 'self');
    if (this.trail[i]) {
      const v = this.units[this.trail[i] - 1];
      this.kill(v, u, 'cut');
    }
    if (this.own[i] === u.id) {
      if (u.tr.length) this.claim(u);
    } else {
      if (!u.tr.length) {
        u.exitX = u.x - DX[u.dir]; u.exitY = u.y - DY[u.dir];
        if (u.player && fromOwn) A.leave();
      }
      this.trail[i] = u.id; u.tr.push(i);
    }
  }

  claim(u) {
    const N = this.N, own = this.own, id = u.id;
    const before = this.counts[id];
    for (const i of u.tr) { if (this.trail[i] === id) this.trail[i] = 0; this.setOwner(i, id); }
    const trailCells = u.tr; u.tr = [];
    u.brain.plan = null; u.brain.mode = 'home';
    // everything the outside can reach without crossing our land stays as it is
    const seen = new Uint8Array(N * N), q = this._q;
    let h = 0, t = 0;
    for (let x = 0; x < N; x++) for (const y of [0, N - 1]) { const i = y * N + x; if (own[i] !== id && !seen[i]) { seen[i] = 1; q[t++] = i; } }
    for (let y = 0; y < N; y++) for (const x of [0, N - 1]) { const i = y * N + x; if (own[i] !== id && !seen[i]) { seen[i] = 1; q[t++] = i; } }
    while (h < t) {
      const i = q[h++], x = i % N, y = (i / N) | 0;
      if (x > 0) { const j = i - 1; if (!seen[j] && own[j] !== id) { seen[j] = 1; q[t++] = j; } }
      if (x < N - 1) { const j = i + 1; if (!seen[j] && own[j] !== id) { seen[j] = 1; q[t++] = j; } }
      if (y > 0) { const j = i - N; if (!seen[j] && own[j] !== id) { seen[j] = 1; q[t++] = j; } }
      if (y < N - 1) { const j = i + N; if (!seen[j] && own[j] !== id) { seen[j] = 1; q[t++] = j; } }
    }
    const fill = [];
    for (let i = 0; i < N * N; i++) if (!seen[i] && own[i] !== id && this.cells[i] === 0) fill.push(i);
    const victims = new Set();
    for (const i of fill) {
      if (own[i]) victims.add(own[i]);
      this.setOwner(i, id);
    }
    let gems = 0;
    for (const i of [...trailCells, ...fill]) if (this.gem[i]) { this.gem[i] = 0; gems++; }
    const gained = this.counts[id] - before;
    for (const v of victims) { const vu = this.units[v - 1]; if (vu.alive && this.counts[v] <= 0) this.kill(vu, u, 'swallowed'); }
    if (u.player) {
      this.claimedTotal += gained; this.gems += gems;
      const frac = gained / this.ground;
      A.claim(frac);
      if (gems) setTimeout(() => A.gem(), 160);
      this.haptic(frac > 0.03 ? 28 : 14);
      this.fx.shake(Math.min(9, 2 + frac * 220), 220);
      const cells = trailCells.concat(fill);
      const step = Math.max(1, Math.floor(cells.length / 26));
      for (let k = 0; k < cells.length; k += step) {
        const i = cells[k];
        this.fx.pop(i % N + 0.5, ((i / N) | 0) + 0.5 - LAND_H, k % 2 ? u.look.light : u.look.color, 1, 2.5);
      }
      this.fx.float(u.x + 0.5, u.y - 0.5, `+${(frac * 100).toFixed(1)}%`, '#FFF4DC', frac > 0.02);
      if (gems) this.fx.float(u.x + 0.5, u.y - 1.6, `+${gems * 5} coins`, '#9FF5FF');
      if (this.tut >= 0 && this.tut < 3) this.tut = 3;
    } else if (gems && !this.demo) { /* a rival took the gems: they are simply gone */ }
    this.peak = Math.max(this.peak, this.player ? this.pctOf(this.player.id) : 0);
  }
  setOwner(i, id) {
    const o = this.own[i];
    if (o === id) return;
    if (o) this.counts[o]--;
    this.own[i] = id; this.counts[id]++;
  }

  kill(v, by, why) {
    if (!v.alive) return;
    v.alive = false; v.deaths++;
    const N = this.N;
    const [cx, cy] = this.headPos(v);
    for (const i of v.tr) if (this.trail[i] === v.id) this.trail[i] = 0;
    v.tr = [];
    for (let i = 0; i < N * N; i++) if (this.own[i] === v.id) { this.own[i] = 0; }
    this.counts[v.id] = 0;
    if (!this.demo) {
      this.fx.pop(cx, cy, v.look.color, 18, 6); this.fx.pop(cx, cy, v.look.light, 8, 4);
      this.fx.ring(cx, cy, v.look.light, 4);
    }
    if (by && by.player && by !== v) {
      this.kos++; by.kos++;
      A.cut(); this.haptic([18, 30, 18]);
      this.fx.shake(8, 260);
      this.fx.float(cx, cy - 0.8, `KO ${v.name}`, '#FFD36B', true);
    } else if (!v.player && !this.demo) {
      const near = this.player && Math.abs(this.player.x - v.x) + Math.abs(this.player.y - v.y) < 14;
      if (near) A.cut();
    }
    if (v.player) {
      this.over = true;
      A.death(); this.haptic([40, 40, 80]);
      this.fx.shake(14, 420); this.fx.flash('#FF5A4A', 260);
      this.slow = 0.2;
      this.finish(false, why, by);
    } else {
      v.respawnAt = this.time + 2.2 + this.rand() * 2.2;
    }
  }

  // ---------- rival brains ----------
  lethal(u, x, y) {
    const N = this.N;
    if (x < 0 || y < 0 || x >= N || y >= N) return true;
    const i = y * N + x;
    return this.cells[i] !== 0 || this.trail[i] === u.id;
  }
  /** Breadth-first search from the head. goal(i) says which tiles count. */
  bfs(u, goal, limit = 4096) {
    const N = this.N, D = this._bfsD, F = this._bfsF, q = this._q;
    D.fill(-1);
    const s = u.y * N + u.x; D[s] = 0;
    let h = 0, t = 0;
    for (let d = 0; d < 4; d++) {
      if (d === OPP(u.dir)) continue;
      const x = u.x + DX[d], y = u.y + DY[d];
      if (this.lethal(u, x, y)) continue;
      const i = y * N + x; if (D[i] >= 0) continue;
      D[i] = 1; F[i] = d; q[t++] = i;
    }
    while (h < t && h < limit) {
      const i = q[h++];
      if (goal(i)) return { dist: D[i], dir: F[i], at: i };
      const x = i % N, y = (i / N) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d], ny = y + DY[d];
        if (this.lethal(u, nx, ny)) continue;
        const j = ny * N + nx; if (D[j] >= 0) continue;
        D[j] = D[i] + 1; F[j] = F[i]; q[t++] = j;
      }
    }
    return null;
  }
  threatTo(u) {
    let best = 99;
    if (!u.tr.length) return best;
    const N = this.N;
    for (const o of this.units) {
      if (!o.alive || o.id === u.id) continue;
      for (let k = 0; k < u.tr.length; k += 2) {
        const i = u.tr[k];
        const d = Math.abs(o.x - i % N) + Math.abs(o.y - ((i / N) | 0));
        if (d < best) best = d;
      }
      best = Math.min(best, Math.abs(o.x - u.x) + Math.abs(o.y - u.y));
    }
    return best;
  }
  safeDirs(u) {
    const out = [];
    for (let d = 0; d < 4; d++) {
      if (d === OPP(u.dir)) continue;
      if (!this.lethal(u, u.x + DX[d], u.y + DY[d])) out.push(d);
    }
    return out;
  }
  think(u) {
    const N = this.N, b = u.brain, r = this.rand;
    let safe = this.safeDirs(u);
    if (!safe.length) return;
    // the gentlest rivals (first islands) step around other trails instead of cutting them
    if (u.ai < 0.1) {
      const polite = safe.filter(d => { const t = this.trail[(u.y + DY[d]) * N + u.x + DX[d]]; return !t || t === u.id; });
      if (polite.length) safe = polite;
    }
    const home = this.own[u.y * N + u.x] === u.id;
    const go = d => { if (safe.includes(d)) { if (d !== u.dir) u.squash = 1; u.dir = d; return true; } return false; };
    if (home && !u.tr.length) {
      b.mode = 'home';
      // hunt: a rival's trail within reach is worth more than a new loop
      if (u.ai > 0.12) {
        const reach = Math.round(2 + u.ai * 8);
        const tgt = this.nearestTrail(u, reach);
        if (tgt) { b.mode = 'hunt'; b.huntUntil = this.time + 2.5; }
      }
      if (b.mode === 'home') {
        if (!b.plan || b.idle++ > 14) {
          const d0 = safe[Math.floor(r() * safe.length)];
          const turnR = r() < 0.5;
          const g = 3 + u.ai * 7;
          b.plan = { d0, d1: (d0 + (turnR ? 1 : 3)) & 3, n0: 2 + Math.floor(r() * g), n1: 2 + Math.floor(r() * (g + 2)) };
          b.idle = 0; b.step = 0;
        }
        if (!go(b.plan.d0)) { b.plan = null; go(safe[Math.floor(r() * safe.length)]); }
        return;
      }
    }
    if (b.mode === 'hunt') {
      const tgt = this.time < b.huntUntil && this.nearestTrail(u, 12);
      if (tgt && this.threatTo(u) > 3) {
        const path = this.bfs(u, i => i === tgt, 900);
        if (path && go(path.dir)) return;
      }
      b.mode = 'return';
    }
    // outside: keep the loop small enough to get home before anyone arrives
    if (b.mode === 'home') { b.mode = 'out'; b.step = 0; }
    b.step++;
    const ret = this.bfs(u, i => this.own[i] === u.id);
    if (!ret) { go(safe[Math.floor(r() * safe.length)]); return; }
    const threat = this.threatTo(u);
    const careful = r() < 0.45 + u.ai * 0.55;
    const maxLen = 8 + u.ai * 26;
    if (b.mode === 'return' || u.tr.length > maxLen || (careful && threat <= ret.dist + 2)) {
      b.mode = 'return'; go(ret.dir); return;
    }
    const p = b.plan || { d0: u.dir, d1: (u.dir + 1) & 3, n0: 3, n1: 3 };
    let want;
    if (b.step <= p.n0) want = p.d0;
    else if (b.step <= p.n0 + p.n1) want = p.d1;
    else { b.mode = 'return'; want = ret.dir; }
    if (!go(want)) go(ret.dir) || go(safe[0]);
  }
  nearestTrail(u, reach) {
    const N = this.N; let best = null, bd = reach + 1;
    for (const o of this.units) {
      if (!o.alive || o.id === u.id || !o.tr.length) continue;
      for (let k = 0; k < o.tr.length; k++) {
        const i = o.tr[k], d = Math.abs(u.x - i % N) + Math.abs(u.y - ((i / N) | 0));
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best;
  }

  updateThreat() {
    const p = this.player;
    if (!p || !p.alive) { this.threat = 0; return; }
    const d = this.threatTo(p);
    this.threat = p.tr.length && d <= 4 ? 1 - d / 5 : 0;
    if (this.threat > 0 && !this._warned) { this._warned = true; A.warn(); this.haptic(10); }
    if (this.threat === 0) this._warned = false;
  }

  // ---------- ending ----------
  board() {
    return this.units.map(u => ({ id: u.id, name: u.name, color: u.look.color, pct: this.pctOf(u.id), alive: u.alive, player: u.player }))
      .sort((a, b) => b.pct - a.pct);
  }
  checkEnd() {
    const g = this.def.goal, p = this.player, pct = this.pctOf(p.id);
    this.peak = Math.max(this.peak, pct);
    if (g.type === 'claim' && pct >= g.pct) return this.finish(true, 'goal');
    if (g.type === 'ko' && this.kos >= g.n) return this.finish(true, 'goal');
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      if (g.type === 'top') return this.finish(this.board()[0].id === p.id, 'time');
      if (g.type === 'score') return this.finish(true, 'time');
      return this.finish(false, 'time');
    }
  }
  finish(won, why, by) {
    if (this.result) return;
    this.over = true;
    const p = this.player, g = this.def.goal, board = this.board();
    const pct = this.pctOf(p.id);
    const rank = board.findIndex(b => b.id === p.id) + 1;
    let stars = 0;
    if (won) {
      if (g.type === 'top') {
        const second = board.find(b => b.id !== p.id);
        const lead = pct - (second ? second.pct : 0);
        stars = lead >= 8 ? 3 : lead >= 3 ? 2 : 1;
      } else {
        const left = this.timeLeft / this.def.time;
        stars = left >= 0.45 ? 3 : left >= 0.2 ? 2 : 1;
      }
    }
    this.result = { won, why, by: by && by !== p ? by.name : null, pct, peak: Math.max(this.peak, pct),
      kos: this.kos, gems: this.gems, cells: this.claimedTotal, secs: this.time, stars, rank, of: board.length };
    if (won) {
      A.win(); this.haptic([20, 40, 20, 40, 60]);
      for (let k = 0; k < 4; k++) this.fx.ring(p.x + 0.5, p.y + 0.5, p.look.light, 3 + k * 2);
      this.fx.pop(p.x + 0.5, p.y + 0.5, p.look.light, 26, 7);
    } else if (why === 'time') A.lose();
    this.endAt = won ? 1.1 : 1.0;
  }

  // ---------- camera ----------
  /** Where the block is drawn: it slides into the tile it already occupies. */
  headPos(u) {
    const k = 1 - Math.min(1, u.t);
    return [u.x + 0.5 - DX[u.dir] * k, u.y + 0.5 - DY[u.dir] * k];
  }
  updateCam(dt) {
    const c = this.cam;
    if (this.demo) { c.x = this.N / 2; c.y = this.N / 2 + 0.6; return; }
    const p = this.player, [hx, hy] = this.headPos(p);
    const k = 1 - Math.exp(-dt * 7);
    const tx = hx + (p.alive ? DX[p.dir] * 1.6 : 0), ty = hy + (p.alive ? DY[p.dir] * 1.6 : 0);
    if (!this._camInit) { c.x = tx; c.y = ty; this._camInit = true; }
    c.x += (tx - c.x) * k; c.y += (ty - c.y) * k;
    const want = 17 + Math.min(7, p.tr.length * 0.16);
    c.view += (want - c.view) * (1 - Math.exp(-dt * 2));
  }

  paintMini() {
    const N = this.N, c = this.miniCv.getContext('2d'), img = c.createImageData(N, N), d = img.data;
    const cols = this.units.map(u => hexRgb(u.look.color));
    for (let i = 0; i < N * N; i++) {
      let r = 0, g = 0, b = 0, a = 0;
      if (this.cells[i] === 0) { r = 241; g = 228; b = 200; a = 255; }
      else if (this.cells[i] === 1) { r = 96; g = 102; b = 120; a = 255; }
      const o = this.own[i] || this.trail[i];
      if (o) { [r, g, b] = cols[o - 1]; a = this.trail[i] && !this.own[i] ? 150 : 255; }
      d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = a;
    }
    c.putImageData(img, 0, 0);
  }

  // ---------- drawing ----------
  ensureTex(cell, dpr) {
    const px = Math.max(8, Math.round(cell * 2 * dpr));
    if (px === this._texPx) return;
    this._texPx = px; this._tex = {};
    const mk = (key, kind, base, light, dark) => { this._tex[key] = { cv: texTile(kind, base, light, dark, px), pat: null }; };
    for (const u of this.units) mk(u.id, u.look.tex, u.look.color, u.look.light, u.look.dark);
    // sand and sea
    const s = document.createElement('canvas'); s.width = s.height = px;
    const c = s.getContext('2d'), t = px / 2;
    c.fillStyle = '#F1E4C8'; c.fillRect(0, 0, px, px);
    c.fillStyle = '#EADAB9'; c.fillRect(0, 0, t, t); c.fillRect(t, t, t, t);
    c.fillStyle = 'rgba(190,160,110,.25)';
    for (const [x, y] of [[0.3, 0.7], [1.6, 0.4], [1.2, 1.5], [0.6, 1.2], [1.8, 1.8]]) { c.beginPath(); c.arc(x * t, y * t, t * 0.045, 0, 7); c.fill(); }
    this._tex.sand = { cv: s, pat: null };
    const w = document.createElement('canvas'); w.width = w.height = px * 2;
    const g = w.getContext('2d'), T = px;
    g.fillStyle = '#1F5C7A'; g.fillRect(0, 0, T * 2, T * 2);
    g.strokeStyle = 'rgba(150,220,235,.22)'; g.lineWidth = T * 0.05; g.lineCap = 'round';
    for (const [x, y] of [[0.3, 0.4], [1.2, 1.1], [0.7, 1.6], [1.6, 0.3]]) {
      g.beginPath(); g.arc(x * T, y * T, T * 0.22, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      g.beginPath(); g.arc(x * T + T * 0.36, y * T, T * 0.22, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    }
    this._tex.sea = { cv: w, pat: null, span: 4 };
  }
  pat(c, key) {
    const t = this._tex[key];
    if (!t.pat) {
      t.pat = c.createPattern(t.cv, 'repeat');
      const span = t.span || 2;
      try { t.pat.setTransform(new DOMMatrix().scale(span / t.cv.width)); } catch (e) {}
    }
    return t.pat;
  }

  draw(c, W, H, dpr) {
    const N = this.N, cam = this.cam;
    const view = this.demo ? N + 2 : cam.view;
    const cell = this.demo ? Math.min(W / (N + 1), H / (N + 3)) : W / view;
    this.cell = cell;
    this.ensureTex(cell, dpr);
    const [ox, oy] = this.fx.offset();
    const tx = W / 2 - cam.x * cell + ox, ty = H / 2 - cam.y * cell + oy;
    this._tx = tx; this._ty = ty;
    c.save();
    c.translate(tx, ty); c.scale(cell, cell);
    // visible window in tiles
    const x0 = Math.max(0, Math.floor(-tx / cell) - 1), x1 = Math.min(N - 1, Math.ceil((W - tx) / cell) + 1);
    const y0 = Math.max(0, Math.floor(-ty / cell) - 1), y1 = Math.min(N - 1, Math.ceil((H - ty) / cell) + 2);
    // sea everywhere
    c.fillStyle = this.pat(c, 'sea');
    c.fillRect(-tx / cell - 1, -ty / cell - 1, W / cell + 2, H / cell + 2);
    const cells = this.cells, own = this.own;
    const sand = new Path2D(), cliff = new Path2D(), foam = new Path2D();
    const tops = {}, sides = {}, lips = {};
    const rockTop = new Path2D(), rockSide = new Path2D(), rockLip = new Path2D();
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * N + x, k = cells[i];
      if (k === 2) continue;
      const below = y + 1 < N ? cells[i + N] : 2;
      sand.rect(x - 0.02, y - 0.02, 1.04, 1.04);
      if (below === 2) { cliff.rect(x - 0.02, y + 1, 1.04, 0.55); foam.rect(x - 0.02, y + 1.5, 1.04, 0.12); }
      if (k === 1) {
        rockTop.rect(x - 0.02, y - ROCK_H - 0.02, 1.04, 1.04);
        if (below !== 1) rockSide.rect(x - 0.02, y + 1 - ROCK_H, 1.04, ROCK_H);
        if (y === 0 || cells[i - N] !== 1) rockLip.rect(x, y - ROCK_H, 1, 0.1);
        continue;
      }
      const o = own[i];
      if (o) {
        (tops[o] || (tops[o] = new Path2D())).rect(x - 0.02, y - LAND_H - 0.02, 1.04, 1.04);
        const bo = y + 1 < N ? own[i + N] : 0;
        if (!bo || below !== 0) (sides[o] || (sides[o] = new Path2D())).rect(x - 0.02, y + 1 - LAND_H, 1.04, LAND_H + (below === 2 ? 0.02 : 0));
        if (y === 0 || own[i - N] !== o) (lips[o] || (lips[o] = new Path2D())).rect(x, y - LAND_H, 1, 0.08);
      }
    }
    c.fillStyle = '#B89566'; c.fill(cliff);
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(foam);
    c.fillStyle = this.pat(c, 'sand'); c.fill(sand);
    // gems lie on the sand
    const tm = this.time;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!this.gem[y * N + x]) continue;
      const b = Math.sin(tm * 3 + x * 1.7 + y) * 0.08;
      c.fillStyle = 'rgba(80,60,30,.18)'; c.beginPath(); c.ellipse(x + 0.5, y + 0.72, 0.22, 0.09, 0, 0, 7); c.fill();
      c.save(); c.translate(x + 0.5, y + 0.38 + b);
      c.fillStyle = '#5FE0F0'; c.beginPath(); c.moveTo(0, -0.26); c.lineTo(0.2, 0); c.lineTo(0, 0.26); c.lineTo(-0.2, 0); c.closePath(); c.fill();
      c.fillStyle = '#C8FAFF'; c.beginPath(); c.moveTo(0, -0.26); c.lineTo(0.2, 0); c.lineTo(0, 0); c.closePath(); c.fill();
      c.restore();
    }
    // land, lowest layer first
    for (const u of this.units) {
      const id = u.id; if (!tops[id]) continue;
      c.fillStyle = u.look.dark; c.fill(sides[id]);
      c.fillStyle = this.pat(c, id); c.fill(tops[id]);
      c.fillStyle = u.look.light; c.globalAlpha = 0.55; c.fill(lips[id]); c.globalAlpha = 1;
    }
    c.fillStyle = '#4A5063'; c.fill(rockSide);
    c.fillStyle = '#727A90'; c.fill(rockTop);
    c.fillStyle = '#9AA2B8'; c.fill(rockLip);
    // tutorial: the loop to draw, as a ghost
    if (this.tut >= 0 && this.tut < 3 && this.player && this.player.alive) this.drawGhost(c);
    // trails
    for (const u of this.units) if (u.alive && u.tr.length) this.drawTrail(c, u);
    // blocks, back to front
    const order = this.units.filter(u => u.alive).sort((a, b) => this.headPos(a)[1] - this.headPos(b)[1]);
    for (const u of order) this.drawBlock(c, u);
    this.fx.drawWorld(c);
    c.restore();
    // screen pass
    const toS = (x, y) => [tx + x * cell, ty + y * cell];
    if (!this.demo) {
      c.font = `800 11px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'bottom';
      for (const u of order) {
        if (u.player) continue;
        const [hx, hy] = this.headPos(u), [sx, sy] = toS(hx, hy - 1.05);
        if (sx < -40 || sx > W + 40 || sy < -20 || sy > H + 20) continue;
        c.lineWidth = 3; c.strokeStyle = 'rgba(16,22,38,.45)'; c.strokeText(u.name, sx, sy);
        c.fillStyle = '#fff'; c.fillText(u.name, sx, sy);
      }
      if (this.player.alive) {
        const [hx, hy] = this.headPos(this.player), [sx, sy] = toS(hx, hy - 1.15);
        const bob = Math.sin(tm * 6) * 2;
        c.fillStyle = '#fff';
        c.beginPath(); c.moveTo(sx - 6, sy - 7 + bob); c.lineTo(sx + 6, sy - 7 + bob); c.lineTo(sx, sy + bob); c.closePath(); c.fill();
      }
      if (this.threat > 0) {
        const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
        g.addColorStop(0, 'rgba(255,60,60,0)'); g.addColorStop(1, `rgba(255,60,60,${0.32 * this.threat * (0.7 + 0.3 * Math.sin(tm * 14))})`);
        c.fillStyle = g; c.fillRect(0, 0, W, H);
      }
      if (this.tut >= 0 && this.tut < 3 && this.player.alive) this.drawHand(c, W, H);
    }
    this.fx.drawScreen(c, toS, W, H);
  }

  drawTrail(c, u) {
    const N = this.N, L = u.look;
    const [hx, hy] = this.headPos(u);
    c.beginPath();
    c.moveTo(u.exitX + 0.5, u.exitY + 0.5 - 0.12);
    const last = u.tr.length - 1;
    for (let k = 0; k < last; k++) { const i = u.tr[k]; c.lineTo(i % N + 0.5, ((i / N) | 0) + 0.5 - 0.12); }
    c.lineTo(hx, hy - 0.12);
    c.lineJoin = 'round'; c.lineCap = 'round';
    const style = L.trail || 'solid';
    const danger = u.player && this.threat > 0 ? 0.5 + 0.5 * Math.sin(this.time * 16) : 0;
    c.strokeStyle = 'rgba(40,30,20,.22)'; c.lineWidth = 0.62; c.save(); c.translate(0, 0.14); c.stroke(); c.restore();
    if (style === 'beads') {
      c.strokeStyle = L.dark; c.lineWidth = 0.22; c.stroke();
      c.setLineDash([0.001, 0.5]); c.strokeStyle = L.light; c.lineWidth = 0.5; c.lineDashOffset = -this.time * 1.2; c.stroke();
    } else if (style === 'dash') {
      c.strokeStyle = L.color; c.lineWidth = 0.5; c.stroke();
      c.setLineDash([0.45, 0.35]); c.lineDashOffset = -this.time * 1.5; c.strokeStyle = L.light; c.lineWidth = 0.28; c.stroke();
    } else if (style === 'double') {
      c.strokeStyle = L.light; c.lineWidth = 0.56; c.stroke();
      c.strokeStyle = L.dark; c.lineWidth = 0.18; c.stroke();
    } else if (style === 'zig') {
      c.strokeStyle = L.color; c.lineWidth = 0.52; c.stroke();
      c.setLineDash([0.2, 0.2]); c.lineDashOffset = -this.time * 2; c.strokeStyle = L.light; c.lineWidth = 0.52; c.stroke();
    } else {
      c.strokeStyle = L.light; c.lineWidth = 0.5; c.stroke();
      c.strokeStyle = L.color; c.lineWidth = 0.3; c.stroke();
    }
    c.setLineDash([]);
    if (L.rainbow) {
      c.globalAlpha = 0.6; c.strokeStyle = `hsl(${(this.time * 120) % 360},90%,65%)`; c.lineWidth = 0.18; c.stroke(); c.globalAlpha = 1;
    }
    if (danger) { c.globalAlpha = danger * 0.8; c.strokeStyle = '#FF4040'; c.lineWidth = 0.6; c.stroke(); c.globalAlpha = 1; }
  }

  drawBlock(c, u) {
    const [hx, hy] = this.headPos(u), L = u.look;
    const age = this.time - u.born, pop = Math.min(1, age * 4);
    const sq = u.squash, sx = (1 + sq * 0.14) * pop, sy = (1 - sq * 0.1) * pop;
    const s = 0.86, hb = 0.42;
    c.save(); c.translate(hx, hy);
    c.fillStyle = 'rgba(40,30,20,.25)'; c.beginPath(); c.ellipse(0, 0.32, 0.5 * sx, 0.2, 0, 0, 7); c.fill();
    c.scale(sx, sy);
    rrect(c, -s / 2, -s / 2 - hb + 0.12, s, s + hb - 0.12, 0.2); c.fillStyle = L.dark; c.fill();
    rrect(c, -s / 2, -s / 2 - hb, s, s, 0.2);
    if (L.rainbow) {
      const g = c.createLinearGradient(-s / 2, 0, s / 2, 0);
      const h0 = (this.time * 80) % 360;
      g.addColorStop(0, `hsl(${h0},85%,62%)`); g.addColorStop(1, `hsl(${(h0 + 90) % 360},85%,62%)`);
      c.fillStyle = g;
    } else c.fillStyle = L.color;
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)'; rrect(c, -s / 2 + 0.08, -s / 2 - hb + 0.06, s - 0.16, 0.14, 0.07); c.fill();
    if (u.player) { c.strokeStyle = '#fff'; c.lineWidth = 0.07; rrect(c, -s / 2, -s / 2 - hb, s, s, 0.2); c.stroke(); }
    // eyes look where it is going
    const ex = DX[u.dir] * 0.12, ey = DY[u.dir] * 0.1 - hb;
    for (const side of [-1, 1]) {
      const px = side * 0.17 + ex, py = -0.04 + ey;
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(px, py, 0.12, 0.14, 0, 0, 7); c.fill();
      c.fillStyle = '#18202E'; c.beginPath(); c.arc(px + DX[u.dir] * 0.045, py + DY[u.dir] * 0.05, 0.065, 0, 7); c.fill();
    }
    c.restore();
  }

  drawGhost(c) {
    const [x, y] = this.ghost, t = this.time;
    // the loop to draw: out of the home patch upwards, across, and back in
    const pts = [[x + 0.5, y - 2.5], [x + 0.5, y - 7.5], [x + 6.5, y - 7.5], [x + 6.5, y + 0.5], [x + 2.5, y + 0.5]];
    c.save();
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x + 0.5, y - 7.5, 6, 8);
    c.setLineDash([0.35, 0.3]); c.lineDashOffset = -t * 1.4;
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 0.16; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) c.lineTo(q[0], q[1]); c.stroke();
    c.restore();
  }
  /** Which swipe the tutorial wants next, or -1 while the player is on course. */
  tutWant() {
    const p = this.player;
    if (!this.started) return 0;
    const since = p.tr.length - (p.legAt || 0);
    if (p.dir === 0 && p.tr.length >= 5) return 1;
    if (p.dir === 1 && since >= 6) return 2;
    if (p.dir === 3) return 0;
    return -1;
  }
  drawHand(c, W, H) {
    const want = this.tutWant();
    if (want < 0) return;
    const t = (this.time * 0.9) % 1.6;
    const k = Math.min(1, t / 0.9), e = 1 - Math.pow(1 - k, 3);
    const bx = W / 2 - DX[want] * 45, by = H * 0.74 - DY[want] * 40;
    const x = bx + DX[want] * e * 90, y = by + DY[want] * e * 80;
    c.save();
    c.globalAlpha = t < 1.2 ? 1 : (1.6 - t) / 0.4;
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(bx, by); c.lineTo(x, y); c.stroke();
    c.translate(x, y); c.fillStyle = '#fff'; c.strokeStyle = '#1A2236'; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-6, 26); c.lineTo(-6, 4); c.quadraticCurveTo(-6, -2, 0, -2); c.quadraticCurveTo(6, -2, 6, 4);
    c.lineTo(6, 10); c.lineTo(17, 12); c.quadraticCurveTo(22, 14, 21, 20); c.lineTo(18, 34); c.lineTo(-2, 34); c.lineTo(-12, 22);
    c.quadraticCurveTo(-12, 17, -6, 19); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
}

function rrect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
