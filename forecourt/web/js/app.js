/* The screen.

   Eight tabs, a few pushed screens behind them, and one rule: nothing in here
   decides anything. Every number shown is asked of sim.js, and every button
   calls into it. If a figure looks wrong, it is wrong in the model, which is
   where it can be tested. */

import * as S from './sim.js';
import * as K from './skills.js';
import * as C from './clock.js';
import { KIT_BY_ID, GROUPS, headlineKit } from './kit.js';
import { specLine, shortSpec, gearboxOf, driveOf, fuelOf, powerOf } from './spec.js';
import { paintCar } from './art.js';
import * as Snd from './audio.js';
import * as Pay from './monet.js';
import { carTitle, carName } from './cars.js';
import { FAULT_BY_ID, SEGMENTS } from './data.js';
import { summarise, mileageCheck } from './history.js';
import { movers } from './market.js';

const $ = id => document.getElementById(id);
const qsa = sel => [...document.querySelectorAll(sel)];
const money = S.money;
const Em = S.empire;
const big = n => Math.abs(n) >= 1e6 ? Em.bigMoney(n) : money(n);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const SAVE = 'forecourt.v2';
let G = null;

/** Where we are, and what we are looking at. */
const view = {
  tab: 'vehicles',
  deep: null,                 // 'listing' | 'car' | 'deal' | 'arrival'
  listingId: null, carId: null, leadId: null, arrivalId: null,
  bizTab: 'story', skillCat: 'buying', carTab: 'sale', browserSite: null,
  talk: [], pad: '', artCars: {}
};

/* ======================================================================
   Boot
   ====================================================================== */

let lastSold = -1;

function boot() {
  const saved = localStorage.getItem(SAVE);
  if (saved) {
    try { G = S.resume(JSON.parse(saved)); } catch { G = null; }
  }
  if (!G) { G = S.newGame(); showIntro(); } else { $('intro').hidden = true; }
  wireTabs();
  wireIntro();
  $('tSkip').onclick = skipSheet;
  $('tClock').onclick = skipSheet;
  go(view.tab);
  setInterval(save, 8000);
  window.addEventListener('beforeunload', save);
  Pay.onChange(() => { if ($('sheetWrap').hidden) render(); });
  Pay.nativeHello();
  window.__game = { get G() { return G; }, S, K, C, go, render, view, Pay };
}

function save() {
  try { localStorage.setItem(SAVE, JSON.stringify(G)); } catch { /* full, never mind */ }
}

function wireTabs() {
  qsa('#tabs button').forEach(b => b.onclick = () => { Snd.tap(); go(b.dataset.tab); });
}

/**
 * Five tabs, and the screens that used to be tabs of their own now live one
 * tap inside them: staff and the ProShop under Business, skills under You.
 * Anything that still asks for one of them by name lands on the right tab
 * with that screen pushed on top, so nothing calling go() had to change.
 */
const SUB_OF = { hr: 'business', shop: 'business', skills: 'profile' };
export function go(tab, deep = null) {
  if (deep) { view.deep = deep; }
  else if (SUB_OF[tab]) { view.tab = SUB_OF[tab]; view.deep = tab; }
  else { view.tab = tab; view.deep = null; }
  render();
}
/** One page of the business, pushed over the Business tab. */
function openBiz(id) { view.tab = 'business'; view.deep = 'biz'; view.bizTab = id; render(); }

function back() { view.deep = null; view.talk = []; render(); }

/* ======================================================================
   The frame
   ====================================================================== */

