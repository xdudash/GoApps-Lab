// Flags — a cartoon globe.
//
// Coarse continent outlines in latitude and longitude, drawn with an
// orthographic projection and thick rounded strokes. The outlines are
// deliberately simplified: this is a picture that answers "roughly where in the
// world is this?", not a map, and a simplified shape reads better at 200 px
// than a faithful coastline does.
const LAND = {
  eurasia: [
    [36,-6],[43,-9],[48,-4],[51,3],[58,10],[60,22],[70,30],[70,60],[73,100],
    [70,140],[65,170],[60,160],[52,141],[40,128],[35,120],[22,114],[10,105],
    [8,98],[20,92],[8,77],[23,68],[25,57],[12,45],[30,32],[36,36],[41,29],
    [38,24],[40,18],[44,8]
  ],
  africa: [
    [37,10],[31,32],[12,43],[0,42],[-26,33],[-34,20],[-15,12],[5,9],[12,-17],
    [28,-12],[36,-5]
  ],
  northAmerica: [
    [70,-160],[60,-140],[50,-128],[33,-118],[23,-110],[18,-95],[21,-87],
    [30,-82],[40,-74],[47,-60],[60,-65],[70,-80],[72,-120]
  ],
  southAmerica: [
    [11,-72],[10,-61],[-1,-50],[-8,-35],[-23,-43],[-34,-58],[-50,-69],
    [-55,-68],[-33,-71],[-18,-70],[-5,-81],[5,-77]
  ],
  australia: [
    [-11,142],[-20,149],[-28,153],[-38,145],[-35,138],[-32,116],[-22,114],
    [-14,127],[-12,131]
  ],
  greenland: [[83,-30],[76,-20],[70,-22],[60,-44],[70,-55],[78,-70]],
  madagascar: [[-12,49],[-25,47],[-25,44],[-12,46]],
  japan: [[45,142],[35,140],[33,131],[38,138]],
  britain: [[58,-5],[51,0],[50,-5],[55,-6]],
  newGuinea: [[-1,131],[-9,141],[-8,115],[-6,106]],
  newZealand: [[-35,174],[-41,175],[-46,168],[-41,172]],
  antarctica: [
    [-70,-180],[-72,-120],[-70,-60],[-74,0],[-70,60],[-72,120],[-70,180],
    [-82,180],[-82,-180]
  ]
};

const RAD = Math.PI / 180;

/** Orthographic projection. Returns null for a point on the far side. */
function project(lat, lon, lat0, lon0, r, cx, cy) {
  const p = lat * RAD, l = (lon - lon0) * RAD, p0 = lat0 * RAD;
  const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l);
  if (cosc <= 0.02) return null;
  return {
    x: cx + r * Math.cos(p) * Math.sin(l),
    y: cy - r * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l)),
    z: cosc
  };
}

function drawShape(c, pts, lat0, lon0, r, cx, cy, fill, stroke) {
  let started = false, drew = false;
  c.beginPath();
  for (const [lat, lon] of pts) {
    const q = project(lat, lon, lat0, lon0, r, cx, cy);
    if (!q) { started = false; continue; }
    if (!started) { c.moveTo(q.x, q.y); started = true; } else c.lineTo(q.x, q.y);
    drew = true;
  }
  if (!drew) return;
  c.closePath();
  c.fillStyle = fill; c.fill();
  c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = stroke; c.stroke();
}

/** Draws one frame. lon0 is the longitude facing the viewer. */
export function drawGlobe(c, w, h, opts = {}) {
  const { lon0 = 0, lat0 = 16, pin = null, palette = {} } = opts;
  const ocean = palette.ocean || '#1E4FA8';
  const oceanDeep = palette.oceanDeep || '#143A80';
  const land = palette.land || '#56D68A';
  const landEdge = palette.landEdge || '#2FA863';
  const grid = palette.grid || 'rgba(255,255,255,.16)';
  const pinCol = palette.pin || '#FFD64F';

  const cx = w / 2, cy = h / 2;
  const r = Math.min(w, h) / 2 - 6;

  c.clearRect(0, 0, w, h);

  // the sphere, lit from the upper left so it reads as a ball
  const g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, ocean);
  g.addColorStop(1, oceanDeep);
  c.fillStyle = g;
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();

  // graticule
  c.strokeStyle = grid; c.lineWidth = 1;
  for (let lat = -60; lat <= 60; lat += 30) {
    c.beginPath();
    let started = false;
    for (let lon = -180; lon <= 180; lon += 4) {
      const q = project(lat, lon, lat0, lon0, r, cx, cy);
      if (!q) { started = false; continue; }
      if (!started) { c.moveTo(q.x, q.y); started = true; } else c.lineTo(q.x, q.y);
    }
    c.stroke();
  }
  for (let lon = -180; lon < 180; lon += 30) {
    c.beginPath();
    let started = false;
    for (let lat = -90; lat <= 90; lat += 4) {
      const q = project(lat, lon, lat0, lon0, r, cx, cy);
      if (!q) { started = false; continue; }
      if (!started) { c.moveTo(q.x, q.y); started = true; } else c.lineTo(q.x, q.y);
    }
    c.stroke();
  }

  for (const key of Object.keys(LAND)) {
    drawShape(c, LAND[key], lat0, lon0, r, cx, cy, land, landEdge);
  }

  // rim light
  c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2.5;
  c.beginPath(); c.arc(cx, cy, r - 1, 0, 7); c.stroke();

  if (pin) {
    const q = project(pin[0], pin[1], lat0, lon0, r, cx, cy);
    if (q) {
      const s = 1 + q.z * 0.25;
      c.save();
      c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 10;
      c.fillStyle = pinCol;
      c.beginPath();
      c.arc(q.x, q.y - 9 * s, 7 * s, Math.PI, 0);
      c.lineTo(q.x, q.y + 4 * s);
      c.closePath();
      c.fill();
      c.restore();
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.beginPath(); c.arc(q.x, q.y - 9 * s, 2.6 * s, 0, 7); c.fill();
    }
  }
}

/** Mounts an animated globe in a container. Returns a stop function. */
export function mountGlobe(container, opts = {}) {
  const cv = document.createElement('canvas');
  cv.style.cssText = 'display:block;width:100%;height:100%';
  container.innerHTML = '';
  container.appendChild(cv);
  const c = cv.getContext('2d');

  const target = opts.pin ? opts.pin[1] : 0;
  let lon0 = opts.spin === false ? target : target - 70;
  let raf = null;

  const frame = () => {
    const r = cv.getBoundingClientRect();
    if (r.width) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      if (cv.width !== Math.round(r.width * dpr)) {
        cv.width = Math.round(r.width * dpr);
        cv.height = Math.round(r.height * dpr);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      // ease toward the pin, then drift slowly so the globe stays alive
      if (opts.spin === false) lon0 = target;
      else if (Math.abs(lon0 - target) > 0.4) lon0 += (target - lon0) * 0.06;
      else lon0 += 0.05;
      drawGlobe(c, r.width, r.height, { ...opts, lon0 });
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { if (raf) cancelAnimationFrame(raf); raf = null; };
}
