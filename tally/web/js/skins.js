// Tally — snake styles for the shop. Each colours the head (and the glow and
// the loose balls) and gives every body ball its colour by position.
export const SKINS = [
  { id: 'ion',    name: 'Ion',    price: 0,    note: 'Electric cyan',            head: '#3EF0FF', body: ['#3EF0FF', '#22C8E6'] },
  { id: 'volt',   name: 'Volt',   price: 150,  note: 'Hot lime',                 head: '#C6FF3D', body: ['#C6FF3D', '#8EDB1F'] },
  { id: 'ember',  name: 'Ember',  price: 260,  note: 'Orange into red',          head: '#FFA03A', body: ['#FFA03A', '#FF5A3D'], fade: true },
  { id: 'orchid', name: 'Orchid', price: 380,  note: 'Magenta glow',             head: '#FF5FD2', body: ['#FF5FD2', '#D93BB0'] },
  { id: 'frost',  name: 'Frost',  price: 520,  note: 'White with an ice tail',   head: '#FFFFFF', body: ['#FFFFFF', '#9FD8FF'], fade: true },
  { id: 'pulse',  name: 'Pulse',  price: 700,  note: 'Pink and blue, alternating', head: '#FF6FA8', body: ['#FF6FA8', '#5FA8FF'], alt: true },
  { id: 'gold',   name: 'Gold',   price: 900,  note: 'Bright gold, warm glow',   head: '#FFD54A', body: ['#FFD54A', '#E8A92A'] },
  { id: 'aurora', name: 'Aurora', price: 1150, note: 'Green to violet, shifting', head: '#5CFFB0', body: ['#5CFFB0', '#9A6BFF'], wave: true },
  { id: 'prism',  name: 'Prism',  price: 1500, note: 'Every ball a new colour',  head: '#FFFFFF', body: [], prism: true }
];
export const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];

const mix = (a, b, t) => {
  const p = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const x = p(a), y = p(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
};

export function skinColor(s, i, t) {
  if (i === 0) return s.head;
  if (s.prism) return `hsl(${(i * 32 + t / 12) % 360} 95% 64%)`;
  if (s.alt) return s.body[i % 2];
  if (s.wave) return mix(s.body[0], s.body[1], 0.5 + 0.5 * Math.sin(i * 0.45 - t / 300));
  if (s.fade) return mix(s.body[0], s.body[1], Math.min(1, i / 14));
  return i % 2 ? s.body[1] : s.body[0];
}