function render() {
  renderTop();
  const showing = view.deep ? `s-${view.deep}` : `s-${view.tab}`;
  qsa('.screen').forEach(el => el.classList.toggle('on', el.id === showing));
  qsa('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === view.tab));

  if (view.deep === 'listing') renderListing();
  else if (view.deep === 'car') renderCar();
  else if (view.deep === 'deal') renderDeal();
  else if (view.deep === 'arrival') renderArrival();
  else if (view.deep === 'biz') renderBizPage();
  else if (view.deep === 'hr' || view.deep === 'shop' || view.deep === 'skills') {
    ({ hr: renderHR, shop: renderShop, skills: renderSkills })[view.deep]();
    const body = $(`${view.deep}Body`);
    body.insertAdjacentHTML('afterbegin',
      `<button class="back" id="${view.deep}Back">${SUB_OF[view.deep] === 'profile' ? 'You' : 'Business'}</button>`);
    $(`${view.deep}Back`).onclick = back;
  }
  else ({
    phone: renderPhone, vehicles: renderVehicles, business: renderBusiness,
    hr: renderHR, skills: renderSkills, browser: renderBrowser,
    shop: renderShop, profile: renderProfile
  })[view.tab]();

  const toStory = () => { Snd.tap(); openBiz('story'); };
  if ($('storyGo')) $('storyGo').onclick = toStory;
  if ($('toSkillsP')) $('toSkillsP').onclick = () => { Snd.tap(); go('skills'); };
  wireAds();
  if (G.stats.sold > lastSold) { if (lastSold >= 0) Pay.afterSale(); }
  lastSold = G.stats.sold;
  nativise();
  maybeLetter();
  const scroll = document.querySelector('.screen.on .scroll');
  if (scroll && view.keepScroll) { scroll.scrollTop = view.keepScroll; view.keepScroll = 0; }
  paintAll();
}

/**
 * Makes whatever was just rendered behave like a phone screen.
 *
 * Every screen renders its own HTML, back button and buttons included. This
 * runs afterwards and moves the back button into a navigation bar at the top
 * and anything marked `data-dock` into an action bar at the bottom, so the one
 * thing a screen is for is always under the thumb rather than at the end of a
 * page the player has to scroll to find. Nodes are moved, not copied, so the
 * handlers the screen attached come with them.
 */
function nativise() {
  const sec = document.querySelector('.screen.on');
  if (!sec) return;
  const body = sec.querySelector('.scroll');
  let nav = sec.querySelector(':scope > .nav');
  if (!nav) { nav = document.createElement('div'); nav.className = 'nav'; sec.insertBefore(nav, body); }
  let act = sec.querySelector(':scope > .actionbar');
  if (!act) { act = document.createElement('div'); act.className = 'actionbar'; sec.appendChild(act); }
  nav.innerHTML = ''; act.innerHTML = '';

  const backBtn = body.querySelector(':scope > .back');
  if (backBtn) {
    const named = body.querySelector('.hero h2, :scope > .person b, :scope > h1.page');
    nav.appendChild(backBtn);
    const t = document.createElement('b');
    t.className = 'nav-title';
    t.textContent = named ? named.textContent : '';
    nav.appendChild(t);
    const sp = document.createElement('span'); sp.className = 'nav-spacer'; nav.appendChild(sp);
    // the title arrives in the bar once the big one has scrolled away, as on iOS
    const onScroll = () => nav.classList.toggle('titled', body.scrollTop > 56);
    body.onscroll = onScroll; onScroll();
  } else {
    body.onscroll = null;
  }
  nav.hidden = !backBtn;
  sec.classList.toggle('navved', !!backBtn && !sec.classList.contains('deep'));

  const docked = [...body.querySelectorAll('[data-dock]')];
  docked.forEach(el => act.appendChild(el));
  act.hidden = !docked.length;
  sec.classList.toggle('has-act', docked.length > 0);
  document.body.classList.toggle('in-deep', !!view.deep);
}

/** A drawn icon, to stand where an emoji used to. */
const glyph = name => `<i class="glyph-ic gi-${name}"></i>`;

function renderTop() {
  const resting = S.restingUntil(G);
  const open = C.isOpen(G.clock) && !resting;
  $('tTime').textContent = C.clockFace(G.clock);
  $('tDate').textContent = resting ? `Shut · ${resting}d` : C.dateLine(G.clock).replace(/, \d{4}$/, '');
  $('tClock').className = 'clock ' + (resting ? 'shut' : open ? 'open' : '');
  $('tCash').textContent = Math.abs(G.cash) >= 1e7 ? big(G.cash) : money(G.cash);
  $('tCash').style.color = G.cash < 0 ? 'var(--bad)' : '';
  $('tRep').textContent = Math.round(G.rep);
  $('tStock').textContent = `${G.stock.length}/${S.slots(G)} cars`;

  const waiting = G.leads.filter(l => !l.done).length;
  $('dPhone').classList.toggle('on', waiting > 0);
  $('dVehicles').classList.toggle('on', G.incoming.some(i => i.here));
  const affordable = K.SKILLS.some(s => (G.skills[s.id] || 0) < K.MAX_LEVEL
    && G.cash >= K.levelCost(s, G.skills[s.id] || 0));
  $('dProfile').classList.toggle('on', affordable || (G.tasks || []).some(t => t.done >= t.need && !t.paid));
  const E = G.empire;
  $('dBusiness').classList.toggle('on', E.branches.some(b => !b.manager)
    || (!E.finished && Em.monthsLeft(G) <= 1));
}

/* ======================================================================
   Time
   ====================================================================== */

function runTime(hours, why) {
  const { events } = S.tick(G, hours);
  save();
  const arrived = events.filter(e => e.kind === 'arrived').length;
  const leads = events.filter(e => e.kind === 'lead').length;
  const bits = [];
  if (leads) bits.push(`${leads} ${leads === 1 ? 'enquiry' : 'enquiries'}`);
  if (arrived) bits.push(`${arrived} ${arrived === 1 ? 'car' : 'cars'} arrived`);
  const month = events.find(e => e.kind === 'month');
  if (month) bits.push(`bills ${money(month.bills)}`);
  const report = events.find(e => e.kind === 'report');
  if (report) bits.push(`group ${report.report.total >= 0 ? '+' : ''}${big(report.report.total)}`);
  const closed = events.find(e => e.kind === 'chapter');
  if (closed) { Snd.hammer(true); bits.unshift(`${closed.done.title} — done`); }
  if (events.some(e => e.kind === 'late')) bits.unshift('Chapter missed — Crane moves in');
  if (report && why === 'month') view.showReport = true;
  if (bits.length) toast(bits.join(' · '), leads || closed ? 'good' : '');
  if (events.some(e => e.kind === 'over')) toast('That is the end of it.', 'bad');
  render();
  if (view.showReport && !G.empire.letter && $('sheetWrap').hidden) { view.showReport = false; reportSheet(); }
  return events;
}

/** Hours to midnight on the last day of the month, and a minute past. */
function untilMonth() {
  const c = G.clock;
  const days = C.monthLength(c.year, c.month) - c.day;
  return days * 24 + (24 - c.hour - (c.minute || 0) / 60) + 0.1;
}

function skipSheet() {
  const open = C.untilOpen(G.clock), close = C.untilClose(G.clock);
  const soonest = G.incoming.filter(i => !i.here)
    .map(i => i.arriveAt - C.stamp(G.clock)).sort((a, b) => a - b)[0];
  const rows = [];
  if (C.isOpen(G.clock)) rows.push(['Until closing time', close]);
  rows.push([C.isOpen(G.clock) ? 'Until tomorrow morning' : 'Until the gate opens', open]);
  rows.push(['An hour', 1], ['Four hours', 4]);
  if (soonest > 0) rows.push(['Until the next car lands', soonest + 0.1]);
  if (G.empire.branches.length || G.empire.crane.bought) rows.push(['To the 1st of next month', untilMonth(), 'month']);
  sheet(`<h3>Skip time</h3>
    <p class="sheet-sub">Nothing happens on a forecourt while you are standing still, so
      moving the clock is how enquiries come in and cars turn up. You still wear out.</p>
    ${rows.map(([label, h, why]) => `<button class="ghost" data-skip="${h}" data-why="${why || ''}">
      ${label} <b style="float:right;font-weight:800">${C.span(Math.max(0.25, h))}</b></button>`).join('')}`);
  qsa('[data-skip]').forEach(b => b.onclick = () => {
    closeSheet(); runTime(Math.max(0.25, +b.dataset.skip), b.dataset.why);
  });
}

/* ======================================================================
   Phone — the people who have rung up
   ====================================================================== */

function renderPhone() {
  const live = G.leads.filter(l => !l.done);
  const past = G.leads.filter(l => l.done).slice(0, 6);
  $('phoneBody').innerHTML = `
    <h1 class="page">Enquiries</h1>
    <p class="sub-line">People only ring while the gate is open and there is something
      up for sale with a price on it.</p>
    ${live.length ? live.map(l => leadRow(l)).join('') : `
      <div class="empty"><div class="glyph">${glyph('phone')}</div><b>Nobody has rung.</b>
        <p>Put a car up with a sensible price on it, then let some time pass.</p></div>`}
    ${past.length ? `<div class="card-h" style="margin-top:16px">Earlier</div>
      ${past.map(l => leadRow(l, true)).join('')}` : ''}`;
  qsa('[data-lead]').forEach(b => b.onclick = () => {
    view.leadId = b.dataset.lead; view.talk = []; Snd.tap(); go(null, 'deal');
  });
}

function leadRow(l, old = false) {
  const car = G.stock.find(c => c.id === l.carId);
  const name = car ? carTitle(car) : 'a car you have sold';
  const state = l.state === 'sold' ? '<span class="tag good">Sold</span>'
    : l.state === 'walked' ? '<span class="tag bad">Walked</span>' : '';
  return `<button class="car-row" ${old ? '' : `data-lead="${l.id}"`} ${old ? 'disabled' : ''}>
    <div class="face">${esc(l.who[0])}</div>
    <div class="car-main">
      <div class="car-name">${esc(l.who)}</div>
      <div class="car-spec">${esc(l.type.name)} · ${esc(name)}</div>
      <div class="car-meta">
        ${state}
        ${l.px ? '<span class="tag info">Part-exchange</span>' : ''}
        ${l.finance ? '<span class="tag accent">Wants finance</span>' : ''}
        ${l.spotted.length && !old ? '<span class="tag warn">Looking closely</span>' : ''}
      </div>
    </div>
    ${old ? '' : `<div class="car-price"><b>${money(l.offer)}</b><span>offered</span></div>`}
  </button>`;
}

/* ======================================================================
   Vehicles — what you own and what is on its way
   ====================================================================== */

function renderVehicles() {
  const here = G.incoming.filter(i => i.here);
  const coming = G.incoming.filter(i => !i.here);
  const inBay = G.stock.filter(c => c.repairing);
  const up = G.stock.filter(c => c.ask && !c.repairing);
  const idle = G.stock.filter(c => !c.ask && !c.repairing);

  $('vehiclesBody').innerHTML = `
    <h1 class="page">Vehicles</h1>
    ${S.restingUntil(G) ? `<div class="card shut-card"><div class="card-h">The gate is shut <b>${S.restingUntil(G)} day${S.restingUntil(G) > 1 ? 's' : ''}</b></div>
      <p class="ch-p">Too many long days. You cannot face it, and nobody gets through a locked gate.</p>
      ${adBtn('adRest', 'Take a proper day off', 'Open again in the morning, stress gone')}</div>` : ''}
    ${G.empire.chapter >= 1 ? storyLine() : stepsCard(true) || storyLine()}
    <div class="figures">
      <div><b>${G.stock.length}/${S.slots(G)}</b><span>on the pitch</span></div>
      <div><b class="${up.length ? 'good' : ''}">${up.length}</b><span>for sale</span></div>
      <div><b>${coming.length}</b><span>on the way</span></div>
      <div><b>${money(S.stockValue(G))}</b><span>at trade</span></div>
    </div>

    ${here.length ? `<div class="card-h">Waiting to be taken in</div>
      ${here.map(i => `<button class="car-row" data-arrive="${i.id}">
        <canvas class="car-art" data-art="in:${i.car.id}"></canvas>
        <div class="car-main">
          <div class="car-name">${esc(carTitle(i.car))}</div>
          <div class="car-spec">Arrived from ${esc(i.from.name)}</div>
          <div class="car-meta"><span class="tag accent">Look it over</span></div>
        </div>
      </button>`).join('')}` : ''}

    ${coming.length ? `<div class="card-h">On the way</div>
      ${coming.map(i => {
        const left = Math.max(0, i.arriveAt - C.stamp(G.clock));
        return `<div class="car-row" style="cursor:default">
          <canvas class="car-art" data-art="in:${i.car.id}"></canvas>
          <div class="car-main">
            <div class="car-name">${esc(carTitle(i.car))}</div>
            <div class="car-spec">${esc(i.methodName)} from ${esc(i.from.name)}</div>
            <div class="meter"><i style="width:${(100 * (1 - left / Math.max(1, i.hours))).toFixed(0)}%"></i></div>
          </div>
          <div class="car-price"><b>${C.span(left)}</b><span>to go</span>
            ${left > 1 && Pay.ADS_ON ? `<button class="ad-mini" data-rush="${i.id}"><i class="ad-play"></i>Now</button>` : ''}</div>
        </div>`; }).join('')}` : ''}

    ${inBay.length ? `<div class="card-h">In the bay</div>
      ${inBay.map(c => {
        const left = Math.max(0, c.repairing.doneAt - C.stamp(G.clock));
        return `<button class="car-row" data-car="${c.id}">
          <canvas class="car-art" data-art="${c.id}"></canvas>
          <div class="car-main">
            <div class="car-name">${esc(carTitle(c))}</div>
            <div class="car-spec">${c.repairing.ids.length} ${c.repairing.ids.length === 1 ? 'job' : 'jobs'} · ${money(c.repairing.bill)}</div>
            <div class="meter"><i class="warn" style="width:${(100 * (1 - left / Math.max(1, c.repairing.doneAt - (c.repairing.doneAt - left)))).toFixed(0)}%"></i></div>
          </div>
          <div class="car-price"><b>${C.span(left)}</b><span>left</span></div>
        </button>`; }).join('')}` : ''}

    ${up.length ? `<div class="card-h">Up for sale</div>${up.map(carRow).join('')}` : ''}
    ${idle.length ? `<div class="card-h">Not up yet</div>${idle.map(carRow).join('')}` : ''}

    ${!G.stock.length && !G.incoming.length ? `
      <div class="empty"><div class="glyph">${glyph('car')}</div><b>Nothing on the pitch.</b>
        <p>An empty forecourt costs the same as a full one. Open the browser and find
          something worth having.</p>
        <button class="cta" id="toBrowser" style="max-width:260px;margin-inline:auto">
          <span class="cta-main">GO TO CARBAY</span></button></div>` : ''}`;

  wireSteps();
  qsa('[data-car]').forEach(b => b.onclick = () => { view.carId = +b.dataset.car; Snd.tap(); go(null, 'car'); });
  qsa('[data-arrive]').forEach(b => b.onclick = () => { view.arrivalId = b.dataset.arrive; Snd.tap(); go(null, 'arrival'); });
  if ($('toBrowser')) $('toBrowser').onclick = () => go('browser');
}

function carRow(c) {
  const est = S.estimatedProfit(G, c);
  const cond = S.condition(c);
  const days = S.daysInStock(G, c);
  return `<button class="car-row" data-car="${c.id}">
    <canvas class="car-art" data-art="${c.id}"></canvas>
    <div class="car-main">
      <div class="car-name">${esc(carTitle(c))}</div>
      <div class="car-spec">${esc(shortSpec(c))} · ${c.miles.toLocaleString()} mi</div>
      <div class="car-meta">
        <span class="tag ${cond > 70 ? 'good' : cond > 45 ? 'warn' : 'bad'}">${cond}% condition</span>
        ${c.photos ? '<span class="tag info">Photographed</span>' : '<span class="tag">No photos</span>'}
        ${c.knownFaults.length ? `<span class="tag warn">${c.knownFaults.length} to fix</span>` : ''}
        ${days > 21 ? `<span class="tag ${days > 45 ? 'bad' : 'warn'}">${days} days · ${
          money(S.soFar(G, c))} gone</span>` : ''}
      </div>
    </div>
    <div class="car-price">
      <b>${c.ask ? money(c.ask) : '—'}</b>
      <span class="${est >= 0 ? '' : ''}">${c.ask ? `${est >= 0 ? '+' : ''}${money(est)}` : 'not up'}</span>
    </div>
  </button>`;
}

/* ------------------------------------------------- one car, three tabs */

function renderCar() {
  const c = G.stock.find(x => x.id === view.carId);
  if (!c) { back(); return; }
  const cond = S.condition(c);
  const est = S.estimatedProfit(G, c);
  const cost = (c.bought ? c.bought.price + (c.bought.delivery || 0) : 0) + (c.reconSpent || 0);

  $('carBody').innerHTML = `
    <button class="back" id="carBack">Vehicles</button>
    <div class="hero">
      <h2>${esc(carTitle(c))}</h2>
      <div class="spec">${esc(specLine(c))}</div>
      <canvas class="car-art wide" data-art="${c.id}" data-seen="known"></canvas>
      <div class="figures" style="margin:0">
        <div><b class="${cond > 70 ? 'good' : cond > 45 ? 'warn' : 'bad'}">${cond}%</b><span>condition</span></div>
        <div><b>${c.miles.toLocaleString()}</b><span>miles</span></div>
        <div><b>${money(cost)}</b><span>stands you at</span></div>
      </div>
    </div>
    <div class="seg" id="carSeg">
      <button data-ct="service" class="${view.carTab === 'service' ? 'on' : ''}">Service</button>
      <button data-ct="sale" class="${view.carTab === 'sale' ? 'on' : ''}">Price &amp; Sale</button>
      <button data-ct="info" class="${view.carTab === 'info' ? 'on' : ''}">Info</button>
    </div>
    <div id="carTab"></div>`;

  $('carBack').onclick = back;
  qsa('[data-ct]').forEach(b => b.onclick = () => { view.carTab = b.dataset.ct; render(); });
  ({ service: carService, sale: carSale, info: carInfo })[view.carTab](c, est);
  paintAll();
}

function carService(c) {
  const known = c.knownFaults.map(id => FAULT_BY_ID[id]);
  const bill = known.length
    ? Math.round(known.reduce((a, f) => a + S.repairCostOf(G, c, f.id), 0)) : 0;
  const canFit = S.canRetrofit(G, c);

  $('carTab').innerHTML = `
    <div class="card">
      <div class="card-h">What is wrong with it</div>
      ${c.inspected ? '' : `<p class="hint-line" style="margin:0 0 10px">
        Nobody has looked at it properly yet. A walk-round finds the obvious;
        an inspection finds the rest.</p>`}
      ${known.length ? known.map(f => `<div class="row">
          <span class="row-n">${esc(f.name)}<em>${esc(f.severity)} · ${
            c.disclosed.includes(f.id) ? 'told to buyers' : 'not mentioned'}</em></span>
          <span class="row-v">${money(S.repairCostOf(G, c, f.id))}</span>
        </div>`).join('')
        : '<p class="hint-line" style="margin:0">Nothing found.</p>'}
      ${known.length ? (S.bays(G) === 0
        ? `<button class="cta ghost-cta" id="fixAll" data-dock>
             <span class="cta-main">NO WORKSHOP HERE</span>
             <span class="cta-sub">${money(bill)} of work, and nowhere to do it</span></button>`
        : `<button class="cta" id="fixAll" data-dock ${
             G.stock.filter(x => x.repairing).length >= S.bays(G) ? 'disabled' : ''}>
             <span class="cta-main">PUT IT THROUGH THE BAY</span>
             <span class="cta-sub">${money(bill)} · ${
               G.stock.filter(x => x.repairing).length}/${S.bays(G)} bays in use</span></button>`)
        : ''}
    </div>

    <div class="card">
      <div class="card-h">Getting it ready</div>
      <div class="row"><span class="row-n">Inspection<em>Finds what a walk-round missed</em></span>
        ${c.inspected ? '<span class="row-v good">Done</span>'
          : `<button class="mini go" id="doInspect">${money(S.INSPECTION_FEE)}</button>`}</div>
      <div class="row"><span class="row-n">Valet<em>A clean car asks more and sells quicker</em></span>
        ${c.valeted ? '<span class="row-v good">Done</span>'
          : `<button class="mini" id="doValet">Clean it</button>`}</div>
      <div class="row"><span class="row-n">Photographs<em>${
        K.can(G, 'photos') ? 'Adverts with photographs get more calls'
          : 'Needs ' + K.gateNote('photos')}</em></span>
        ${c.photos ? `<span class="row-v good">${c.photos}/10</span>`
          : `<button class="mini ${K.can(G, 'photos') ? 'go' : ''}" id="doPhotos" ${
              K.can(G, 'photos') ? '' : 'disabled'}>Shoot it</button>`}</div>
    </div>

    <div class="card">
      <div class="card-h">Retrofit${K.can(G, 'retrofit') ? '' : ' · locked'}</div>
      ${K.can(G, 'retrofit') ? (canFit.length ? canFit.slice(0, 8).map(k => `
        <div class="row"><span class="row-n">${esc(k.name)}<em>${
          GROUPS.find(g => g.id === k.g).name}</em></span>
          <button class="mini" data-fit="${k.id}">${money(Math.round(k.fit * K.value(G, 'bench')))}</button>
        </div>`).join('') : '<p class="hint-line" style="margin:0">Nothing left to add to this one.</p>')
        : `<p class="hint-line" style="margin:0">Fitting equipment yourself needs
           ${K.gateNote('retrofit')}. It is the cheapest way to add value to a car
           nobody is looking at.</p>`}
    </div>`;

  if ($('fixAll')) $('fixAll').onclick = () => {
    const r = S.startRepair(G, c.id, c.knownFaults);
    if (!r.ok) {
      if (r.reason === 'nothing') return toast(r.need, '');
      if (r.reason === 'noBay') return sheet(`<h3>No workshop here</h3>
        <p class="sheet-sub">${esc(r.need)}</p>
        <button class="cta" id="goBiz"><span class="cta-main">LOOK AT PITCHES</span></button>
        <button class="ghost" id="goShop">The ProShop</button>`) ||
        ($('goBiz').onclick = () => { closeSheet(); openBiz('location'); },
         $('goShop').onclick = () => { closeSheet(); go('shop'); });
      return toast(r.need || 'Not enough in the bank.', 'bad');
    }
    Snd.chime(); toast(`In the bay — ${money(r.bill)}.`); render();
  };
  if ($('doInspect')) $('doInspect').onclick = () => {
    if (G.cash < S.INSPECTION_FEE) return toast('Not enough in the bank.', 'bad');
    const found = S.inspectCar(G, c.id);
    toast(found.length ? `Found ${found.length} more.` : 'Nothing else found.', found.length ? 'bad' : 'good');
    render();
  };
  if ($('doValet')) $('doValet').onclick = () => {
    const r = S.valet(G, c.id);
    if (!r.ok) return toast('Not enough in the bank.', 'bad');
    Snd.chime(); render();
  };
  if ($('doPhotos')) $('doPhotos').onclick = () => {
    const r = S.takePhotos(G, c.id);
    if (!r.ok) return toast(`Needs ${r.need}.`, 'bad');
    Snd.chime(); toast(`Photographed — quality ${r.quality}/10.`, 'good'); render();
  };
  qsa('[data-fit]').forEach(b => b.onclick = () => {
    const r = S.retrofit(G, c.id, b.dataset.fit);
    if (!r.ok) return toast(r.need ? `Needs ${r.need}.` : 'Not enough in the bank.', 'bad');
    toast(`Fitted — worth ${money(r.gain)} on a ${money(r.bill)} bill.`, r.gain > r.bill ? 'good' : '');
    render();
  });
}

function carSale(c, est) {
  const band = S.estimate(G, c, 'retail');
  const hidden = c.faults.filter(f => !c.disclosed.includes(f));
  const trade = Math.round(S.trade(G, { ...c, knownFaults: c.faults }) * S.TRADE_DISCOUNT / 25) * 25;
  const start = c.ask || band.mid;

  $('carTab').innerHTML = `
    <div class="card">
      <div class="card-h">What it is worth</div>
      <div class="kv"><span>Your valuation</span><b>${money(band.low)} – ${money(band.high)}</b></div>
      <div class="kv"><span>Stands you at</span><b>${money(
        (c.bought ? c.bought.price + (c.bought.delivery || 0) : 0) + (c.reconSpent || 0))}</b></div>
      <div class="kv"><span>Days on the pitch</span><b>${S.daysInStock(G, c)}</b></div>
      <div class="kv"><span>Costing you, standing there</span><b${
        S.soFar(G, c) > 300 ? ' style="color:var(--bad)"' : ''}>${money(S.standingCost(G, c).total)} a day${
        S.daysInStock(G, c) ? ` · ${money(S.soFar(G, c))} so far` : ''}</b></div>
      <p class="hint-line" style="margin:10px 0 0">Rent on its space, interest on the money
        tied up in it, and the car quietly getting older. The band above is as wide as your
        Market Sense — narrow it in Skills and you will stop guessing.</p>
    </div>

    <div class="card" data-dock>
      <div class="card-h">Asking price</div>
      <div class="price-set" style="margin:4px 0 2px">
        <input type="range" id="askRange" min="${Math.round(band.low * 0.6 / 25) * 25}"
               max="${Math.round(band.high * 1.25 / 25) * 25}" step="25" value="${start}">
        <div class="price-now" id="askNow">${money(start)}</div>
      </div>
      <div class="price-note" id="askNote"></div>
      <button class="cta" id="doList" style="margin-top:8px"><span class="cta-main">${
        c.ask ? 'CHANGE THE PRICE' : 'PUT IT UP FOR SALE'}</span>
        <span class="cta-sub">${c.photos ? 'With photographs' : 'No photographs — it will get fewer calls'}</span></button>
    </div>
    ${c.ask ? '<button class="ghost" id="doUnlist">Take it off sale</button>' : ''}

    ${c.clocked ? `<div class="card" style="background:${
        c.clockTold ? 'var(--go-soft)' : 'var(--bad-soft)'};border-color:transparent">
      <div class="card-h" style="color:${c.clockTold ? '#0A7A46' : 'var(--bad)'}">The mileage</div>
      <p style="margin:0 0 ${c.clockTold ? '0' : '12px'};font-size:13.5px;line-height:1.55;font-weight:600;color:${
        c.clockTold ? '#0A7A46' : 'var(--bad)'}">
        ${c.clockTold
          ? 'It is on the advert. The price is lower for it, and it is a sale you get to keep.'
          : 'The clock on this car has been wound back. Selling it without saying so is not a '
          + 'missed fault — they will have it checked, they will want all of it back, and the '
          + 'trade will know by teatime.'}</p>
      ${c.clockTold ? '' : `<button class="cta" id="tellClock">
        <span class="cta-main">PUT IT ON THE ADVERT</span>
        <span class="cta-sub">Worth about ${money(S.retail(G, { ...c, clockKnown: true }))} once it is known</span>
      </button>`}
    </div>` : ''}

    <div class="card">
      <div class="card-h">What you tell them</div>
      <div class="row"><span class="row-n">Faults declared on the advert<em>${
        hidden.length ? `${hidden.length} not mentioned` : 'nothing held back'}</em></span>
        ${hidden.length && c.knownFaults.length
          ? '<button class="mini go" id="doDisclose">Declare them</button>'
          : '<span class="row-v good">All of them</span>'}</div>
      <p class="hint-line" style="margin:10px 0 0">Telling them costs you less than being
        caught. A buyer who finds it themselves knocks you down further and may come back later.</p>
    </div>

    <div class="card">
      <div class="card-h">Or move it on today</div>
      <div class="row"><span class="row-n">Sell to the trade<em>Gone now, at ${
        Math.round((1 - S.TRADE_DISCOUNT) * 100)}% under</em></span>
        <button class="mini" id="doTrade">${money(trade)}</button></div>
    </div>`;

  const note = () => {
    const v = +$('askRange').value;
    $('askNow').textContent = money(v);
    const cost = (c.bought ? c.bought.price + (c.bought.delivery || 0) : 0) + (c.reconSpent || 0);
    const m = v - cost;
    const keen = v < band.mid * 0.97 ? 'priced to go' : v > band.mid * 1.08 ? 'ambitious' : 'about right';
    $('askNote').innerHTML = `Margin <b style="color:${m >= 0 ? 'var(--go)' : 'var(--bad)'}">${money(m)}</b>
      <em>· ${keen}</em>`;
  };
  $('askRange').oninput = note; note();
  $('doList').onclick = () => {
    S.listCar(G, c.id, +$('askRange').value);
    Snd.chime(); toast('Up for sale.', 'good'); render();
  };
  if ($('doUnlist')) $('doUnlist').onclick = () => { S.unlist(G, c.id); render(); };
  if ($('tellClock')) $('tellClock').onclick = () => {
    const r = S.discloseClock(G, c.id);
    if (r.ok) { toast(`On the advert. Worth about ${money(r.worth)}.`, 'good'); render(); }
  };
  if ($('doDisclose')) $('doDisclose').onclick = () => {
    S.discloseAll(G, c.id); toast('Everything is on the advert now.', 'good'); render();
  };
  $('doTrade').onclick = () => confirmSheet(
    'Sell it to the trade?',
    `${carTitle(c)} goes today for ${money(trade)}. No enquiries, no haggling, no comeback.`,
    'Sell it', () => {
      const r = S.sellToTrade(G, c.id);
      if (!r.ok) return toast('It is in the bay.', 'bad');
      Snd.cash(); toast(`${r.profit >= 0 ? 'Made' : 'Lost'} ${money(Math.abs(r.profit))}.`,
        r.profit >= 0 ? 'good' : 'bad');
      back();
    });
}

