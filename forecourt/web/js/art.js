/* Drawing the cars.

   Every car in the game is drawn here, from its segment, colour, condition and
   equipment. Nothing is an image file: thirty-eight models across eight
   segments would be three hundred pictures to draw and ship, and they would
   still not show a kerbed wheel or a dented wing.

   The shape is a side elevation built from one proportion table. Each segment
   gets its own wheelbase, overhangs, ride height, roof line and screen rake,
   so a city car and a van are different cars rather than the same car at two
   heights. Everything is laid out in a 1000 x 420 box and scaled to the canvas.
   ========================================================================= */

const B = { W: 1000, H: 420 };
const GROUND = 384;

/**
 * One row per segment, in the units a car is actually described in.
 *
 * Heights are given in wheel radii, because that is the proportion the eye
 * checks first: a hatchback stands about four and a half wheel-radii tall, a
 * van nearly six, a sports car under four. Real cars were measured for these —
 * a Golf's beltline sits about nine tenths of a wheel radius above the top of
 * the tyre, which is why a car drawn with the beltline level with the tyre
 * tops looks like a toy.
 *
 *   r        wheel radius, which also sets how big the car is against its length
 *   ride     ground to the sill
 *   body     sill to the beltline
 *   cabin    beltline to the roof
 */
const SEG = {
  city:   { r: 66, len: 840, fa: .225, ra: .790, ride: 1.30, body: 1.55, cabin: 1.75,
            bonnet: .30, boot: .34, wsB: .330, wsT: .530, rsT: .830, rsB: .930, drop: 3,  grille: 1 },
  family: { r: 69, len: 910, fa: .205, ra: .800, ride: 1.28, body: 1.62, cabin: 1.64,
            bonnet: .36, boot: .44, wsB: .325, wsT: .520, rsT: .775, rsB: .900, drop: 9,  grille: 1 },
  estate: { r: 64, len: 928, fa: .200, ra: .790, ride: 1.28, body: 1.62, cabin: 1.74,
            bonnet: .36, boot: .08, wsB: .315, wsT: .500, rsT: .900, rsB: .960, drop: 3,  grille: 1 },
  exec:   { r: 67, len: 938, fa: .215, ra: .800, ride: 1.16, body: 1.78, cabin: 1.44,
            bonnet: .42, boot: .46, wsB: .350, wsT: .555, rsT: .745, rsB: .890, drop: 13, grille: 1 },
  suv:    { r: 71, len: 892, fa: .215, ra: .790, ride: 1.58, body: 1.76, cabin: 1.45,
            bonnet: .26, boot: .06, wsB: .320, wsT: .500, rsT: .860, rsB: .930, drop: 3,  grille: 1 },
  sports: { r: 71, len: 918, fa: .225, ra: .795, ride: 1.05, body: 1.52, cabin: 1.08,
            bonnet: .54, boot: .56, wsB: .370, wsT: .580, rsT: .720, rsB: .860, drop: 16, grille: 1 },
  van:    { r: 63, len: 924, fa: .190, ra: .820, ride: 1.34, body: 1.70, cabin: 2.70,
            bonnet: .16, boot: .02, wsB: .280, wsT: .370, rsT: .955, rsB: .980, drop: 1,  grille: 1 },
  ev:     { r: 68, len: 912, fa: .200, ra: .805, ride: 1.24, body: 1.66, cabin: 1.62,
            bonnet: .24, boot: .40, wsB: .295, wsT: .480, rsT: .800, rsB: .920, drop: 7,  grille: 0 }
};

/** Turn a row of the table into the lines the drawing uses. */
function geom(id) {
  const d = SEG[id] || SEG.family;
  const r = d.r, L = d.len;
  const nose = (B.W - L) / 2;
  const x = f => nose + L * f;
  const sill = GROUND - r * d.ride;
  const shoulder = sill - r * d.body;
  const roof = shoulder - r * d.cabin;
  return {
    r, nose, tail: nose + L, len: L,
    fa: x(d.fa), ra: x(d.ra),
    wsB: x(d.wsB), wsT: x(d.wsT), rsT: x(d.rsT), rsB: x(d.rsB),
    axle: GROUND - r,
    sill, shoulder, roof, roofR: roof + d.drop,
    bonnet: shoulder + r * d.bonnet,
    tailTop: shoulder + r * d.boot,
    drop: d.drop, grille: d.grille, cabin: d.cabin,
    top: roof - 4, bottom: GROUND + 22
  };
}

