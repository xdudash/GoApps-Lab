// Drawing the cars.
//
// Every car in this game is drawn from its own data: the segment decides the
// shape, the colour is the paint it was sold in, and the damage on the panels
// is the damage the car actually has. There is not a single photograph or
// stock icon in the app, and no two cars on the pitch look the same.
//
// Everything is in a 220 x 100 unit space with the ground at y = 86, and
// scaled to whatever box it is drawn into.

const W = 220, H = 100, GROUND = 86;

/**
 * The shape of each kind of car, in heights above the ground and distances
 * along it. The numbers are the silhouette: a van is tall and square, a sports
 * car is long-nosed and low, an estate runs its roof all the way to the tail.
 * Everything else — paint, glass, damage — is painted onto this outline.
 */
const SHAPES = {
  city:   { nose: 34, tail: 190, bonnet: 42, ws: 58,  rf: 70,  rr: 148, rs: 162, roof: 64, belt: 44, wheel: 17, front: 56, rear: 160, tailH: 50, rails: 0, spoiler: 0 },
  family: { nose: 24, tail: 200, bonnet: 42, ws: 68,  rf: 84,  rr: 152, rs: 176, roof: 62, belt: 42, wheel: 18, front: 56, rear: 168, tailH: 46, rails: 0, spoiler: 0 },
  estate: { nose: 24, tail: 204, bonnet: 42, ws: 68,  rf: 84,  rr: 188, rs: 200, roof: 62, belt: 42, wheel: 18, front: 56, rear: 170, tailH: 56, rails: 1, spoiler: 0 },
  exec:   { nose: 20, tail: 208, bonnet: 40, ws: 84,  rf: 100, rr: 150, rs: 172, roof: 60, belt: 40, wheel: 19, front: 58, rear: 172, tailH: 36, rails: 0, spoiler: 0 },
  suv:    { nose: 28, tail: 198, bonnet: 54, ws: 74,  rf: 90,  rr: 166, rs: 182, roof: 76, belt: 54, wheel: 23, front: 60, rear: 164, tailH: 60, rails: 1, spoiler: 0 },
  sports: { nose: 16, tail: 202, bonnet: 34, ws: 92,  rf: 110, rr: 146, rs: 168, roof: 52, belt: 34, wheel: 20, front: 54, rear: 172, tailH: 32, rails: 0, spoiler: 1 },
  van:    { nose: 26, tail: 206, bonnet: 48, ws: 56,  rf: 66,  rr: 198, rs: 204, roof: 84, belt: 50, wheel: 19, front: 58, rear: 170, tailH: 80, rails: 0, spoiler: 0 },
  ev:     { nose: 22, tail: 202, bonnet: 40, ws: 58,  rf: 74,  rr: 162, rs: 182, roof: 62, belt: 42, wheel: 19, front: 56, rear: 168, tailH: 46, rails: 0, spoiler: 0 }
};

const y = v => GROUND - v;          // heights are measured up from the ground

/** The body outline, as one closed path: bumper, bonnet, screen, roof, tail. */
function bodyPath(c, s) {
  c.beginPath();
  c.moveTo(s.nose, y(12));
  c.quadraticCurveTo(s.nose - 8, y(20), s.nose - 2, y(s.bonnet - 10));     // front bumper
  c.quadraticCurveTo(s.nose + 2, y(s.bonnet), s.nose + 14, y(s.bonnet));   // bonnet leading edge
  c.lineTo(s.ws - 6, y(s.bonnet + 1));                                     // along the bonnet
  c.quadraticCurveTo(s.ws + 4, y(s.belt + 4), s.rf, y(s.roof));            // windscreen
  c.lineTo(s.rr, y(s.roof));                                               // roof
  c.quadraticCurveTo(s.rs - 2, y(s.roof - 4), s.rs, y(s.tailH));           // rear screen
  c.lineTo(s.tail - 8, y(s.tailH));                                        // boot deck
  c.quadraticCurveTo(s.tail + 2, y(s.tailH - 6), s.tail, y(20));           // rear panel
  c.quadraticCurveTo(s.tail + 2, y(12), s.tail - 10, y(12));               // rear bumper
  c.lineTo(s.nose, y(12));
  c.closePath();
}

/** The glasshouse, kept inside the roof so it never pokes through it. */
function glassPath(c, s) {
  c.beginPath();
  c.moveTo(s.ws + 4, y(s.belt + 3));
  c.quadraticCurveTo(s.ws + 10, y(s.roof - 4), s.rf + 3, y(s.roof - 4));
  c.lineTo(s.rr - 4, y(s.roof - 4));
  c.quadraticCurveTo(s.rs - 7, y(s.roof - 6), s.rs - 9, y(s.belt + 3));
  c.closePath();
}