function carInfo(c) {
  const byGroup = GROUPS.map(g => ({
    ...g, items: (c.kit || []).map(id => KIT_BY_ID[id]).filter(k => k && k.g === g.id)
  })).filter(g => g.items.length);

  $('carTab').innerHTML = `
    <div class="card">
      <div class="card-h">The car</div>
      <div class="kv"><span>Registration</span><b>${esc(c.reg)}</b></div>
      <div class="kv"><span>Engine</span><b>${esc(specLine(c).split(' · ').slice(1).join(' · '))}</b></div>
      <div class="kv"><span>Gearbox</span><b>${gearboxOf(c)} · ${driveOf(c)}</b></div>
      <div class="kv"><span>Colour</span><b>${esc(c.colour.name)}</b></div>
      <div class="kv"><span>Owners</span><b>${c.owners}</b></div>
      <div class="kv"><span>Service history</span><b>${
        c.history === 'full' ? 'Full' : c.history === 'partial' ? 'Partial' : 'None'}</b></div>
      ${c.recorded ? '<div class="kv"><span>Register</span><b style="color:var(--bad)">Recorded damage</b></div>' : ''}
    </div>
    <div class="card">
      <div class="card-h">Equipment · ${(c.kit || []).length}</div>
      ${byGroup.map(g => `<div class="kit-group"><h4>${g.name}</h4>
        <div class="kit-list">${g.items.map(k => `<span>${esc(k.name)}</span>`).join('')}</div></div>`).join('')
        || '<p class="hint-line" style="margin:0">Nothing worth listing.</p>'}
    </div>
    ${c.docs ? mileageCard(c.docs, c, true) + paperwork(c.docs, c, { full: true }) : ''}`;
}

/* ======================================================================
   Taking delivery
   ====================================================================== */

function renderArrival() {
  const item = G.incoming.find(i => i.id === view.arrivalId);
  if (!item) { back(); return; }
  const f = S.inspectArrival(G, item);
  const paid = item.car.bought.price + item.cost;

  $('arrivalBody').innerHTML = `
    <button class="back" id="arrBack">Vehicles</button>
    <div class="hero">
      <h2>${esc(carTitle(item.car))}</h2>
      <div class="spec">Delivered from ${esc(item.from.name)} · ${esc(item.methodName)}</div>
      <canvas class="car-art wide" data-art="in:${item.car.id}" data-seen="known"></canvas>
    </div>

    <div class="card">
      <div class="card-h">Handover checklist</div>
      ${S.HANDOVER.map(h => `<div class="check"><i></i><b>${h.name}</b></div>`).join('')}
    </div>

    ${f.mileage && !f.mileage.ok ? `<div class="card" style="background:var(--bad-soft);border-color:transparent">
      <div class="card-h" style="color:var(--bad)">The book does not match the clock</div>
      <p style="margin:0;font-size:13.5px;line-height:1.55;font-weight:700;color:var(--bad)">${
        esc(f.mileage.note)}</p>
      <p class="hint-line" style="margin:8px 0 0">Fifty pounds at the register would have
        found this before you paid for it.</p>
    </div>` : ''}

    <div class="card">
      <div class="card-h">What the check turned up</div>
      <div class="kv"><span>Condition</span><b>${f.condition}%${
        f.conditionShift ? ` <span style="color:var(--bad)">(${f.conditionShift})</span>` : ''}</b></div>
      <div class="kv"><span>Worth, retail</span><b>${money(f.value)}</b></div>
      <div class="kv"><span>Against what you paid</span><b style="color:${
        f.againstPaid >= 0 ? 'var(--go)' : 'var(--bad)'}">${f.againstPaid >= 0 ? '+' : ''}${money(f.againstPaid)}</b></div>
      ${f.found.length ? `<div style="margin-top:10px">
        ${f.found.map(id => `<div class="check miss"><i></i><b>${esc(FAULT_BY_ID[id].name)}</b></div>`).join('')}
      </div>` : ''}
      <p class="hint-line" style="margin:10px 0 0">${
        f.verdict === 'better than described' ? 'Nothing the advert did not say. That does happen.'
        : f.verdict === 'as described' ? 'About what the advert suggested.'
        : 'Worse than the advert made out. That is the cost of not looking first.'}</p>
    </div>

    <button class="cta" id="arrAccept" data-dock>
      <span class="cta-main">TAKE IT IN</span>
      <span class="cta-sub">Paperwork takes ${C.span(S.HANDOVER_HOURS)}</span></button>`;

  $('arrBack').onclick = back;
  $('arrAccept').onclick = () => {
    S.acceptArrival(G, item);
    Snd.chime(); toast('On the pitch.', 'good');
    view.carId = item.car.id; view.carTab = 'sale'; go(null, 'car');
  };
  paintAll();
}

/* ======================================================================
   Selling to somebody standing in front of you
   ====================================================================== */

function renderDeal() {
  const lead = G.leads.find(l => l.id === view.leadId);
  if (!lead) { view.tab = 'phone'; back(); return; }
  const car = G.stock.find(c => c.id === lead.carId);
  if (!car) { view.tab = 'phone'; back(); return; }
  const cost = car.bought.price + (car.bought.delivery || 0) + (car.reconSpent || 0);

  if (!view.talk.length) {
    view.talk = [{ who: 'them', text: `\u201c${lead.type.line}\u201d` }];
    // they open with whatever they do not like about the car, not with a number
    const first = S.counter(G, lead, car.ask);
    if (first.outcome === 'objection') view.talk.push({ who: 'them', text: first.said });
    else if (first.outcome === 'clocked') view.talk.push({ who: 'them', text: first.said });
    else view.talk.push({ who: 'them', text: `\u201cI will give you ${money(lead.offer)} for it.\u201d` });
  }

  const px = lead.px;
  const start = Math.max(lead.offer, car.ask || Math.round(cost * 1.2));

  $('dealBody').innerHTML = `
    <button class="back" id="dealBack">Enquiries</button>
    <div class="person">
      <div class="face">${esc(lead.who[0])}</div>
      <div><b>${esc(lead.who)}</b><span>${esc(lead.type.name)} · here about the ${esc(carName(car))}</span></div>
    </div>
    <div class="figures" style="margin-top:10px">
      <div><b>${money(car.ask)}</b><span>asking</span></div>
      <div><b>${money(cost)}</b><span>stands you at</span></div>
      ${lead.finance ? `<div><b style="color:var(--accent)">${
        Math.round(S.FINANCE_COMMISSION * 100)}%</b><span>finance cut</span></div>` : ''}
    </div>

    ${px && !px.agreed ? `<div class="card">
      <div class="card-h">They have one to part-exchange</div>
      <div class="px-row">
        <canvas class="car-art" data-art="px:${px.car.id}"></canvas>
        <div style="min-width:0">
          <div class="car-name">${esc(carTitle(px.car))}</div>
          <div class="car-spec">${esc(shortSpec(px.car))} · ${px.car.miles.toLocaleString()} mi</div>
        </div>
      </div>
      <p class="hint-line" style="margin:9px 0 0">They are hoping for about
        <b>${money(px.hopes)}</b>. You put it nearer <b>${money(S.estimate(G, px.car, 'trade').mid)}</b>.</p>
      <div class="price-set">
        <input type="range" id="pxRange" min="0" max="${Math.round(px.hopes * 1.3 / 25) * 25}"
               step="25" value="${Math.round(px.hopes * 0.9 / 25) * 25}">
        <div class="price-now" id="pxNow"></div>
      </div>
      <button class="ghost" id="pxOffer">Offer that for it</button>
    </div>` : ''}
    ${px && px.agreed ? `<div class="card" style="background:var(--go-soft);border-color:transparent">
      <b style="font-size:13.5px;color:#0A7A46">Part-exchange agreed at ${money(px.allowance)}
        — they pay the difference.</b></div>` : ''}

    <div class="talk">${view.talk.map(t =>
      `<div class="said ${t.who}${t.tone ? ' ' + t.tone : ''}">${esc(t.text)}</div>`).join('')}</div>

    ${!lead.done && lead.objection ? (() => {
      const obj = S.OBJECTIONS.find(o => o.id === lead.objection);
      return `<div class="answers" data-dock>
        <div class="card-h" style="margin-bottom:8px">Your answer · checked against the car</div>
        ${obj.answers.map(a => `<button class="ghost" data-answer="${a.id}">
          ${esc(a.text)}${a.money ? `<b style="float:right;color:var(--bad)">−${
            (a.money * 100).toFixed(1)}%</b>` : ''}</button>`).join('')}
      </div>` })() : ''}

    ${lead.done ? `<button class="cta dark" id="dealDone" data-dock><span class="cta-main">BACK TO THE ENQUIRIES</span></button>` : lead.objection ? '' : `
      <div class="card" data-dock>
        <div class="price-set" style="margin-top:0">
          <input type="range" id="dealRange" min="${Math.round(cost * 0.7 / 25) * 25}"
                 max="${Math.round((car.ask || cost * 1.4) * 1.15 / 25) * 25}" step="25" value="${start}">
          <div class="price-now" id="dealNow">${money(start)}</div>
        </div>
        <div class="price-note" id="dealNote"></div>
        <div class="row2" style="margin-top:8px">
          <button class="ghost" id="dealTake" style="margin:0">Take ${money(lead.offer)}</button>
          <button class="cta" id="dealSay" style="margin:0"><span class="cta-main">SAY THAT</span></button>
        </div>
        ${lead.spotted.length ? `<button class="ghost" id="dealTell" style="margin:8px 0 0">Mention the ${
          esc(FAULT_BY_ID[lead.spotted[0]].name.toLowerCase())} first</button>` : ''}
      </div>`}`;

  $('dealBack').onclick = () => { view.tab = 'phone'; back(); };
  requestAnimationFrame(() => { const b = $('dealBody'); if (b) b.scrollTop = b.scrollHeight; });
  if ($('dealDone')) { $('dealDone').onclick = () => { view.tab = 'phone'; back(); }; paintAll(); return; }

  const note = () => {
    const v = +$('dealRange').value;
    $('dealNow').textContent = money(v);
    const p = px && px.agreed ? px : null;
    const given = Math.round(v * (lead.givenAway || 0));
    const m = v - given - cost + (p ? p.worth - p.allowance : 0)
      + (lead.finance ? Math.round(v * S.FINANCE_COMMISSION) : 0);
    const left = v - (p ? p.allowance : 0);
    $('dealNote').innerHTML = `Margin <b style="color:${m >= 0 ? 'var(--go)' : 'var(--bad)'}">${money(m)}</b>`
      + (given ? ` <em>· after ${money(given)} you promised off</em>` : '')
      + (p ? ` <em>· after their ${esc(carName(p.car))}</em>` : '')
      + (lead.finance && left > 0 ? ` <em>· ${money(S.monthly(left))} a month to them</em>` : '');
  };
  if ($('dealRange')) { $('dealRange').oninput = note; note(); }

  const say = price => {
    view.talk.push({ who: 'you', text: `\u201c${money(price)}.\u201d` });
    const res = S.counter(G, lead, price);
    if (res.outcome === 'sold') {
      Snd.cash();
      view.talk.push({ who: 'note', text: `Sold for ${money(res.price)} — ${
        res.profit >= 0 ? 'made' : 'lost'} ${money(Math.abs(res.profit))}.` });
      toast(`Sold. ${res.profit >= 0 ? 'Made' : 'Lost'} ${money(Math.abs(res.profit))}.`,
        res.profit >= 0 ? 'good' : 'bad');
    } else if (res.outcome === 'objection') {
      view.talk.push({ who: 'them', text: res.said });
    } else if (res.outcome === 'clocked') {
      Snd.walk();
      view.talk.push({ who: 'them', text: res.said });
      view.talk.push({ who: 'note', text: 'They have checked the records. There is no talking round it.' });
      toast('They pulled the history.', 'bad');
    } else if (res.outcome === 'walked') {
      Snd.walk();
      view.talk.push({ who: 'them', text: res.said });
      view.talk.push({ who: 'note', text: 'They have gone.' });
    } else {
      view.talk.push({ who: 'them', text: res.said });
    }
    save(); render();
  };

  qsa('[data-answer]').forEach(b => b.onclick = () => {
    const r = S.answer(G, lead, b.dataset.answer);
    if (!r.ok) return;
    const obj = S.OBJECTIONS.find(o => o.id === lead.objection) || null;
    view.talk.push({ who: 'you', text: r.said });
    view.talk.push({ who: 'note', text: r.note });
    if (r.held) Snd.chime(); else Snd.walk();
    view.talk[view.talk.length - 1].tone = r.held ? 'good' : 'bad';
    render();
  });
  if ($('dealSay')) $('dealSay').onclick = () => say(+$('dealRange').value);
  if ($('dealTake')) $('dealTake').onclick = () => say(lead.offer);
  if ($('dealTell')) $('dealTell').onclick = () => {
    const id = lead.spotted[0];
    S.disclose(G, lead, id);
    view.talk.push({ who: 'you', text: `\u201cBefore you ask — the ${
      FAULT_BY_ID[id].name.toLowerCase()}. It is in the price.\u201d` });
    view.talk.push({ who: 'note', text: 'Telling them costs less than being caught.' });
    render();
  };
  if ($('pxRange')) {
    const pn = () => $('pxNow').textContent = money(+$('pxRange').value);
    $('pxRange').oninput = pn; pn();
    $('pxOffer').onclick = () => {
      const amount = +$('pxRange').value;
      const r = S.offerPx(G, lead, amount);
      view.talk.push({ who: 'you', text: `\u201cI can do you ${money(amount)} for yours.\u201d` });
      view.talk.push({ who: 'them', text: r.said });
      if (r.agreed) Snd.chime();
      render();
    };
  }
  paintAll();
}

/* ======================================================================
   Browser — the sites you buy from
   ====================================================================== */

const SITES = [
  { id: 'carbay', name: 'CarBay', what: 'Vehicle marketplace', glyph: 'car', gate: null },
  { id: 'trade',  name: 'DealerConnect', what: 'Wholesale', glyph: 'handshake', gate: 'secondLot' },
  { id: 'pro',    name: 'ProShop', what: 'Equipment and fleet', glyph: 'wrench', gate: 'proshop' },
  { id: 'bank',   name: 'Online Banking', what: 'Floorplan and loans', glyph: 'bank', gate: null },
  { id: 'estate', name: 'LandLot', what: 'Property', glyph: 'house', gate: 'property' },
  { id: 'news',   name: 'TradeWeek', what: 'What the market is doing', glyph: 'news', gate: null }
];

function renderBrowser() {
  if (view.browserSite === 'carbay') return renderCarBay();
  if (view.browserSite === 'news') return renderTradeWeek();
  if (view.browserSite === 'bank') { view.browserSite = null; return openBiz('finance'); }
  if (view.browserSite === 'pro') { view.browserSite = null; return go('shop'); }
  if (view.browserSite === 'estate') { view.browserSite = null; return openBiz('property'); }

  $('browserBody').innerHTML = `
    <h1 class="page">Buy</h1>
    <p class="sub-line">Everything in the trade happens on one of these.</p>
    <div class="site-grid">
      ${SITES.map(s => {
        const locked = s.gate && !K.can(G, s.gate);
        return `<button class="site ${locked ? 'locked' : ''}" data-site="${s.id}" ${locked ? 'disabled' : ''}>
          <div class="glyph">${glyph(s.glyph)}</div>
          <b>${s.name}</b><span>${locked ? 'Needs ' + K.gateNote(s.gate) : s.what}</span>
        </button>`;
      }).join('')}
    </div>`;
  qsa('[data-site]').forEach(b => b.onclick = () => { view.browserSite = b.dataset.site; Snd.tap(); render(); });
}

