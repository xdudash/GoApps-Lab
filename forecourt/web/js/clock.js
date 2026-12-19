/* Time, in hours.

   Everything in the game costs hours, not turns: researching a price, driving
   to Vossen and back, handing a car over, putting it through a test. The clock
   is what makes those costs real — an afternoon spent checking a register is an
   afternoon nobody was on the pitch.

   Your working day is yours to set. A long one brings more people through the
   gate and wears you out; the night puts some of that back. */

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
export const SHORT_MONTHS = MONTHS.map(m => m.slice(0, 3));
const LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const monthLength = (y, m) => m === 1 && leap(y) ? 29 : LENGTHS[m];

/** The clock starts at eight on a Monday morning in January. */
export const newClock = (year = 2024) => ({
  year, month: 0, day: 1, hour: 8, minute: 0, weekday: 1,
  open: 8, close: 18
});

/** Hours since the first morning, which is what everything is measured in. */
export function stamp(c) {
  let days = 0;
  for (let m = 0; m < c.month; m++) days += monthLength(c.year, m);
  return ((c.year - 2024) * 365 + days + (c.day - 1)) * 24 + c.hour + c.minute / 60;
}

/** Move the clock on. Returns what was crossed on the way. */
export function advance(c, hours) {
  const crossed = { days: 0, months: 0, nights: 0 };
  let left = hours;
  while (left > 0) {
    const step = Math.min(left, 24 - (c.hour + c.minute / 60));
    c.minute += step * 60;
    while (c.minute >= 60) { c.minute -= 60; c.hour++; }
    c.minute = Math.round(c.minute * 100) / 100;
    if (c.hour >= 24) {
      c.hour -= 24;
      c.day++; c.weekday = (c.weekday + 1) % 7;
      crossed.days++; crossed.nights++;
      if (c.day > monthLength(c.year, c.month)) {
        c.day = 1; c.month++; crossed.months++;
        if (c.month > 11) { c.month = 0; c.year++; }
      }
    }
    left -= step;
  }
  return crossed;
}

/** Whether the gate is open right now. */
export const isOpen = c => c.hour >= c.open && c.hour < c.close;

/** Hours until the pitch opens again — what "skip to work" costs. */
export function untilOpen(c) {
  const now = c.hour + c.minute / 60;
  return now < c.open ? c.open - now : 24 - now + c.open;
}

/** Hours until the gate shuts. */
export function untilClose(c) {
  const now = c.hour + c.minute / 60;
  return now < c.close ? Math.max(0, c.close - now) : 0;
}

export const hoursOpen = c => Math.max(0, c.close - c.open);

/* ------------------------------------------------------------ in words */

export const clockFace = c =>
  `${String(c.hour).padStart(2, '0')}:${String(Math.floor(c.minute)).padStart(2, '0')}`;

export const dateLine = c =>
  `${SHORT_MONTHS[c.month]} ${c.day}, ${c.year}`;

export const fullLine = c =>
  `${DAY_NAMES[c.weekday]} ${c.day} ${SHORT_MONTHS[c.month]} \u00b7 ${clockFace(c)}`;

/** "2 hrs", "45 min", "1 day 4 hrs" — how a span is written on a button. */
export function span(hours) {
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 24) {
    const h = Math.round(hours * 10) / 10;
    return `${h % 1 ? h.toFixed(1) : h} hr${h === 1 ? '' : 's'}`;
  }
  const d = Math.floor(hours / 24), h = Math.round(hours % 24);
  return h ? `${d} day${d === 1 ? '' : 's'} ${h} hr${h === 1 ? '' : 's'}`
           : `${d} day${d === 1 ? '' : 's'}`;
}

/* ------------------------------------------------- how you are holding up */

/**
 * Stress builds while the gate is open and you are standing behind it; a night
 * takes some back. A long day is a real decision: more people through the gate,
 * and a worse version of you meeting them.
 */
export const STRESS_PER_HOUR = 0.95;
export const ENERGY_PER_HOUR = 1.5;
/**
 * The night gives back what the day took, in proportion to how much of the
 * night there was. Someone who shuts at six recovers fully; someone who shuts
 * at eleven does not, and it accumulates. That is the whole trade-off behind
 * the working-hours setting, so it must not be a flat number.
 */
export const recoveryFor = clock => (24 - hoursOpen(clock)) * 1.45;
export const energyFor = clock => (24 - hoursOpen(clock)) * 2.0;

/** What being worn out does to everything you do: 1.0 fresh, less when not. */
export function sharpness(S) {
  const stress = S.stress / 100, tired = 1 - S.energy / 100;
  return Math.max(0.72, 1 - stress * 0.20 - tired * 0.16);
}

/** The line under the stress bar: how the dealer is holding up. */
export function howYouAre(S) {
  if (S.stress > 80) return { word: 'Burnt out', tone: 'bad' };
  if (S.stress > 58) return { word: 'Under it', tone: 'warn' };
  if (S.energy < 30) return { word: 'Running on empty', tone: 'warn' };
  if (S.stress < 20 && S.energy > 75) return { word: 'Sharp', tone: 'good' };
  return { word: 'Holding up', tone: '' };
}
