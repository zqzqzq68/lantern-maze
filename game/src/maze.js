// Maze carving and route-finding. A maze is a grid of cells; each cell knows
// which of its four walls still stand. The exit, keys and hazards are placed
// by walking distance from the start, so the good stuff is always far away.
import { makeRng, shuffle } from "./rng.js";

export const DIRS = [
  { name: "north", dx: 0, dy: -1, wall: "n", opposite: "s" },
  { name: "east", dx: 1, dy: 0, wall: "e", opposite: "w" },
  { name: "south", dx: 0, dy: 1, wall: "s", opposite: "n" },
  { name: "west", dx: -1, dy: 0, wall: "w", opposite: "e" },
];

export function cellKey(x, y) {
  return x + "," + y;
}

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      row.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
    cells.push(row);
  }
  return cells;
}

function carvePassages(rng, cells, cols, rows) {
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  while (stack.length) {
    const here = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = here.x + d.dx, ny = here.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !cells[ny][nx].visited;
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const next = cells[here.y + dir.dy][here.x + dir.dx];
    here.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
}

// Knocking out a few extra walls turns dead-end trees into loops, so a wrong
// turn can be recovered from instead of always backtracked.
function braidLoops(rng, cells, cols, rows, share) {
  const candidates = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (x + 1 < cols && cells[y][x].walls.e) candidates.push([x, y, DIRS[1]]);
      if (y + 1 < rows && cells[y][x].walls.s) candidates.push([x, y, DIRS[2]]);
    }
  }
  const knock = Math.floor(candidates.length * share);
  for (const [x, y, dir] of shuffle(rng, candidates).slice(0, knock)) {
    cells[y][x].walls[dir.wall] = false;
    cells[y + dir.dy][x + dir.dx].walls[dir.opposite] = false;
  }
}

export function neighbours(maze, x, y) {
  const cell = maze.cells[y][x];
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

export function distancesFrom(maze, sx, sy) {
  const dist = new Map([[cellKey(sx, sy), 0]]);
  const queue = [{ x: sx, y: sy }];
  while (queue.length) {
    const here = queue.shift();
    const d = dist.get(cellKey(here.x, here.y));
    for (const next of neighbours(maze, here.x, here.y)) {
      const key = cellKey(next.x, next.y);
      if (!dist.has(key)) { dist.set(key, d + 1); queue.push(next); }
    }
  }
  return dist;
}

// A* over the carved corridors; used for click-to-walk and wisp patrols.
export function findPath(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const open = [{ x: sx, y: sy, g: 0, f: Math.abs(tx - sx) + Math.abs(ty - sy) }];
  const cameFrom = new Map();
  const bestG = new Map([[cellKey(sx, sy), 0]]);
  while (open.length) {
    let bestIndex = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bestIndex].f) bestIndex = i;
    const here = open.splice(bestIndex, 1)[0];
    if (here.x === tx && here.y === ty) {
      const path = [];
      let cursor = here;
      while (!(cursor.x === sx && cursor.y === sy)) {
        path.unshift({ x: cursor.x, y: cursor.y });
        cursor = cameFrom.get(cellKey(cursor.x, cursor.y));
      }
      return path;
    }
    for (const next of neighbours(maze, here.x, here.y)) {
      const g = here.g + 1;
      const key = cellKey(next.x, next.y);
      if (g < (bestG.get(key) ?? Infinity)) {
        bestG.set(key, g);
        cameFrom.set(key, here);
        open.push({ x: next.x, y: next.y, g, f: g + Math.abs(tx - next.x) + Math.abs(ty - next.y) });
      }
    }
  }
  return null;
}

function farCells(maze, dist, taken, count, minGap) {
  const ranked = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (taken.has(cellKey(x, y))) continue;
      ranked.push({ x, y, d: dist.get(cellKey(x, y)) ?? 0 });
    }
  }
  ranked.sort((a, b) => b.d - a.d);
  const chosen = [];
  for (const cell of ranked) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) >= minGap)) {
      chosen.push(cell);
      taken.add(cellKey(cell.x, cell.y));
    }
  }
  return chosen;
}

export function generateMaze(config) {
  const rng = makeRng(config.seed);
  const cells = blankCells(config.cols, config.rows);
  carvePassages(rng, cells, config.cols, config.rows);
  braidLoops(rng, cells, config.cols, config.rows, config.braid);
  const maze = { cols: config.cols, rows: config.rows, cells, start: { x: 0, y: 0 } };
  const dist = distancesFrom(maze, 0, 0);
  const taken = new Set([cellKey(0, 0)]);

  maze.exit = farCells(maze, dist, taken, 1, 0)[0];
  maze.keys = farCells(maze, dist, taken, config.keys, Math.floor(config.cols / 3));
  maze.flasks = farCells(maze, dist, taken, config.flasks, 4)
    .filter((c) => c.d > 6);
  const midCells = [];
  for (let y = 0; y < config.rows; y++) {
    for (let x = 0; x < config.cols; x++) {
      const d = dist.get(cellKey(x, y)) ?? 0;
      if (d > 8 && !taken.has(cellKey(x, y))) midCells.push({ x, y, d });
    }
  }
  maze.snares = shuffle(rng, midCells).slice(0, config.snares);
  for (const snare of maze.snares) taken.add(cellKey(snare.x, snare.y));
  maze.wispSpawns = farCells(maze, dist, taken, config.wisps, 6);

  // Cracked walls: standing internal walls a pick can break for a shortcut.
  const standing = [];
  for (let y = 0; y < config.rows; y++) {
    for (let x = 0; x < config.cols; x++) {
      if (x + 1 < config.cols && cells[y][x].walls.e) standing.push({ x, y, wall: "e" });
      if (y + 1 < config.rows && cells[y][x].walls.s) standing.push({ x, y, wall: "s" });
    }
  }
  maze.cracked = new Set(
    shuffle(rng, standing).slice(0, config.cracked).map((w) => w.x + "," + w.y + "," + w.wall),
  );
  maze.solutionLength = dist.get(cellKey(maze.exit.x, maze.exit.y)) ?? 0;
  return maze;
}

export function breakWall(maze, x, y, wall) {
  const dir = DIRS.find((d) => d.wall === wall);
  const nx = x + dir.dx, ny = y + dir.dy;
  if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) return false;
  maze.cells[y][x].walls[wall] = false;
  maze.cells[ny][nx].walls[dir.opposite] = false;
  maze.cracked.delete(x + "," + y + "," + wall);
  maze.cracked.delete(nx + "," + ny + "," + dir.opposite);
  return true;
}
