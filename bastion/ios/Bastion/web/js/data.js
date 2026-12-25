// Keepfall — the content: materials, the siege squad, banners, the lords of
// the campaign and their castles. Castles are drawn as text, front facing
// right (the left castle); the right-hand castle is the same text mirrored.
import { mulberry32, tools } from './rng.js';

export const COLS = 24, ROWS = 40, GROUND = 33;   // first dirt row on flat land
export const G = 30;                               // gravity, cells / s²
export const VMAX = 34;                            // launch speed at full pull

export const MAT = {
  wood:  { hp: 2, name: 'Wood' },
  stone: { hp: 4, name: 'Stone' },
  iron:  { hp: 8, name: 'Iron' },
  dirt:  { hp: 2, name: 'Earth', terrain: true },
  rock:  { hp: 999, name: 'Bedrock', terrain: true, solid: true },
  keep:  { hp: 999, name: 'Keep' }
};

/* The siege squad. cd = turns of rest after use; cost = coins to recruit. */
export const UNITS = [
  { id: 'catapult', name: 'Catapult', cost: 0,   cd: 0, wind: 1.0, speed: 1.0,
    blurb: 'A stone that bursts a small crater.' },
  { id: 'volley',   name: 'Archers',  cost: 0,   cd: 0, wind: 1.4, speed: 1.02,
    blurb: 'Five arrows. Splinters wood, chips stone.' },
  { id: 'mason',    name: 'Mason',    cost: 0,   cd: 2, wind: 0.8, speed: 0.95,
    blurb: 'Throws a crate that becomes a stone wall.' },
  { id: 'bomb',     name: 'Bomber',   cost: 120, cd: 2, wind: 0.5, speed: 0.92,
    blurb: 'Bounces once, then a big blast.' },
  { id: 'ram',      name: 'Iron Ram', cost: 220, cd: 1, wind: 0.4, speed: 1.0,
    blurb: 'Punches straight through four blocks.' },
  { id: 'firepot',  name: 'Firepot',  cost: 320, cd: 2, wind: 1.0, speed: 0.98,
    blurb: 'Sets wood alight. Fire spreads each turn.' },
  { id: 'cluster',  name: 'Scatter',  cost: 450, cd: 1, wind: 1.0, speed: 1.0,
    blurb: 'Splits in three at the top of its arc.' }
];
export const unitById = id => UNITS.find(u => u.id === id);
export const STARTERS = ['catapult', 'volley', 'mason'];

/* Banners: the colour of your roofs, keep trim, flag and shot trail. */
export const BANNERS = [
  { id: 'royal',    name: 'Royal',     price: 0,   main: '#3B6FD8', dark: '#284E9E', light: '#8FB2F5', trail: '#FFFFFF' },
  { id: 'crimson',  name: 'Crimson',   price: 100, main: '#D8433B', dark: '#9C2A25', light: '#F5958F', trail: '#FFD2C9' },
  { id: 'forest',   name: 'Forest',    price: 160, main: '#2E9D62', dark: '#1D6B42', light: '#8EDDB1', trail: '#D9FFE8' },
  { id: 'sun',      name: 'Sunflower', price: 240, main: '#F0B323', dark: '#B07E0C', light: '#FFE08A', trail: '#FFF4C6' },
  { id: 'plum',     name: 'Plum',      price: 320, main: '#8D4FC9', dark: '#5F3192', light: '#CDA9F2', trail: '#F0E2FF' },
  { id: 'frost',    name: 'Frost',     price: 420, main: '#5CC8E6', dark: '#2F8CA8', light: '#C2EFFA', trail: '#E8FBFF' },
  { id: 'ember',    name: 'Ember',     price: 540, main: '#F2742B', dark: '#AE4A12', light: '#FFB98A', trail: '#FFE0C2', sparks: true },
  { id: 'gilded',   name: 'Gilded',    price: 700, main: '#2B2B3A', dark: '#16161F', light: '#E8C25A', trail: '#FFE38A', gold: true }
];
export const bannerById = id => BANNERS.find(b => b.id === id) || BANNERS[0];
const ENEMY_BANNERS = ['crimson', 'plum', 'forest', 'sun', 'ember', 'frost'];

