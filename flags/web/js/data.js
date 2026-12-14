// Countries whose flags are purely geometric, so they can be drawn as SVG with
// no image assets and no licensing question. Emblem flags come with the full
// 195-country dataset later; see ../../docs/SPEC.md §3.
//
// flag: { t, c }   t = 'v' vertical bands | 'h' horizontal bands
//                      'cross' nordic cross | 'circle' disc | 'swiss'
//       w = optional band weights, same length as c
export const COUNTRIES = [
  { n: 'France',        cap: 'Paris',         f: { t: 'v', c: ['#002395', '#FFFFFF', '#ED2939'] } },
  { n: 'Italy',         cap: 'Rome',          f: { t: 'v', c: ['#008C45', '#F4F5F0', '#CD212A'] } },
  { n: 'Ireland',       cap: 'Dublin',        f: { t: 'v', c: ['#169B62', '#FFFFFF', '#FF883E'] } },
  { n: 'Belgium',       cap: 'Brussels',      f: { t: 'v', c: ['#000000', '#FDDA24', '#EF3340'] } },
  { n: 'Romania',       cap: 'Bucharest',     f: { t: 'v', c: ['#002B7F', '#FCD116', '#CE1126'] } },
  { n: 'Chad',          cap: "N'Djamena",     f: { t: 'v', c: ['#002664', '#FECB00', '#C60C30'] } },
  { n: 'Mali',          cap: 'Bamako',        f: { t: 'v', c: ['#14B53A', '#FCD116', '#CE1126'] } },
  { n: 'Guinea',        cap: 'Conakry',       f: { t: 'v', c: ['#CE1126', '#FCD116', '#009460'] } },
  { n: 'Nigeria',       cap: 'Abuja',         f: { t: 'v', c: ['#008751', '#FFFFFF', '#008751'] } },
  { n: 'Peru',          cap: 'Lima',          f: { t: 'v', c: ['#D91023', '#FFFFFF', '#D91023'] } },
  { n: 'Ivory Coast',   cap: 'Yamoussoukro',  f: { t: 'v', c: ['#F77F00', '#FFFFFF', '#009E60'] } },
  { n: 'Netherlands',   cap: 'Amsterdam',     f: { t: 'h', c: ['#AE1C28', '#FFFFFF', '#21468B'] } },
  { n: 'Russia',        cap: 'Moscow',        f: { t: 'h', c: ['#FFFFFF', '#0039A6', '#D52B1E'] } },
  { n: 'Luxembourg',    cap: 'Luxembourg',    f: { t: 'h', c: ['#ED2939', '#FFFFFF', '#00A1DE'] } },
  { n: 'Germany',       cap: 'Berlin',        f: { t: 'h', c: ['#000000', '#DD0000', '#FFCE00'] } },
  { n: 'Austria',       cap: 'Vienna',        f: { t: 'h', c: ['#ED2939', '#FFFFFF', '#ED2939'] } },
  { n: 'Hungary',       cap: 'Budapest',      f: { t: 'h', c: ['#CE2939', '#FFFFFF', '#477050'] } },
  { n: 'Bulgaria',      cap: 'Sofia',         f: { t: 'h', c: ['#FFFFFF', '#00966E', '#D62612'] } },
  { n: 'Lithuania',     cap: 'Vilnius',       f: { t: 'h', c: ['#FDB913', '#006A44', '#C1272D'] } },
  { n: 'Estonia',       cap: 'Tallinn',       f: { t: 'h', c: ['#0072CE', '#000000', '#FFFFFF'] } },
  { n: 'Armenia',       cap: 'Yerevan',       f: { t: 'h', c: ['#D90012', '#0033A0', '#F2A800'] } },
  { n: 'Gabon',         cap: 'Libreville',    f: { t: 'h', c: ['#009E60', '#FCD116', '#3A75C4'] } },
  { n: 'Sierra Leone',  cap: 'Freetown',      f: { t: 'h', c: ['#1EB53A', '#FFFFFF', '#0072C6'] } },
  { n: 'Yemen',         cap: "Sana'a",        f: { t: 'h', c: ['#CE1126', '#FFFFFF', '#000000'] } },
  { n: 'Latvia',        cap: 'Riga',          f: { t: 'h', c: ['#9E3039', '#FFFFFF', '#9E3039'], w: [2, 1, 2] } },
  { n: 'Colombia',      cap: 'Bogotá',        f: { t: 'h', c: ['#FCD116', '#003893', '#CE1126'], w: [2, 1, 1] } },
  { n: 'Ukraine',       cap: 'Kyiv',          f: { t: 'h', c: ['#0057B7', '#FFD700'] } },
  { n: 'Poland',        cap: 'Warsaw',        f: { t: 'h', c: ['#FFFFFF', '#DC143C'] } },
  { n: 'Indonesia',     cap: 'Jakarta',       f: { t: 'h', c: ['#CE1126', '#FFFFFF'] } },
  { n: 'Monaco',        cap: 'Monaco',        f: { t: 'h', c: ['#CE1126', '#FFFFFF'] } },
  { n: 'Thailand',      cap: 'Bangkok',       f: { t: 'h', c: ['#A51931', '#F4F5F8', '#2D2A4A', '#F4F5F8', '#A51931'], w: [1, 1, 2, 1, 1] } },
  { n: 'Japan',         cap: 'Tokyo',         f: { t: 'circle', c: ['#FFFFFF', '#BC002D'] } },
  { n: 'Bangladesh',    cap: 'Dhaka',         f: { t: 'circle', c: ['#006A4E', '#F42A41'] } },
  { n: 'Denmark',       cap: 'Copenhagen',    f: { t: 'cross', c: ['#C8102E', '#FFFFFF'] } },
  { n: 'Sweden',        cap: 'Stockholm',     f: { t: 'cross', c: ['#006AA7', '#FECC00'] } },
  { n: 'Finland',       cap: 'Helsinki',      f: { t: 'cross', c: ['#FFFFFF', '#003580'] } },
  { n: 'Iceland',       cap: 'Reykjavík',     f: { t: 'cross', c: ['#02529C', '#FFFFFF'] } },
  { n: 'Norway',        cap: 'Oslo',          f: { t: 'cross', c: ['#BA0C2F', '#FFFFFF'] } },
  { n: 'Switzerland',   cap: 'Bern',          f: { t: 'swiss', c: ['#D52B1E', '#FFFFFF'] } }
];