function renderTradeWeek() {
  const list = movers(G.market, G.clock.month);
  $('browserBody').innerHTML = `
    <button class="back" id="brBack">Browser</button>
    <h1 class="page">TradeWeek</h1>
    <div class="card">
      <div class="card-h">What people want this month</div>
      ${list.map(m => {
        const pct = Math.round((m.v - 1) * 100), w = Math.min(48, Math.abs(m.v - 1) * 160);
        return `<div class="mbar">
          <span class="mbar-n">${SEGMENTS[m.id].name}</span>
          <span class="mbar-t"><i class="${pct >= 0 ? 'up' : 'down'}" style="${
            pct >= 0 ? `left:50%;width:${w}%` : `right:50%;width:${w}%`}"></i><span class="mid-line"></span></span>
          <span class="mbar-v" style="color:${pct >= 0 ? 'var(--go)' : 'var(--bad)'}">${
            pct >= 0 ? '+' : ''}${pct}%</span></div>`;
      }).join('')}
    </div>
    <div class="card">
      <div class="card-h">The news</div>
      ${(G.news || []).length ? G.news.slice(0, 7).map(n => `<div class="news">
        <b>${esc(n.head)}</b><span>${esc(n.body)}</span></div>`).join('')
        : '<p class="hint-line" style="margin:0">Nothing has happened yet.</p>'}
    </div>`;
  $('brBack').onclick = () => { view.browserSite = null; render(); };
}

function renderCarBay() {
  S.firstStep(G, 'look');
  const live = G.carbay.filter(l => !l.dead);
  $('browserBody').innerHTML = `
    <button class="back" id="brBack">Browser</button>
    <h1 class="page">CarBay</h1>
    <p class="sub-line">${live.length} cars for sale. The price on the advert is theirs,
      not the market's — telling those apart is the job.</p>
    <div class="seg soft" id="bayFilter">
      <button data-f="all" class="on">Everything</button>
      <button data-f="near">Near</button>
      <button data-f="cheap">Cheapest</button>
      <button data-f="afford">In budget</button>
    </div>
    <div id="bayList">${live.map(listingRow).join('')}</div>`;

  $('brBack').onclick = () => { view.browserSite = null; render(); };
  const draw = f => {
    let rows = [...live];
    if (f === 'near') rows.sort((a, b) => a.city.km - b.city.km);
    if (f === 'cheap') rows.sort((a, b) => a.ask - b.ask);
    if (f === 'afford') rows = rows.filter(l => l.ask <= G.cash * 0.8);
    $('bayList').innerHTML = rows.length ? rows.map(listingRow).join('')
      : '<div class="empty"><b>Nothing here you can afford.</b><p>Sell something, or draw on the floorplan.</p></div>';
    wireBay(); paintAll();
  };
  qsa('[data-f]').forEach(b => b.onclick = () => {
    qsa('[data-f]').forEach(x => x.classList.toggle('on', x === b));
    draw(b.dataset.f);
  });
  wireBay();
}

function wireBay() {
  qsa('[data-listing]').forEach(b => b.onclick = () => {
    view.listingId = b.dataset.listing; view.pad = ''; view.talk = []; Snd.tap(); go(null, 'listing');
  });
}

function listingRow(l) {
  const cond = S.condition(l.car);
  const kit = headlineKit(l.car.kit || [], 2);
  const pickup = Math.round(l.city.km * 0.17 * K.value(G, 'logi')) + 30;
  return `<button class="car-row" data-listing="${l.id}">
    <canvas class="car-art" data-art="bay:${l.car.id}"></canvas>
    <div class="car-main">
      <div class="car-name">${esc(carTitle(l.car))}</div>
      <div class="car-spec">${esc(shortSpec(l.car))} · ${l.car.miles.toLocaleString()} mi</div>
      <div class="car-meta">
        <span class="tag ${cond > 70 ? 'good' : cond > 45 ? 'warn' : 'bad'}">${cond}%</span>
        <span class="tag">${esc(l.city.name)} · ${l.city.km} km</span>
        ${l.declared.length ? `<span class="tag warn">${l.declared.length} declared</span>` : ''}
        ${kit.length ? `<span class="tag info">${esc(kit[0])}</span>` : ''}
      </div>
    </div>
    <div class="car-price"><b>${money(l.ask)}</b><span>+${money(pickup)} to fetch</span></div>
  </button>`;
}

/* --------------------------------------------- one advert, and the haggle */

function renderListing() {
  const l = G.carbay.find(x => x.id === view.listingId);
  if (!l) { back(); return; }
  const c = l.car;
  const cond = S.condition(c);
  const r = l.researched;
  const byGroup = GROUPS.map(g => ({
    ...g, items: (c.kit || []).map(id => KIT_BY_ID[id]).filter(k => k && k.g === g.id)
  })).filter(g => g.items.length);
  const price = l.deal ? l.deal.price : l.ask;

  $('listingBody').innerHTML = `
    <button class="back" id="lBack">CarBay</button>
    <div class="hero">
      <h2>${esc(carTitle(c))}</h2>
      <div class="spec">${esc(specLine(c))}</div>
      <canvas class="car-art wide" data-art="bay:${c.id}"></canvas>
      <div class="figures" style="margin:0">
        <div><b class="${cond > 70 ? 'good' : cond > 45 ? 'warn' : 'bad'}">${cond}%</b><span>condition</span></div>
        <div><b>${c.miles.toLocaleString()}</b><span>miles</span></div>
        <div><b>${money(price)}</b><span>${l.deal ? 'agreed' : 'asking'}</span></div>
      </div>
    </div>

    <div class="person">
      <div class="face">${esc(l.who[0])}</div>
      <div><b>${esc(l.who)}</b><span>${esc(l.seller.kind)} · ${esc(l.city.name)}, ${l.city.km} km away</span></div>
    </div>
    <div class="said them" style="margin:10px 0 14px">${esc(l.line)}</div>

    <div class="card">
      <div class="card-h">What it is worth</div>
      ${r ? `<div class="kv"><span>Your valuation</span><b>${money(r.low)} – ${money(r.high)}</b></div>
             <div class="kv"><span>Against the asking price</span><b style="color:${
               r.mid > l.ask ? 'var(--go)' : 'var(--bad)'}">${r.mid > l.ask ? '+' : ''}${
               money(r.mid - l.ask)}</b></div>`
        : `<p class="hint-line" style="margin:0 0 10px">You have not looked into it.
             An hour or two at the desk and you would know roughly what it is worth —
             how roughly depends on your Market Sense.</p>`}
      ${r ? '' : `<button class="ghost" id="doResearch">Research the market value
        <b style="float:right">${C.span(S.RESEARCH_HOURS)}</b></button>`}
    </div>

    ${mileageCard(l.checked ? l.history : l.shown, c, l.checked)}

    <div class="card">
      <div class="card-h">What the seller admits to</div>
      ${l.declared.length ? l.declared.map(id => `<div class="row">
          <span class="row-n">${esc(FAULT_BY_ID[id].name)}<em>declared by the seller</em></span>
          <span class="row-v" style="color:var(--warn)">${esc(FAULT_BY_ID[id].severity)}</span>
        </div>`).join('')
        : '<p class="hint-line" style="margin:0 0 10px">The advert does not admit to anything.</p>'}
      ${l.checked ? `<div class="row"><span class="row-n">Register<em>checked</em></span>
          <span class="row-v" style="color:${l.crash ? 'var(--bad)' : 'var(--go)'}">${
            l.crash === 'major' ? 'Structural damage' : l.crash === 'minor' ? 'Minor damage repaired' : 'Clear'}</span></div>
        ${K.has(G, 'checks', 12) ? `<div class="row"><span class="row-n">Previous keepers</span>
          <span class="row-v">${c.owners}</span></div>` : ''}`
        : `<button class="ghost" id="doCheck">Check the register
            <b style="float:right">${money(Math.round(K.value(G, 'checks')))}</b></button>
           <p class="hint-line" style="margin:8px 0 0">It pulls every test on file, including
             the ones not in the advert, and the mileage on each of them.</p>`}
    </div>

    ${paperwork(l.checked ? l.history : l.shown, c, {
      full: l.checked, missing: l.checked ? 0 : (l.shown.hidden || 0) })}

    <div class="card">
      <div class="card-h">Equipment · ${(c.kit || []).length}</div>
      ${byGroup.map(g => `<div class="kit-group"><h4>${g.name}</h4>
        <div class="kit-list">${g.items.map(k => `<span>${esc(k.name)}</span>`).join('')}</div></div>`).join('')}
    </div>

    ${l.deal ? `<div class="card" style="background:var(--go-soft);border-color:transparent">
        <b style="font-size:14px;color:#0A7A46">Agreed at ${money(l.deal.price)}${
          l.deal.saved ? ` — ${money(l.deal.saved)} off the advert` : ''}.</b>
      </div>
      <button class="cta" id="doPickup" data-dock><span class="cta-main">CHOOSE HOW TO GET IT HOME</span>
        <span class="cta-sub">${l.city.km} km from here</span></button>`
      : l.dead ? `<div class="card" style="background:var(--bad-soft);border-color:transparent">
          <b style="font-size:14px;color:var(--bad)">They have stopped talking to you.</b></div>`
      : `<div class="row2" data-dock>
           <button class="ghost" id="doAccept" style="margin:0">Pay ${money(l.ask)}</button>
           <button class="cta" id="doHaggle"><span class="cta-main">MAKE AN OFFER</span></button>
         </div>`}

    ${view.talk.length ? `<div class="talk">${view.talk.map(t =>
      `<div class="said ${t.who}">${esc(t.text)}</div>`).join('')}</div>` : ''}`;

  $('lBack').onclick = () => { view.talk = []; back(); };
  if ($('doResearch')) $('doResearch').onclick = () => {
    S.research(G, l); Snd.chime(); toast(`Two hours gone. Worth about ${money(l.researched.mid)}.`); render();
  };
  if ($('doCheck')) $('doCheck').onclick = () => {
    const res = S.checkRegister(G, l);
    if (!res.ok) return toast('Not enough in the bank.', 'bad');
    toast(res.crash ? 'Something on the register.' : 'Nothing against it.', res.crash ? 'bad' : 'good');
    render();
  };
  if ($('doHaggle')) $('doHaggle').onclick = () => haggleSheet(l);
  if ($('doAccept')) $('doAccept').onclick = () => {
    const res = S.offer(G, l, l.ask);
    view.talk = [{ who: 'you', text: `\u201cI will take it at ${money(l.ask)}.\u201d` },
                 { who: 'them', text: res.said }];
    Snd.chime(); render();
  };
  if ($('doPickup')) $('doPickup').onclick = () => pickupSheet(l);
  paintAll();
}

/** The keypad. You name a number; they answer. */
function haggleSheet(l) {
  const start = Math.round(l.ask * 0.85 / 25) * 25;
  view.pad = String(start);
  const draw = () => {
    const v = +view.pad || 0;
    sheet(`<h3>Make an offer</h3>
      <p class="sheet-sub">${esc(l.who)} is asking ${money(l.ask)} for the ${esc(carName(l.car))}.
        Offer too little and they stop talking.</p>
      <div class="amount live" id="padAmount">${money(v)}</div>
      <div class="quick">
        ${[0.75, 0.85, 0.92, 1].map(f => `<button data-q="${Math.round(l.ask * f / 25) * 25}">${
          Math.round(f * 100)}%</button>`).join('')}
      </div>
      <div class="pad">
        ${[1,2,3,4,5,6,7,8,9].map(n => `<button data-k="${n}">${n}</button>`).join('')}
        <button data-k="00" class="wide">00</button>
        <button data-k="0">0</button>
        <button data-k="del" class="wide">⌫</button>
      </div>
      <button class="cta" id="padSay"><span class="cta-main">OFFER ${money(v)}</span></button>
      <button class="ghost" id="padClose">Leave it</button>`, false);

    qsa('[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      if (k === 'del') view.pad = view.pad.slice(0, -1);
      else if (view.pad.length < 8) view.pad += k;
      draw();
    });
    qsa('[data-q]').forEach(b => b.onclick = () => { view.pad = b.dataset.q; draw(); });
    $('padClose').onclick = closeSheet;
    $('padSay').onclick = () => {
      const amount = +view.pad || 0;
      if (amount <= 0) return;
      closeSheet();
      const res = S.offer(G, l, amount);
      view.talk.push({ who: 'you', text: `\u201c${money(amount)}.\u201d` });
      view.talk.push({ who: 'them', text: res.said });
      if (res.outcome === 'agreed') Snd.chime();
      if (res.outcome === 'refused') Snd.walk();
      save(); render();
    };
  };
  draw();
}

/** Six ways home, each with what it costs you in money and in day. */
function pickupSheet(l) {
  const opts = S.pickupOptions(G, l);
  sheet(`<h3>Getting it home</h3>
    <p class="sheet-sub">${l.city.km} km from ${esc(l.city.name)}. Cheap ways cost you the day;
      the expensive ones cost you nothing but money.</p>
    ${opts.map(p => `<button class="car-row" data-pick="${p.id}" ${p.blocked ? 'disabled' : ''}
        style="${p.blocked ? 'opacity:.5' : ''}">
        <div class="car-main">
          <div class="car-name">${esc(p.name)}</div>
          <div class="car-spec">${esc(p.blocked || p.note)}</div>
          <div class="car-meta">
            <span class="tag ${p.youGo ? 'warn' : 'good'}">${p.youGo ? 'You go' : 'Someone else goes'}</span>
            <span class="tag">${C.span(p.hours)}</span>
          </div>
        </div>
        <div class="car-price"><b>${money(p.cost)}</b><span>${money(l.deal.price + p.cost)} all in</span></div>
      </button>`).join('')}`);
  qsa('[data-pick]').forEach(b => b.onclick = () => {
    const res = S.buy(G, l, b.dataset.pick);
    closeSheet();
    if (!res.ok) {
      return toast(res.reason === 'cash' ? 'Not enough in the bank.'
        : res.reason === 'full' ? 'Nowhere to put it.' : 'Cannot use that one.', 'bad');
    }
    Snd.cash();
    toast(res.youWent ? 'Bought, and you have been to fetch it.' : 'Bought. It is on its way.', 'good');
    view.talk = []; view.tab = 'vehicles'; back();
  });
}

/* ======================================================================
   Business
   ====================================================================== */

const BIZ_PAGES = {
  story: ['Story', () => bizStory()], group: ['Group', () => bizGroup()],
  finance: ['Books', () => bizFinance()], location: ['Pitch', () => bizLocation()],
  property: ['Property', () => bizProperty()]
};

function renderBizPage() {
  const [title, draw] = BIZ_PAGES[view.bizTab] || BIZ_PAGES.story;
  $('bizBody').innerHTML = `<button class="back" id="bizBack">Business</button>
    <h1 class="page">${title}</h1><div id="bizTab"></div>`;
  $('bizBack').onclick = back;
  draw();
}

/**
 * Business is a page of doors rather than a row of tabs: seven things live
 * here and a segmented control of seven does not fit across a phone. Each
 * tile says the one number that tells you whether to open it.
 */
