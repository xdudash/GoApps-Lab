// Builds the game as one self-contained index.html.
//
// The modules are the real source of truth; this only concatenates them in
// dependency order and strips the import/export keywords, so the published
// page makes no sub-requests at all. A page that fetches eight scripts and a
// stylesheet has eight chances to come up blank on someone else's connection;
// a single file has none.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.join(here, '..', 'web');

// dependency order, deepest first
const ORDER = ['rng.js', 'data.js', 'valuation.js', 'cars.js', 'market.js',
               'art.js', 'audio.js', 'sim.js', 'app.js'];

/** Turns a module into plain script: no imports, no export keywords. */
function flatten(src, name) {
  let out = src
    // import ... from './x.js';  and  import './x.js';
    .replace(/^\s*import\s+[^;]*?from\s*['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*import\s*['"][^'"]+['"];?\s*$/gm, '')
    // export const/let/function/class  ->  const/let/function/class
    .replace(/^export\s+(const|let|var|function|async function|class)\b/gm, '$1')
    // export { a, b };
    .replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '');
  // a module namespace import (import * as Snd) becomes a plain object below
  return `/* ---- ${name} ---- */\n${out.trim()}\n`;
}

const parts = ORDER.map(f => flatten(fs.readFileSync(path.join(web, 'js', f), 'utf8'), f));

/** Top-level declarations, so a clash between two modules fails the build
 *  rather than the page. */
const declared = src => [...src.matchAll(/^(?:const|let|var|function|async function|class)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
const seen = new Map();
parts.slice(0, -1).forEach((src, i) => {
  for (const name of declared(src)) {
    if (seen.has(name)) {
      throw new Error(`"${name}" is declared in both ${seen.get(name)} and ${ORDER[i]}. `
        + 'Rename one of them: the bundle puts the library modules in one scope.');
    }
    seen.set(name, ORDER[i]);
  }
});

// `import * as Snd from './audio.js'` and the two others are namespaces the
// code calls through; rebuild them from the now-global functions.
const namespaces = `
/* ---- module namespaces, rebuilt after flattening ---- */
const Snd = { unlock, setEnabled, bidAgainst, bidYours, hammer, cash, walk, spanner, shutter, chime, tap };
const S = {
  MONTHS, STAFF, INSPECTION_FEE, VALET_FEE, ADVERT_TIERS, BASE_INTEREST, MAX_DEBT_MULT,
  SKILLS, SKILL_IDS, MAX_TIER, xpForLevel, tier, interestRate, debtMultiple, addXp, spendPoint,
  BADGES, checkBadges, FINANCE_COMMISSION, FINANCE_APR, FINANCE_TERM, monthly, setFinance,
  offerPx, netAsk,
  MILESTONES, BAY_COST, newGame, resume, today, district, slots, spareSlots, demand,
  retail, trade, netWorth, wages, dailyCost, startDay, openLot, auctionTick, auctionBid,
  auctionSettle, viewListing, offerPrivate, inspectCar, startRepair, valetCar, listCar,
  discloseAll, daysInStock, sellToTrade, condition, leadChance, endDay, counter, disclose,
  borrowRoom, repay, borrow, moveTo, addBay, hire, money, log, estimate, checkMilestone
};
`;

// app.js is wrapped: it declares names of its own (money, go, render) that
// would otherwise redeclare the library's. The library stays in the outer
// scope so the wrapper can see all of it.
const js = parts.slice(0, -1).join('\n') + namespaces
  + `\n/* ---- app.js, scoped ---- */\n(() => {\n${parts[parts.length - 1]}\n})();\n`;
const css = fs.readFileSync(path.join(web, 'css', 'style.css'), 'utf8');
let html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');

html = html
  .replace('<link rel="stylesheet" href="css/style.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="js/app.js"></script>', `<script type="module">\n${js}\n</script>`);

const out = path.join(here, '..', 'build');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log(`one file, ${(html.length / 1024).toFixed(0)} KB, at build/index.html`);
