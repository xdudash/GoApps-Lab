// Spiral — worlds. Every ten levels the tower moves to a new world with its own
// sky, stone and hazard. Hazards are always the darkest, glowing thing on screen.
export const THEMES = [
  { name: 'Dusk Spire', sky: ['#2A1747', '#7A3B6E', '#F28C6B'], stone: '#FFF1E0', rim: '#E7B9A2', pillar: '#C0618A',
    hazard: '#2A1238', glow: '#FF3D8B', goal: ['#FFC94A', '#FF8A4A'], bokeh: 'rgba(255,200,170,.10)' },
  { name: 'Lagoon Spire', sky: ['#082F3D', '#12606B', '#5FD0C0'], stone: '#F2FFF9', rim: '#A8DCCF', pillar: '#2E9C94',
    hazard: '#3A0E1A', glow: '#FF5A3D', goal: ['#FFE066', '#FF9F43'], bokeh: 'rgba(170,255,235,.09)' },
  { name: 'Ember Spire', sky: ['#2A120C', '#6B2A14', '#F2A541'], stone: '#FFE9C7', rim: '#D9A56E', pillar: '#B5532E',
    hazard: '#1C0B08', glow: '#FF7A1A', goal: ['#FFF1A8', '#FFC94A'], bokeh: 'rgba(255,190,120,.10)' },
  { name: 'Neon Spire', sky: ['#07071A', '#1E1450', '#4B2A9A'], stone: '#E6E8FF', rim: '#8E92D8', pillar: '#6A5AE0',
    hazard: '#0E0A24', glow: '#29F0FF', goal: ['#FF4FD8', '#8A4BFF'], bokeh: 'rgba(160,140,255,.10)' },
  { name: 'Frost Spire', sky: ['#14213F', '#3D5C93', '#A9CBF2'], stone: '#FFFFFF', rim: '#B9CCE8', pillar: '#6F93D6',
    hazard: '#2A1550', glow: '#C05BFF', goal: ['#7FE7FF', '#3FA7FF'], bokeh: 'rgba(220,235,255,.12)' }
];
export const themeFor = n => THEMES[Math.floor((Math.max(1, n) - 1) / 10) % THEMES.length];
