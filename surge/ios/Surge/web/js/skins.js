// Surge — squads. A squad is how your units look; it changes nothing about
// how they fight. Bought with coins won in battle; nothing else is for sale.
export const SKINS = [
  { id: 'sunny', name: 'Sunny',     shape: 'blob',  color: '#FFC531', dark: '#D48A00', price: 0 },
  { id: 'mint',  name: 'Mint Drop', shape: 'drop',  color: '#3DF0B4', dark: '#14A877', price: 200 },
  { id: 'block', name: 'Blocky',    shape: 'cube',  color: '#FF8A3D', dark: '#C65512', price: 350 },
  { id: 'bolt',  name: 'Bolt',      shape: 'bolt',  color: '#4FB3FF', dark: '#1F6FC2', price: 500 },
  { id: 'ghost', name: 'Ghostie',   shape: 'ghost', color: '#F2F0FF', dark: '#A9A3D9', price: 750 },
  { id: 'bee',   name: 'Buzz',      shape: 'bee',   color: '#FFD60A', dark: '#2B2118', price: 1000 },
  { id: 'robo',  name: 'Robo',      shape: 'robo',  color: '#C9D3E6', dark: '#6C7A96', price: 1400 },
  { id: 'lava',  name: 'Lava',      shape: 'lava',  color: '#FF5E3A', dark: '#B3200A', price: 2000 }
];
export const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];

// Upgrades: what coins buy besides looks. Costs rise per level.
export const UPGRADES = [
  { id: 'rate', name: 'Fire rate', max: 10, cost: l => Math.round(60 * Math.pow(1.42, l - 1) / 5) * 5,
    label: l => `${(1 / (0.24 - (l - 1) * 0.0125)).toFixed(1)} / s` },
  { id: 'armor', name: 'Unit', max: 3, cost: l => [0, 600, 1800][l] ?? 0,
    label: l => ['Pip · 1 hp', 'Guard · 2 hp', 'Knight · 3 hp'][l - 1] },
  { id: 'champ', name: 'Champion', max: 8, cost: l => Math.round(80 * Math.pow(1.48, l - 1) / 5) * 5,
    label: l => `every ${70 - (l - 1) * 5} shots` }
];