/* ------------------------------------------------------------ colour work */

const hex = h => {
  const n = parseInt(h.replace('#', ''), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
};
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const lighten = (c, t) => mix(c, [255, 255, 255], t);
const darken = (c, t) => mix(c, [12, 12, 16], t);

/* --------------------------------------------------------------- the body */

/** The outline, from the front bumper round the roof and back along the sill. */
function bodyPath(c, s) {
  c.beginPath();
  // front bumper, then up over the bonnet
  c.moveTo(s.nose + 6, s.sill);
  c.quadraticCurveTo(s.nose - 4, s.sill - 8, s.nose, s.bonnet + 16);
  c.quadraticCurveTo(s.nose + 2, s.bonnet - 2, s.nose + 30, s.bonnet - 4);
  c.lineTo(s.wsB - 46, s.bonnet - 14);
  c.quadraticCurveTo(s.wsB - 12, s.bonnet - 18, s.wsB, s.shoulder);
  // windscreen, raked back to the roof
  c.lineTo(s.wsT, s.roof + 10);
  c.quadraticCurveTo(s.wsT + 18, s.roof, s.wsT + 46, s.roof);
  // the roof
  c.lineTo(s.rsT - 34, s.roofR);
  c.quadraticCurveTo(s.rsT - 2, s.roofR, s.rsT, s.roofR + 12);
  // rear screen down to the bootlid
  c.lineTo(s.rsB, s.tailTop);
  c.quadraticCurveTo(s.rsB + 16, s.tailTop + 4, s.tail - 4, s.tailTop + 14);
  // bootlid and rear bumper
  c.quadraticCurveTo(s.tail + 3, s.sill - 10, s.tail - 6, s.sill);
  c.closePath();
}

/** The glass, as one piece: it reads better than three separate windows. */
function glassPath(c, s) {
  const lip = 9;                               // the frame round the glass
  c.beginPath();
  c.moveTo(s.wsB + 20, s.shoulder - lip);
  c.lineTo(s.wsT + 12, s.roof + lip);
  c.lineTo(s.rsT - 22, s.roofR + lip);
  c.lineTo(s.rsB - 18, s.shoulder - lip);
  c.closePath();
}

/* -------------------------------------------------------------- the wheel */

function wheel(c, cx, cy, r, opts = {}) {
  const { kerbed = false, alloys = true, flat = false } = opts;
  const squash = flat ? 0.88 : 1;

  // tyre
  c.save();
  c.translate(cx, cy);
  c.scale(1, squash);
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2);
  const tg = c.createRadialGradient(-r * .3, -r * .3, r * .2, 0, 0, r);
  tg.addColorStop(0, '#2E3036'); tg.addColorStop(1, '#141519');
  c.fillStyle = tg; c.fill();

  // sidewall
  c.beginPath(); c.arc(0, 0, r * 0.80, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(255,255,255,.055)'; c.lineWidth = r * 0.10; c.stroke();

  // rim
  const rim = r * (alloys ? 0.64 : 0.54);
  c.beginPath(); c.arc(0, 0, rim, 0, Math.PI * 2);
  const rg = c.createLinearGradient(-rim, -rim, rim, rim);
  if (kerbed) { rg.addColorStop(0, '#9A9288'); rg.addColorStop(1, '#6B655D'); }
  else { rg.addColorStop(0, '#F2F3F5'); rg.addColorStop(.5, '#C2C6CC'); rg.addColorStop(1, '#8E939B'); }
  c.fillStyle = rg; c.fill();

  if (alloys) {
    // five spokes, which is what most of them have
    c.save();
    for (let i = 0; i < 5; i++) {
      c.rotate(Math.PI * 2 / 5);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-rim * 0.22, -rim * 0.92);
      c.lineTo(rim * 0.22, -rim * 0.92);
      c.closePath();
      c.fillStyle = 'rgba(20,22,26,.30)';
      c.fill();
    }
    c.restore();
  }
  // hub
  c.beginPath(); c.arc(0, 0, rim * 0.26, 0, Math.PI * 2);
  c.fillStyle = '#5C6068'; c.fill();
  c.beginPath(); c.arc(0, 0, rim * 0.12, 0, Math.PI * 2);
  c.fillStyle = '#2A2D33'; c.fill();

  if (kerbed) {
    c.beginPath();
    c.arc(0, 0, rim * 0.92, Math.PI * 0.15, Math.PI * 0.75);
    c.strokeStyle = '#C9BFB0'; c.lineWidth = r * 0.07; c.stroke();
  }
  c.restore();
}

