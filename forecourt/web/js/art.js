/* Drawing the cars.

   Every car in the game is drawn here from its segment, colour, condition and
   equipment; nothing ships as an image. The style is flat and modern on
   purpose — a clear silhouette, big wheels, glass you can read — because a car
   on a phone is sixty pixels wide and detail below that size is noise.

   Each segment is a hand-drawn side profile: the top of the car as a run of
   points from the front bumper to the back, in a 100 x 40 box with the road
   at y = 40. The line is smoothed through those points, the sill runs along
   the bottom with an arch cut round each wheel, and the glass is a set of
   panes laid inside the cabin. A hatchback, a saloon, an estate and a van are
   different drawings, not one drawing at four heights.
   ========================================================================= */

const GROUND = 40;

/**
 * top    the outline over the car, front bumper to back
 * sill   where the body stops above the road
 * r      wheel radius, and fa / ra the axle positions
 * glass  windscreen base, windscreen top, rear top, rear base, and the beltline
 * pillars x positions where a pillar divides the glass
 * head / tail  where the lamps sit: x, y, width, height
 */
const SEG = {
  city: {
    top: [[5, 33], [4.2, 27], [7.5, 24.4], [27, 22.2], [39, 10.6], [76, 10.4], [87, 13.6], [92.5, 21], [93.5, 33]],
    sill: 33, r: 8.3, fa: 21.5, ra: 77.5,
    glass: { ws: [29.5, 21.2], wt: [40.4, 12.2], rt: [75.4, 12.0], rb: [86.4, 20.4] },
    pillars: [58], head: [5.4, 24.6, 8, 3.2], tail: [88.6, 18.4, 4.2, 4.6]
  },
  family: {
    top: [[3, 33], [2.2, 27.4], [6.2, 24.6], [32, 21.8], [45, 11.6], [76, 11.8], [89.5, 16.4], [96, 22.2], [97, 33]],
    sill: 33, r: 8.5, fa: 20.5, ra: 80,
    glass: { ws: [34.4, 20.9], wt: [46.2, 13.2], rt: [75.4, 13.4], rb: [88.4, 20.4] },
    pillars: [61.5], head: [3.4, 24.8, 9, 3.2], tail: [91.6, 19.2, 4.6, 4.4]
  },
  estate: {
    top: [[2.5, 33], [1.8, 27.4], [5.8, 24.6], [32, 21.8], [44.5, 12.2], [88, 12.4], [96.4, 15], [97.6, 22.2], [98, 33]],
    sill: 33, r: 8.4, fa: 20, ra: 80.5,
    glass: { ws: [34.2, 20.9], wt: [45.8, 13.8], rt: [87.4, 14.0], rb: [94.6, 20.6] },
    pillars: [60, 79], head: [3, 24.8, 9, 3.2], tail: [93.4, 16.6, 4.2, 5.4]
  },
  exec: {
    top: [[1.5, 33], [0.8, 27.6], [5, 24.8], [36, 22.2], [48.5, 12.8], [70, 12.9], [82.5, 20.4], [95, 20.8], [98.4, 24], [98.5, 33]],
    sill: 33, r: 8.6, fa: 20, ra: 80.5,
    glass: { ws: [38.4, 21.4], wt: [49.4, 14.3], rt: [69.4, 14.4], rb: [80.4, 21.0] },
    pillars: [60.5], head: [2, 25, 10, 3.0], tail: [92, 20.6, 6.2, 3.4]
  },
  suv: {
    top: [[2.5, 30.5], [1.8, 24.6], [5.2, 20.4], [32, 18.4], [42.5, 7.6], [86, 7.9], [94.8, 11.2], [96.6, 19.6], [97, 30.5]],
    sill: 30.5, r: 9.4, fa: 21, ra: 79.5,
    glass: { ws: [34.6, 17.6], wt: [43.6, 9.4], rt: [85.4, 9.6], rb: [93.2, 17.2] },
    pillars: [59, 77], head: [3.2, 20.8, 9.5, 3.6], tail: [92.8, 12.6, 3.8, 6.2]
  },
  sports: {
    top: [[1.5, 33], [0.8, 29.4], [4.2, 27.4], [39, 23.8], [52, 16.0], [67.5, 16.4], [86, 21.2], [95.6, 22.6], [98.4, 25], [98.5, 33]],
    sill: 33, r: 8.6, fa: 19.5, ra: 80,
    glass: { ws: [42, 23.0], wt: [53, 17.4], rt: [67, 17.7], rb: [82, 22.2] },
    pillars: [], head: [2, 27.2, 11, 2.6], tail: [91.6, 22.4, 6.4, 2.8]
  },
  van: {
    top: [[2, 31.5], [1.4, 25.4], [4.6, 21.2], [19, 18.6], [29, 5.4], [96.6, 5.2], [98.4, 7.6], [98.6, 31.5]],
    sill: 31.5, r: 8.6, fa: 18, ra: 82,
    glass: { ws: [20.6, 18.0], wt: [29.6, 7.2], rt: [43, 7.2], rb: [43, 18.0] },
    pillars: [], head: [2.6, 21.6, 7.5, 3.6], tail: [95.6, 9, 2.8, 8.4],
    panel: true
  },
  ev: {
    top: [[2.5, 33], [1.8, 27.2], [6, 24.6], [31, 22.0], [44, 11.0], [74, 11.4], [91.5, 17.6], [96.8, 22], [97.4, 33]],
    sill: 33, r: 8.5, fa: 20, ra: 80.5,
    glass: { ws: [33.4, 21.0], wt: [45.2, 12.6], rt: [73.2, 13.0], rb: [89.6, 20.0] },
    pillars: [60.5], head: [3, 24.6, 10, 2.4], tail: [89.6, 19.4, 7, 2.6],
    smooth: true
  }
};