function renderBusiness() {
  const E = G.empire;
  const x = S.groupNumbers(G);
  const rk = S.rank(G);
  const ch = Em.chapter(G);
  const staff = Object.keys(G.staff).filter(k => G.staff[k]).length;
  const noMgr = E.branches.filter(b => !b.manager).length;
  const tile = (id, icon, name, line, cls = '') => `<button class="tile ${cls}" data-biz="${id}">
      <i class="tile-ic">${glyph(icon)}</i><b>${name}</b><span>${line}</span></button>`;
  $('businessBody').innerHTML = `
    <h1 class="page">Business</h1>
    <button class="card rank rank-link" id="hubRank">
      <div class="rank-top"><span>What you are</span><b>${esc(rk.name)}</b></div>
      <div class="rank-v">${big(x.value)}<em>${E.finished ? 'The story is done' : `Chapter ${chapterNo()} of ${Em.CHAPTERS.length} · ${esc(ch.title)}`}</em></div>
      ${rk.next ? `<div class="meter"><i style="width:${Math.max(0, Math.min(100, (x.value - rk.at) / (rk.next.at - rk.at) * 100)).toFixed(0)}%"></i></div>
        <div class="rank-next">Next: ${esc(rk.next.name)} at ${big(rk.next.at)}</div>` : ''}
    </button>
    ${S.bonusReady(G) ? adBtn('adBonus', `Sponsor's cheque · ${big(S.bonusAmount(G))}`, 'Once a day, sized to the business') : ''}
    <div class="tiles">
      ${tile('story', 'news', 'Story', E.finished ? 'Finished' : `${Em.monthsLeft(G)} mo left`, !E.finished && Em.monthsLeft(G) <= 1 ? 'warn' : '')}
      ${tile('group', 'biz', 'Group', Em.chapterAt(G, 'branch')
        ? (noMgr ? `${noMgr} without a manager` : `${x.branches} branch${x.branches === 1 ? '' : 'es'} · ${big(x.monthly)}/mo`)
        : 'Chapter 3', Em.chapterAt(G, 'branch') ? (noMgr ? 'warn' : '') : 'dim')}
      ${tile('finance', 'bank', 'Books', `${big(x.worth)} net`)}
      ${tile('location', 'car', 'Pitch', `${esc(S.pitch(G).name)} · ${S.slots(G)}`)}
      ${tile('hr', 'hr', 'Staff', K.can(G, 'staff') ? `${staff} on the payroll` : 'Locked', K.can(G, 'staff') ? '' : 'dim')}
      ${tile('shop', 'shop', 'ProShop', K.can(G, 'proshop') ? `${Object.keys(G.owns).filter(k => G.owns[k]).length} of ${S.PROSHOP.length} owned` : 'Locked', K.can(G, 'proshop') ? '' : 'dim')}
      ${tile('property', 'house', 'Property', K.can(G, 'property') ? `${G.property.length} owned` : 'Locked', K.can(G, 'property') ? '' : 'dim')}
    </div>`;
  qsa('[data-biz]').forEach(b => b.onclick = () => {
    Snd.tap();
    const id = b.dataset.biz;
    if (id === 'hr' || id === 'shop') go(id); else openBiz(id);
  });
  $('hubRank').onclick = () => { Snd.tap(); openBiz('story'); };
}

function bizFinance() {
  const worth = S.netWorth(G);
  const bills = S.monthlyBills(G);
  const room = S.borrowRoom(G);
  const rent = G.property.reduce((a, p) => a + p.rent, 0);
  $('bizTab').innerHTML = `
    <div class="card">
      <div class="card-h">The books</div>
      <div class="kv"><span>Bank account</span><b>${money(G.cash)}</b></div>
      <div class="kv"><span>Stock at trade</span><b>${money(S.stockValue(G))}</b></div>
      <div class="kv"><span>Property</span><b>${money(G.property.reduce((a, p) => a + p.value - (p.loan || 0), 0))}</b></div>
      <div class="kv"><span>Floorplan</span><b style="color:${G.debt ? 'var(--bad)' : ''}">${money(-G.debt)}</b></div>
      <div class="kv"><span>Net worth</span><b style="color:var(--accent)">${money(worth)}</b></div>
    </div>
    <div class="card">
      <div class="card-h">Every month</div>
      <div class="kv"><span>Rent on ${esc(S.pitch(G).name.toLowerCase())}</span><b>${money(-S.pitch(G).rent)}</b></div>
      ${Object.keys(G.staff).filter(k => G.staff[k]).map(k =>
        `<div class="kv"><span>${esc(S.STAFF_BY_ID[k].name)}</span><b>${money(-S.STAFF_BY_ID[k].wage)}</b></div>`).join('')}
      ${rent ? `<div class="kv"><span>Rent coming in</span><b style="color:var(--go)">${money(rent)}</b></div>` : ''}
      <div class="kv"><span>Out, in total</span><b>${money(-bills)}</b></div>
    </div>
    <div class="card">
      <div class="card-h">The floorplan</div>
      <div class="kv"><span>Rate</span><b>${(K.value(G, 'fin') * 100).toFixed(1)}% a year</b></div>
      <div class="kv"><span>Room to borrow</span><b>${money(room)}</b></div>
      <div class="row" style="padding-top:12px">
        <span class="row-n">Draw or pay back</span>
        <span style="display:flex;gap:7px">
          <button class="mini" id="borrow5" ${room < 5000 ? 'disabled' : ''}>Draw 5k</button>
          <button class="mini dark" id="repayAll" ${!G.debt || !G.cash ? 'disabled' : ''}>Pay back</button>
        </span>
      </div>
    </div>
    <div class="card">
      <div class="card-h">Customer finance${K.can(G, 'finance') ? '' : ' · locked'}</div>
      ${K.can(G, 'finance') ? `<div class="row">
          <span class="row-n">Offer it on the pitch<em>${(S.FINANCE_APR * 100).toFixed(1)}% over ${
            S.FINANCE_TERM} months. You are paid in full and keep ${
            Math.round(S.FINANCE_COMMISSION * 100)}%.</em></span>
          <button class="mini ${G.financeOn ? 'go' : ''}" id="finToggle">${G.financeOn ? 'On' : 'Off'}</button></div>`
        : `<p class="hint-line" style="margin:0">About half of ordinary buyers will not look at a car
            they cannot pay for monthly. Needs ${K.gateNote('finance')}.</p>`}
    </div>`;

  if ($('borrow5')) $('borrow5').onclick = () => { S.borrow(G, 5000); Snd.cash(); render(); };
  if ($('repayAll')) $('repayAll').onclick = () => { S.repay(G, Math.min(G.debt, G.cash)); render(); };
  if ($('finToggle')) $('finToggle').onclick = () => {
    const r = S.setFinance(G, !G.financeOn);
    if (!r.ok) return toast(`Needs ${r.need}.`, 'bad');
    toast(G.financeOn ? 'Finance is on.' : 'Finance is off.', 'good'); render();
  };
}

function bizLocation() {
  $('bizTab').innerHTML = `
    <div class="card">
      <div class="card-h">Where you trade from</div>
      ${S.PITCHES.map((p, i) => {
        const here = i === G.pitch, past = i < G.pitch;
        return `<div class="row">
          <span class="row-n">${esc(p.name)}
            <em>${p.slots} spaces · ${money(p.rent)} a month${p.bays ? ` · ${p.bays} bay${p.bays > 1 ? 's' : ''}` : ' · no workshop'}</em></span>
          ${here ? '<span class="row-v accent">Here</span>'
            : past ? '<span class="row-v" style="color:var(--faint)">Left</span>'
            : `<button class="mini ${G.cash >= p.cost ? 'go' : ''}" data-move="${i}" ${
                G.cash >= p.cost ? '' : 'disabled'}>${money(p.cost)}</button>`}
        </div>`;
      }).join('')}
      <p class="hint-line" style="margin:10px 0 0">A bigger pitch holds more cars and brings
        more people past the gate. It also costs more every month whether you sell anything or not.</p>
    </div>`;
  qsa('[data-move]').forEach(b => b.onclick = () => {
    const r = S.movePitch(G, +b.dataset.move);
    if (!r.ok) return toast(r.need ? `Needs ${r.need}.` : 'Not enough in the bank.', 'bad');
    Snd.chime(); toast('Moved.', 'good'); render();
  });
}

function bizProperty() {
  if (!K.can(G, 'property')) {
    $('bizTab').innerHTML = locked('Property',
      'Rent coming in every month whether you sell a car or not is what keeps a bad month from being a disaster.',
      K.gateNote('property'));
    return wireLocked();
  }
  const list = S.propertyList(G);
  $('bizTab').innerHTML = `
    ${G.property.length ? `<div class="card">
      <div class="card-h">What you own</div>
      ${G.property.map(p => `<div class="row">
        <span class="row-n">${esc(p.name)}<em>${money(p.rent)} in, ${money(p.upkeep)} out, each month</em></span>
        <span class="row-v good">${money(p.value - (p.loan || 0))}</span></div>`).join('')}
    </div>` : ''}
    <div class="card">
      <div class="card-h">On the market</div>
      ${list.filter(p => !p.owned).map(p => `<div class="row">
        <span class="row-n">${esc(p.name)}<em>${p.kind} · ${p.sqm} sqm · ${
          (p.yield * 100).toFixed(1)}% a year · ${money(p.rent)} a month</em></span>
        <span style="display:flex;gap:6px">
          <button class="mini" data-buy="${p.id}" ${G.cash >= p.price ? '' : 'disabled'}>${money(p.price)}</button>
          ${K.can(G, 'mortgage') ? `<button class="mini soft" data-loan="${p.id}" ${
            G.cash >= Math.round(p.price * 0.3) ? '' : 'disabled'}>30% down</button>` : ''}
        </span></div>`).join('')}
      ${K.can(G, 'mortgage') ? '' : `<p class="hint-line" style="margin:10px 0 0">
        Buying outright is the only way until ${K.gateNote('mortgage')}.</p>`}
    </div>`;
  qsa('[data-buy]').forEach(b => b.onclick = () => {
    const r = S.buyProperty(G, b.dataset.buy, false);
    if (!r.ok) return toast(r.need ? `Needs ${money(r.need)}.` : 'Not enough in the bank.', 'bad');
    Snd.cash(); render();
  });
  qsa('[data-loan]').forEach(b => b.onclick = () => {
    const r = S.buyProperty(G, b.dataset.loan, true);
    if (!r.ok) return toast('Not enough for the deposit.', 'bad');
    Snd.cash(); render();
  });
}

/* ======================================================================
   HR
   ====================================================================== */

/* ======================================================================
   Adverts the player chooses, and the shop
   ====================================================================== */

/** A button that offers a reward for an advert, or for nothing with the Pass. */
const adBtn = (id, title, sub, extra = '') => !Pay.ADS_ON ? '' : `<button class="ad-btn" id="${id}" ${extra}>
    <i class="ad-play"></i><span class="ad-t"><b>${title}</b><em>${sub}</em></span>
    <span class="ad-tag">${Pay.hasPass() ? 'Free' : 'Watch'}</span></button>`;

let watching = false;
/** Plays the advert, then gives the reward only if it was earned. */
async function watchFor(placement, give) {
  if (watching) return;
  watching = true;
  try {
    const ok = await Pay.rewarded(placement);
    if (!ok) { toast('No advert is ready. Try again in a minute.'); return; }
    const r = give();
    Snd.cash(); save(); render();
    return r;
  } finally { watching = false; }
}

function shopDoor() {
  return `<button class="skills-door shop-door" id="toShop">
    <i class="tile-ic">${glyph('handshake')}</i>
    <div><b>Shop</b><span>${!Pay.ADS_ON ? 'Investors, when you want to go faster' : Pay.hasPass() ? 'Dealer Pass — thank you' : Pay.adFree() ? 'No Ads — thank you' : 'No Ads, the Dealer Pass, investors'}</span></div>
    <span class="chev"></span>
  </button>`;
}

function shopSheet() {
  const row = (key, owned) => {
    const p = Pay.PRODUCTS[key];
    const amount = key === 'small' ? S.investorAmount(G, 'small') : key === 'large' ? S.investorAmount(G, 'large') : 0;
    return `<div class="shop-item ${owned ? 'owned' : ''} ${key === 'pass' ? 'best' : ''}">
      ${key === 'pass' ? '<span class="shop-flag">Best value</span>' : ''}
      <div class="shop-main"><b>${esc(p.name)}${amount ? ` · ${big(amount)}` : ''}</b><span>${esc(p.blurb)}</span></div>
      ${owned ? '<span class="shop-owned">Yours</span>'
        : `<button class="mini go" data-buy="${key}">${esc(Pay.priceOf(key) || (Pay.native() ? '…' : 'Test'))}</button>`}
    </div>`;
  };
  sheet(`<h3>Shop</h3>
    <p class="sheet-sub">Everything here helps you get there sooner. Nothing here is the only way there.</p>
    ${Pay.ADS_ON ? row('pass', Pay.hasPass()) + row('noads', Pay.adFree()) : ''}
    ${row('small', false)}
    ${row('large', false)}
    ${Pay.ADS_ON ? '<button class="ghost" id="shopRestore" style="margin-top:10px">Restore purchases</button>' : ''}
    ${Pay.privacyChoices() ? '<button class="ghost" id="shopPrivacy" style="margin-top:8px">Advert privacy choices</button>' : ''}
    <p class="hint-line" style="margin:12px 2px 0">Payment is taken by Apple. Investors are spent in this game
      and cannot be restored.
      <a href="https://www.naoberuky.com/dev/privacy/forecourt.html" target="_blank" rel="noopener">Privacy policy</a></p>`);
  qsa('[data-buy]').forEach(b => b.onclick = async () => {
    const key = b.dataset.buy;
    b.disabled = true; b.textContent = '…';
    const r = await Pay.purchase(key);
    if (r.ok && (r.key === 'small' || r.key === 'large')) {
      const g = S.grantInvestor(G, r.key);
      Snd.hammer(true); toast(`${big(g.amount)} in the account.`, 'good');
    } else if (r.ok) { Snd.hammer(true); toast('Thank you.', 'good'); }
    else if (r.pending) toast('Waiting for approval.');
    save(); render(); shopSheet();
  });
  if ($('shopRestore')) $('shopRestore').onclick = async () => {
    const r = await Pay.restorePurchases();
    toast(r.restored ? 'Restored.' : 'Nothing to restore on this Apple ID.', r.restored ? 'good' : '');
    render(); shopSheet();
  };
  if ($('shopPrivacy')) $('shopPrivacy').onclick = () => Pay.openPrivacy();
}

/** Wires every advert button on whatever screen is showing. */
function wireAds() {
  if ($('adRest')) $('adRest').onclick = () => watchFor('rest', () => {
    const r = S.rewardRest(G); toast(r.reopened ? 'The gate opens in the morning.' : 'Stress gone. Energy full.', 'good'); });
  if ($('adBonus')) $('adBonus').onclick = () => watchFor('bonus', () => {
    const r = S.rewardBonus(G); if (r.ok) toast(`${big(r.amount)} from the sponsor.`, 'good'); });
  qsa('[data-rush]').forEach(b => b.onclick = e => { e.stopPropagation();
    watchFor('rush', () => { S.rewardRush(G, b.dataset.rush); runTime(0.05); toast('It is here.', 'good'); }); });
  if ($('toShop')) $('toShop').onclick = () => { Snd.tap(); shopSheet(); };
}

/* ======================================================================
   The story, and the group
   ====================================================================== */

const stars = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
const chapterNo = () => Math.min(Em.CHAPTERS.length, G.empire.chapter + 1);

/** One goal as a line with a bar under it. */
function goalLine(g, x) {
  const [have, need] = g.test(G, x);
  const done = have >= need;
  const pct = Math.max(0, Math.min(100, have / need * 100));
  const show = g.money ? `${big(Math.max(0, have))} / ${big(need)}` : `${Math.min(have, need)} / ${need}`;
  return `<div class="goal ${done ? 'done' : ''}">
    <i class="tick ${done ? 'on' : ''}"></i>
    <div class="goal-main"><b>${esc(g.text)}</b>
      <div class="meter"><i class="${done ? 'good' : ''}" style="width:${pct.toFixed(0)}%"></i></div></div>
    <span class="goal-v">${done ? 'Done' : show}</span>
  </div>`;
}

function dueLine() {
  const left = Em.monthsLeft(G);
  const cls = left <= 1 ? 'bad' : left <= 2 ? 'warn' : '';
  const word = left === 0 ? 'Due this month' : `${left} month${left === 1 ? '' : 's'} left`;
  return `<span class="due ${cls}">${word}</span>`;
}

/** The one line on Vehicles that says what the story wants next. */
function storyLine() {
  const E = G.empire;
  if (E.finished) return '';
  const ch = Em.chapter(G);
  const x = S.groupNumbers(G);
  const g = ch.goals.find(g => { const [h, n] = g.test(G, x); return h < n; }) || ch.goals[0];
  const [have, need] = g.test(G, x);
  return `<button class="next-step story" id="storyGo">
    <div class="ns-n">
      <span>Chapter ${chapterNo()} · ${esc(ch.title)} · ${Em.monthsLeft(G)} mo left</span>
      <b>${esc(g.text)}</b>
      <div class="ns-bar"><i style="width:${Math.max(0, Math.min(100, have / need * 100)).toFixed(0)}%"></i></div>
    </div>
    <span class="ns-go">Story</span>
  </button>`;
}

function bizStory() {
  const E = G.empire;
  const x = S.groupNumbers(G);
  const rk = S.rank(G);
  const ch = Em.chapter(G);
  const crane = E.crane;
  const toNext = rk.next ? Math.max(0, Math.min(100, (x.value - rk.at) / (rk.next.at - rk.at) * 100)) : 100;
  $('bizTab').innerHTML = `
    ${E.finished ? `<div class="card chapter">
        <div class="card-h">The end of the story <b>8/8</b></div>
        <p class="ch-p">Crane Motor Group is yours. Nothing is stopping you now except
          the next town and the one after it. The ranks go up to a billion.</p>
        <button class="ghost" id="readLetter">Read the last letter</button>
      </div>`
    : `<div class="card chapter">
      <div class="card-h">Chapter ${chapterNo()} of ${Em.CHAPTERS.length} ${dueLine()}</div>
      <h2 class="ch-title">${esc(ch.title)}</h2>
      <div class="ch-from">From ${esc(ch.from)}</div>
      ${ch.goals.map(g => goalLine(g, x)).join('')}
      <div class="kv"><span>When it is done</span><b>${[
        ch.reward.cash ? big(ch.reward.cash) : '', ch.reward.rep ? `+${ch.reward.rep} reputation` : '',
        Em.CHAPTERS[E.chapter + 1] && Em.CHAPTERS[E.chapter + 1].unlock ? `opens ${Em.CHAPTERS[E.chapter + 1].unlock.toLowerCase()}` : ''
      ].filter(Boolean).join(' · ') || 'The next chapter'}</b></div>
      ${E.missed ? `<p class="hint-line bad-line">Missed ${E.missed} time${E.missed > 1 ? 's' : ''}.
        Each time Crane moves into another town.</p>` : ''}
      <button class="ghost" id="readLetter">Read the letter again</button>
    </div>`}

    ${crane.started ? `<div class="card crane ${crane.bought ? 'won' : ''}">
      <div class="card-h">Crane Motor Group <b>${crane.bought ? 'Yours' : big(crane.value)}</b></div>
      ${crane.bought ? `<p class="ch-p">Forty-one sites, run as a division of the group:
          about ${big(crane.division)} a month.</p>`
      : `<div class="row" style="border:0;padding-bottom:2px">
          <span class="row-n" style="flex:1">Taking your customers
            <div class="meter"><i class="bad" style="width:${(crane.pressure / 0.34 * 100).toFixed(0)}%"></i></div></span>
          <span class="row-v" style="color:var(--bad)">−${Math.round(crane.pressure * 100)}%</span></div>
        <p class="hint-line" style="margin:6px 0 0">Every month he is bigger. He is in
          ${crane.cities.map(id => esc(S.CITIES.find(c => c.id === id).name)).join(', ')}.
          A branch of yours, his town or not, and a marketing department push him back.
          A branch in a town he is in sells a fifth less.</p>`}
    </div>` : ''}

    <div class="card">
      <div class="card-h">The story so far</div>
      ${Em.CHAPTERS.map((c, i) => {
        const done = E.done.find(d => d.id === c.id);
        const now = i === E.chapter && !E.finished;
        return `<div class="task ${done ? 'done' : ''}">
          <i class="tick ${done ? 'on' : ''}"></i>
          <div class="task-main"><b>${i <= E.chapter || E.finished ? esc(c.title) : `Chapter ${i + 1}`}</b>
            <div class="prog">${done ? `Done${done.late ? ' late' : ''}` : now ? 'Now' : c.unlock ? `Opens ${esc(c.unlock.toLowerCase())}` : ''}</div></div>
          ${done ? '<span class="pay">✓</span>' : ''}
        </div>`;
      }).join('')}
    </div>`;
  $('readLetter').onclick = () => { G.empire.letter = E.finished ? 'end' : ch.id; maybeLetter(true); };
}

/** The letter that opens a chapter. Shown once, on whatever screen you are on. */
function maybeLetter(force = false) {
  const E = G.empire;
  if (!E || !E.letter) return;
  if (!force && (!$('sheetWrap').hidden || !$('intro').hidden)) return;
  const id = E.letter;
  const ch = id === 'end' ? Em.CHAPTERS[Em.CHAPTERS.length - 1] : Em.CHAPTER_BY_ID[id];
  if (!ch) { E.letter = null; return; }
  const ending = id === 'end';
  const n = Em.CHAPTERS.indexOf(ch) + 1;
  const prev = !ending && n > 1 ? Em.CHAPTERS[n - 2] : null;
  const x = S.groupNumbers(G);
  sheet(`<div class="letter">
      ${prev && E.done.some(d => d.id === prev.id) ? `<div class="letter-done">${esc(prev.title)} — done.
        ${prev.reward.cash ? big(prev.reward.cash) + ' in the account.' : ''}</div>` : ''}
      <div class="letter-ch">${ending ? 'The end' : `Chapter ${n} of ${Em.CHAPTERS.length}`}</div>
      <h3>${esc(ending ? 'The yard at Ardwick' : ch.title)}</h3>
      ${ending ? `<p>${esc(ch.done)}</p>
        <p>You are worth ${esc(big(x.value))}. Ray had four spaces and a kettle.</p>
        <p>The story is over and the business is not. There is a rank for a billion.</p>`
      : `<div class="letter-from"><b>${esc(ch.from)}</b><span>${esc(ch.role)}</span></div>
        ${ch.letter.map(p => `<p>${esc(p)}</p>`).join('')}
        <div class="letter-goals"><div class="card-h">To do · ${ch.months} months</div>
          ${ch.goals.map(g => `<div class="lg">${esc(g.text)}</div>`).join('')}
          ${ch.unlock ? `<div class="lg open">Opens: ${esc(ch.unlock)}</div>` : ''}</div>`}
    </div>
    <button class="cta" id="letterOk"><span class="cta-main">${ending ? 'CARRY ON' : 'RIGHT THEN'}</span></button>`, false);
  $('letterOk').onclick = () => {
    E.letter = null; save(); closeSheet(); Snd.tap();
    if (view.showReport) { view.showReport = false; reportSheet(); }
  };
  Snd.chime();
}

/* ----------------------------------------------------------- the group */

function bizGroup() {
  const E = G.empire;
  if (!Em.chapterAt(G, 'branch')) {
    $('bizTab').innerHTML = `<div class="locked">
      <div class="pad-lock">${glyph('lock')}</div>
      <b>The group</b>
      <p>Branches in other towns, run by managers you hire; a head office; manufacturer
        franchises; the stock market. One pitch cannot fight Crane for ever.</p>
      <p style="color:var(--accent);font-weight:700">Opens in chapter 3 of the story</p>
      <button class="cta ghost-cta" id="toStory" style="margin:0"><span class="cta-main">OPEN THE STORY</span></button>
    </div>`;
    $('toStory').onclick = () => openBiz('story');
    return;
  }
  const x = S.groupNumbers(G);
  const r = E.report;
  const ch = Em.chapter(G);
  $('bizTab').innerHTML = `
    <div class="figures">
      <div><b>${big(x.value)}</b><span>group value</span></div>
      <div><b class="${x.monthly > 0 ? 'good' : x.monthly < 0 ? 'bad' : ''}">${big(x.monthly)}</b><span>a month</span></div>
      <div><b>${x.branches}</b><span>branches</span></div>
      <div><b>${x.franchises}</b><span>franchises</span></div>
    </div>
    ${r ? `<button class="ghost report-btn" id="lastReport">Last month: <b class="${r.total >= 0 ? 'good' : 'bad'}">${
      r.total >= 0 ? '+' : ''}${big(r.total)}</b><span>See the figures</span></button>` : ''}

    ${ch && ch.id === 'float' && !E.floated ? floatCard(x) : ''}
    ${ch && ch.id === 'takeover' && !E.crane.bought ? takeoverCard(x) : ''}

    <div class="card-h" style="margin:14px 2px 8px">Branches</div>
    ${E.branches.length ? E.branches.map(branchRow).join('')
      : `<div class="empty"><div class="glyph">${glyph('house')}</div><b>No branches yet.</b>
         <p>A branch is a site in another town with a manager running it. You put up the
           money for the fit-out and the stock; they send you what is left each month.</p></div>`}
    <button class="cta" id="openBranch" data-dock style="margin-top:12px">
      <span class="cta-main">OPEN A BRANCH</span>
      <span class="cta-sub">From ${big(Em.openCost(Em.FORMATS[0]))} · ${14 - E.branches.length} towns left</span></button>

    ${Em.chapterAt(G, 'three') ? `<div class="card" style="margin-top:14px">
      <div class="card-h">Head office</div>
      ${Em.HEAD_OFFICE.map(h => {
        const own = E.hq[h.id], open = Em.hqOpen(G, h);
        return `<div class="row">
          <span class="row-n">${esc(h.name)}<em>${esc(h.does)} ${big(h.monthly)} a month.</em></span>
          ${own ? '<span class="row-v accent">Running</span>'
            : !open ? `<span class="row-v" style="color:var(--faint)">Ch. ${h.chapter}</span>`
            : `<button class="mini ${G.cash >= h.cost ? 'go' : ''}" data-hq="${h.id}" ${G.cash >= h.cost ? '' : 'disabled'}>${big(h.cost)}</button>`}
        </div>`;
      }).join('')}
    </div>` : ''}`;

  qsa('[data-branch]').forEach(b => b.onclick = () => { Snd.tap(); branchSheet(b.dataset.branch); });
  $('openBranch').onclick = () => { Snd.tap(); view.open = { format: 'lot', city: null, mgr: null }; openSheet(); };
  if ($('lastReport')) $('lastReport').onclick = reportSheet;
  qsa('[data-hq]').forEach(b => b.onclick = () => {
    const h = Em.HQ_BY_ID[b.dataset.hq];
    confirmSheet(h.name, `${h.does} It costs ${big(h.cost)} to set up and ${big(h.monthly)} every month after, whatever the branches do.`,
      `Set it up · ${big(h.cost)}`, () => {
        const res = S.buyHQ(G, h.id);
        if (!res.ok) return toast('Not enough in the bank.', 'bad');
        Snd.cash(); toast(`${h.name} running.`, 'good'); render();
      });
  });
  if ($('doFloat')) $('doFloat').onclick = () => confirmSheet('Float the group',
    `A quarter of the group is sold on the stock market for about ${big(x.value * 0.25)}. The money goes into the business. From then on the market values the group a quarter higher, and you answer to shareholders.`,
    'Ring the bell', () => {
      const res = S.floatGroup(G);
      if (!res.ok) return toast(res.reason === 'small' ? 'The market wants a group worth £25m.' : 'Not yet.', 'bad');
      Snd.hammer(true); toast(`Floated. ${big(res.raised)} raised.`, 'good'); render();
    });
  if ($('doCrane')) $('doCrane').onclick = () => {
    const price = Em.cranePrice(G);
    const shares = Math.min(Em.shareRoom(G, x.value), Math.round(price * 0.5));
    confirmSheet('Buy Crane Motor Group',
      `${big(price)}: ${big(shares)} paid in new shares and ${big(price - shares)} in cash. Forty-one sites come with it, and Crane stops taking your customers for good.`,
      'Buy him', () => {
        const res = S.buyCrane(G);
        if (!res.ok) return toast(`Needs ${big(res.need)} in cash. Draw on the floorplan.`, 'bad');
        Snd.hammer(true); render();
      });
  };
}

function floatCard(x) {
  const ok = x.value >= 2.5e7;
  return `<div class="card big-move">
    <div class="card-h">The stock market</div>
    <p class="ch-p">Sell a quarter of the group. About <b>${big(x.value * 0.25)}</b> comes in, and the
      market values everything a quarter higher from then on.</p>
    <button class="cta" id="doFloat" ${ok ? '' : 'disabled'}><span class="cta-main">FLOAT THE GROUP</span>
      <span class="cta-sub">${ok ? 'Ashe & Merrow are ready' : `Needs a group worth £25m — you are at ${big(x.value)}`}</span></button>
  </div>`;
}

function takeoverCard(x) {
  const price = Em.cranePrice(G);
  const shares = Math.min(Em.shareRoom(G, x.value), Math.round(price * 0.5));
  return `<div class="card big-move">
    <div class="card-h">Crane Motor Group <b>${big(price)}</b></div>
    <div class="kv"><span>In new shares</span><b>${big(shares)}</b></div>
    <div class="kv"><span>In cash</span><b>${big(price - shares)}</b></div>
    <div class="kv"><span>Room on the floorplan</span><b>${big(S.borrowRoom(G))}</b></div>
    <p class="hint-line" style="margin:8px 0 10px">The price goes up every month.</p>
    <button class="cta" id="doCrane"><span class="cta-main">BUY CRANE</span>
      <span class="cta-sub">${G.cash >= price - shares ? 'You have the cash' : `${big(price - shares - G.cash)} short — draw it on Books`}</span></button>
  </div>`;
}

function branchRow(b) {
  const f = Em.FORMAT_BY_ID[b.format];
  const fc = S.forecast(G, b);
  const net = b.last == null ? fc.net : b.last;
  const fr = b.franchise ? Em.FRANCHISE_BY_MAKE[b.franchise] : null;
  return `<button class="branch-row" data-branch="${b.id}">
    <div class="br-ic ${b.format}">${glyph(b.format === 'lot' ? 'car' : 'house')}</div>
    <div class="br-main">
      <div class="br-name">${esc(b.name)}${fr ? `<span class="tag accent">${esc(fr.name)}</span>` : ''}</div>
      <div class="br-spec">${esc(f.name)} · ${b.manager ? `${esc(b.manager.name)} ${stars(b.manager.stars)}` : '<b style="color:var(--bad)">No manager</b>'}</div>
      ${b.lastEvent ? `<div class="br-ev">${esc(b.lastEvent)}</div>` : ''}
    </div>
    <div class="br-v"><b class="${net >= 0 ? 'good' : 'bad'}">${net >= 0 ? '+' : ''}${big(net)}</b>
      <span>${b.last == null ? 'expected' : 'last month'}</span></div>
  </button>`;
}

function branchSheet(id) {
  const E = G.empire;
  const b = E.branches.find(x => x.id === id);
  if (!b) return closeSheet();
  const f = Em.FORMAT_BY_ID[b.format];
  const fc = S.forecast(G, b);
  const up = Em.upgradeCost(b);
  const upOpen = up && Em.formatOpen(G, up.to);
  const city = S.CITIES.find(c => c.id === b.city);
  const frOpen = Em.chapterAt(G, 'badge');
  sheet(`<h3>${esc(b.name)}</h3>
    <p class="sheet-sub">${esc(f.name)} · ${f.slots} cars · a town of ${city.size >= 1 ? 'decent' : 'modest'} size${
      fc.crane ? ' · <b style="color:var(--bad)">Crane is here</b>' : ''}</p>
    <div class="card flat">
      <div class="kv"><span>Cars sold, a month</span><b>about ${fc.sold}</b></div>
      <div class="kv"><span>Made on them</span><b>${big(fc.gross)}</b></div>
      ${fc.newCars ? `<div class="kv"><span>New ${esc(Em.FRANCHISE_BY_MAKE[b.franchise].name)}s</span><b>${big(fc.newCars)}</b></div>` : ''}
      <div class="kv"><span>Rent, crew and manager</span><b>${big(-fc.costs)}</b></div>
      <div class="kv"><span>Expected each month</span><b class="${fc.net >= 0 ? 'good' : 'bad'}">${big(fc.net)}</b></div>
      ${b.lifetime ? `<div class="kv"><span>Made since it opened</span><b>${big(b.lifetime)}</b></div>` : ''}
    </div>
    <div class="card-h" style="margin:12px 2px 6px">Manager</div>
    ${b.manager ? `<div class="mgr cur"><div><b>${esc(b.manager.name)} ${stars(b.manager.stars)}</b>
      <span>${esc(b.manager.past)}</span></div><em>${money(b.manager.wage)}/mo</em></div>`
      : `<p class="hint-line bad-line" style="margin:0 0 8px">Nobody is running it. It sells less than half what it could.</p>`}
    <div class="sub-h">${b.manager ? 'Replace with' : 'Who answered the advert'} · a month's wages to bring in</div>
    ${E.pool.map(m => `<button class="mgr" data-hire="${m.id}"><div><b>${esc(m.name)} ${stars(m.stars)}</b>
      <span>${esc(m.past)}</span></div><em>${money(m.wage)}/mo</em></button>`).join('')}

    ${f.id !== 'lot' ? `<div class="card-h" style="margin:14px 2px 6px">Franchise</div>
      ${!frOpen ? '<p class="hint-line">Opens in chapter 5 of the story.</p>'
      : b.franchise ? `<p class="hint-line" style="margin:0">${esc(Em.FRANCHISE_BY_MAKE[b.franchise].name)} badge over the door.</p>`
      : Em.FRANCHISES.map(fr => {
          const can = Em.franchiseFor(G, b, fr.make);
          return `<div class="row"><span class="row-n">${esc(fr.name)}<em>${big(fr.per[b.format] || 0)} a month in new cars · needs ${fr.rep} rep</em></span>
            ${can.ok ? `<button class="mini go" data-fr="${fr.make}">${big(fr.fee)}</button>`
              : `<span class="row-v" style="color:var(--faint);font-size:12px">${esc(can.why)}</span>`}</div>`;
        }).join('')}` : `<p class="hint-line" style="margin:12px 0 0">A car lot cannot take a franchise. A showroom can.</p>`}

    ${up ? `<button class="cta" id="brUp" ${upOpen && G.cash >= up.cost ? '' : 'disabled'} style="margin-top:14px">
      <span class="cta-main">MAKE IT A ${esc(up.to.name.toUpperCase())}</span>
      <span class="cta-sub">${upOpen ? `${big(up.cost)} · ${up.to.slots} cars` : `Opens in chapter ${up.to.chapter}`}</span></button>` : ''}
    <button class="ghost" id="brSell" style="margin-top:8px">Sell it · ${big(Em.sellBack(b))} back</button>`);

  qsa('[data-hire]').forEach(x => x.onclick = () => {
    const r = S.hireManager(G, b.id, x.dataset.hire);
    if (!r.ok) return toast(`Bringing them in costs ${money(r.need)}.`, 'bad');
    Snd.cash(); toast('New manager in.', 'good'); render(); branchSheet(b.id);
  });
  qsa('[data-fr]').forEach(x => x.onclick = () => {
    const r = S.signFranchise(G, b.id, x.dataset.fr);
    if (!r.ok) return toast(r.reason || 'Not yet.', 'bad');
    Snd.hammer(true); toast('Franchise signed.', 'good'); render(); branchSheet(b.id);
  });
  if ($('brUp')) $('brUp').onclick = () => {
    const r = S.upgradeBranch(G, b.id);
    if (!r.ok) return toast(r.reason === 'cash' ? `Needs ${big(r.need)}.` : 'Not yet.', 'bad');
    Snd.cash(); render(); branchSheet(b.id);
  };
  $('brSell').onclick = () => confirmSheet(`Sell ${b.name}`,
    `You get ${big(Em.sellBack(b))} back for the site and the stock. Crane will have a sign up by the weekend.`,
    'Sell it', () => { S.sellBranch(G, b.id); render(); });
}

/** Open a branch: what, where and who, on one sheet. */
function openSheet() {
  const E = G.empire;
  const o = view.open;
  const f = Em.FORMAT_BY_ID[o.format];
  const taken = new Set(E.branches.map(b => b.city));
  const towns = S.CITIES.filter(c => c.id !== 'home').sort((a, b) => b.size - a.size);
  const cost = Em.openCost(f);
  const short = G.cash < cost;
  sheet(`<h3>Open a branch</h3>
    <p class="sheet-sub">The fit-out and the stock are your money, and the stock stays yours: sell
      the branch and most of it comes back.</p>
    <div class="sub-h">What</div>
    <div class="pick-grid">${Em.FORMATS.map(x => {
      const open = Em.formatOpen(G, x);
      return `<button class="pick ${x.id === o.format ? 'on' : ''}" data-of="${x.id}" ${open ? '' : 'disabled'}>
        <b>${esc(x.name)}</b><span>${open ? `${x.slots} cars · ${big(Em.openCost(x))}` : `Chapter ${x.chapter}`}</span></button>`;
    }).join('')}</div>
    <p class="hint-line" style="margin:6px 2px 0">${esc(f.blurb)}</p>
    <div class="sub-h">Where</div>
    <div class="town-list">${towns.map(c => {
      const crane = E.crane.cities.includes(c.id) && !E.crane.bought;
      const used = taken.has(c.id);
      return `<button class="town ${o.city === c.id ? 'on' : ''} ${crane ? 'crane-town' : ''}" data-oc="${c.id}" ${used ? 'disabled' : ''}>
        <b>${esc(c.name)}</b><span>${used ? 'Yours' : crane ? 'Crane is here' : `${c.size >= 1.05 ? 'Big' : c.size >= 0.85 ? 'Middling' : 'Small'} · ${c.km} km`}</span></button>`;
    }).join('')}</div>
    <div class="sub-h">Who runs it</div>
    ${E.pool.map(m => `<button class="mgr ${o.mgr === m.id ? 'on' : ''}" data-om="${m.id}"><div><b>${esc(m.name)} ${stars(m.stars)}</b>
      <span>${esc(m.past)}</span></div><em>${money(m.wage)}/mo</em></button>`).join('')}
    <button class="cta sheet-go" id="doOpen" ${o.city && !short ? '' : 'disabled'} style="margin-top:12px">
      <span class="cta-main">OPEN IT · ${big(cost)}</span>
      <span class="cta-sub">${short ? `${big(cost - G.cash)} short — the floorplan on Books will lend it`
        : !o.city ? 'Pick a town' : !o.mgr ? 'Nobody to run it yet — it will sell half as much' : 'Ready'}</span></button>`);
  qsa('[data-of]').forEach(x => x.onclick = () => { o.format = x.dataset.of; openSheet(); });
  qsa('[data-oc]').forEach(x => x.onclick = () => { o.city = x.dataset.oc; openSheet(); });
  qsa('[data-om]').forEach(x => x.onclick = () => { o.mgr = o.mgr === x.dataset.om ? null : x.dataset.om; openSheet(); });
  $('doOpen').onclick = () => {
    const r = S.openBranch(G, o.city, o.format, o.mgr);
    if (!r.ok) return toast(r.reason === 'cash' ? `Needs ${big(r.need)}.` : 'Cannot open there.', 'bad');
    closeSheet(); Snd.hammer(true); toast(`${r.branch.name} is open.`, 'good');
    save(); openBiz('group');
  };
}

function reportSheet() {
  const r = G.empire.report;
  if (!r) return;
  sheet(`<h3>The month</h3>
    <p class="sheet-sub">What each part of the group sent back, after its own rent and wages.</p>
    <div class="card flat">
      ${r.lines.map(l => `<div class="kv"><span>${esc(l.name)}${l.event ? `<em class="ev">${esc(l.event)}</em>` : ''}</span>
        <b class="${l.net >= 0 ? 'good' : 'bad'}">${l.net >= 0 ? '+' : ''}${big(l.net)}</b></div>`).join('')}
      <div class="kv total"><span>Into the account</span><b class="${r.total >= 0 ? 'good' : 'bad'}">${r.total >= 0 ? '+' : ''}${big(r.total)}</b></div>
    </div>
    ${S.monthBoost(G) ? adBtn('adMonth', `Half as much again · +${big(S.monthBoost(G))}`, 'Once a month') : ''}
    <button class="cta" id="repOk" style="margin-top:10px"><span class="cta-main">GOOD</span></button>`);
  $('repOk').onclick = closeSheet;
  if ($('adMonth')) $('adMonth').onclick = async () => {
    const ok = await Pay.rewarded('month');
    if (!ok) return toast('No advert is ready. Try again in a minute.');
    const res = S.rewardMonth(G);
    if (res.ok) { Snd.cash(); toast(`+${big(res.amount)}.`, 'good'); }
    save(); render(); reportSheet();
  };
}

function renderHR() {
  if (!K.can(G, 'staff')) {
    $('hrBody').innerHTML = `<h1 class="page">Staff</h1>` + locked('Hiring',
      'One person can only be in one place. Staff are how you buy a car in Vossen and sell one here on the same afternoon.',
      K.gateNote('staff'));
    return wireLocked();
  }
  const bill = Object.keys(G.staff).filter(k => G.staff[k])
    .reduce((a, k) => a + S.STAFF_BY_ID[k].wage, 0);
  $('hrBody').innerHTML = `
    <h1 class="page">Staff</h1>
    <p class="sub-line">Wages go out every month whether anyone buys anything or not.</p>
    <div class="figures">
      <div><b>${Object.keys(G.staff).filter(k => G.staff[k]).length}</b><span>on the payroll</span></div>
      <div><b>${money(bill)}</b><span>a month</span></div>
    </div>
    <div class="card">
      ${S.STAFF.map(s => `<div class="row">
        <span class="row-n">${esc(s.name)}<em>${esc(s.does)}</em></span>
        ${G.staff[s.id]
          ? `<button class="mini" data-fire="${s.id}">Let go</button>`
          : `<button class="mini ${G.cash >= s.wage ? 'go' : ''}" data-hire="${s.id}">${money(s.wage)}/mo</button>`}
      </div>`).join('')}
    </div>`;
  qsa('[data-hire]').forEach(b => b.onclick = () => {
    const r = S.hire(G, b.dataset.hire);
    if (!r.ok) return toast(`Needs ${r.need}.`, 'bad');
    Snd.chime(); render();
  });
  qsa('[data-fire]').forEach(b => b.onclick = () => { S.letGo(G, b.dataset.fire); render(); });
}

/* ======================================================================
   Skills
   ====================================================================== */

function renderSkills() {
  const cat = view.skillCat;
  const mine = K.SKILLS.filter(s => s.cat === cat);
  const spent = K.SKILLS.reduce((a, s) => {
    let t = 0; for (let l = 0; l < (G.skills[s.id] || 0); l++) t += K.levelCost(s, l); return a + t;
  }, 0);
  const levels = Object.values(G.skills).reduce((a, n) => a + n, 0);

  $('skillsBody').innerHTML = `
    <h1 class="page">Skills</h1>
    <div class="figures">
      <div><b>${levels}</b><span>levels bought</span></div>
      <div><b>${money(spent)}</b><span>put into training</span></div>
      <div><b>${K.SKILLS.length * K.MAX_LEVEL}</b><span>levels in all</span></div>
    </div>
    <div class="seg" id="skSeg">${K.CATEGORIES.map(c =>
      `<button data-sc="${c.id}" class="${cat === c.id ? 'on' : ''}">${c.name}</button>`).join('')}</div>
    ${mine.map(s => {
      const lv = G.skills[s.id] || 0;
      const maxed = lv >= K.MAX_LEVEL;
      const cost = maxed ? 0 : K.levelCost(s, lv);
      const next = maxed ? null : s.show(s.at(lv + 1));
      const un = K.unlockList(G, s);
      return `<div class="skill">
        <div class="skill-top">
          <div style="min-width:0">
            <b>${esc(s.name)}</b>
            <p>${esc(s.blurb)}</p>
          </div>
          <span class="lv">Lv ${lv}/${K.MAX_LEVEL}</span>
        </div>
        <div class="pips">${[...Array(K.MAX_LEVEL)].map((_, i) =>
          `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
        <div class="now">${esc(s.show(s.at(lv)))}</div>
        ${next ? `<div class="next">Next: ${esc(next)}</div>` : ''}
        ${un.map(u => `<div class="unlock ${u.got ? 'got' : ''}">
          ${u.got ? '✓' : '<i class="mini-lock"></i>'} <b>Lv ${u.level}</b> · ${esc(u.what)}</div>`).join('')}
        ${maxed ? '<button class="ghost wide" disabled>Nothing more to learn</button>'
          : `<button class="ghost wide" data-train="${s.id}" ${G.cash >= cost ? '' : 'disabled'}>
              ${G.cash >= cost ? 'Train' : 'Not enough'} <b style="float:right">${money(cost)}</b></button>`}
      </div>`;
    }).join('')}`;

  qsa('[data-sc]').forEach(b => b.onclick = () => { view.skillCat = b.dataset.sc; render(); });
  qsa('[data-train]').forEach(b => b.onclick = () => {
    const r = S.train(G, b.dataset.train);
    if (!r.ok) return toast('Not enough in the bank.', 'bad');
    Snd.chime();
    toast(r.opened ? `Opens ${r.opened}.` : 'Levelled up.', 'good');
    view.keepScroll = document.querySelector('.screen.on .scroll').scrollTop;
    render();
  });
}

/* ======================================================================
   Shop
   ====================================================================== */

function renderShop() {
  if (!K.can(G, 'proshop')) {
    $('shopBody').innerHTML = `<h1 class="page">ProShop</h1>` + locked('The ProShop',
      'A trailer pays for itself in about a dozen collections. A ramp means you stop paying somebody else to do the work.',
      K.gateNote('proshop'));
    return wireLocked();
  }
  $('shopBody').innerHTML = `
    <h1 class="page">ProShop</h1>
    <p class="sub-line">Bought once, owned for good. Some of it has upkeep.</p>
    <div class="card">
      ${S.PROSHOP.map(p => `<div class="row">
        <span class="row-n">${esc(p.name)}<em>${esc(p.note)}</em></span>
        ${G.owns[p.id] ? '<span class="row-v good">Owned</span>'
          : `<button class="mini ${G.cash >= p.cost ? 'go' : ''}" data-kit="${p.id}" ${
              G.cash >= p.cost ? '' : 'disabled'}>${money(p.cost)}</button>`}
      </div>`).join('')}
    </div>`;
  qsa('[data-kit]').forEach(b => b.onclick = () => {
    const r = S.buyKit(G, b.dataset.kit);
    if (!r.ok) return toast(r.need ? `Needs ${r.need}.` : 'Not enough in the bank.', 'bad');
    Snd.cash(); render();
  });
}

/* ======================================================================
   Profile — how you are doing and how you are holding up
   ====================================================================== */

function skillsDoor() {
  const levels = Object.values(G.skills).reduce((a, n) => a + n, 0);
  const can = K.SKILLS.filter(s => (G.skills[s.id] || 0) < K.MAX_LEVEL
    && G.cash >= K.levelCost(s, G.skills[s.id] || 0)).length;
  return `<button class="skills-door" id="toSkillsP">
    <i class="tile-ic">${glyph('star')}</i>
    <div><b>Skills</b><span>${levels} of ${K.SKILLS.length * K.MAX_LEVEL} levels${can ? ` · <em>${can} you can afford</em>` : ''}</span></div>
    <span class="chev"></span>
  </button>`;
}

function renderProfile() {
  const cond = C.howYouAre(G);
  const hrs = C.hoursOpen(G.clock);
  const tasks = G.tasks || [];
  const got = G.badges.length;

  $('profileBody').innerHTML = `
    <h1 class="page">You</h1>
    ${skillsDoor()}
    ${shopDoor()}

    <div class="card">
      <div class="card-h">How you are holding up <b>${esc(cond.word)}</b></div>
      <div class="row" style="border:0;padding-bottom:4px">
        <span class="row-n" style="flex:1">Stress
          <div class="meter"><i class="${G.stress > 60 ? 'bad' : G.stress > 35 ? 'warn' : 'good'}"
            style="width:${G.stress.toFixed(0)}%"></i></div></span>
        <span class="row-v">${G.stress.toFixed(0)}%</span>
      </div>
      <div class="row" style="border:0">
        <span class="row-n" style="flex:1">Energy
          <div class="meter"><i class="${G.energy < 30 ? 'bad' : G.energy < 55 ? 'warn' : 'good'}"
            style="width:${G.energy.toFixed(0)}%"></i></div></span>
        <span class="row-v">${G.energy.toFixed(0)}%</span>
      </div>
      ${(G.stress > 25 || G.energy < 75) && !S.restingUntil(G) ? adBtn('adRest', 'Take a break', 'Stress to nothing, energy full') : ''}
      <p class="hint-line" style="margin:8px 0 0">Everything you do is
        ${(C.sharpness(G) * 100).toFixed(0)}% as sharp as it would be on a good day.
        A night puts some of it back.</p>
      ${S.restingUntil(G) ? `<div style="margin-top:10px;background:var(--bad-soft);
        border-radius:12px;padding:11px 13px;font-size:13px;font-weight:700;color:var(--bad)">
        The gate is shut for ${S.restingUntil(G)} more day${S.restingUntil(G) === 1 ? '' : 's'}.
        You could not face opening it.</div>`
      : G.burnDays >= 3 ? `<div style="margin-top:10px;background:var(--warn-soft);
        border-radius:12px;padding:11px 13px;font-size:13px;font-weight:700;color:var(--warn)">
        ${G.burnDays} days running at this. Shorten the day before it shortens it for you.</div>` : ''}
    </div>

    <div class="card">
      <div class="card-h">Working hours · ${hrs} hrs a day</div>
      <div class="row">
        <span class="row-n">Open<em>People only come while the gate is open</em></span>
        <span style="display:flex;gap:7px;align-items:center">
          <button class="mini" data-h="open-">−</button>
          <b style="font-variant-numeric:tabular-nums">${String(G.clock.open).padStart(2, '0')}:00</b>
          <button class="mini" data-h="open+">+</button></span>
      </div>
      <div class="row">
        <span class="row-n">Close<em>A longer day wears you out faster</em></span>
        <span style="display:flex;gap:7px;align-items:center">
          <button class="mini" data-h="close-">−</button>
          <b style="font-variant-numeric:tabular-nums">${String(G.clock.close).padStart(2, '0')}:00</b>
          <button class="mini" data-h="close+">+</button></span>
      </div>
    </div>

    ${stepsCard(false)}

    <div class="card">
      <div class="card-h">This month</div>
      ${tasks.length ? tasks.map(t => `<div class="task ${t.done >= t.need ? 'done' : ''}">
        <div class="task-main">
          <b>${esc(t.text)}</b>
          <div class="prog">${Math.min(t.done, t.need)} of ${t.need}${t.paid ? ' · paid' : ''}</div>
          <div class="meter"><i class="${t.done >= t.need ? 'good' : ''}"
            style="width:${Math.min(100, t.done / t.need * 100).toFixed(0)}%"></i></div>
        </div>
        <span class="pay">${money(t.cash)}<br><span style="color:var(--muted)">+${t.rep} rep</span></span>
      </div>`).join('') : '<p class="hint-line" style="margin:0">Nothing set yet.</p>'}
      <p class="hint-line" style="margin:10px 0 0">Paid at the end of the month, if they are done.</p>
    </div>

    <div class="card">
      <div class="card-h">What you have done · ${got}/${S.BADGES.length}</div>
      <div class="badges">${S.BADGES.map(b => {
        const has = G.badges.includes(b.id);
        return `<div class="badge ${has ? 'on' : ''}">
          <b>${esc(b.name)}</b><span>${esc(b.want)}</span><em>${money(b.cash)}</em></div>`;
      }).join('')}</div>
    </div>

    <div class="card">
      <div class="card-h">The numbers</div>
      <div class="kv"><span>Cars bought</span><b>${G.stats.bought}</b></div>
      <div class="kv"><span>Cars sold</span><b>${G.stats.sold}</b></div>
      <div class="kv"><span>Gross profit</span><b style="color:${
        G.stats.grossProfit >= 0 ? 'var(--go)' : 'var(--bad)'}">${money(G.stats.grossProfit)}</b></div>
      <div class="kv"><span>Spent on getting them ready</span><b>${money(G.stats.recon)}</b></div>
      <div class="kv"><span>Collection trips</span><b>${G.stats.trips}</b></div>
      <div class="kv"><span>Hours on the pitch</span><b>${Math.round(G.stats.hoursWorked)}</b></div>
      <div class="kv"><span>Sold with nothing hidden</span><b>${G.stats.honest}</b></div>
      <div class="kv"><span>Came back</span><b style="color:${
        G.stats.comebacks ? 'var(--bad)' : ''}">${G.stats.comebacks}</b></div>
    </div>

    <div class="card">
      <div class="card-h">What has happened</div>
      ${G.log.slice(0, 14).map(l => `<div class="news">
        <b style="color:${l.kind === 'bad' ? 'var(--bad)' : l.kind === 'good' || l.kind === 'sell' ? 'var(--go)' : ''}">${
          esc(l.text)}</b><span>${esc(l.on)} · ${esc(l.at)}</span></div>`).join('')
        || '<p class="hint-line" style="margin:0">Nothing yet.</p>'}
    </div>

    <button class="ghost wide" id="restart">Start again</button>`;

  wireSteps();
  qsa('[data-h]').forEach(b => b.onclick = () => {
    const k = b.dataset.h;
    const o = G.clock.open, c = G.clock.close;
    if (k === 'open-') S.setHours(G, o - 1, c);
    if (k === 'open+') S.setHours(G, o + 1, c);
    if (k === 'close-') S.setHours(G, o, c - 1);
    if (k === 'close+') S.setHours(G, o, c + 1);
    render();
  });
  $('restart').onclick = () => confirmSheet('Start again?',
    'Everything goes — the stock, the money, the skills, all of it.', 'Start again', () => {
      localStorage.removeItem(SAVE); G = S.newGame(); view.tab = 'vehicles'; view.deep = null;
      showIntro(); render();
    });
}

/* ======================================================================
   Bits and pieces
   ====================================================================== */

/**
 * The car's paperwork, as a reader would go through it. `full` is for a car
 * you own; a listing gets only what the seller chose to show, and what is
 * missing from it is the most useful thing on the page.
 */
function paperwork(h, car, { full = false, missing = 0 } = {}) {
  const mots = [...(h.mots || [])].reverse();
  const services = [...(h.services || [])].reverse();
  const lastMot = mots[0];
  return `
    <div class="card">
      <div class="card-h">The paperwork${full ? '' : ' · as advertised'}</div>
      <div class="kv"><span>Service stamps</span><b>${h.stamps || 0}</b></div>
      ${h.gap ? `<div class="kv"><span>Nothing in the book</span>
        <b style="color:var(--warn)">${h.gap.from} to ${h.gap.to}</b></div>` : ''}
      <div class="kv"><span>Tests on file</span><b${missing ? ' style="color:var(--warn)"' : ''}>${
        mots.length}${missing ? ` · ${missing} missing` : ''}</b></div>
      ${lastMot ? `<div class="kv"><span>Last test</span><b style="color:${
        lastMot.result === 'fail' ? 'var(--bad)' : 'var(--go)'}">${lastMot.year} · ${
        lastMot.result === 'fail' ? 'failed' : 'passed'}</b></div>` : ''}
      ${missing ? `<p class="hint-line" style="margin:10px 0 0;color:var(--warn)">
        The seller has not shown the most recent ${missing === 1 ? 'test' : missing + ' tests'}.
        There is usually a reason.</p>` : ''}
    </div>

    ${mots.length ? `<div class="card">
      <div class="card-h">Test history</div>
      ${mots.slice(0, full ? 12 : 5).map(m => `<div class="doc">
        <div class="doc-h">
          <b>${m.year}</b>
          <span class="tag ${m.result === 'fail' ? 'bad' : 'good'}">${
            m.result === 'fail' ? 'Failed' : 'Passed'}</span>
          <em>${m.miles.toLocaleString()} mi</em>
        </div>
        ${m.failedOn ? `<p class="doc-fail">${esc(m.failedOn)}</p>` : ''}
        ${m.advisories.length ? `<ul class="doc-adv">${
          m.advisories.map(a => `<li>${esc(a)}</li>`).join('')}</ul>`
          : '<p class="doc-none">No advisories</p>'}
      </div>`).join('')}
      <p class="hint-line" style="margin:8px 0 0">An advisory is a tester telling you
        what is going to be wrong with it next year.</p>
    </div>` : ''}

    ${services.length ? `<div class="card">
      <div class="card-h">Service book</div>
      ${services.slice(0, full ? 14 : 6).map(x => `<div class="doc slim">
        <div class="doc-h">
          <b>${x.year}</b>
          <em>${x.miles.toLocaleString()} mi</em>
          ${x.kind === 'major' ? '<span class="tag accent">Major work</span>' : ''}
        </div>
        <p class="doc-work">${esc(x.work)} · <span>${esc(x.garage)}</span></p>
      </div>`).join('')}
    </div>` : `<div class="card">
      <div class="card-h">Service book</div>
      <p class="hint-line" style="margin:0">Nothing in it. Which is itself worth knowing.</p>
    </div>`}

    ${full && h.keepers && h.keepers.length ? `<div class="card">
      <div class="card-h">Previous keepers · ${h.keepers.length}</div>
      ${h.keepers.map((k, i) => `<div class="kv">
        <span>${esc(k.name)}, ${esc(k.town)}</span>
        <b>${k.from}${k.to ? '–' + k.to : ' – now'}</b></div>`).join('')}
    </div>` : ''}`;
}

/** The one line that matters: does the clock agree with the records? */
function mileageCard(h, car, known) {
  const m = mileageCheck(h, car);
  if (!known) {
    return `<div class="card">
      <div class="card-h">Mileage</div>
      <div class="kv"><span>On the clock</span><b>${car.miles.toLocaleString()} mi</b></div>
      <div class="kv"><span>Highest on the records shown</span><b>${
        h.lastRecorded ? h.lastRecorded.toLocaleString() + ' mi' : '—'}</b></div>
      <p class="hint-line" style="margin:10px 0 0">A full record would settle it.
        The register has every test, including the ones not shown here.</p>
    </div>`;
  }
  const tone = !m.ok ? 'bad' : m.weak ? 'warn' : 'good';
  return `<div class="card" style="${tone === 'bad' ? 'background:var(--bad-soft);border-color:transparent'
      : tone === 'warn' ? 'background:var(--warn-soft);border-color:transparent' : ''}">
    <div class="card-h"${tone === 'bad' ? ' style="color:var(--bad)"'
      : tone === 'warn' ? ' style="color:var(--warn)"' : ''}>Mileage</div>
    <div class="kv"><span>On the clock</span><b>${car.miles.toLocaleString()} mi</b></div>
    <div class="kv"><span>Highest on record</span><b>${
      h.lastRecorded ? h.lastRecorded.toLocaleString() + ' mi' : '—'}</b></div>
    <p style="margin:10px 0 0;font-size:13px;line-height:1.5;font-weight:${
      tone === 'good' ? '400' : '700'};color:${
      tone === 'bad' ? 'var(--bad)' : tone === 'warn' ? 'var(--warn)' : 'var(--muted)'}">${esc(m.note)}</p>
  </div>`;
}

/** The first-hour checklist. Each row says where to go, and goes there. */
function stepsCard(compact = false) {
  const left = S.firstStepsLeft(G);
  if (!left.length) return '';
  const done = S.FIRST_STEPS.length - left.length;
  // On the screen a new player lands on, the next thing to do is one line,
  // not a list of three: the list is on Profile for anyone who wants it.
  if (compact) {
    const st = left[0];
    return `<button class="next-step" data-step="${st.tab}">
      <div class="ns-n">
        <span>Step ${done + 1} of ${S.FIRST_STEPS.length} · ${money(st.cash)}</span>
        <b>${esc(st.text)}</b>
        <div class="ns-bar"><i style="width:${(done / S.FIRST_STEPS.length * 100).toFixed(0)}%"></i></div>
      </div>
      <span class="ns-go">Go</span>
    </button>`;
  }
  const show = compact ? left.slice(0, 3) : S.FIRST_STEPS;
  return `<div class="card">
    <div class="card-h">Getting started <b>${done}/${S.FIRST_STEPS.length}</b></div>
    ${show.map(st => {
      const got = (G.steps || []).includes(st.id);
      return `<div class="task ${got ? 'done' : ''}">
        <i class="tick ${got ? 'on' : ''}"></i>
        <div class="task-main"><b>${esc(st.text)}</b>
          <div class="prog">${money(st.cash)}${st.rep ? ` · +${st.rep} rep` : ''}</div></div>
        ${got ? '<span class="pay">✓</span>'
              : `<button class="mini" data-step="${st.tab}">Go</button>`}
      </div>`;
    }).join('')}
  </div>`;
}
function wireSteps() {
  qsa('[data-step]').forEach(b => b.onclick = () => {
    if (b.dataset.step === 'browser') view.browserSite = 'carbay';
    Snd.tap(); go(b.dataset.step);
  });
}

function locked(title, why, need) {
  return `<div class="locked">
    <div class="pad-lock">${glyph('lock')}</div>
    <b>${esc(title)}</b>
    <p>${esc(why)}</p>
    <p style="color:var(--accent);font-weight:700">Needs ${esc(need)}</p>
    <button class="cta ghost-cta" id="toSkills" style="margin:0">
      <span class="cta-main">OPEN SKILLS</span></button>
  </div>`;
}
function wireLocked() { if ($('toSkills')) $('toSkills').onclick = () => go('skills'); }

let toastTimer = null;
function toast(text, kind = '') {
  const el = $('toast');
  el.textContent = text;
  el.className = 'toast ' + kind;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.hidden = true, 2600);
}