/* --------------------------------------------------------------- castles */
// w wood · s stone · i iron · K keep (2×2) · . empty
const BP = {
  home1: ['.s.s....',
          '.sss....',
          '.sss.w..',
          '.KKs.w..',
          '.KKs.ww.',
          'sssswwww'],
  home2: ['.s.s.s..',
          '.sssss..',
          '.sss.s..',
          '.KKs.sw.',
          '.KKs.sw.',
          'ssssssww'],
  home3: ['.s.s.s..',
          '.sssss..',
          '.sis.s..',
          '.KKis.w.',
          '.KKis.w.',
          'iissssww'],
  hut:   ['.ww.....',
          '.ww.....',
          'wKKw....',
          'wKKw.w..',
          'wwwwww..'],
  cottage: ['.w......',
            '.ww.w...',
            '.www.w..',
            '.KKw.w..',
            '.KKwww..',
            'wwwwwww.'],
  tower: ['.s......',
          '.s......',
          '.ss.....',
          '.ww.w...',
          '.KK.w...',
          '.KK.ww..',
          '.sswww..'],
  woodfort: ['w.w.w...',
             'wwwww...',
             'wwwww.w.',
             'wKKww.w.',
             'wKKwwww.',
             'wwwwwww.'],
  stonekeep: ['.s.s....',
              '.sss.s..',
              '.sss.s..',
              '.KKs.s..',
              '.KKs.ss.',
              'ssssss..'],
  twin: ['s....s..',
         's....s..',
         'ss...ss.',
         'ss...ss.',
         'sKKwwss.',
         'sKKwwss.',
         'sssssss.'],
  bridge: ['..s..s..',
           '..ssss..',
           '..s..s..',
           '..s..s..',
           '.KK..sw.',
           '.KK..sw.',
           'ssssssw.'],
  citadel: ['.i......',
            '.ii.....',
            '.ii..s..',
            '.KKiss..',
            '.KKiss..',
            'issssss.'],
  ironhall: ['i.i.....',
             'iiii....',
             'iKKi.s..',
             'iKKi.ss.',
             'iiiisss.'],
  fortress: ['s.s.s.s.',
             'sssssss.',
             's.s.s.s.',
             'sKKiwws.',
             'sKKiwws.',
             'iiiiiii.',
             'ss.ss.s.']
};
const CH = { w: 'wood', s: 'stone', i: 'iron', K: 'keep' };
export function blueprint(name) { return BP[name].map(row => [...row].map(ch => CH[ch] || null)); }

/** A procedural castle, built column by column from the ground so that every
 *  block stands on something. power ~ 0..14 sets height and materials. */
export function genCastle(rng, power) {
  const T = tools(rng);
  const w = 8, keepLift = T.chance(0.5) ? 1 : 0;
  const pIron = Math.min(0.34, 0.04 + power * 0.022), pWood = Math.max(0.12, 0.5 - power * 0.03);
  const mat = () => { const r = rng(); return r < pIron ? 'iron' : r < pIron + pWood ? 'wood' : 'stone'; };
  const heights = [];
  const base = keepLift + 2;                 // keep occupies rows base..base+1 (from the ground)
  for (let c = 0; c < w; c++) {
    let h;
    if (c === 0) h = T.i(base, base + 3);
    else if (c === 1 || c === 2) h = base + 2 + T.i(0, 2);
    else if (c === 7) h = T.chance(0.4) ? T.i(1, 2) : 0;
    else h = T.i(2, Math.min(7, 3 + Math.floor(power / 3))) + (c === 3 ? 1 : 0);
    heights.push(h);
  }
  const H = Math.max(...heights) + 1;
  const grid = Array.from({ length: H }, () => Array(w).fill(null));
  for (let c = 0; c < w; c++) {
    for (let k = 0; k < heights[c]; k++) {
      const r = H - 1 - k;
      grid[r][c] = mat();
    }
  }
  // the keep, with at least one block under it
  for (let dr = 0; dr < 2; dr++) for (let dc = 0; dc < 2; dc++) grid[H - 1 - keepLift - dr][1 + dc] = 'keep';
  if (keepLift) { grid[H - 1][1] = grid[H - 1][1] || 'stone'; grid[H - 1][2] = grid[H - 1][2] || 'stone'; }
  // the front wall is never wood above power 6
  if (power > 6) for (let r = 0; r < H; r++) if (grid[r][3] === 'wood') grid[r][3] = 'stone';
  // trim empty rows on top
  while (grid.length && grid[0].every(x => !x)) grid.shift();
  return grid;
}