/* ------------------------------------------------------------ colour work */

const hex = h => {
  const n = parseInt(String(h || '#B9BEC6').replace('#', ''), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
};
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const lighten = (c, t) => mix(c, [255, 255, 255], t);
const darken = (c, t) => mix(c, [14, 15, 20], t);
const luma = c => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;

/* ----------------------------------------------------------- the outline */

/** A smooth line through points: each corner rounded at its midpoints. */
function smoothThrough(c, pts) {
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], [nx, ny] = pts[i + 1];
    c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  const last = pts[pts.length - 1];
  c.lineTo(last[0], last[1]);
}

function bodyPath(c, s) {
  const t = s.top;
  c.beginPath();
  c.moveTo(t[0][0], t[0][1]);
  smoothThrough(c, t);
  // along the bottom, back to front, cutting an arch round each wheel
  const ar = s.r + 1.4;
  c.lineTo(s.ra + ar, s.sill);
  c.arc(s.ra, s.sill + 0.4, ar, 0, Math.PI, true);
  c.lineTo(s.fa + ar, s.sill);
  c.arc(s.fa, s.sill + 0.4, ar, 0, Math.PI, true);
  c.lineTo(t[0][0], t[0][1]);
  c.closePath();
}

function glassPath(c, g) {
  c.beginPath();
  c.moveTo(g.ws[0], g.ws[1]);
  c.quadraticCurveTo(g.ws[0] + (g.wt[0] - g.ws[0]) * 0.55, g.wt[1] + (g.ws[1] - g.wt[1]) * 0.18, g.wt[0], g.wt[1]);
  c.lineTo(g.rt[0], g.rt[1]);
  c.quadraticCurveTo(g.rt[0] + (g.rb[0] - g.rt[0]) * 0.45, g.rt[1] + (g.rb[1] - g.rt[1]) * 0.2, g.rb[0], g.rb[1]);
  c.closePath();
}

/* -------------------------------------------------------------- the wheel */

