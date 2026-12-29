/** 48x48-unit tile and its 24x24-cell plan grid (PRD §7.1). */
export const TILE = Object.freeze({
  size: 48,
  depth: 5,
  grid: 24,
  cell: 2,
});

export const GRID = TILE.grid;
export const CELL = TILE.cell;
export const HALF = TILE.size / 2;

export function inGrid(cx, cz) {
  return (
    Number.isInteger(cx) &&
    Number.isInteger(cz) &&
    cx >= 0 &&
    cx < GRID &&
    cz >= 0 &&
    cz < GRID
  );
}

export function cellIndex(cx, cz) {
  return cz * GRID + cx;
}

/** Centre of a plan cell in tile units. */
export function cellCenter(cell) {
  return -HALF + (cell + 0.5) * CELL;
}

/** Low-coordinate edge of a plan cell in tile units. */
export function cellEdge(cell) {
  return -HALF + cell * CELL;
}

/** Fresh intermediate grid state handed from tile -> water -> roads. */
export function createGridState(seed) {
  const cells = [];
  for (let cz = 0; cz < GRID; cz += 1) {
    const row = [];
    for (let cx = 0; cx < GRID; cx += 1) {
      row.push({ cx, cz, water: false, road: false, district: null });
    }
    cells.push(row);
  }
  return {
    seed: seed >>> 0,
    tile: { ...TILE },
    cells,
    waterCells: [],
    roads: [],
    bridge: null,
    plaza: null,
    buildings: [],
    props: [],
    reservedZones: [],
    traffic: null,
  };
}

export function setWater(state, cells) {
  state.waterCells = cells;
  for (const [cx, cz] of cells) {
    state.cells[cz][cx].water = true;
  }
}

export function isWater(state, cx, cz) {
  return inGrid(cx, cz) && state.cells[cz][cx].water;
}