function sheet(html, closeOnBackdrop = true) {
  $('sheet').innerHTML = html;
  $('sheetWrap').hidden = false;
  $('sheetWrap').onclick = e => { if (closeOnBackdrop && e.target === $('sheetWrap')) closeSheet(); };
}
function closeSheet() { $('sheetWrap').hidden = true; }

function confirmSheet(title, body, go, onYes) {
  sheet(`<h3>${esc(title)}</h3><p class="sheet-sub">${esc(body)}</p>
    <button class="cta" id="cfYes"><span class="cta-main">${esc(go.toUpperCase())}</span></button>
    <button class="ghost" id="cfNo">Leave it</button>`);
  $('cfYes').onclick = () => { closeSheet(); onYes(); };
  $('cfNo').onclick = closeSheet;
}

/* --------------------------------------------------------------- art */

function paintAll() {
  requestAnimationFrame(() => {
    qsa('[data-art]').forEach(cv => {
      const raw = cv.dataset.art;
      let car = null;
      if (raw.startsWith('bay:')) {
        const id = +raw.slice(4);
        car = (G.carbay.find(l => l.car.id === id) || {}).car;
      } else if (raw.startsWith('in:')) {
        const id = +raw.slice(3);
        car = (G.incoming.find(i => i.car.id === id) || {}).car;
      } else if (raw.startsWith('px:')) {
        const id = +raw.slice(3);
        car = (G.leads || []).map(l => l.px && l.px.car).find(c => c && c.id === id);
      } else {
        car = G.stock.find(c => c.id === +raw);
      }
      if (!car) return;
      const seen = cv.dataset.seen === 'all' ? car.faults
        : cv.dataset.seen === 'known' ? (car.knownFaults || [])
        : [];
      paintCar(cv, car, seen, { valeted: !!car.valeted });
    });
  });
}