/* =========================================================================
   The car
   ========================================================================= */

export function drawCar(c, car, box, faults = [], opts = {}) {
  const s = geom(car.model.seg);
  // Each card shows one car, so the car is fitted to the card rather than every
  // segment sharing one scale: a van drawn to the same scale as a sports car
  // either overflows or leaves the card half empty.
  const pad = 10;
  const cw = (s.tail - s.nose) + pad * 2;
  const ch = (s.bottom - s.top) + pad * 2;
  const scale = Math.min(box.w / cw, box.h / ch);
  const ox = box.x + (box.w - cw * scale) / 2 - (s.nose - pad) * scale;
  const oy = box.y + (box.h - ch * scale) / 2 - (s.top - pad) * scale;

  c.save();
  c.translate(ox, oy);
  c.scale(scale, scale);

  const base = hex(car.colour.hex || '#B9BEC6');
  const dark = darken(base, car.colour.shade || 0.34);
  const light = lighten(base, 0.46);
  const has = id => (car.kit || []).includes(id);
  const bad = id => faults.includes(id);
  const grubby = !opts.valeted;

  /* ---------------------------------------------------------- the shadow */
  c.save();
  c.translate(0, 0);
  const sh = c.createRadialGradient((s.nose + s.tail) / 2, GROUND + 14, 18,
                                    (s.nose + s.tail) / 2, GROUND + 14, (s.tail - s.nose) * 0.54);
  sh.addColorStop(0, 'rgba(24,22,18,.26)');
  sh.addColorStop(1, 'rgba(24,22,18,0)');
  c.fillStyle = sh;
  c.beginPath();
  c.ellipse((s.nose + s.tail) / 2, GROUND + 14, (s.tail - s.nose) * 0.52, 17, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  /* ------------------------------------------------------------ the body */
  bodyPath(c, s);
  const bg = c.createLinearGradient(0, s.roof - 10, 0, s.sill + 20);
  bg.addColorStop(0, rgb(lighten(base, 0.30)));
  bg.addColorStop(0.42, rgb(base));
  bg.addColorStop(0.78, rgb(darken(base, 0.14)));
  bg.addColorStop(1, rgb(darken(base, 0.34)));
  c.fillStyle = bg;
  c.fill();

  // The shoulder: one bright line along the top of the doors is most of what
  // makes a flat shape read as a painted metal panel, and a soft dark band low
  // down is where the body turns under towards the sill.
  c.save();
  bodyPath(c, s); c.clip();
  c.beginPath();
  c.moveTo(s.nose + 30, s.shoulder + 9);
  c.lineTo(s.tail - 20, s.shoulder + 13);
  c.lineWidth = 8;
  c.strokeStyle = rgb(light, 0.55);
  c.stroke();
  c.beginPath();
  c.moveTo(s.nose, s.sill - 30);
  c.lineTo(s.tail, s.sill - 26);
  c.lineWidth = 42;
  c.strokeStyle = rgb(darken(base, 0.42), 0.40);
  c.stroke();
  // a crease down the flank, which catches the light on most modern cars
  c.beginPath();
  c.moveTo(s.wsB - 40, s.shoulder + 44);
  c.quadraticCurveTo((s.wsB + s.rsB) / 2, s.shoulder + 38, s.rsB + 30, s.shoulder + 50);
  c.lineWidth = 4;
  c.strokeStyle = rgb(light, 0.26);
  c.stroke();
  c.restore();

  /* --------------------------------------------------------- the windows */
  c.save();
  glassPath(c, s);
  const gg = c.createLinearGradient(0, s.roof, 0, s.shoulder);
  gg.addColorStop(0, '#5A6675');
  gg.addColorStop(0.45, '#45505E');
  gg.addColorStop(1, '#79879A');
  c.fillStyle = gg;
  c.fill();
  // a diagonal reflection across the glass
  c.clip();
  c.beginPath();
  c.moveTo(s.wsB - 20, s.shoulder);
  c.lineTo(s.wsT + 150, s.roof - 20);
  c.lineTo(s.wsT + 250, s.roof - 20);
  c.lineTo(s.wsB + 80, s.shoulder);
  c.closePath();
  c.fillStyle = 'rgba(255,255,255,.22)';
  c.fill();
  c.restore();

  // a bright line round the glass: without it the window reads as a hole
  glassPath(c, s);
  c.lineWidth = 3;
  c.strokeStyle = rgb(lighten(base, 0.55), 0.45);
  c.stroke();

  // the B-pillar, which is what tells you it is a car with doors
  const bx = (s.wsT + s.rsT) / 2 - 24;
  c.beginPath();
  c.moveTo(bx, s.roofR + 14);
  c.lineTo(bx + 18, s.roofR + 14);
  c.lineTo(bx + 23, s.shoulder - 12);
  c.lineTo(bx + 5, s.shoulder - 12);
  c.closePath();
  c.fillStyle = rgb(darken(base, 0.58), 0.92);
  c.fill();

  /* ---------------------------------------------------- doors and handles */
  c.save();
  bodyPath(c, s); c.clip();
  c.strokeStyle = rgb(darken(base, 0.42), 0.55);
  c.lineWidth = 3;
  const doors = s.cabin > 1.4 ? [s.wsB + 16] : [s.wsB + 16, bx + 11, s.rsB - 30];
  for (const x of doors) {
    c.beginPath(); c.moveTo(x, s.shoulder - 8); c.lineTo(x + 5, s.sill - 16); c.stroke();
  }
  // handles, one per door
  c.fillStyle = rgb(darken(base, 0.34));
  for (const x of doors.slice(0, 2).map(d => d + 44)) {
    c.beginPath(); c.roundRect(x, s.shoulder + 30, 40, 10, 5); c.fill();
  }
  // the sill between the arches
  c.beginPath();
  c.moveTo(s.fa + 26, s.sill - 7); c.lineTo(s.ra - 26, s.sill - 7);
  c.lineWidth = 14; c.strokeStyle = 'rgba(20,20,24,.30)'; c.stroke();
  c.restore();

  /* -------------------------------------------------------------- lights */
  c.save();
  bodyPath(c, s); c.clip();
  // bumpers, a shade off the body
  c.fillStyle = rgb(darken(base, 0.20), 0.55);
  c.fillRect(s.nose, s.sill - 46, 56, 50);
  c.fillRect(s.tail - 52, s.sill - 46, 52, 50);
  // headlight
  c.beginPath();
  c.roundRect(s.nose + 8, s.bonnet + 4, 56, 24, [12, 4, 4, 8]);
  const hl = c.createLinearGradient(s.nose, s.bonnet, s.nose + 64, s.bonnet + 28);
  hl.addColorStop(0, '#FFFBEE'); hl.addColorStop(1, '#D2BE86');
  c.fillStyle = hl; c.fill();
  // tail light
  c.beginPath();
  c.roundRect(s.tail - 48, s.tailTop + 14, 40, 28, [6, 10, 8, 4]);
  const tl = c.createLinearGradient(s.tail - 48, 0, s.tail, 0);
  tl.addColorStop(0, '#E8503C'); tl.addColorStop(1, '#962A20');
  c.fillStyle = tl; c.fill();
  // grille, on anything that burns something
  if (s.grille > 0) {
    c.beginPath();
    c.roundRect(s.nose + 2, s.bonnet + 32, 28, 36, 6);
    c.fillStyle = 'rgba(22,22,26,.5)'; c.fill();
  }
  c.restore();

  /* --------------------------------------------------------- wheel arches */
  // The arch is a hole in the body, so it is drawn as a dark opening and the
  // wheel is put inside it. Without this the wheels look stuck on the outside.
  const archR = s.r + 7;
  for (const cx of [s.fa, s.ra]) {
    c.save();
    c.beginPath();
    c.moveTo(cx - archR, s.sill + 4);
    c.arc(cx, s.axle, archR, Math.PI, 0, false);
    c.lineTo(cx + archR, s.sill + 4);
    c.closePath();
    c.fillStyle = 'rgba(14,14,18,.88)';
    c.fill();
    c.beginPath();
    c.arc(cx, s.axle, archR, Math.PI, 0, false);
    c.lineWidth = 6;
    c.strokeStyle = rgb(darken(base, 0.48), 0.9);
    c.stroke();
    c.restore();
  }

  /* -------------------------------------------------------------- wheels */
  for (const cx of [s.fa, s.ra]) {
    wheel(c, cx, s.axle, s.r, {
      kerbed: bad('kerb'), alloys: has('alloys'), flat: bad('tyres')
    });
  }

  /* -------------------------------------------------------------- mirror */
  c.beginPath();
  c.moveTo(s.wsB + 26, s.shoulder - 6);
  c.lineTo(s.wsB - 10, s.shoulder + 4);
  c.lineTo(s.wsB - 8, s.shoulder + 24);
  c.lineTo(s.wsB + 28, s.shoulder + 12);
  c.closePath();
  c.fillStyle = rgb(darken(base, 0.34));
  c.fill();

  /* --------------------------------------------------- what is wrong with it */
  c.save();
  bodyPath(c, s); c.clip();

  if (bad('paint') || bad('dent')) {
    // a dent reads as a soft dark pool with a bright edge above it
    const dx = s.wsB + 150, dy = s.shoulder + 70;
    const dg = c.createRadialGradient(dx, dy, 4, dx, dy, 64);
    dg.addColorStop(0, 'rgba(16,16,20,.40)');
    dg.addColorStop(1, 'rgba(16,16,20,0)');
    c.fillStyle = dg;
    c.beginPath(); c.ellipse(dx, dy, 60, 34, -0.2, 0, Math.PI * 2); c.fill();
    c.beginPath();
    c.ellipse(dx - 6, dy - 16, 42, 10, -0.22, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
  }
  if (bad('rust')) {
    const rx = s.ra - 110;
    for (let i = 0; i < 16; i++) {
      const a = Math.sin(i * 12.9898) * 43758.5453;
      const t = a - Math.floor(a);
      c.beginPath();
      c.ellipse(rx + (t - .5) * 90, s.sill - 24 + (t * 17 % 14), 5 + t * 9, 3 + t * 5, 0, 0, Math.PI * 2);
      c.fillStyle = `rgba(${140 + t * 40},${74 + t * 26},${30 + t * 16},${.35 + t * .3})`;
      c.fill();
    }
  }
  if (grubby) {
    // road film, which is most of what makes a car look unsold
    const g = c.createLinearGradient(0, s.sill - 70, 0, s.sill);
    g.addColorStop(0, 'rgba(120,108,92,0)');
    g.addColorStop(1, 'rgba(120,108,92,.30)');
    c.fillStyle = g;
    c.fillRect(s.nose, s.sill - 70, s.tail - s.nose, 70);
  }
  c.restore();

  if (bad('exhaust')) {
    // smoke, which has to sit outside the body
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      c.beginPath();
      c.arc(s.tail + 20 + t * 76, s.sill - 24 - t * 46, 13 + t * 26, 0, Math.PI * 2);
      c.fillStyle = `rgba(96,92,88,${0.26 - t * 0.045})`;
      c.fill();
    }
  }
  if (bad('glass')) {
    c.save();
    glassPath(c, s); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.75)';
    c.lineWidth = 2.5;
    const sx = (s.wsB + s.rsB) / 2, sy = s.shoulder - 48;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4;
      c.beginPath(); c.moveTo(sx, sy);
      c.lineTo(sx + Math.cos(a) * 70, sy + Math.sin(a) * 46);
      c.stroke();
    }
    c.restore();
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
  drawCar(c, car, { x: 0, y: 0, w, h }, faults, opts);
}

/** A flat colour swatch with the marque's initial, for a list with no room. */
export function drawBadge(c, marqueId, name, box) {
  const n = [...String(marqueId)].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const hue = n % 360;
  c.fillStyle = `hsl(${hue} 42% 52%)`;
  c.beginPath(); c.roundRect(box.x, box.y, box.w, box.h, box.w * 0.28); c.fill();
  c.fillStyle = '#fff';
  c.font = `800 ${box.h * 0.46}px ui-sans-serif, system-ui`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(String(name || '?')[0].toUpperCase(), box.x + box.w / 2, box.y + box.h / 2 + 1);
}
