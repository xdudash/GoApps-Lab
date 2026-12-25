// Spiral — balls. Each has its own glaze and its own trail.
export const BALLS = [
  { id: 'cherry', name: 'Cherry', price: 0,    c0: '#FFB3B8', c1: '#F2344A', c2: '#9C0F24', trail: 'dots' },
  { id: 'pearl',  name: 'Pearl',  price: 150,  c0: '#FFFFFF', c1: '#E9DCCB', c2: '#9C8670', trail: 'ribbon' },
  { id: 'mint',   name: 'Mint',   price: 250,  c0: '#D8FFF0', c1: '#2ED6A0', c2: '#0E7E5C', trail: 'rings' },
  { id: 'cobalt', name: 'Cobalt', price: 400,  c0: '#C7DBFF', c1: '#3B7BFF', c2: '#1A3D9C', trail: 'ribbon' },
  { id: 'honey',  name: 'Honey',  price: 600,  c0: '#FFF6C2', c1: '#FFC233', c2: '#B5780A', trail: 'sparks' },
  { id: 'plum',   name: 'Plum',   price: 850,  c0: '#F1C9FF', c1: '#A43BE0', c2: '#5A1585', trail: 'rings' },
  { id: 'comet',  name: 'Comet',  price: 1200, c0: '#FFFFFF', c1: '#9FE8FF', c2: '#2C7FA8', trail: 'comet' },
  { id: 'onyx',   name: 'Onyx',   price: 1800, c0: '#8A8FA8', c1: '#2B2E3D', c2: '#0B0C12', trail: 'sparks' },
  { id: 'prism',  name: 'Prism',  price: 2600, c0: '#FFFFFF', c1: '#FF7AD9', c2: '#6A4BFF', trail: 'comet', rainbow: true }
];
export const ballById = id => BALLS.find(b => b.id === id) || BALLS[0];