/* --------------------------------------------------------------- intro */

const PAGES = [
  { h: 'You buy cars, you sell cars',
    p: ['The whole business is the gap between what the trade pays and what the public pays — <b>about a quarter of the price</b> before anything goes wrong.',
        'Everything else in here is about keeping that quarter.'] },
  { h: 'Everything costs hours',
    p: ['Looking up what a car is worth takes <b>two hours</b>. Driving to Vossen and back takes <b>a day and a half</b>.',
        'Nobody walks onto the pitch while you are out, so the clock is the real currency.'] },
  { h: 'The advert is not the car',
    p: ['A seller four hundred kilometres away will tell you what they want you to hear. <b>The register</b> costs fifty pounds and does not.',
        'What you find on the handover is what you actually bought.'] },
  { h: 'Tell them, or be caught',
    p: ['A fault you declare knocks the price a little. A fault a buyer finds knocks it a lot — and they may be <b>back in a month</b> wanting their money.',
        'Being straight is not charity here. It is the better strategy, and the numbers say so.'] }
];
let page = 0;

function showIntro() { page = 0; $('intro').hidden = false; drawIntro(); }
function drawIntro() {
  const p = PAGES[page];
  $('introH').textContent = p.h;
  $('introBody').innerHTML = p.p.map(t => `<p>${t}</p>`).join('');
  $('introDots').innerHTML = PAGES.map((_, i) => `<i class="${i === page ? 'on' : ''}"></i>`).join('');
  $('introNext').querySelector('.cta-main').textContent = page === PAGES.length - 1 ? 'START' : 'NEXT';
}
function wireIntro() {
  $('introNext').onclick = () => {
    if (page < PAGES.length - 1) { page++; drawIntro(); }
    else { $('intro').hidden = true; Snd.unlock(); setTimeout(maybeLetter, 350); }
  };
  $('introSkip').onclick = () => { $('intro').hidden = true; Snd.unlock(); setTimeout(maybeLetter, 350); };
}

boot();