/* ----------------------------------------------------------------- lords */
// Aim error is written in degrees for a field about 21 columns wide.
const ERR_SCALE = 1.3;
const HAND = [
  { lord: 'Baron Bramble',  castle: 'hut',       home: 'home1', keep: 6,  err: 9.0, units: ['catapult'],                     wind: 0, hill: 2, shape: 'mound' },
  { lord: 'Lady Wren',      castle: 'cottage',   home: 'home1', keep: 7,  err: 7.6, units: ['catapult', 'volley'],           wind: 2, hill: 3, shape: 'mound' },
  { lord: 'Sir Pumpkin',    castle: 'tower',     home: 'home1', keep: 8,  err: 6.6, units: ['catapult', 'volley'],           wind: 3, hill: 4, shape: 'twin' },
  { lord: 'Countess Ivy',   castle: 'woodfort',  home: 'home2', keep: 8,  err: 6.0, units: ['catapult', 'firepot'],          wind: 3, hill: 5, shape: 'mound' },
  { lord: 'Duke Mortar',    castle: 'stonekeep', home: 'home2', keep: 9,  err: 5.5, units: ['catapult', 'bomb'],             wind: 4, hill: 4, shape: 'ridge' },
  { lord: 'Old Magnus',     castle: 'twin',      home: 'home2', keep: 10, err: 5.0, units: ['catapult', 'bomb', 'mason'],    wind: 4, hill: 6, shape: 'twin' },
  { lord: 'The Twin Earls', castle: 'bridge',    home: 'home2', keep: 10, err: 4.6, units: ['cluster', 'catapult', 'volley'], wind: 5, hill: 5, shape: 'valley' },
  { lord: 'Queen Hazel',    castle: 'citadel',   home: 'home3', keep: 11, err: 4.3, units: ['bomb', 'ram', 'mason'],         wind: 5, hill: 7, shape: 'mound' },
  { lord: 'Lord Grimsby',   castle: 'ironhall',  home: 'home3', keep: 12, err: 4.3, units: ['ram', 'cluster', 'firepot'],    wind: 6, hill: 6, shape: 'ridge' },
  { lord: 'The Iron Abbot', castle: 'fortress',  home: 'home3', keep: 12, err: 4.1, units: ['bomb', 'ram', 'cluster', 'mason'], wind: 6, hill: 7, shape: 'twin' }
];
const TITLES = ['Baron', 'Lady', 'Sir', 'Countess', 'Duke', 'Margrave', 'Dame', 'Lord', 'Abbess', 'Earl', 'Prince', 'Warden'];
const NAMES = ['Thistle', 'Gorse', 'Puddle', 'Hob', 'Marrow', 'Clover', 'Fennick', 'Badger', 'Quill', 'Rook', 'Turnip', 'Mallow',
               'Barley', 'Crumble', 'Wick', 'Pebbleton', 'Sorrel', 'Nettle', 'Gruff', 'Tansy'];
const SHAPES = ['mound', 'twin', 'ridge', 'valley', 'mesa'];

/** Level n (1-based). The AI's aim error falls, its squad grows and its castle
 *  hardens, but the error never drops below the floor where you stop being
 *  able to out-shoot it. */
export function levelDef(n) {
  const seed = 7717 + n * 2654435761;
  const rng = mulberry32(seed >>> 0);
  const T = tools(rng);
  if (n <= HAND.length) {
    const h = HAND[n - 1];
    return { n, ...h, err: h.err * ERR_SCALE, seed: seed >>> 0, banner: ENEMY_BANNERS[(n - 1) % ENEMY_BANNERS.length],
             enemy: blueprint(h.castle), mine: blueprint(h.home) };
  }
  const k = n - HAND.length;
  const power = Math.min(10, 6 + k * 0.2);
  const units = T.shuffle(UNITS.map(u => u.id).filter(id => id !== 'volley')).slice(0, 3);
  const out = {
    n, seed: seed >>> 0,
    lord: `${T.pick(TITLES)} ${T.pick(NAMES)}`,
    keep: Math.min(16, 12 + Math.floor(k / 6)),
    err: Math.max(3.2, 4.0 - k * 0.03) * ERR_SCALE,
    units, wind: Math.min(8, 5 + Math.floor(k / 6)), hill: T.i(3, 7), shape: T.pick(SHAPES),
    banner: T.pick(ENEMY_BANNERS), enemy: null, mine: null, home: 'mirror', myKeep: 12
  };
  // past the hand-made battles both sides build from the same plan, so the
  // only edge the lord has is a tougher keep — and its hand still shakes
  const plan = genCastle(rng, power);
  return { ...out, enemy: plan, mine: plan };
}

/** The daily siege: one castle that does not shoot back, the same wind for
 *  every shot for everyone, and three shots to choose from. Fewest shots wins. */
export function dailyDef(seed) {
  const rng = mulberry32(seed);
  const T = tools(rng);
  const pool = ['bomb', 'ram', 'cluster', 'firepot'];
  return { daily: true, seed, lord: 'The Daily Keep', keep: 8, err: 0, wind: 5, hill: T.i(3, 7), shape: T.pick(SHAPES),
           units: ['catapult', ...T.shuffle(pool).slice(0, 2)], banner: T.pick(ENEMY_BANNERS), enemy: genCastle(rng, 4.5), mine: blueprint('home2'), home: 'home2',
           shots: 8 };
}

export const MAX_ROUNDS = 14;     // after this the siege drags: both keeps crumble a little each round
