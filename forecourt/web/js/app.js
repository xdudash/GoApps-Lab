// Forecourt — the interface.
//
// Every number shown here comes from sim.js. Nothing is rounded for effect and
// nothing is invented to make a screen look busier: if the player cannot act
// on it, it is not on the screen.

import * as S from './sim.js';
import { SEGMENTS, MARQUES, DISTRICTS, FAULT_BY_ID, FAULTS } from './data.js';
import { carTitle, carName, segmentName } from './cars.js';
import { repairCost, repairDays, explain } from './valuation.js';
import { movers } from './market.js';
import * as Snd from './audio.js';
import { paintCar, drawBadge } from './art.js';

const $ = id => document.getElementById(id);
const qsa = sel => [...document.querySelectorAll(sel)];
const money = S.money;
const KEY = 'goapps.forecourt.v1';

let G = null;
let view = { screen: 'lot', carId: null, leadId: null, buyTab: 'auction', auction: null, talk: [] };

/* ------------------------------------------------------------ save/load */
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(G, (k, v) => k === 'rng' ? undefined : v));
  } catch (e) { /* a full or private store is not worth a crash */ }
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.stock) return null;
    return s;
  } catch (e) { return null; }
}

/* ---------------------------------------------------------------- toast */
let toastTimer = null;
function toast(text, kind = '') {
  const el = $('toast');
  el.textContent = text;
  el.className = 'toast ' + kind;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

/* ----------------------------------------------------------- navigation */
const NO_TABS = ['auction', 'deal', 'summary', 'leads'];
function go(screen) {
  view.screen = screen;
  qsa('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === screen));
  $('tabs').classList.toggle('hidden', NO_TABS.includes(screen));
  $('top').classList.toggle('hidden', screen === 'auction');
  qsa('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === screen));
  render();
  const sc = document.querySelector(`.screen[data-screen="${screen}"] .scroll`);
  if (sc) sc.scrollTop = 0;
}

function render() {
  renderTop();
  ({ lot: renderLot, buy: renderBuy, car: renderCar, leads: renderLeads,
     deal: renderDeal, market: renderMarket, office: renderOffice,
     summary: () => {} }[view.screen] || (() => {}))();
  save();
}

/* ------------------------------------------------------------- top bar */
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function dateLine() {
  const d = G.date;
  return `${DAY_NAMES[(G.day + 0) % 7]} ${d.dom} ${S.MONTHS[d.month].slice(0, 3)}`;
}
function renderTop() {
  const need = S.xpForLevel(G.level);
  $('tLevel').textContent = G.level;
  $('tXpBar').style.width = `${Math.min(100, G.xp / need * 100).toFixed(1)}%`;
  $('tPoints').textContent = G.points ? `${G.points} to spend` : `${need - G.xp} xp`;
  $('tPoints').classList.toggle('ready', G.points > 0);
  const hot = movers(G.market, G.date.month)[0];
  $('tMarket').innerHTML = `<i class="dot seg-${hot.id}"></i>${SEGMENTS[hot.id].name} +${
    Math.round((hot.v - 1) * 100)}%`;
  $('tDate').textContent = dateLine();
  $('tDay').textContent = `Day ${G.day}`;
  $('tCash').textContent = money(G.cash);
  $('tWorth').textContent = money(S.netWorth(G));
  $('top').querySelector('.t-money').classList.toggle('warn', G.cash < 500);
}

/** The band a condition figure falls in, which is all a colour should say. */
const condClass = v => v >= 85 ? 'ok' : v >= 62 ? 'mid' : 'bad';

/* ---------------------------------------------------------------- lot */
function stockCard(car) {
  const ask = car.ask;
  const fair = S.retail(G, car);
  const days = S.daysInStock(G, car);
  const chips = [];

  if (car.repairing) {
    chips.push(`<span class="chip work">In the workshop · ${Math.ceil(car.repairing.daysLeft)}d</span>`);
  } else if (!ask) {
    chips.push('<span class="chip warn">Not priced</span>');
  } else {
    const gap = (ask - fair) / fair;
    chips.push(gap > 0.08 ? '<span class="chip bad">Priced high</span>'
             : gap < -0.06 ? '<span class="chip good">Priced to move</span>'
             : '<span class="chip good">At the market</span>');
  }
  if (!car.inspected) chips.push('<span class="chip warn">Not inspected</span>');
  const undisclosed = car.knownFaults.filter(f => !car.disclosed.includes(f));
  if (undisclosed.length) chips.push(`<span class="chip bad">${undisclosed.length} not declared</span>`);
  if (!car.valeted) chips.push('<span class="chip">Unvaleted</span>');
  if (days > 30) chips.push(`<span class="chip bad">${days} days here</span>`);
  else if (days > 0) chips.push(`<span class="chip">${days} day${days === 1 ? '' : 's'}</span>`);

  const cost = car.bought.price + (car.reconSpent || 0);
  const margin = ask ? ask - cost : null;

  return `<button class="stock${undisclosed.length ? ' flag' : ''}" data-car="${car.id}">
    <canvas class="car-art" data-art="${car.id}"></canvas>
    <div class="stock-top">
      <div>
        <div class="stock-n">${carTitle(car)}</div>
        <div class="stock-sub"><i class="dot seg-${car.model.seg}"></i>${car.year} · ${
          car.miles.toLocaleString()} miles · ${segmentName(car)}</div>
      </div>
      <div class="stock-ask">
        <b>${ask ? money(ask) : '—'}</b>
        <span>${ask ? (margin >= 0 ? `+${money(margin)}` : money(margin)) : 'NO PRICE'}</span>
      </div>
    </div>
    <div class="cond ${condClass(S.condition(car))}">
      <span class="cond-t"><i style="width:${S.condition(car)}%"></i></span>
      <span class="cond-v">${S.condition(car)}%</span>
      <span class="cond-k">${car.inspected ? 'condition' : 'as it looks'}</span></div>
    <div class="stock-row">${chips.join('')}</div>
    ${car.repairing ? `<div class="meter"><i style="width:${
        Math.round(Math.max(4, 100 * (1 - car.repairing.daysLeft / Math.max(car.repairing.total, 0.5))))
      }%"></i></div>` : ''}
  </button>`;
}

function renderLot() {
  const d = S.district(G);
  $('lotName').textContent = d.name;
  $('lotSlots').textContent = `${G.stock.length} of ${d.slots} spaces used · rent ${money(d.rent)} a day`;
  const list = $('stockList');
  list.innerHTML = G.stock.map(stockCard).join('');
  $('lotEmpty').hidden = G.stock.length > 0;
  qsa('[data-car]').forEach(b => b.onclick = () => { view.carId = +b.dataset.car; go('car'); });
  paintAll();

  const unpriced = G.stock.filter(c => !c.ask && !c.repairing).length;
  const forSale = G.stock.filter(c => c.ask && !c.repairing).length;
  $('endSub').textContent = unpriced
    ? `${unpriced} car${unpriced === 1 ? '' : 's'} still without a price`
    : `${forSale} for sale · bills ${money(S.dailyCost(G))} tomorrow`;

  const news = G.news.slice(0, 2);
  $('newsCard').innerHTML = news.length
    ? '<div class="card-h">In the news</div>' + news.map(n =>
        `<div class="news"><b>${n.head}</b><span>${n.body}</span></div>`).join('')
    : '<div class="card-h">Quiet out there</div><p class="hint-line" style="margin:8px 0 0">' +
      'No news today. Demand drifts on its own.</p>';
}

/**
 * Paints every car canvas on screen. The faults passed in are only the ones
 * that would actually show on the paint, so a car with a dead clutch looks
 * perfect — which is the entire problem with buying cars.
 */
function paintAll() {
  requestAnimationFrame(() => {
    qsa('[data-art]').forEach(cv => {
      const raw = cv.dataset.art;
      let car;
      if (raw.startsWith('px:')) {
        // the buyer's own car is not stock yet, so it is found on the enquiry
        const id = +raw.slice(3);
        car = (G.leads || []).map(l => l.px && l.px.car).find(c => c && c.id === id);
      } else {
        const id = +raw;
        car = G.stock.find(c => c.id === id) || view.artCars?.[id];
      }
      if (!car) return;
      const seen = cv.dataset.seen === 'all' ? car.faults : (car.knownFaults || []);
      paintCar(cv, car, seen, { valeted: !!car.valeted });
    });
  });
}

/* ---------------------------------------------------------------- buy */
function faultChips(ids, extra = '') {
  if (!ids.length) return `<span class="chip good">Nothing obvious${extra}</span>`;
  return ids.map(id => {
    const f = FAULT_BY_ID[id];
    return `<span class="chip ${f.severity === 'serious' ? 'bad' : f.severity === 'cosmetic' ? '' : 'warn'}">${f.name}</span>`;
  }).join('');
}

function renderBuy() {
  $('buyRoom').textContent = `${S.spareSlots(G)} space${S.spareSlots(G) === 1 ? '' : 's'} · ${money(G.cash)}`;
  qsa('[data-buytab]').forEach(b => {
    b.classList.toggle('on', b.dataset.buytab === view.buyTab);
    b.onclick = () => { view.buyTab = b.dataset.buytab; renderBuy(); };
  });

  const filterRow = (items) => {
    const segs = [...new Set(items.map(x => x.car.model.seg))];
    return `<div class="chips">
      <button class="chip-f${view.seg ? '' : ' on'}" data-seg="">All</button>
      ${segs.map(sg => `<button class="chip-f${view.seg === sg ? ' on' : ''}" data-seg="${sg}">
        <i class="dot seg-${sg}"></i>${SEGMENTS[sg].name}</button>`).join('')}
    </div>`;
  };
  const bindFilter = () => qsa('[data-seg]').forEach(b => b.onclick = () => {
    view.seg = b.dataset.seg || null; renderBuy();
  });

  if (view.buyTab === 'auction') {
    const all = G.auction.filter(l => !l.gone);
    const lots = view.seg ? all.filter(l => l.car.model.seg === view.seg) : all;
    $('buyList').innerHTML = (all.length ? filterRow(all) : '') + (lots.length ? lots.map(lot => {
      const i = G.auction.indexOf(lot);
      const est = S.estimate(G, lot.car, 'trade');
      view.artCars = view.artCars || {};
      view.artCars[lot.car.id] = lot.car;
      return `<button class="buyrow" data-lot="${i}">
        <canvas class="car-art small" data-art="${lot.car.id}"></canvas>
        <div class="stock-top">
          <div>
            <div class="stock-n">${carTitle(lot.car)}</div>
            <div class="stock-sub">${lot.car.miles.toLocaleString()} miles · ${
              { full: 'full history', partial: 'part history', none: 'no history' }[lot.car.history]
            }${lot.car.recorded ? ' · recorded damage' : ''}</div>
          </div>
          <div class="stock-ask"><b class="price-tag">${money(lot.reserve)}<small>RESERVE</small></b></div>
        </div>
        <div class="cond ${condClass(S.condition(lot.car, lot.shown))}">
          <span class="cond-t"><i style="width:${S.condition(lot.car, lot.shown)}%"></i></span>
          <span class="cond-v">${S.condition(lot.car, lot.shown)}%</span>
          <span class="cond-k">as it looks</span></div>
        <div class="stock-row">${faultChips(lot.shown, ' on the walk-round')}</div>
        <div class="stock-sub" style="margin-top:9px">Trade guide ${money(est.low)}–${money(est.high)} · ${
          lot.rivals} other bidder${lot.rivals === 1 ? '' : 's'}</div>
      </button>`;
    }).join('') : '<div class="empty"><b>Nothing in that class today.</b><p>Clear the filter, or come back tomorrow.</p></div>');
    bindFilter();
    qsa('[data-lot]').forEach(b => b.onclick = () => openAuction(+b.dataset.lot));
    paintAll();
    $('buyHint').textContent = 'Reserves are set under trade money. So is the reason they are cheap: '
      + 'nobody in the hall has driven them either.';
  } else {
    const allAds = G.listings.filter(l => !l.gone);
    const ads = view.seg ? allAds.filter(l => l.car.model.seg === view.seg) : allAds;
    $('buyList').innerHTML = (allAds.length ? filterRow(allAds) : '') + (ads.length ? ads.map(l => {
      const i = G.listings.indexOf(l);
      const est = S.estimate(G, l.car, 'retail');
      view.artCars = view.artCars || {};
      view.artCars[l.car.id] = l.car;
      return `<button class="buyrow" data-ad="${i}">
        <canvas class="car-art small" data-art="${l.car.id}"></canvas>
        <div class="stock-top">
          <div>
            <div class="stock-n">${carTitle(l.car)}</div>
            <div class="stock-sub">${l.car.miles.toLocaleString()} miles · ${l.seller.name.toLowerCase()}</div>
          </div>
          <div class="stock-ask"><b class="price-tag">${money(l.ask)}<small>ASKING</small></b></div>
        </div>
        <div class="stock-row">${l.seen ? faultChips(l.shown) : '<span class="chip">Not seen it yet</span>'}</div>
        <div class="stock-sub" style="margin-top:9px">Retail guide ${money(est.low)}–${money(est.high)}</div>
      </button>`;
    }).join('') : '<div class="empty"><b>No ads worth the drive.</b><p>Private sellers come and go. Look again tomorrow.</p></div>');
    bindFilter();
    qsa('[data-ad]').forEach(b => b.onclick = () => openAd(+b.dataset.ad));
    paintAll();
    $('buyHint').textContent = 'Private sellers want retail money and will come down — but only so far, '
      + 'and only if you are polite about it.';
  }
}

/* ------------------------------------------------------------- auction */
let auTimer = null;
function openAuction(index) {
  if (S.spareSlots(G) < 1) { toast('No room on the pitch.', 'bad'); return; }
  const A = S.openLot(G, index);
  if (!A) return;
  view.auction = A;
  const est = S.estimate(G, A.lot.car, 'trade');
  A.est = est;
  $('auTitle').textContent = carTitle(A.lot.car);
  $('auSub').textContent = `${A.lot.car.miles.toLocaleString()} miles · ${A.rivals.length} other bidder${
    A.rivals.length === 1 ? '' : 's'} in the hall`;
  $('auEst').innerHTML = `Your guide: <b>${money(est.low)} – ${money(est.high)}</b> trade`;
  $('auFaults').innerHTML = faultChips(A.lot.shown);
  view.artCars = view.artCars || {};
  view.artCars[A.lot.car.id] = A.lot.car;
  $('auArt').dataset.art = A.lot.car.id;
  go('auction');
  paintAll();
  drawAuction();
  clearInterval(auTimer);
  auTimer = setInterval(() => {
    const was = A.price;
    const live = S.auctionTick(A, Math.random);
    if (A.price !== was) Snd.bidAgainst();
    drawAuction();
    if (!live) finishAuction();
  }, 850);
}

function drawAuction() {
  const A = view.auction;
  if (!A) return;
  $('auPrice').textContent = money(A.price);
  $('auWho').textContent = A.lastBidder === 'you' ? 'YOURS' : A.lastBidder === 'rival' ? 'AGAINST YOU' : 'RESERVE';
  $('auPrice').parentElement.classList.toggle('yours', A.lastBidder === 'you');
  $('auMeter').style.width = `${Math.min(100, (1 - A.ticks / 40) * 100)}%`;
  $('auBidLabel').textContent = `BID ${money(A.price + A.step)}`;
  $('auBid').disabled = A.closed || A.lastBidder === 'you';
}

function finishAuction() {
  clearInterval(auTimer);
  const A = view.auction;
  const res = S.auctionSettle(G, A);
  Snd.hammer(!!res.won);
  view.auction = null;
  if (res.won) {
    toast(`Sold to you — ${money(res.total)} with the fee.`, 'good');
    const car = G.stock[G.stock.length - 1];
    car.reconSpent = 0;
    view.carId = car.id;
    go('car');
  } else {
    if (res.reason === 'funds') toast('You could not have paid for it.', 'bad');
    else if (res.reason === 'space') toast('Nowhere to put it.', 'bad');
    else toast('Gone to someone else.');
    go('buy');
  }
  save();
}

/* ------------------------------------------------------- private seller */
function openAd(index) {
  const l = S.viewListing(G, index);
  if (!l) return;
  view.ad = index;
  view.talk = [{ who: 'them', text: `“${l.seller.name}. I am asking ${money(l.ask)}.”` }];
  view.carId = null;
  renderAdScreen();
  go('deal');
}

function renderAdScreen() {
  const l = G.listings[view.ad];
  const est = S.estimate(G, l.car, 'retail');
  $('dealTitle').textContent = carTitle(l.car);
  const offerBase = Math.round(l.ask * 0.85 / 25) * 25;
  $('dealBody').innerHTML = `
    <canvas class="car-art small" data-art="${l.car.id}"></canvas>
    <div class="buyer">
      <div class="buyer-ico">P</div>
      <div><b>${l.seller.name}</b><span>${l.car.miles.toLocaleString()} miles · ${
        { full: 'full history', partial: 'part history', none: 'no history' }[l.car.history]}</span></div>
    </div>
    <div class="stock-row">${faultChips(l.shown)}</div>
    ${lead.px && !lead.px.agreed && !lead.done ? `
      <div class="px-box">
        <div class="px-h">They have a ${carTitle(lead.px.car)} to part-exchange</div>
        <canvas class="car-art tiny" data-art="px:${lead.px.car.id}"></canvas>
        <p class="px-hope">They are hoping for about <b>${money(lead.px.hopes)}</b>.
          ${G.staff.appraiser || S.tier(G, 'eye')
            ? `You put it nearer <b>${money(S.estimate(G, lead.px.car, 'trade').mid)}</b>.`
            : 'You would want a proper look at it.'}</p>
        <div class="price-set tight">
          <input type="range" id="pxRange" min="0" max="${Math.round(lead.px.hopes * 1.3 / 25) * 25}"
                 step="25" value="${Math.round(lead.px.hopes * 0.9 / 25) * 25}">
          <div class="price-now small" id="pxNow"></div>
        </div>
        <button class="ghost wide" id="pxOffer">Offer that for it</button>
      </div>` : ''}
    ${lead.px && lead.px.agreed ? `<div class="px-done">Part-exchange agreed at ${
      money(lead.px.allowance)} — they pay the difference.</div>` : ''}
    ${lead.finance ? `<div class="px-done fin">On finance · you are paid in full, plus ${
      Math.round(S.FINANCE_COMMISSION * 100)}% commission</div>` : ''}
    <div class="talk">${view.talk.map(t => `<div class="said ${t.who}">${t.text}</div>`).join('')}</div>
    <div class="card">
      <div class="card-h">What it is worth</div>
      <div class="row"><span class="row-n">Retail guide</span><span class="row-v">${money(est.low)} – ${money(est.high)}</span></div>
      <div class="row"><span class="row-n">They are asking</span><span class="row-v">${money(l.ask)}</span></div>
    </div>
    <div class="price-set">
      <input type="range" id="adRange" min="${Math.round(l.ask * 0.5)}" max="${l.ask}" step="25" value="${offerBase}">
      <div class="price-now" id="adNow">${money(offerBase)}</div>
    </div>
    <button class="cta" id="adOffer"><span class="cta-main">MAKE THE OFFER</span></button>
    <button class="ghost wide" id="adWalk">Walk away</button>`;

  view.artCars = view.artCars || {};
  view.artCars[l.car.id] = l.car;
  paintAll();
  $('adRange').oninput = e => { $('adNow').textContent = money(+e.target.value); };
  $('adOffer').onclick = () => {
    const offer = +$('adRange').value;
    view.talk.push({ who: 'you', text: `“I could do ${money(offer)}.”` });
    const res = S.offerPrivate(G, view.ad, offer);
    if (res.ok) {
      Snd.cash();
      toast(`Bought for ${money(res.price)}.`, 'good');
      const car = G.stock[G.stock.length - 1];
      car.reconSpent = 0;
      view.carId = car.id;
      go('car');
      return;
    }
    if (res.reason === 'counter') view.talk.push({ who: 'them', text: res.said });
    else if (res.reason === 'walked') view.talk.push({ who: 'note', text: res.said });
    else if (res.reason === 'funds') view.talk.push({ who: 'note', text: 'You cannot pay for it.' });
    else if (res.reason === 'space') view.talk.push({ who: 'note', text: 'There is nowhere to put it.' });
    renderAdScreen();
  };
  $('adWalk').onclick = () => go('buy');
}

/* --------------------------------------------------------------- car */
function renderCar() {
  const car = G.stock.find(c => c.id === view.carId);
  if (!car) { go('lot'); return; }
  $('carTitle').textContent = carName(car);

  const fair = S.retail(G, car);
  const cost = car.bought.price + (car.reconSpent || 0);
  const known = car.knownFaults;
  const undisclosed = known.filter(f => !car.disclosed.includes(f));
  const bill = known.reduce((a, id) => a + repairCost(car, id), 0);
  const inShop = G.stock.filter(c => c.repairing).length;

  const facts = explain(car, S.today(G));
  const ask = car.ask || Math.round(fair / 25) * 25;

  $('carBody').innerHTML = `
    <div class="hero-car">
      <canvas class="car-art big" data-art="${car.id}"></canvas>
      <div class="hero-badge"><canvas id="heroBadge"></canvas><span>${
        MARQUES[car.model.m].name}</span></div>
    </div>
    <div class="spec">
      <div><b>${car.year}</b><span>Year</span></div>
      <div><b>${car.miles.toLocaleString()}</b><span>Miles</span></div>
      <div><b>${car.trim.name} · ${car.colour.name}</b><span>Trim</span></div>
      <div><b>${car.reg}</b><span>Plate</span></div>
    </div>

    <div class="card">
      <div class="card-h">The money</div>
      <div class="row"><span class="row-n">Paid<em>${car.bought.channel === 'auction' ? 'At auction, with the fee' : 'Private sale'}</em></span>
        <span class="row-v">${money(car.bought.price)}</span></div>
      <div class="row"><span class="row-n">Spent on it since</span><span class="row-v">${money(car.reconSpent || 0)}</span></div>
      <div class="row"><span class="row-n">What it stands you at</span><span class="row-v">${money(cost)}</span></div>
      <div class="row"><span class="row-n">Retail today<em>${segmentName(car)} demand ${
        (S.demand(G, car.model.seg) * 100).toFixed(0)}%</em></span><span class="row-v">${money(fair)}</span></div>
    </div>

    <div class="card">
      <div class="card-h">What is wrong with it</div>
      ${car.inspected ? '' : `<p class="hint-line" style="margin:6px 0 12px">Only what was obvious on the
        walk-round. An inspection finds the rest — and not knowing is no defence when it comes back.</p>`}
      ${known.length ? known.map(id => {
        const f = FAULT_BY_ID[id];
        const told = car.disclosed.includes(id);
        return `<div class="fault">
          <span class="sev ${f.severity}"></span>
          <span class="fault-n">${f.name}<em>${told ? 'In the advert' : 'Not declared'} · knocks ${
            money(fair * f.hit)} off</em></span>
          <span class="fault-c">${money(repairCost(car, id))}</span>
          <input type="checkbox" data-fix="${id}" ${car.repairing ? 'disabled' : ''}>
        </div>`;
      }).join('') : '<p class="hint-line" style="margin:6px 0 0">Nothing found so far.</p>'}
      ${car.repairing ? `<p class="hint-line" style="margin:12px 0 0">In the workshop — ${
        Math.ceil(car.repairing.daysLeft)} day${Math.ceil(car.repairing.daysLeft) === 1 ? '' : 's'} left.</p>` : ''}
      ${known.length && !car.repairing ? `<button class="mini go" id="doFix" style="margin-top:12px">
        Repair the ticked ones</button>` : ''}
    </div>

    <div class="act-grid">
      <button class="ghost" id="doInspect" ${car.inspected ? 'disabled' : ''}>${
        car.inspected ? 'Inspected' : `Inspect · ${money(S.INSPECTION_FEE)}`}</button>
      <button class="ghost" id="doValet" ${car.valeted ? 'disabled' : ''}>${
        car.valeted ? 'Valeted' : `Valet · ${money(S.VALET_FEE[G.staff.detailer])}`}</button>
    </div>

    ${undisclosed.length ? `<button class="ghost wide" id="doDeclare">Declare ${
      undisclosed.length === 1 ? 'it' : 'all of it'} in the advert</button>` : ''}

    <div class="card">
      <div class="card-h">Price it</div>
      <div class="price-set">
        <input type="range" id="askRange" min="${Math.round(fair * 0.55 / 25) * 25}"
               max="${Math.round(fair * 1.45 / 25) * 25}" step="25" value="${ask}">
        <div class="price-now" id="askNow">${money(ask)}</div>
      </div>
      <div class="price-note" id="askNote"></div>
      <button class="cta small" id="doList"><span class="cta-main">${car.ask ? 'UPDATE THE PRICE' : 'PUT IT UP FOR SALE'}</span></button>
    </div>

    <div class="card">
      <div class="card-h">Paperwork</div>
      ${facts.map(f => `<div class="row"><span class="row-n">${f.k}</span><span class="row-v">${f.v}</span></div>`).join('')}
    </div>

    <button class="ghost wide" id="doTrade" ${car.repairing ? 'disabled' : ''}>Sell it to the trade</button>
    <p class="hint-line">A car that will not sell is costing you rent and interest.
      The trade will always take it — at their price, with nothing hidden.</p>`;

  const updateNote = () => {
    const v = +$('askRange').value;
    $('askNow').textContent = money(v);
    const tmp = { ...car, ask: v };
    const chance = S.leadChance(G, tmp);
    const gap = (v - fair) / fair;
    const margin = v - cost;
    $('askNote').innerHTML = `${gap >= 0 ? '+' : ''}${(gap * 100).toFixed(0)}% against the market · about `
      + `<b>${(chance * 100).toFixed(0)}%</b> chance of an enquiry a day · margin `
      + `<b style="color:${margin >= 0 ? 'var(--accent2)' : 'var(--bad)'}">${money(margin)}</b>`;
  };
  $('askRange').oninput = updateNote;
  updateNote();
  paintAll();
  requestAnimationFrame(() => {
    const bc = $('heroBadge');
    if (!bc) return;
    const r = bc.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    bc.width = Math.round(r.width * dpr); bc.height = Math.round(r.height * dpr);
    const cx = bc.getContext('2d');
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBadge(cx, car.model.m, MARQUES[car.model.m].name, { x: 0, y: 0, w: r.width, h: r.height });
  });

  $('doList').onclick = () => {
    S.listCar(G, car.id, +$('askRange').value);
    toast('Up for sale.', 'good');
    go('lot');
  };
  $('doInspect').onclick = () => {
    const r = S.inspectCar(G, car.id);
    if (!r) return;
    if (!r.ok) { toast('Not enough cash for that.', 'bad'); return; }
    car.reconSpent = (car.reconSpent || 0) + r.fee;
    toast(r.found.length ? `Found ${r.found.length} thing${r.found.length === 1 ? '' : 's'}.`
                         : 'Clean as far as they can tell.', r.found.length ? '' : 'good');
    renderCar();
  };
  $('doValet').onclick = () => {
    const r = S.valetCar(G, car.id);
    if (!r.ok) { toast('Not enough cash.', 'bad'); return; }
    car.reconSpent = (car.reconSpent || 0) + r.fee;
    toast('Looks a lot better.', 'good');
    renderCar();
  };
  if ($('doDeclare')) $('doDeclare').onclick = () => {
    S.discloseAll(G, car.id);
    toast('Declared. Buyers will know before they come.', 'good');
    renderCar();
  };
  $('doTrade').onclick = () => {
    const seen = { ...car, knownFaults: car.faults };
    const offer = Math.round(S.trade(G, seen) * 0.92 / 25) * 25;
    const loss = offer - cost;
    if (!confirm(`The trade will give you ${money(offer)}.\n`
      + `${loss >= 0 ? 'That is a profit of ' : 'That is a loss of '}${money(Math.abs(loss))}.\n\nTake it?`)) return;
    const r = S.sellToTrade(G, car.id);
    if (r.ok) { Snd.cash(); toast(`Gone for ${money(r.price)}.`, r.profit >= 0 ? 'good' : 'bad'); }
    go('lot');
  };
  if ($('doFix')) $('doFix').onclick = () => {
    const ids = qsa('[data-fix]').filter(i => i.checked).map(i => i.dataset.fix);
    if (!ids.length) { toast('Tick what you want doing.'); return; }
    if (inShop >= G.bays) { toast(`All ${G.bays} bay${G.bays === 1 ? '' : 's'} are busy.`, 'bad'); return; }
    const r = S.startRepair(G, car.id, ids);
    if (!r.ok) { toast(r.reason === 'bays' ? 'No free bay.' : 'Not enough cash.', 'bad'); return; }
    car.reconSpent = (car.reconSpent || 0) + r.bill;
    car.repairing.started = car.repairing.daysLeft;
    Snd.spanner();
    toast(`In the workshop — ${money(r.bill)}, ${Math.ceil(r.days)} day${Math.ceil(r.days) === 1 ? '' : 's'}.`);
    go('lot');
  };
}

/* -------------------------------------------------------------- leads */
function renderLeads() {
  const open = G.leads.filter(l => !l.done);
  $('leadCount').textContent = `${open.length} waiting`;
  $('leadList').innerHTML = G.leads.length ? G.leads.map(l => {
    const car = G.stock.find(c => c.id === l.carId);
    if (!car) return '';
    return `<button class="buyrow" data-lead="${l.id}" ${l.done ? 'disabled' : ''}>
      <div class="stock-top">
        <div>
          <div class="stock-n">${l.type.name}</div>
          <div class="stock-sub">${carTitle(car)}</div>
        </div>
        <div class="stock-ask"><b>${l.done ? (l.state === 'sold' ? 'SOLD' : 'GONE') : money(l.offer)}</b>
          <span>${l.done ? '' : 'THEIR OFFER'}</span></div>
      </div>
      <div class="stock-row"><span class="chip">“${l.type.line}”</span></div>
    </button>`;
  }).join('') : '<div class="empty"><b>Nobody rang.</b><p>Either the prices are too strong, or nobody can see the cars. Both are fixable.</p></div>';
  qsa('[data-lead]').forEach(b => b.onclick = () => {
    view.leadId = b.dataset.lead;
    view.talk = [];
    go('deal');
  });
}

/* --------------------------------------------------------------- deal */
function renderDeal() {
  if (view.ad != null && !view.leadId) { renderAdScreen(); return; }
  const lead = G.leads.find(l => l.id === view.leadId);
  if (!lead) { go('leads'); return; }
  const car = G.stock.find(c => c.id === lead.carId);
  if (!car) { go('leads'); return; }
  const cost = car.bought.price + (car.reconSpent || 0);

  if (!view.talk.length) {
    view.talk = [
      { who: 'them', text: `“${lead.type.line}”` },
      { who: 'them', text: `“I will give you ${money(lead.offer)} for it.”` }
    ];
  }

  $('dealTitle').textContent = carTitle(car);
  const start = Math.max(lead.offer, Math.round((car.ask || cost * 1.2) / 25) * 25);

  $('dealBody').innerHTML = `
    <canvas class="car-art small" data-art="${car.id}"></canvas>
    <div class="buyer">
      <div class="buyer-ico">${lead.type.name[0]}</div>
      <div><b>${lead.type.name}</b><span>Asking price ${money(car.ask)} · stands you at ${money(cost)}</span></div>
    </div>
    ${lead.px && !lead.px.agreed && !lead.done ? `
      <div class="px-box">
        <div class="px-h">They have a ${carTitle(lead.px.car)} to part-exchange</div>
        <canvas class="car-art tiny" data-art="px:${lead.px.car.id}"></canvas>
        <p class="px-hope">They are hoping for about <b>${money(lead.px.hopes)}</b>.
          ${G.staff.appraiser || S.tier(G, 'eye')
            ? `You put it nearer <b>${money(S.estimate(G, lead.px.car, 'trade').mid)}</b>.`
            : 'You would want a proper look at it.'}</p>
        <div class="price-set tight">
          <input type="range" id="pxRange" min="0" max="${Math.round(lead.px.hopes * 1.3 / 25) * 25}"
                 step="25" value="${Math.round(lead.px.hopes * 0.9 / 25) * 25}">
          <div class="price-now small" id="pxNow"></div>
        </div>
        <button class="ghost wide" id="pxOffer">Offer that for it</button>
      </div>` : ''}
    ${lead.px && lead.px.agreed ? `<div class="px-done">Part-exchange agreed at ${
      money(lead.px.allowance)} — they pay the difference.</div>` : ''}
    ${lead.finance ? `<div class="px-done fin">On finance · you are paid in full, plus ${
      Math.round(S.FINANCE_COMMISSION * 100)}% commission</div>` : ''}
    <div class="talk">${view.talk.map(t => `<div class="said ${t.who}">${t.text}</div>`).join('')}</div>
    ${lead.done ? `<button class="cta" id="dealBack"><span class="cta-main">BACK TO THE ENQUIRIES</span></button>` : `
    <div class="price-set">
      <input type="range" id="dealRange" min="${Math.round(cost * 0.7 / 25) * 25}"
             max="${Math.round((car.ask || cost * 1.4) * 1.1 / 25) * 25}" step="25" value="${start}">
      <div class="price-now" id="dealNow">${money(start)}</div>
    </div>
    <div class="price-note" id="dealNote"></div>
    <button class="cta" id="dealSay"><span class="cta-main">SAY THAT</span></button>
    <button class="ghost wide" id="dealTake">Take their ${money(lead.offer)}</button>
    ${lead.spotted.length ? `<button class="ghost wide" id="dealTell">Tell them about the ${
      FAULT_BY_ID[lead.spotted[0]].name.toLowerCase()} first</button>` : ''}
    <button class="ghost wide" id="dealLeave">Leave it for now</button>`}`;

  if (lead.done) { $('dealBack').onclick = () => go('leads'); return; }

  const note = () => {
    const v = +$('dealRange').value;
    $('dealNow').textContent = money(v);
    const px = lead.px && lead.px.agreed ? lead.px : null;
    const m = v - cost + (px ? px.worth - px.allowance : 0)
              + (lead.finance ? Math.round(v * S.FINANCE_COMMISSION) : 0);
    $('dealNote').innerHTML = `Margin <b style="color:${m >= 0 ? 'var(--accent2)' : 'var(--bad)'}">${money(m)}</b>`
      + (px ? ` <em>after their ${carTitle(px.car).split(' ').slice(1, 3).join(' ')}</em>` : '')
      + (lead.finance && v - (px ? px.allowance : 0) > 0
          ? ` <em>${money(S.monthly(v - (px ? px.allowance : 0), 0))} a month to them</em>`
          : lead.finance ? ' <em>nothing left to finance</em>' : '');
  };
  $('dealRange').oninput = note;
  note();

  const say = price => {
    view.talk.push({ who: 'you', text: `“${money(price)}.”` });
    const res = S.counter(G, lead, price);
    if (res.outcome === 'sold') {
      Snd.cash();
      view.talk.push({ who: 'note', text: `Sold for ${money(res.price)} — ${
        res.profit >= 0 ? 'made' : 'lost'} ${money(Math.abs(res.profit))}.` });
      toast(`Sold. ${res.profit >= 0 ? 'Made' : 'Lost'} ${money(Math.abs(res.profit))}.`,
            res.profit >= 0 ? 'good' : 'bad');
    } else if (res.outcome === 'walked') {
      Snd.walk();
      view.talk.push({ who: 'them', text: res.said });
      view.talk.push({ who: 'note', text: 'They have gone.' });
    } else if (res.outcome === 'found') {
      view.talk.push({ who: 'them', text: res.said });
    } else {
      view.talk.push({ who: 'them', text: res.said });
    }
    renderDeal();
  };

  paintAll();
  if ($('pxRange')) {
    const pxNote = () => $('pxNow').textContent = money(+$('pxRange').value);
    $('pxRange').oninput = pxNote; pxNote();
    $('pxOffer').onclick = () => {
      const r = S.offerPx(G, lead, +$('pxRange').value);
      view.talk.push({ who: 'you', text: `“I can do you ${money(+$('pxRange').value)} for yours.”` });
      view.talk.push({ who: 'them', text: r.said });
      if (r.agreed) Snd.chime();
      renderDeal();
    };
  }
  $('dealSay').onclick = () => say(+$('dealRange').value);
  $('dealTake').onclick = () => say(lead.offer);
  $('dealLeave').onclick = () => go('leads');
  if ($('dealTell')) $('dealTell').onclick = () => {
    const id = lead.spotted[0];
    S.disclose(G, lead, id);
    view.talk.push({ who: 'you', text: `“Before you ask — the ${FAULT_BY_ID[id].name.toLowerCase()}. It is in the price.”` });
    view.talk.push({ who: 'note', text: 'Telling them costs less than being caught.' });
    renderDeal();
  };
}

/* ------------------------------------------------------------- market */
function renderMarket() {
  const list = movers(G.market, G.date.month);
  $('marketBars').innerHTML = '<div class="card-h">What people want</div>' + list.map(m => {
    const pct = Math.round((m.v - 1) * 100);
    const w = Math.min(48, Math.abs(m.v - 1) * 160);
    return `<div class="mbar">
      <span class="mbar-n">${SEGMENTS[m.id].name}</span>
      <span class="mbar-t"><i class="${pct >= 0 ? 'up' : 'down'}" style="${
        pct >= 0 ? `left:50%;width:${w}%` : `right:50%;width:${w}%`}"></i><span class="mid-line"></span></span>
      <span class="mbar-v" style="color:${pct >= 0 ? 'var(--accent2)' : 'var(--bad)'}">${pct >= 0 ? '+' : ''}${pct}%</span>
    </div>`;
  }).join('');

  $('marketNews').innerHTML = '<div class="card-h">The news</div>' + (G.news.length
    ? G.news.slice(0, 6).map(n => `<div class="news"><b>${n.head}</b><span>${n.body} · day ${n.day}</span></div>`).join('')
    : '<p class="hint-line" style="margin:8px 0 0">Nothing has happened yet.</p>');
}

/* ------------------------------------------------------------- office */
function renderOffice() {
  const worth = S.netWorth(G);
  const stockValue = G.stock.reduce((a, c) => a + S.trade(G, c), 0);
  $('finance').innerHTML = `<div class="card-h">The books</div>
    <div class="row"><span class="row-n">Cash</span><span class="row-v">${money(G.cash)}</span></div>
    <div class="row"><span class="row-n">Stock at trade</span><span class="row-v">${money(stockValue)}</span></div>
    <div class="row"><span class="row-n">Floorplan<em>${(S.interestRate(G) * 36500).toFixed(0)}% a year, charged daily</em></span>
      <span class="row-v neg">${money(-G.debt)}</span></div>
    <div class="row"><span class="row-n">Net worth</span><span class="row-v ${worth >= 0 ? 'pos' : 'neg'}">${money(worth)}</span></div>
    <div class="row"><span class="row-n">Reputation<em>${
      G.reputation > 70 ? 'People ask for you by name' : G.reputation > 45 ? 'Nothing against you' : 'Word has got round'
    }</em></span><span class="row-v">${Math.round(G.reputation)}</span></div>
    <div class="row">
      <span class="row-n">Borrow or repay<em>Room to borrow ${money(S.borrowRoom(G))}</em></span>
      <span><button class="mini" id="borrow5">Borrow 5k</button> <button class="mini" id="repayAll">Repay</button></span>
    </div>`;
  $('borrow5').onclick = () => { const a = S.borrow(G, 5000); toast(a ? `Borrowed ${money(a)}.` : 'No room to borrow.', a ? '' : 'bad'); render(); };
  $('repayAll').onclick = () => { const a = S.repay(G, G.cash); toast(a ? `Repaid ${money(a)}.` : 'Nothing to repay.'); render(); };

  const here = S.district(G);
  const next = DISTRICTS[DISTRICTS.indexOf(here) + 1];
  $('premises').innerHTML = `<div class="card-h">Premises</div>
    <div class="row"><span class="row-n">${here.name}<em>${here.slots} spaces · ${money(here.rent)} a day · footfall ${
      Math.round(here.footfall * 100)}%</em></span><span class="row-v"></span></div>
    ${next ? `<div class="row"><span class="row-n">${next.name}<em>${next.slots} spaces · ${money(next.rent)} a day</em></span>
      <span><button class="mini ${G.cash >= next.cost ? 'go' : ''}" id="moveNext" ${G.cash < next.cost ? 'disabled' : ''}>${money(next.cost)}</button></span></div>`
      : '<p class="hint-line" style="margin:8px 0 0">There is nowhere bigger to go.</p>'}
    <div class="row"><span class="row-n">Workshop<em>${G.bays} bay${G.bays === 1 ? '' : 's'}</em></span>
      <span>${S.BAY_COST[G.bays] ? `<button class="mini ${G.cash >= S.BAY_COST[G.bays] ? 'go' : ''}" id="addBay" ${
        G.cash < S.BAY_COST[G.bays] ? 'disabled' : ''}>${money(S.BAY_COST[G.bays])}</button>` : 'Full'}</span></div>`;
  if ($('moveNext')) $('moveNext').onclick = () => { S.moveTo(G, next.id); toast(`Moved to ${next.name}.`, 'good'); render(); };
  if ($('addBay')) $('addBay').onclick = () => { const r = S.addBay(G); if (r.ok) toast('Another bay.', 'good'); render(); };

  $('staffCard').innerHTML = '<div class="card-h">Staff</div>' + Object.entries(S.STAFF).map(([role, def]) => {
    const lvl = G.staff[role];
    const fee = def.wage[lvl + 1] ? def.wage[lvl + 1] * 12 : null;
    return `<div class="row">
      <span class="row-n">${def.name}<em>${def.blurb[lvl]}${lvl ? ` · ${money(def.wage[lvl])} a day` : ''}</em></span>
      <span>${fee ? `<button class="mini ${G.cash >= fee ? 'go' : ''}" data-hire="${role}" ${
        G.cash < fee ? 'disabled' : ''}>${money(fee)}</button>` : 'Best there is'}</span></div>`;
  }).join('') + `<p class="hint-line" style="margin:10px 0 0">Two weeks up front, then the daily wage.
    A quiet lot cannot carry them.</p>`;
  qsa('[data-hire]').forEach(b => b.onclick = () => {
    const r = S.hire(G, b.dataset.hire);
    toast(r.ok ? 'Taken on.' : 'Not enough cash.', r.ok ? 'good' : 'bad');
    render();
  });

  $('advertCard').innerHTML = '<div class="card-h">Advertising</div>' + S.ADVERT_TIERS.map(t =>
    `<div class="row"><span class="row-n">${t.name}<em>${t.cost ? money(t.cost) + ' a day' : 'Word of mouth'} · enquiries ×${t.lift.toFixed(2)}</em></span>
      <span><button class="mini ${G.advert === t.id ? 'go' : ''}" data-ad-tier="${t.id}">${G.advert === t.id ? 'On' : 'Pick'}</button></span></div>`
  ).join('');
  qsa('[data-ad-tier]').forEach(b => b.onclick = () => { G.advert = b.dataset.adTier; render(); });

  $('skillCard').innerHTML = `<div class="card-h">What you are good at${
    G.points ? ` · <b style="color:var(--accent)">${G.points} point${G.points === 1 ? '' : 's'}</b>` : ''}</div>`
    + S.SKILL_IDS.map(id => {
      const t = S.tier(G, id);
      const def = S.SKILLS[id];
      return `<div class="row">
        <span class="row-n">${def.name}
          <em>${def.tiers[t]}</em>
          <span class="pips">${[...Array(S.MAX_TIER)].map((_, i) =>
            `<i class="${i < t ? 'on' : ''}"></i>`).join('')}</span></span>
        <span>${t >= S.MAX_TIER ? '<span class="row-v">Maxed</span>'
          : `<button class="mini ${G.points ? 'go' : ''}" data-skill="${id}" ${
              G.points ? '' : 'disabled'}>+1</button>`}</span></div>`;
    }).join('')
    + `<p class="hint-line" style="margin:10px 0 0">Points come from buying under the guide,
       finding out what is wrong before you sell, and selling straight.</p>`;
  qsa('[data-skill]').forEach(b => b.onclick = () => {
    const r = S.spendPoint(G, b.dataset.skill);
    if (r.ok) { Snd.chime(); toast(`${S.SKILLS[b.dataset.skill].name} ${r.tier}.`, 'good'); }
    render();
  });

  const got = G.badges.length;
  $('badgeCard').innerHTML = `<div class="card-h">What you have done · ${got}/${S.BADGES.length}</div>`
    + `<div class="badges">${S.BADGES.map(b => {
        const has = G.badges.includes(b.id);
        return `<div class="badge ${has ? 'on' : ''}">
          <b>${b.name}</b><span>${b.want}</span><em>${money(b.cash)}</em></div>`;
      }).join('')}</div>`;

  $('finCard').innerHTML = `<div class="card-h">Finance</div>
    <div class="row"><span class="row-n">Offer finance on the pitch
      <em>${S.FINANCE_APR * 100}% over ${S.FINANCE_TERM} months. The house pays you in full
      and you keep ${Math.round(S.FINANCE_COMMISSION * 100)}% of the price.</em></span>
      <button class="mini ${G.financeOn ? 'go' : ''}" id="finToggle">${G.financeOn ? 'On' : 'Off'}</button></div>
    <p class="hint-line" style="margin:10px 0 0">About half of ordinary buyers will not
      look at a car they cannot pay for monthly. Trade and cash buyers never use it.</p>`;
  $('finToggle').onclick = () => {
    S.setFinance(G, !G.financeOn);
    toast(G.financeOn ? 'Finance is on.' : 'Finance is off.', 'good');
    render();
  };

  $('settings').innerHTML = '<div class="card-h">Settings</div>'
    + `<label class="row"><span class="row-n">Sound</span>
         <input type="checkbox" id="setSound" ${G.sound === false ? '' : 'checked'}></label>`
    + `<div class="row"><span class="row-n">How it works<em>The four things that matter</em></span>
         <span><button class="mini" id="seeIntro">Read it again</button></span></div>`;
  $('setSound').onchange = e => { G.sound = e.target.checked; Snd.setEnabled(e.target.checked); save(); };
  $('seeIntro').onclick = () => showIntro();

  $('ledger').innerHTML = '<div class="card-h">Since you started</div>' + [
    ['Cars bought', G.stats.bought],
    ['Cars sold', G.stats.sold],
    ['Gross profit', money(G.stats.grossProfit)],
    ['Spent getting them ready', money(G.stats.recon)],
    ['Rent, wages, adverts', money(G.stats.overheads)],
    ['Interest', money(G.stats.interest)],
    ['Cars that came back', G.stats.comebacks],
    ['Best single sale', money(G.stats.bestSale)]
  ].map(([k, v]) => `<div class="row"><span class="row-n">${k}</span><span class="row-v">${v}</span></div>`).join('');
}

/* ------------------------------------------------------------ day end */
function finishDay() {
  const unpriced = G.stock.filter(c => !c.ask && !c.repairing);
  if (unpriced.length) {
    toast(`${unpriced.length} car${unpriced.length === 1 ? '' : 's'} still has no price.`, 'bad');
  }
  const leads = S.endDay(G);
  if (leads.length) { go('leads'); return; }
  closeUp();
}

function closeUp() {
  Snd.shutter();
  const before = S.netWorth(G);
  const stockBefore = G.stock.reduce((a, c) => a + S.trade(G, c), 0);
  const out = S.startDay(G);
  const after = S.netWorth(G);
  const stockAfter = G.stock.reduce((a, c) => a + S.trade(G, c), 0);
  const m = S.checkMilestone(G);
  if (m) setTimeout(() => Snd.chime(), 420);

  $('sumDate').textContent = `${dateLine()} · day ${G.day}`;
  $('sumWorth').textContent = money(after);
  const delta = after - before;
  $('sumDelta').textContent = `${delta >= 0 ? '+' : ''}${money(delta)} overnight`;

  // The overnight figure is mostly the stock moving, so say so rather than
  // leaving the player to wonder where the money went.
  const reval = Math.round(stockAfter - stockBefore
    + out.finished.reduce((a, f) => a + 0, 0));
  const rows = [
    ['Rent, wages and adverts', money(-(S.dailyCost(G)))],
    ['Interest on the floorplan', money(-Math.round(G.debt * S.interestRate(G)))],
    ...(Math.abs(reval) > 1 ? [['What the stock is worth this morning',
      `${reval >= 0 ? '+' : ''}${money(reval)}`]] : []),
    ...out.finished.map(f => [`Out of the workshop: ${carTitle(f.car)}`, `${f.faults.length} job${f.faults.length === 1 ? '' : 's'} done`]),
    ...out.comebacks.map(c => [`Came back: ${c.title}`, money(-c.refund)])
  ];
  $('sumBars').innerHTML = rows.map(([k, v]) =>
    `<div class="bar-t"><span>${k}</span><span>${v}</span></div>`).join('');

  $('sumNews').innerHTML = out.news
    ? `<div class="card-h">${out.news.head}</div><p class="hint-line" style="margin:8px 0 0">${out.news.body}</p>`
    : m ? `<div class="card-h">${m.title}</div><p class="hint-line" style="margin:8px 0 0">${m.note}</p>`
    : `<div class="card-h">Nothing much happened</div><p class="hint-line" style="margin:8px 0 0">${
        G.stock.length ? 'The cars are where you left them.' : 'An empty pitch earns nothing.'}</p>`;

  go('summary');
  if (G.over === 'broke') {
    toast('The bank has had enough. Start again from the office.', 'bad');
  }
  save();
}

/* --------------------------------------------------------------- intro */
const INTRO = [
  { h: 'You buy cars, you sell cars',
    p: ['The whole business is the gap between what the trade pays and what the public pays — '
      + 'and that gap is about <b>a quarter of the price</b> before anything goes wrong.',
        'Everything else in here is about keeping that quarter.'] },
  { h: 'Cheap is a warning, not a bargain',
    p: ['Auction cars are cheap because nobody in the hall has driven them either. '
      + 'A walk-round shows the dents. It does not show the gearbox.',
        'An <b>inspection costs £95</b> and is the best money you will spend all week.'] },
  { h: 'Fix it, or say it',
    p: ['A fault you repair comes off your margin once. A fault you <b>declare</b> comes off the price, '
      + 'but the car is sold and done with.',
        'A fault you hide can come back — with a refund and a reputation you will not get back quickly.'] },
  { h: 'Price against the market, not against hope',
    p: ['The price slider shows the chance of an enquiry a day. Ask ten per cent over and the phone stops.',
        'Every day a car sits there it costs you rent, interest and a little bit of its value.'] }
];
let introAt = 0;
function showIntro() {
  introAt = 0;
  $('intro').hidden = false;
  drawIntro();
}
function drawIntro() {
  const s = INTRO[introAt];
  $('introStep').innerHTML = `<h3>${s.h}</h3>${s.p.map(p => `<p>${p}</p>`).join('')}`;
  $('introDots').innerHTML = INTRO.map((_, i) => `<i class="${i === introAt ? 'on' : ''}"></i>`).join('');
  $('introNext').querySelector('.cta-main').textContent = introAt === INTRO.length - 1 ? 'START' : 'NEXT';
}
$('introNext').onclick = () => {
  Snd.unlock(); Snd.tap();
  if (introAt < INTRO.length - 1) { introAt++; drawIntro(); }
  else { $('intro').hidden = true; G.seenIntro = true; save(); }
};
$('introSkip').onclick = () => { $('intro').hidden = true; G.seenIntro = true; save(); };

/* ---------------------------------------------------------------- bind */
qsa('#tabs button').forEach(b => b.onclick = () => go(b.dataset.tab));
qsa('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
$('toOffice').onclick = () => go('office');
$('endDay').onclick = finishDay;
$('leadsDone').onclick = closeUp;
$('sumNext').onclick = () => go('lot');
$('auBid').onclick = () => { S.auctionBid(view.auction); Snd.bidYours(); drawAuction(); };
$('auOut').onclick = () => {
  // Walking away has to mean walking away: without this, a player who was the
  // last bidder would "let it go" and still own the car.
  clearInterval(auTimer);
  view.auction.lastBidder = 'out';
  view.auction.closed = true;
  finishAuction();
};
$('resetData').onclick = () => {
  if (confirm('Sell up and start again from the old yard?')) {
    localStorage.removeItem(KEY);
    G = S.newGame();
    go('lot');
  }
};

/* --------------------------------------------------------------- start */
const saved = load();
G = saved ? S.resume(saved) : S.newGame();
Snd.setEnabled(G.sound !== false);
go('lot');
if (!G.seenIntro) showIntro();
window.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
window.__game = { get G() { return G; }, S, go, finishDay, closeUp, view };
// the screenshot script plays the game for real, and needs the same two
// modules the interface uses to decide what is worth repairing
window.__fcData = { FAULT_BY_ID };
window.__fcVal = { repairCost };
