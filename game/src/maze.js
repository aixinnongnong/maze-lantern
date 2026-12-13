// Maze generation and route-finding for Maze Lantern.
//
// A maze is a grid of cells. Each cell stores which of its four walls are
// open (N/E/S/W as bit flags). Generation is the recursive backtracker:
// carve a random spanning tree so every cell is reachable and there is
// exactly one route between any two cells — a wrong turn always costs
// steps, never a wall you cannot pass.

import { shuffled } from './random.js';

export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;

const DIRS = [
  { bit: NORTH, dx: 0, dy: -1, opposite: SOUTH },
  { bit: EAST, dx: 1, dy: 0, opposite: WEST },
  { bit: SOUTH, dx: 0, dy: 1, opposite: NORTH },
  { bit: WEST, dx: -1, dy: 0, opposite: EAST },
];

export function cellIndex(cols, x, y) {
  return y * cols + x;
}

export function inBounds(cols, rows, x, y) {
  return x >= 0 && y >= 0 && x < cols && y < rows;
}

// Build a maze with `cols` x `rows` cells. The start is the top-left cell,
// the exit is the cell farthest from the start along the carved tree, so
// the way out is always worth finding.
export function generateMaze(rng, cols, rows) {
  const walls = new Uint8Array(cols * rows);
  const visited = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  visited[0] = 1;
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (inBounds(cols, rows, nx, ny) && !visited[cellIndex(cols, nx, ny)]) {
        options.push(dir);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = shuffled(rng, options)[0];
    const nx = cx + dir.dx;
    const ny = cy + dir.dy;
    walls[cellIndex(cols, cx, cy)] |= dir.bit;
    walls[cellIndex(cols, nx, ny)] |= dir.opposite;
    visited[cellIndex(cols, nx, ny)] = 1;
    stack.push([nx, ny]);
  }

  // The exit is the farthest cell from the start (breadth-first distance).
  const dist = bfsDistances(walls, cols, rows, 0, 0);
  let exit = { x: 0, y: 0 };
  let best = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const d = dist[cellIndex(cols, x, y)];
      if (d > best) {
        best = d;
        exit = { x, y };
      }
    }
  }
  return { cols, rows, walls, exit, start: { x: 0, y: 0 }, longest: best };
}

// Breadth-first distances from (sx, sy) through open walls.
export function bfsDistances(walls, cols, rows, sx, sy) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [[sx, sy]];
  dist[cellIndex(cols, sx, sy)] = 0;
  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    const open = walls[cellIndex(cols, cx, cy)];
    for (const dir of DIRS) {
      if (!(open & dir.bit)) continue;
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (!inBounds(cols, rows, nx, ny)) continue;
      const ni = cellIndex(cols, nx, ny);
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cellIndex(cols, cx, cy)] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// Shortest route from (sx, sy) to (tx, ty) as a list of cells, for the
// click-to-walk waypoint. Returns [] when no route exists (never happens
// in a carved maze, but the caller must not hang on it).
export function findPath(walls, cols, rows, sx, sy, tx, ty) {
  const prev = new Int32Array(cols * rows).fill(-1);
  const queue = [[sx, sy]];
  prev[cellIndex(cols, sx, sy)] = cellIndex(cols, sx, sy);
  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    if (cx === tx && cy === ty) break;
    const open = walls[cellIndex(cols, cx, cy)];
    for (const dir of DIRS) {
      if (!(open & dir.bit)) continue;
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (!inBounds(cols, rows, nx, ny)) continue;
      const ni = cellIndex(cols, nx, ny);
      if (prev[ni] !== -1) continue;
      prev[ni] = cellIndex(cols, cx, cy);
      queue.push([nx, ny]);
    }
  }
  const target = cellIndex(cols, tx, ty);
  if (prev[target] === -1) return [];
  const path = [];
  let cur = target;
  while (cur !== cellIndex(cols, sx, sy)) {
    path.push({ x: cur % cols, y: Math.floor(cur / cols) });
    cur = prev[cur];
  }
  path.reverse();
  return path;
}

// Can the player step from (x, y) in direction `dir`?
export function canStep(walls, cols, x, y, dir) {
  return (walls[cellIndex(cols, x, y)] & dir.bit) !== 0;
}

export { DIRS };