/** The arches, cut into the body so the wheels sit in it rather than on it. */
function arches(c, s) {
  c.save();
  bodyPath(c, s);
  c.clip();
  c.fillStyle = 'rgba(0,0,0,.72)';
  for (const cx of [s.front, s.rear]) {
    c.beginPath();
    c.arc(cx, y(s.wheel - 2), s.wheel + 3.5, Math.PI, 0);
    c.lineTo(cx + s.wheel + 3.5, y(0));
    c.lineTo(cx - s.wheel - 3.5, y(0));
    c.closePath();
    c.fill();
  }
  c.restore();
}

function wheel(c, cx, r, dark, kerbed) {
  c.fillStyle = '#15161A';
  c.beginPath(); c.arc(cx, y(r - 2), r, 0, 7); c.fill();
  c.fillStyle = dark ? '#2B2E36' : '#9AA2B1';
  c.beginPath(); c.arc(cx, y(r - 2), r * 0.56, 0, 7); c.fill();
  c.fillStyle = '#15161A';
  c.beginPath(); c.arc(cx, y(r - 2), r * 0.18, 0, 7); c.fill();
  // spokes
  c.strokeStyle = '#15161A'; c.lineWidth = Math.max(1, r * 0.1);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.4;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r * 0.22, y(r - 2) + Math.sin(a) * r * 0.22);
    c.lineTo(cx + Math.cos(a) * r * 0.52, y(r - 2) + Math.sin(a) * r * 0.52);
    c.stroke();
  }
  if (kerbed) {
    c.strokeStyle = '#D8D2C4'; c.lineWidth = Math.max(1, r * 0.12);
    c.beginPath(); c.arc(cx, y(r - 2), r * 0.56, 0.5, 1.9); c.stroke();
  }
}

/**
 * Draw a car.
 * @param faults ids that should be visible on the paint
 * @param opts.valeted adds the polish; opts.shadow draws the ground shadow
 */
