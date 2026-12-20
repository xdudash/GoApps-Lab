/* Builds the game as one self-contained index.html.

   The modules under web/js are the source of truth; this concatenates them in
   dependency order and strips the import/export keywords, so the published
   page makes no sub-requests at all. A page that fetches a dozen scripts and a
   stylesheet has a dozen chances to come up blank on somebody else's
   connection; a single file has none.

   Namespace objects (`import * as S from './sim.js'`) are rebuilt from the
   exports each module actually declares, read out of the source. An earlier
   version of this file kept that list by hand, which went stale the moment a
   function was added and failed at runtime rather than at build time.
*/

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.join(here, '..', 'web');

/** Deepest first: a module may only use what is already above it. */
const ORDER = ['rng.js', 'data.js', 'kit.js', 'spec.js', 'valuation.js', 'cars.js',
               'market.js', 'world.js', 'clock.js', 'skills.js', 'history.js', 'empire.js',
               'art.js', 'audio.js', 'monet.js', 'sim.js', 'app.js'];

/** Which namespace object each module is imported as, where it is. */
const NAMESPACE = {
  'sim.js': 'S', 'skills.js': 'K', 'clock.js': 'C', 'audio.js': 'Snd', 'empire.js': 'E', 'monet.js': 'Pay'
};

/**
 * Everything a module exports, however it says so, as the pair of names that
 * matters: what the outside calls it, and what it is called in here. They
 * differ for `export { C as clock }`, and writing a bare `clock` into the
 * namespace object would reference a variable that does not exist.
 */
function exportsOf(src) {
  const pairs = new Map();
  for (const m of src.matchAll(/^export\s+(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm))
    pairs.set(m[1], m[1]);
  for (const block of src.matchAll(/^\s*export\s*\{([^}]*)\}/gm)) {
    for (const piece of block[1].split(',')) {
      const bits = piece.trim().split(/\s+as\s+/).map(x => x.trim());
      if (!bits[0]) continue;
      pairs.set(bits[1] || bits[0], bits[0]);
    }
  }
  return [...pairs].filter(([outside]) => outside);
}

/** What a module declares at the top level, to catch two modules clashing. */
const declaredIn = src =>
  [...src.matchAll(/^(?:export\s+)?(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)]
    .map(m => m[1]);

/** Turn a module into plain script: no imports, no export keywords. */
function flatten(src, name) {
  const out = src
    .replace(/^\s*import\s+[^;]*?from\s*['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*import\s*['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+(const|let|var|function|async function|class)\b/gm, '$1')
    .replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '');
  return `/* ---- ${name} ---- */\n${out.trim()}\n`;
}

const sources = Object.fromEntries(
  ORDER.map(f => [f, fs.readFileSync(path.join(web, 'js', f), 'utf8')]));
const parts = ORDER.map(f => flatten(sources[f], f));
const lib = ORDER.slice(0, -1);

/* Two modules declaring the same top-level name would silently shadow each
   other once flattened into one scope, so the build stops instead. */
const seen = new Map();
lib.forEach(f => {
  for (const name of declaredIn(sources[f])) {
    if (seen.has(name)) {
      throw new Error(`"${name}" is declared in both ${seen.get(name)} and ${f}. `
        + 'Rename one: the bundle puts every library module in one scope.');
    }
    seen.set(name, f);
  }
});

/* The namespace objects, built from what each module really exports. A name
   re-exported from elsewhere is already in scope, so listing it is enough. */
/* In the order the modules themselves come in: `S` holds a reference to `C`,
   so `C` has to exist by the time `S` is built. */
const namespaces = Object.entries(NAMESPACE)
  .sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]))
  .map(([file, as]) => {
    const fields = exportsOf(sources[file])
      .filter(([outside]) => outside !== as)
      .map(([outside, inside]) => outside === inside ? outside : `${outside}: ${inside}`);
    return `const ${as} = { ${fields.join(', ')} };`;
  }).join('\n');

/* app.js declares names of its own (money, go, render) that would otherwise
   redeclare the library's, so it is wrapped. The library stays in the outer
   scope, where the wrapper can still see all of it. */
const js = parts.slice(0, -1).join('\n')
  + `\n/* ---- module namespaces, rebuilt from each module's exports ---- */\n${namespaces}\n`
  + `\n/* ---- app.js, in a scope of its own ---- */\n(() => {\n${parts[parts.length - 1]}\n})();\n`;

const css = fs.readFileSync(path.join(web, 'css', 'style.css'), 'utf8');
let html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
html = html
  .replace('<link rel="stylesheet" href="css/style.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="js/app.js"></script>', `<script type="module">\n${js}\n</script>`);

const out = path.join(here, '..', 'build');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log(`one file, ${Math.round(html.length / 1024)} KB, at build/index.html`);