function wheel(c, cx, cy, r, { alloys = true, kerbed = false, flat = false } = {}) {
  c.save();
  c.translate(cx, cy);
  if (flat) c.scale(1, 0.92);
  // tyre
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2);
  c.fillStyle = '#1E2026'; c.fill();
  c.beginPath(); c.arc(0, 0, r * 0.93, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = r * 0.06; c.stroke();
  // rim
  const rim = r * (alloys ? 0.64 : 0.56);
  const g = c.createLinearGradient(-rim, -rim, rim, rim);
  if (kerbed) { g.addColorStop(0, '#A39B90'); g.addColorStop(1, '#6E675F'); }
  else if (alloys) { g.addColorStop(0, '#F4F5F7'); g.addColorStop(0.55, '#C3C7CE'); g.addColorStop(1, '#8D929A'); }
  else { g.addColorStop(0, '#5A5E66'); g.addColorStop(1, '#3A3D44'); }
  c.beginPath(); c.arc(0, 0, rim, 0, Math.PI * 2); c.fillStyle = g; c.fill();
  if (alloys) {
    c.fillStyle = 'rgba(30,32,38,.55)';
    for (let i = 0; i < 5; i++) {
      c.save(); c.rotate(i * Math.PI * 2 / 5 + 0.3);
      c.beginPath();
      c.moveTo(-rim * 0.16, -rim * 0.3); c.lineTo(-rim * 0.24, -rim * 0.9);
      c.lineTo(rim * 0.24, -rim * 0.9); c.lineTo(rim * 0.16, -rim * 0.3);
      c.closePath(); c.fill();
      c.restore();
    }
  } else {
    // a plain steel wheel with a trim ring
    c.beginPath(); c.arc(0, 0, rim * 0.78, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = rim * 0.1; c.stroke();
  }
  c.beginPath(); c.arc(0, 0, rim * 0.24, 0, Math.PI * 2); c.fillStyle = '#6A6F78'; c.fill();
  if (kerbed) {
    c.beginPath(); c.arc(0, 0, rim * 0.95, 0.3, 1.9);
    c.strokeStyle = '#D8CFC2'; c.lineWidth = rim * 0.12; c.stroke();
  }
  c.restore();
}

/* =========================================================================
   The car
   ========================================================================= */

export function drawCar(c, car, box, faults = [], opts = {}) {
  const s = SEG[car.model.seg] || SEG.family;
  const xs = s.top.map(p => p[0]), ys = s.top.map(p => p[1]);
  const minX = Math.min(...xs) - 2, maxX = Math.max(...xs) + 2;
  const minY = Math.min(...ys) - 1.5, maxY = GROUND + 2.5;
  const scale = Math.min(box.w / (maxX - minX), box.h / (maxY - minY));
  const ox = box.x + (box.w - (maxX - minX) * scale) / 2 - minX * scale;
  const oy = box.y + (box.h - (maxY - minY) * scale) / 2 - minY * scale;

  c.save();
  c.translate(ox, oy);
  c.scale(scale, scale);
  c.lineJoin = 'round'; c.lineCap = 'round';

  const base = hex(car.colour && car.colour.hex);
  const bright = luma(base);
  const has = id => (car.kit || []).includes(id);
  const bad = id => faults.includes(id);

  /* ---------------------------------------------------------- shadow */
  const cx = (s.fa + s.ra) / 2;
  const sh = c.createRadialGradient(cx, GROUND, 2, cx, GROUND, 52);
  sh.addColorStop(0, 'rgba(20,18,14,.30)'); sh.addColorStop(1, 'rgba(20,18,14,0)');
  c.fillStyle = sh;
  c.beginPath(); c.ellipse(cx, GROUND + 0.4, 50, 2.6, 0, 0, Math.PI * 2); c.fill();

  /* ------------------------------------------------------------ body */
  bodyPath(c, s);
  const top = Math.min(...ys);
  const bg = c.createLinearGradient(0, top, 0, s.sill + 1);
  bg.addColorStop(0, rgb(lighten(base, 0.22)));
  bg.addColorStop(0.45, rgb(base));
  bg.addColorStop(1, rgb(darken(base, 0.22)));
  c.fillStyle = bg; c.fill();

  c.save();
  bodyPath(c, s); c.clip();
  // the shoulder catches the light: a soft band just under the glass
  const belt = s.glass.ws[1];
  const hl = c.createLinearGradient(0, belt - 0.5, 0, belt + 4);
  hl.addColorStop(0, rgb(lighten(base, bright > 0.75 ? 0.0 : 0.38), 0.85));
  hl.addColorStop(1, rgb(lighten(base, 0.1), 0));
  c.fillStyle = hl; c.fillRect(0, belt - 0.5, 100, 4.5);
  // the body turning under towards the sill
  const lo = c.createLinearGradient(0, s.sill - 5, 0, s.sill);
  lo.addColorStop(0, rgb(darken(base, 0.3), 0));
  lo.addColorStop(1, rgb(darken(base, 0.5), 0.55));
  c.fillStyle = lo; c.fillRect(0, s.sill - 5, 100, 5);
  // bumpers and sill trim in a darker plastic
  c.fillStyle = 'rgba(28,30,36,.55)';
  c.fillRect(s.fa + s.r + 2, s.sill - 1.6, s.ra - s.fa - 2 * s.r - 4, 1.6);
  c.fillRect(0, s.sill - 2.4, s.fa - s.r - 1.6, 2.4);
  c.fillRect(s.ra + s.r + 1.6, s.sill - 2.4, 20, 2.4);
  // panel lines: a door edge at each pillar and one behind the front wheel
  c.strokeStyle = rgb(darken(base, 0.45), 0.5); c.lineWidth = 0.32;
  const doors = s.panel ? [s.glass.rb[0] + 1.5, 70] : [s.glass.ws[0] + 0.5, ...s.pillars.slice(0, 1)];
  for (const x of doors) {
    c.beginPath(); c.moveTo(x, belt + 0.6); c.lineTo(x + 0.4, s.sill - 1.8); c.stroke();
  }
  if (s.panel) {   // the van's sliding door runner
    c.beginPath(); c.moveTo(s.glass.rb[0] + 1.5, belt + 2.5); c.lineTo(88, belt + 2.5); c.stroke();
  }
  // door handles
  c.fillStyle = rgb(darken(base, 0.4), 0.8);
  const handles = s.panel ? [s.glass.rb[0] + 4] : [s.glass.ws[0] + 4, ...(s.pillars[0] ? [s.pillars[0] + 3] : [])];
  for (const x of handles) { c.beginPath(); c.roundRect(x, belt + 2.2, 3.4, 0.9, 0.45); c.fill(); }
  c.restore();

  /* ----------------------------------------------------------- glass */
  const g = s.glass;
  c.save();
  glassPath(c, g);
  const gl = c.createLinearGradient(0, g.wt[1], 0, g.ws[1]);
  gl.addColorStop(0, '#6E7C8D'); gl.addColorStop(0.5, '#4B5664'); gl.addColorStop(1, '#2F3742');
  c.fillStyle = gl; c.fill();
  c.clip();
  // a sky reflection across the screen
  c.beginPath();
  c.moveTo(g.ws[0] + 3, g.ws[1]); c.lineTo(g.wt[0] + 7, g.wt[1]);
  c.lineTo(g.wt[0] + 12, g.wt[1]); c.lineTo(g.ws[0] + 9, g.ws[1]);
  c.closePath(); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
  c.beginPath();
  c.moveTo(g.ws[0] + 13, g.ws[1]); c.lineTo(g.wt[0] + 15, g.wt[1]);
  c.lineTo(g.wt[0] + 16.5, g.wt[1]); c.lineTo(g.ws[0] + 15, g.ws[1]);
  c.closePath(); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill();
  // pillars, in the body colour, dividing the panes
  c.fillStyle = rgb(darken(base, bright > 0.7 ? 0.62 : 0.15));
  for (const x of s.pillars) c.fillRect(x - 0.9, g.wt[1] - 1, 1.8, g.ws[1] - g.wt[1] + 2);
  c.restore();
  // a thin dark frame round the glass reads as a window seal
  glassPath(c, g);
  c.strokeStyle = 'rgba(20,22,28,.55)'; c.lineWidth = 0.45; c.stroke();

  /* ----------------------------------------------------------- lamps */
  // lamps are set into the body, so they are clipped by it
  c.save();
  bodyPath(c, s); c.clip();
  const [hx, hy, hw, hh] = s.head;
  c.beginPath(); c.roundRect(hx, hy, hw, hh, Math.min(hh / 2, 1.4));
  c.fillStyle = '#FFF6DD'; c.fill();
  c.strokeStyle = 'rgba(40,40,46,.35)'; c.lineWidth = 0.3; c.stroke();
  const [tx, ty, tw, th] = s.tail;
  c.beginPath(); c.roundRect(tx, ty, tw, th, Math.min(tw / 2, 1.2));
  c.fillStyle = '#D9352A'; c.fill();
  if (!s.smooth) {     // a grille, on anything that burns something
    c.beginPath(); c.roundRect(s.top[1][0] + 0.2, s.head[1] + s.head[3] + 1, 3.2, 2.6, 0.8);
    c.fillStyle = 'rgba(25,27,32,.6)'; c.fill();
  }
  c.restore();
  // wing mirror at the foot of the windscreen
  c.beginPath(); c.roundRect(g.ws[0] - 1.6, g.ws[1] - 2.6, 3.4, 2.2, 0.8);
  c.fillStyle = rgb(darken(base, 0.28)); c.fill();

  /* ---------------------------------------------------- arch shadows */
  for (const x of [s.fa, s.ra]) {
    c.beginPath(); c.arc(x, s.sill + 0.4, s.r + 1.4, Math.PI, 0);
    c.lineTo(x + s.r + 1.4, s.sill + 0.4); c.closePath();
    c.fillStyle = 'rgba(12,12,16,.75)'; c.fill();
  }
  const wy = GROUND - s.r;
  for (const x of [s.fa, s.ra]) wheel(c, x, wy, s.r, { alloys: has('alloys') || car.year >= 2014, kerbed: bad('kerb'), flat: bad('tyres') });

  /* ------------------------------------------- what is wrong with it */
  c.save();
  bodyPath(c, s); c.clip();
  if (bad('dent') || bad('paint')) {
    const dx = (s.glass.ws[0] + s.pillars[0] || 55) / 2 + 6, dy = belt + 5.5;
    const dg = c.createRadialGradient(dx, dy, 0.3, dx, dy, 5);
    dg.addColorStop(0, 'rgba(16,16,20,.42)'); dg.addColorStop(1, 'rgba(16,16,20,0)');
    c.fillStyle = dg; c.beginPath(); c.ellipse(dx, dy, 5, 2.8, -0.2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(dx - 0.6, dy - 1.4, 3.4, 0.7, -0.2, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,.26)'; c.fill();
  }
  if (bad('rust')) {
    for (let i = 0; i < 14; i++) {
      const t = (Math.sin(i * 12.9898) * 43758.5453) % 1, u = Math.abs(t);
      c.beginPath();
      c.ellipse(s.ra - 12 + u * 9, s.sill - 2.2 + (i % 3) * 0.6, 0.6 + u * 1, 0.4 + u * 0.5, 0, 0, Math.PI * 2);
      c.fillStyle = `rgba(${140 + u * 40},${72 + u * 26},${28 + u * 14},${0.4 + u * 0.3})`; c.fill();
    }
  }
  if (!opts.valeted) {
    const film = c.createLinearGradient(0, s.sill - 8, 0, s.sill);
    film.addColorStop(0, 'rgba(122,108,90,0)'); film.addColorStop(1, 'rgba(122,108,90,.34)');
    c.fillStyle = film; c.fillRect(0, s.sill - 8, 100, 8);
  }
  c.restore();
  if (bad('glass')) {
    c.save(); glassPath(c, g); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.28;
    const sx = (g.ws[0] + g.wt[0]) / 2 + 1, sy = (g.ws[1] + g.wt[1]) / 2;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a) * 6, sy + Math.sin(a) * 4); c.stroke();
    }
    c.restore();
  }
  if (bad('exhaust')) {
    const ex = s.top[s.top.length - 1][0] + 1;
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      c.beginPath(); c.arc(ex + t * 7, s.sill - 1.5 - t * 4, 1.2 + t * 2.4, 0, Math.PI * 2);
      c.fillStyle = `rgba(96,92,88,${0.28 - t * 0.05})`; c.fill();
    }
  }
  c.restore();
}

/* ------------------------------------------------------------- the canvas */

export function paintCar(cv, car, faults = [], opts = {}) {
  const r = cv.getBoundingClientRect();
  const w = Math.max(40, r.width || cv.clientWidth || 160);
  const h = Math.max(24, r.height || cv.clientHeight || 90);
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const pad = Math.min(w, h) * 0.06;
  drawCar(c, car, { x: pad, y: pad * 0.6, w: w - pad * 2, h: h - pad * 1.2 }, faults, opts);
}

/** A flat swatch with the marque's initial, for a list with no room. */
export function drawBadge(c, marqueId, name, box) {
  const n = [...String(marqueId)].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  c.fillStyle = `hsl(${n % 360} 42% 52%)`;
  c.beginPath(); c.roundRect(box.x, box.y, box.w, box.h, box.w * 0.28); c.fill();
  c.fillStyle = '#fff';
  c.font = `800 ${box.h * 0.46}px ui-sans-serif, system-ui`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(String(name || '?')[0].toUpperCase(), box.x + box.w / 2, box.y + box.h / 2 + 1);
}
