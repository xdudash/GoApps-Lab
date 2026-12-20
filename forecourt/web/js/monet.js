/* Adverts and purchases.

   In the iPhone app the page talks to native code through one message
   handler, `store`: AdMob shows the adverts and StoreKit sells the products,
   and the answers come back through window.ForecourtNative. In a browser —
   the web preview — there is no native side, so adverts are a three-second
   stand-in marked as a test and purchases are a test sheet: the game plays
   the same either way and nothing is ever charged outside the app.

   The rules the player can rely on:
   - an advert they did not ask for (an interstitial) never comes in the first
     ten minutes, never more than once every four minutes, only after a sale,
     and never at all once they have bought No Ads or the Dealer Pass;
   - every advert they do ask for (rewarded) is optional, and with the Dealer
     Pass the reward is given without one. */

/**
 * Version 1.0 ships without adverts: the AdMob account is not connected yet.
 * With this off there are no advert buttons, no adverts between sales, and
 * the shop sells only the investors. Turning it on brings all of it back.
 */
export const ADS_ON = false;

export const PRODUCTS = {
  noads:   { id: 'com.worldwork.forecourt.noads',          name: 'No Ads',
             blurb: 'No adverts between sales, ever. The ones you choose to watch stay.' },
  pass:    { id: 'com.worldwork.forecourt.pass',           name: 'Dealer Pass',
             blurb: 'No adverts at all, and every reward without watching one.' },
  small:   { id: 'com.worldwork.forecourt.investor.small', name: 'An investor',
             blurb: 'A month of what the business makes, or £20,000 to start.' },
  large:   { id: 'com.worldwork.forecourt.investor.large', name: 'A big investor',
             blurb: 'Four months of what the business makes, or £80,000 to start.' }
};
const BY_ID = Object.fromEntries(Object.entries(PRODUCTS).map(([k, p]) => [p.id, k]));

const handler = () => window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.store;
export const native = () => !!handler();

/* ------------------------------------------------------- entitlements */

const KEY = 'forecourt.entitlements';
let ent = { noads: false, pass: false };
try { ent = { ...ent, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* private mode */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(ent)); } catch (e) { /* ignore */ } };

export const hasPass = () => !!ent.pass;
export const adFree = () => !!(ent.noads || ent.pass);

let prices = {};
export const priceOf = key => prices[PRODUCTS[key].id] || null;

const listeners = new Set();
export const onChange = fn => listeners.add(fn);
const changed = () => listeners.forEach(fn => { try { fn(); } catch (e) { /* ignore */ } });

/* ------------------------------------------------------ native bridge */

let seq = 0;
const waiting = new Map();
function askNative(cmd, extra = {}) {
  return new Promise(resolve => {
    const id = ++seq;
    waiting.set(id, resolve);
    try { handler().postMessage({ cmd, id, ...extra }); }
    catch (e) { waiting.delete(id); resolve({ ok: false }); }
  });
}

window.ForecourtNative = {
  reply(id, data) {
    const r = waiting.get(id);
    if (r) { waiting.delete(id); r(data || {}); }
  },
  entitlements(e) {
    ent = { noads: !!(e && e.noads), pass: !!(e && e.pass) };
    keep(); changed();
  },
  prices(p) { prices = p || {}; changed(); },
  consent(c) { privacy = !!(c && c.optionsRequired); changed(); }
};

let privacy = false;
/** Whether Google says this person must be offered their ad-privacy choices again. */
export const privacyChoices = () => privacy;
export const openPrivacy = () => native() ? askNative('privacy') : Promise.resolve({ ok: true });

/* --------------------------------------------------------- the web stand-in */

function fakeAd(kind) {
  return new Promise(resolve => {
    const el = document.createElement('div');
    el.className = 'fake-ad';
    el.innerHTML = `<div class="fake-ad-box"><span>Advert · test</span>
      <b>${kind === 'rewarded' ? 'Your reward is on its way' : 'A word from our sponsors'}</b>
      <i class="fake-ad-bar"><em></em></i>
      <small>In the iPhone app a real advert plays here.</small></div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    setTimeout(() => { el.remove(); resolve({ ok: true, rewarded: kind === 'rewarded' }); },
      kind === 'rewarded' ? 3000 : 1800);
  });
}

/* ------------------------------------------------------------ adverts */

/**
 * An advert the player asked for. Resolves true when the reward is earned.
 * With the Dealer Pass there is no advert: the reward is simply given.
 */
export async function rewarded(placement) {
  if (hasPass()) return true;
  const r = native() ? await askNative('rewarded', { placement }) : await fakeAd('rewarded');
  return !!(r && r.rewarded);
}

const started = Date.now();
let lastInterstitial = 0;
let salesSince = 0;
/** Called after a sale. Shows an advert only if every rule above allows one. */
export function afterSale() {
  salesSince++;
  if (!ADS_ON || adFree()) return;
  const now = Date.now();
  if (now - started < 10 * 60 * 1000) return;
  if (now - lastInterstitial < 4 * 60 * 1000) return;
  if (salesSince < 2) return;
  lastInterstitial = now; salesSince = 0;
  if (native()) askNative('interstitial', { placement: 'sale' }); else fakeAd('interstitial');
}

/* ----------------------------------------------------------- purchases */

/** Resolves with { ok, key } once the App Store says the purchase went through. */
export async function purchase(key) {
  const p = PRODUCTS[key];
  if (!native()) {
    const ok = window.confirm(`Test purchase in the web preview: ${p.name}. Nothing is charged.`);
    if (ok && (key === 'noads' || key === 'pass')) { ent[key] = true; keep(); changed(); }
    return { ok, key };
  }
  const r = await askNative('buy', { product: p.id });
  return { ok: !!(r && r.ok), key: BY_ID[r && r.product] || key, pending: !!(r && r.pending) };
}

export async function restorePurchases() {
  if (!native()) return { ok: true, restored: adFree() };
  const r = await askNative('restore');
  return { ok: !!(r && r.ok), restored: adFree() };
}

/** Asks the app for prices and entitlements; safe to call more than once. */
export function nativeHello() { if (native()) askNative('hello'); }