/** Flags that look alike are the whole product: a quiz whose distractors are
 *  random is trivial. Similarity = same layout type plus shared colours. */
export function similar(country, all) {
  const key = c => c.f.c.map(x => x.toUpperCase()).sort().join('|');
  const k = key(country);
  return all
    .filter(c => c.n !== country.n)
    .map(c => {
      let s = 0;
      if (c.f.t === country.f.t) s += 3;
      if (key(c) === k) s += 6;
      else {
        const set = new Set(country.f.c.map(x => x.toUpperCase()));
        s += c.f.c.filter(x => set.has(x.toUpperCase())).length;
      }
      return { c, s };
    })
    .sort((a, b) => b.s - a.s)
    .map(x => x.c);
}

export function flagSVG(f, w = 108, h = 72) {
  const r = (x, y, ww, hh, fill) =>
    `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="${fill}"/>`;
  let inner = '';
  if (f.t === 'v' || f.t === 'h') {
    const wts = f.w || f.c.map(() => 1);
    const total = wts.reduce((a, b) => a + b, 0);
    let off = 0;
    f.c.forEach((col, i) => {
      const size = (f.t === 'v' ? w : h) * wts[i] / total;
      inner += f.t === 'v' ? r(off, 0, size + 0.5, h, col) : r(0, off, w, size + 0.5, col);
      off += size;
    });
  } else if (f.t === 'circle') {
    inner = r(0, 0, w, h, f.c[0]) +
      `<circle cx="${w / 2}" cy="${h / 2}" r="${h * 0.28}" fill="${f.c[1]}"/>`;
  } else if (f.t === 'cross') {
    const bar = h * 0.22, cx = w * 0.36;
    inner = r(0, 0, w, h, f.c[0]) +
      r(cx - bar / 2, 0, bar, h, f.c[1]) + r(0, h / 2 - bar / 2, w, bar, f.c[1]);
  } else if (f.t === 'swiss') {
    const s = Math.min(w, h), x0 = (w - s) / 2, bar = s * 0.2;
    inner = r(x0, 0, s, s, f.c[0]) +
      r(x0 + s / 2 - bar / 2, s * 0.2, bar, s * 0.6, f.c[1]) +
      r(x0 + s * 0.2, s / 2 - bar / 2, s * 0.6, bar, f.c[1]);
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" ` +
         `preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${inner}` +
         `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" fill="none" ` +
         `stroke="rgba(255,255,255,.18)"/></svg>`;
}