export function drawCar(c, car, box, faults = [], opts = {}) {
  const seg = car.model.seg;
  const s = SHAPES[seg] || SHAPES.family;
  const paint = car.colour.hex || '#B9BFC9';
  const shade = car.colour.shade || '#868D99';
  const dark = ['Black', 'Grey'].includes(car.colour.name);

  const scale = Math.min(box.w / W, box.h / H);
  c.save();
  c.translate(box.x + (box.w - W * scale) / 2, box.y + (box.h - H * scale) / 2);
  c.scale(scale, scale);

  if (opts.shadow !== false) {
    const g = c.createRadialGradient(W / 2, GROUND + 6, 4, W / 2, GROUND + 6, 96);
    g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(W / 2, GROUND + 7, 96, 9, 0, 0, 7); c.fill();
  }

  // body
  bodyPath(c, s);
  const grd = c.createLinearGradient(0, y(s.roof + 6), 0, y(6));
  grd.addColorStop(0, paint);
  grd.addColorStop(0.62, paint);
  grd.addColorStop(1, shade);
  c.fillStyle = grd;
  c.fill();

  // a mismatched panel is a different shade of the same colour, which is
  // exactly what makes it so obvious in daylight
  if (faults.includes('paint')) {
    c.save(); bodyPath(c, s); c.clip();
    c.fillStyle = dark ? 'rgba(120,124,134,.5)' : 'rgba(0,0,0,.16)';
    c.fillRect(s.ws + 10, y(s.belt - 2), 44, 60);
    c.restore();
  }

  // sill shadow
  c.save(); bodyPath(c, s); c.clip();
  c.fillStyle = 'rgba(0,0,0,.28)';
  c.fillRect(0, y(14), W, 20);
  // rust creeps up from the sills and the arches
  if (faults.includes('rust')) {
    c.fillStyle = 'rgba(126,66,30,.75)';
    for (let i = 0; i < 26; i++) {
      const x = 20 + Math.random() * (W - 50);
      const yy = y(10 + Math.random() * 12);
      c.beginPath(); c.ellipse(x, yy, 2 + Math.random() * 4, 1.5 + Math.random() * 2.5, 0, 0, 7); c.fill();
    }
  }
  c.restore();

  // glass
  glassPath(c, s);
  const gg = c.createLinearGradient(0, y(s.roof), 0, y(s.belt));
  gg.addColorStop(0, 'rgba(146,172,196,.95)');
  gg.addColorStop(1, 'rgba(40,52,68,.95)');
  c.fillStyle = gg; c.fill();
  // the pillar between the doors
  const mid = (s.ws + s.rs) / 2;
  c.strokeStyle = shade; c.lineWidth = 4;
  c.beginPath(); c.moveTo(mid, y(s.belt + 4)); c.lineTo(mid - 2, y(s.roof - 4)); c.stroke();

  // door line and handles
  c.strokeStyle = 'rgba(0,0,0,.30)'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(mid, y(s.belt + 2)); c.lineTo(mid - 2, y(18)); c.stroke();
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.fillRect(mid - 18, y(s.belt - 7), 12, 3);
  c.fillRect(mid + 8, y(s.belt - 7), 12, 3);

  // the details that say which kind of car this is
  if (s.rails) {
    c.fillStyle = 'rgba(20,22,26,.75)';
    c.fillRect(s.rf + 6, y(s.roof + 4), s.rr - s.rf - 10, 3);
  }
  if (s.spoiler) {
    c.fillStyle = shade;
    c.fillRect(s.rs - 6, y(s.tailH + 7), 26, 4);
    c.fillRect(s.rs + 14, y(s.tailH + 7), 4, 7);
  }
  if (car.model.seg === 'ev') {
    c.fillStyle = 'rgba(255,255,255,.45)';
    c.fillRect(s.nose + 20, y(s.bonnet - 16), 9, 7);
  } else {
    c.fillStyle = 'rgba(0,0,0,.38)';
    c.fillRect(s.nose - 1, y(s.bonnet - 14), 12, 7);
  }

  // lights
  c.fillStyle = '#F2E6C8';
  c.beginPath(); c.ellipse(s.nose + 7, y(s.bonnet - 5), 8, 4.5, 0, 0, 7); c.fill();
  c.fillStyle = '#C0392B';
  c.fillRect(s.tail - 11, y(s.tailH - 10), 9, 7);

  // bumpers
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.fillRect(s.nose - 3, y(18), 12, 7);
  c.fillRect(s.tail - 10, y(18), 12, 7);

  // dents and scuffs sit on the panels where you would really get them
  if (faults.includes('dent')) {
    c.save(); bodyPath(c, s); c.clip();
    const g2 = c.createRadialGradient(mid + 22, y(28), 2, mid + 22, y(28), 17);
    g2.addColorStop(0, 'rgba(0,0,0,.45)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g2;
    c.beginPath(); c.ellipse(mid + 22, y(28), 16, 11, 0, 0, 7); c.fill();
    c.restore();
  }
  if (faults.includes('scuff')) {
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(s.tail - 16, y(21)); c.lineTo(s.tail - 4, y(25)); c.stroke();
  }

  // the polish
  if (opts.valeted) {
    c.save(); bodyPath(c, s); c.clip();
    const sh = c.createLinearGradient(s.nose, y(s.bonnet), s.tail, y(s.belt + 10));
    sh.addColorStop(0, 'rgba(255,255,255,0)');
    sh.addColorStop(0.5, 'rgba(255,255,255,.22)');
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sh; c.fillRect(0, y(s.belt + 10), W, 26);
    c.restore();
  }

  arches(c, s);
  wheel(c, s.front, s.wheel, dark, faults.includes('kerbed'));
  wheel(c, s.rear, s.wheel, dark, faults.includes('kerbed'));

  c.restore();
}

/** A marque badge: a drawn monogram, so each make has a mark of its own. */
export function drawBadge(c, marqueId, name, box) {
  const hue = [...marqueId].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
  const r = Math.min(box.w, box.h) / 2;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const g = c.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, `hsl(${hue} 55% 46%)`);
  g.addColorStop(1, `hsl(${(hue + 40) % 360} 60% 30%)`);
  c.fillStyle = g;
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = Math.max(1, r * 0.09);
  c.beginPath(); c.arc(cx, cy, r * 0.86, 0, 7); c.stroke();
  c.fillStyle = '#fff';
  c.font = `900 ${r * 1.05}px Inter, sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(name[0].toUpperCase(), cx, cy + r * 0.04);
}

/** Paints a car into a canvas element, sized by the element's own box. */
export function paintCar(cv, car, faults, opts = {}) {
  const r = cv.getBoundingClientRect();
  if (!r.width) return false;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(r.width * dpr);
  cv.height = Math.round(r.height * dpr);
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, r.width, r.height);
  drawCar(c, car, { x: 0, y: 0, w: r.width, h: r.height }, faults, opts);
  return true;
}
