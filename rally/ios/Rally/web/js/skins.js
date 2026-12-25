// Rally — crews. A crew is your crowd's colour and the banner your leader
// carries. Bought with coins earned in cities; nothing else is for sale.
export const SKINS = [
  { id: 'coral',     name: 'Coral',      color: '#FF5D5D', banner: 'flag',    price: 0 },
  { id: 'cobalt',    name: 'Cobalt',     color: '#3A86FF', banner: 'balloon', price: 150 },
  { id: 'mint',      name: 'Mint',       color: '#22B5A6', banner: 'cap',     price: 250 },
  { id: 'sunflower', name: 'Sunflower',  color: '#FFC83D', banner: 'star',    price: 400 },
  { id: 'grape',     name: 'Grape',      color: '#9B5DE5', banner: 'crown',   price: 600 },
  { id: 'bubblegum', name: 'Bubblegum',  color: '#F15BB5', banner: 'heart',   price: 900 },
  { id: 'midnight',  name: 'Midnight',   color: '#3D405B', banner: 'lantern', price: 1300 },
  { id: 'gold',      name: 'Gold Rush',  color: '#E0A100', banner: 'trophy',  price: 2000 }
];
export const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];
