// Glaze — glazes (the cosmetic shop), the studio rooms levels are grouped in,
// and the mosaic each finished board turns into.

/** A glaze colours the trail and the bead. `tile(x, y, i)` gives a tile its
 *  colour; most glazes are one colour, a few shift across the board. */
export const SKINS = [
  { id: 'celadon',  name: 'Celadon',   price: 0,    note: 'Soft sage, the studio classic',
    base: '#9FD3B9', deep: '#5FA587', bead: '#E8FFF3' },
  { id: 'cobalt',   name: 'Cobalt',    price: 120,  note: 'Deep blue with a bright rim',
    base: '#8DB4F2', deep: '#3F6FC9', bead: '#EAF1FF' },
  { id: 'persimmon', name: 'Persimmon', price: 220, note: 'Warm orange, glossy',
    base: '#FFB089', deep: '#E46F45', bead: '#FFF0E6' },
  { id: 'rose',     name: 'Rose Quartz', price: 340, note: 'Pale pink with a blush edge',
    base: '#F7B5CB', deep: '#D2729A', bead: '#FFF0F5' },
  { id: 'honey',    name: 'Honey Ash', price: 480,  note: 'Golden ochre, runny and warm',
    base: '#F5D27A', deep: '#C99A2E', bead: '#FFF8E2' },
  { id: 'lavender', name: 'Lavender',  price: 640,  note: 'Cool violet, satin finish',
    base: '#C6B2F0', deep: '#8A6FD0', bead: '#F5F0FF' },
  { id: 'tenmoku',  name: 'Tenmoku',   price: 820,  note: 'Iron black with a rust break',
    base: '#6B4A3F', deep: '#2E1D18', bead: '#E9B98F', dark: true },
  { id: 'majolica', name: 'Majolica',  price: 1050, note: 'Every tile its own colour',
    shift: 'hue', base: '#F2B5A0', deep: '#C86F55', bead: '#FFFFFF' },
  { id: 'opal',     name: 'Opal',      price: 1400, note: 'Iridescent, shifts across the board',
    shift: 'opal', base: '#BFE6F0', deep: '#7FB5D9', bead: '#FFFFFF' }
];
export const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];

const hsl = (h, s, l) => `hsl(${((h % 360) + 360) % 360} ${s}% ${l}%)`;

/** Colour of one glazed tile: { top, edge }. */
export function tileColor(skin, x, y, w, h, i) {
  if (skin.shift === 'hue') {
    const h0 = (i * 47 + x * 13 + y * 29) % 360;
    return { top: hsl(h0, 72, 78), edge: hsl(h0, 48, 58) };
  }
  if (skin.shift === 'opal') {
    const h0 = 180 + 120 * Math.sin((x / Math.max(1, w)) * 2.4 + (y / Math.max(1, h)) * 1.7);
    return { top: hsl(h0, 66, 82), edge: hsl(h0, 42, 62) };
  }
  return { top: skin.base, edge: skin.deep };
}

/** Studio rooms: twenty boards each, each room with its own clay. */
export const ROOMS = [
  { name: 'Bisque Studio',  wall: '#C9B8E6', side: '#9A86C2', plate: '#3A2B47' },
  { name: 'Terracotta Court', wall: '#F4C7AE', side: '#C98E72', plate: '#46302A' },
  { name: 'Cobalt Bay',     wall: '#B9C9F2', side: '#8296C9', plate: '#2B3049' },
  { name: 'Ochre Terrace',  wall: '#F0D6A6', side: '#C4A26C', plate: '#463729' },
  { name: 'Rose Kiln',      wall: '#F3C1D0', side: '#C78CA0', plate: '#47293A' },
  { name: 'Raku Yard',      wall: '#D9CFC4', side: '#A79A8C', plate: '#3B332E' },
  { name: 'Opal Hall',      wall: '#C3E6EE', side: '#8BB7C2', plate: '#283C44' }
];
export const ROOM_SIZE = 20;
export const roomOf = n => ROOMS[Math.floor((Math.max(1, n) - 1) / ROOM_SIZE) % ROOMS.length];
export const roomIndex = n => Math.floor((Math.max(1, n) - 1) / ROOM_SIZE);

/* ------------------------------------------------------------- mosaics */
// When the last tile is glazed the board turns into a small mosaic. The shape
// and colours come from the level number, so each board has its own picture.
const PALETTES = [
  ['#FFB5A7', '#FCD5CE', '#F8EDEB', '#F9DCC4', '#FEC89A'],
  ['#CDB4DB', '#FFC8DD', '#FFAFCC', '#BDE0FE', '#A2D2FF'],
  ['#8ECAE6', '#219EBC', '#FFB703', '#FB8500', '#E9F5DB'],
  ['#F6BD60', '#F7EDE2', '#F5CAC3', '#84A59D', '#F28482'],
  ['#B8E0D2', '#D6EADF', '#EAC4D5', '#95B8D1', '#809BCE'],
  ['#FFADAD', '#FFD6A5', '#FDFFB6', '#CAFFBF', '#9BF6FF'],
  ['#F4F1DE', '#E07A5F', '#3D405B', '#81B29A', '#F2CC8F'],
  ['#E2ECE9', '#BEE1E6', '#F0EFEB', '#DFE7FD', '#CDDAFD'],
  ['#FEC5BB', '#FCD5CE', '#E8E8E4', '#D8E2DC', '#ECE4DB'],
  ['#9B5DE5', '#F15BB5', '#FEE440', '#00BBF9', '#00F5D4']
];
const SHAPES = ['rings', 'rays', 'diamond', 'waves', 'plaid', 'rose', 'tiles', 'sunset'];
export const SHAPE_NAMES = { rings: 'Ripple', rays: 'Sunburst', diamond: 'Diamond', waves: 'Tide',
  plaid: 'Plaid', rose: 'Bloom', tiles: 'Azulejo', sunset: 'Dusk' };

export function mosaicFor(id) {
  const pal = PALETTES[id % PALETTES.length];
  const shape = SHAPES[Math.floor(id / PALETTES.length) % SHAPES.length];
  return { pal, shape, name: SHAPE_NAMES[shape] };
}

/** Palette index of tile (x, y) on a w×h board for a mosaic. */
export function mosaicColor(m, x, y, w, h) {
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  const dx = x - cx, dy = y - cy;
  const r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const n = m.pal.length;
  let k;
  switch (m.shape) {
    case 'rings':   k = Math.floor(r / 1.5); break;
    case 'rays':    k = Math.floor((a + Math.PI) / (Math.PI / 6)); break;
    case 'diamond': k = Math.floor((Math.abs(dx) + Math.abs(dy)) / 1.6); break;
    case 'waves':   k = Math.floor((y + 1.4 * Math.sin(x * 0.8)) / 2); break;
    case 'plaid':   k = (Math.floor(x / 2) + 2 * Math.floor(y / 2)); break;
    case 'rose':    k = Math.floor((r - 1.6 * Math.cos(4 * a)) / 1.6) + 6; break;
    case 'tiles':   k = ((x % 3) === 1 && (y % 3) === 1) ? 0 : ((x + y) % 2 ? 1 : 2) + ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? 2 : 0); break;
    default:        k = Math.floor((y / Math.max(1, h)) * n * 1.3); break;
  }
  return m.pal[((k % n) + n) % n];
}
