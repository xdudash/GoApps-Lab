// Grain — the home motif: the next picture in its frame, its sand slowly
// running out through the bottom into a bucket, then filling again.
import { makeSand, stepSand, drain } from './sand.js';
import { SANDS } from './pictures.js';
import { drawBucket, hexRgb, FRAMES } from './art.js';
import { mulberry32 } from './rng.js';

export function startHomeArt(cv, pic, getSkin) {
  const c = cv.getContext('2d');
  const rnd = mulberry32(7);
  let S = makeSand(pic, 2, rnd), raf = 0, last = 0, acc = 0, t = 0, pause = 0;
  const off = document.createElement('canvas'), oc = off.getContext('2d');
  off.width = S.w; off.height = S.h;
  const img = oc.createImageData(S.w, S.h);
  const rgb = S.keys.map(k => hexRgb(SANDS[k].hex));
  const parts = [];
  let bucketKey = S.keys[0], bx = 0, fill = 0;
  function frame(ts) {
    const r = cv.getBoundingClientRect();
    if (!r.width) { raf = requestAnimationFrame(frame); return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const W = r.width, H = r.height;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; t += dt;
    const size = Math.min(W - 40, H - 90), fx = (W - size) / 2, fy = 8, gs = size / S.w;
    acc += dt;
    while (acc > 1 / 30) {
      acc -= 1 / 30;
      if (pause > 0) { pause -= 1 / 30; if (pause <= 0) { S = makeSand(pic, 2, rnd); fill = 0; } continue; }
      // the bucket sweeps slowly under the frame, taking its colour
      const sweep = (Math.sin(t * 0.6) + 1) / 2;
      bx = fx + 14 + sweep * (size - 28);
      const col = Math.floor((bx - fx) / gs);
      const got = drain(S, col - 2, col + 2, S.keys.indexOf(bucketKey), 2, rnd);
      got.forEach(x => parts.push({ x: fx + (x + 0.5) * gs, y: fy + size, vy: 20, s: gs }));
      fill += got.length;
      if (!got.length && rnd() < 0.04) {
        // nothing of this colour under the bucket: switch to what is there
        const row = (S.h - 1) * S.w, v = S.cells[row + Math.max(0, Math.min(S.w - 1, col))];
        if (v) { bucketKey = S.keys[v - 1]; fill = 0; }
      }
      stepSand(S, rnd);
      if (S.left < S.w * S.h * 0.08) pause = 1.5;
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const fr = FRAMES[0];
    c.fillStyle = 'rgba(74,59,69,.12)'; c.fillRect(fx - 6, fy + 2, size + 12, size + 14);
    c.fillStyle = fr.b; c.fillRect(fx - 8, fy - 8, size + 16, size + 18);
    c.fillStyle = fr.a; c.fillRect(fx - 8, fy - 8, size + 16, size + 13);
    c.fillStyle = '#F2E7D8'; c.fillRect(fx, fy, size, size);
    const d = img.data;
    for (let i = 0, j = 0; i < S.cells.length; i++, j += 4) {
      const v = S.cells[i]; if (!v) { d[j + 3] = 0; continue; }
      const k = 0.9 + S.shade[i] * 0.00055, col = rgb[v - 1];
      d[j] = col[0] * k; d[j + 1] = col[1] * k; d[j + 2] = col[2] * k; d[j + 3] = 255;
    }
    oc.putImageData(img, 0, 0);
    c.imageSmoothingEnabled = false; c.drawImage(off, fx, fy, size, size); c.imageSmoothingEnabled = true;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.vy += 600 * dt; p.y += p.vy * dt; p.x += (bx - p.x) * dt * 3;
      if (p.y > fy + size + 30) { parts.splice(i, 1); continue; }
      c.fillStyle = SANDS[bucketKey].hex; c.fillRect(p.x - p.s / 2, p.y, p.s, p.s);
    }
    drawBucket(c, bx, fy + size + 72, 50, 46, bucketKey, { skin: getSkin(), fill: Math.min(1, fill / 120) });
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
