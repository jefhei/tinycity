/**
 * TINYCITY's locked palette (PRD §4). Colours live here and nowhere else.
 * All values are sRGB hex strings; Three.js converts them on load.
 */
export const palette = {
  sky: {
    day: { top: '#bfe3f2', horizon: '#fbe7c6' },
    golden: { top: '#f6b27a', horizon: '#ffd9a0' },
    dusk: { top: '#2a3358', horizon: '#7a6a9a' },
    night: { top: '#141a33', horizon: '#3b4a7a' },
  },
  grass: '#8fbf6a',
  meadowDark: '#6fa659',
  rock: { light: '#b08a6a', dark: '#8a6852' },
  sand: '#e2cfa4',
  water: { surface: '#4fa3c7', deep: '#2f7fa0', foam: '#d8f1f6' },
  road: '#6b6f78',
  kerb: '#cfc9bc',
  paving: '#d9c9a8',
  plaster: ['#f2e8d5', '#e6b566', '#d97a5a', '#a9c4a0', '#8fb0c9', '#d9a0a0'],
  roofs: ['#c9604a', '#5f6b7a', '#7a5a73', '#6f8f5f', '#3f4450'],
  modern: { glass: '#7fb7d6', concrete: '#cfd3d6', steel: '#9aa3ab' },
  glow: '#ffcf7a',
  snow: '#f4f7fa',
  cars: ['#e0554f', '#f2c14e', '#3fa9a0', '#efe3c8', '#4f7fc0'],
  trees: ['#6fa659', '#4f8a4a', '#3f6f52'],
};

export default palette;
