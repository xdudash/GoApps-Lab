// Claim — the looks a player can wear. Each skin has a block colour, a texture
// stamped on the land it owns and a pattern for the trail it leaves.
export const SKINS = [
  { id: 'ember',   name: 'Ember',   price: 0,    color: '#FF6B4A', dark: '#B53A22', light: '#FFB49E', tex: 'stripes', trail: 'solid' },
  { id: 'lagoon',  name: 'Lagoon',  price: 150,  color: '#2EC4B6', dark: '#13807A', light: '#9EF0E6', tex: 'waves',   trail: 'dash' },
  { id: 'saffron', name: 'Saffron', price: 250,  color: '#FFC93C', dark: '#B8861A', light: '#FFE79A', tex: 'dots',    trail: 'beads' },
  { id: 'orchid',  name: 'Orchid',  price: 400,  color: '#B264E8', dark: '#6F31A3', light: '#DDB3FA', tex: 'scales',  trail: 'double' },
  { id: 'fern',    name: 'Fern',    price: 600,  color: '#6BCB3D', dark: '#3D8519', light: '#C2F0A4', tex: 'zigzag',  trail: 'zig' },
  { id: 'glacier', name: 'Glacier', price: 850,  color: '#5AA9FF', dark: '#2A63B8', light: '#BFDFFF', tex: 'checker', trail: 'beads' },
  { id: 'rosewood',name: 'Rosewood',price: 1200, color: '#E8507A', dark: '#99223F', light: '#FFB3C7', tex: 'herring', trail: 'dash' },
  { id: 'onyx',    name: 'Onyx',    price: 1800, color: '#3B3F52', dark: '#1B1D27', light: '#8E94B4', tex: 'stars',   trail: 'double' },
  { id: 'aurora',  name: 'Aurora',  price: 2600, color: '#F28C28', dark: '#9C4E0B', light: '#FFD29E', tex: 'grid',    trail: 'zig', rainbow: true }
];

/** Rival looks. A rival never wears the colour the player has on. */
export const RIVAL_LOOKS = [
  { color: '#4FB0C6', dark: '#2A6F80', light: '#A8E1EE', tex: 'dots' },
  { color: '#9B8AF5', dark: '#5644B8', light: '#D2CBFF', tex: 'stripes' },
  { color: '#F2A541', dark: '#A8661A', light: '#FFD9A3', tex: 'waves' },
  { color: '#5DBB63', dark: '#33793A', light: '#B6E8B9', tex: 'checker' },
  { color: '#E86A92', dark: '#A33459', light: '#FFC0D3', tex: 'zigzag' },
  { color: '#7A8CA3', dark: '#45556B', light: '#C4D0DE', tex: 'scales' },
  { color: '#E3D23A', dark: '#8F8314', light: '#F6EDA2', tex: 'herring' },
  { color: '#3FA7FF', dark: '#1E62A8', light: '#A9D7FF', tex: 'grid' },
  { color: '#D9643A', dark: '#8E3A1A', light: '#F7B9A0', tex: 'stars' },
  { color: '#4057C4', dark: '#24317A', light: '#AEB9F2', tex: 'stripes' },
  { color: '#C25BD6', dark: '#7A2A8C', light: '#EBB8F5', tex: 'dots' },
  { color: '#9A2F52', dark: '#5A1630', light: '#E3A3B9', tex: 'checker' },
  { color: '#8FBF2F', dark: '#567516', light: '#D2EB9C', tex: 'zigzag' },
  { color: '#8D6E4C', dark: '#55402A', light: '#D5BFA4', tex: 'waves' }
];

/** How far apart two colours look, roughly (0 = same). */
export function colorGap(a, b) {
  const p = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const [r1, g1, b1] = p(a), [r2, g2, b2] = p(b), rm = (r1 + r2) / 2;
  return Math.sqrt((2 + rm / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - rm) / 256) * (b1 - b2) ** 2);
}

export const RIVAL_NAMES = ['Mosswick', 'Tiller', 'Juno', 'Brisk', 'Pebble', 'Marlo',
  'Quill', 'Nova', 'Rusk', 'Oaken', 'Dune', 'Fable', 'Kestrel', 'Sorrel', 'Bramble',
  'Wren', 'Cobalt', 'Pippa', 'Thorne', 'Lumen', 'Basil', 'Indigo', 'Gale', 'Maple'];

export const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];
