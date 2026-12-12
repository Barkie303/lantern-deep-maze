// Maze carving and pathfinding: a seeded recursive backtracker with braided
// loops, a guaranteed solution, and fair placement of doors, keys and traps.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const keyOf = (x, y) => x + "," + y;
export const DIRS = [
  { name: "up", dx: 0, dy: -1 }, { name: "right", dx: 1, dy: 0 },
  { name: "down", dx: 0, dy: 1 }, { name: "left", dx: -1, dy: 0 },
];

export function generateMaze(cols, rows, rng) {
  // vWall[y][x] is the wall left of cell (x,y); hWall[y][x] the wall above it.
  const vWall = Array.from({ length: rows }, () => Array(cols + 1).fill(true));
  const hWall = Array.from({ length: rows + 1 }, () => Array(cols).fill(true));
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const stack = [[0, 0]];
  visited[0][0] = true;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter(d => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny][nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    knockWall(vWall, hWall, x, y, d);
    visited[y + d.dy][x + d.dx] = true;
    stack.push([x + d.dx, y + d.dy]);
  }
  braidLoops(vWall, hWall, cols, rows, rng);
  return { cols, rows, vWall, hWall };
}

function knockWall(vWall, hWall, x, y, d) {
  if (d.dx === 1) vWall[y][x + 1] = false;
  else if (d.dx === -1) vWall[y][x] = false;
  else if (d.dy === 1) hWall[y + 1][x] = false;
  else hWall[y][x] = false;
}

// Remove a few walls so the maze has loops: a wrong turn can be escaped,
// but a shortcut past a locked door becomes a real choice.
function braidLoops(vWall, hWall, cols, rows, rng) {
  const cuts = Math.floor(cols * rows * 0.07);
  for (let i = 0; i < cuts; i++) {
    const x = Math.floor(rng() * cols), y = Math.floor(rng() * rows);
    if (rng() < 0.5 && x > 0 && x < cols) vWall[y][x] = false;
    else if (y > 0 && y < rows) hWall[y][x] = false;
  }
}

export function wallBetween(maze, x, y, d) {
  if (d.dx === 1) return maze.vWall[y][x + 1];
  if (d.dx === -1) return maze.vWall[y][x];
  if (d.dy === 1) return maze.hWall[y + 1][x];
  return maze.hWall[y][x];
}

// Breadth-first route between two cells. `blocked` holds cell keys that may
// not be entered (locked doors the player cannot open yet).
export function findPath(maze, from, to, blocked = new Set()) {
  const prev = new Map([[keyOf(from.x, from.y), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const d of DIRS) {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (wallBetween(maze, cur.x, cur.y, d)) continue;
      const k = keyOf(nx, ny);
      if (prev.has(k) || blocked.has(k)) continue;
      prev.set(k, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(keyOf(to.x, to.y))) return null;
  const path = [];
  let cur = to;
  while (cur) { path.push(cur); cur = prev.get(keyOf(cur.x, cur.y)); }
  return path.reverse();
}

export function reachableCells(maze, from, blocked = new Set()) {
  const seen = new Set([keyOf(from.x, from.y)]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const d of DIRS) {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (wallBetween(maze, cur.x, cur.y, d)) continue;
      const k = keyOf(nx, ny);
      if (seen.has(k) || blocked.has(k)) continue;
      seen.add(k); queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function deadEnds(maze) {
  const ends = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const open = DIRS.filter(d => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows && !wallBetween(maze, x, y, d);
    }).length;
    if (open === 1) ends.push({ x, y });
  }
  return ends;
}

// Scatter the level's furniture. Doors sit ON the solution route; each key is
// hidden in a dead end reachable before its door, so the level always solves.
export function placeFurniture(maze, level, rng) {
  const start = { x: 0, y: 0 };
  const exit = { x: maze.cols - 1, y: maze.rows - 1 };
  const solution = findPath(maze, start, exit);
  const items = new Map();   // key -> {type}
  const doors = new Set();
  const taken = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y)]);
  const ends = deadEnds(maze).filter(c => !taken.has(keyOf(c.x, c.y)));

  // Doors first, then keys: the key for door i must be reachable while doors
  // i..end are still locked (earlier doors are already open by then). Retry
  // door positions until every key has a fair hiding place.
  for (let attempt = 0; attempt < 60 && doors.size < level.doors; attempt++) {
    doors.clear();
    const doorCells = [];
    for (let i = 0; i < level.doors; i++) {
      const frac = 0.32 + 0.3 * i + (rng() - 0.5) * 0.16;
      const at = Math.max(3, Math.min(solution.length - 3, Math.floor(solution.length * frac)));
      doorCells.push(solution[at]);
    }
    if (new Set(doorCells.map(c => keyOf(c.x, c.y))).size < level.doors) continue;
    const keySpots = [];
    const reserved = new Set(taken);
    let fair = true;
    for (let i = 0; i < level.doors && fair; i++) {
      const blocked = new Set(doorCells.slice(i).map(c => keyOf(c.x, c.y)));
      const region = reachableCells(maze, start, blocked);
      if (region.size < 10) { fair = false; break; }
      let spots = ends.filter(c => region.has(keyOf(c.x, c.y)) && !reserved.has(keyOf(c.x, c.y)) && !blocked.has(keyOf(c.x, c.y)));
      if (!spots.length) {
        spots = [...region].map(k => k.split(",").map(Number))
          .filter(([x, y]) => !reserved.has(keyOf(x, y)) && !blocked.has(keyOf(x, y)) && Math.abs(x - start.x) + Math.abs(y - start.y) > 4)
          .map(([x, y]) => ({ x, y }));
      }
      if (!spots.length) { fair = false; break; }
      const spot = spots[Math.floor(rng() * spots.length)];
      keySpots.push(spot);
      reserved.add(keyOf(spot.x, spot.y));
    }
    if (!fair) continue;
    for (const c of doorCells) { doors.add(keyOf(c.x, c.y)); taken.add(keyOf(c.x, c.y)); }
    for (const spot of keySpots) {
      items.set(keyOf(spot.x, spot.y), { type: "key" });
      taken.add(keyOf(spot.x, spot.y));
    }
  }

  const scatter = (count, type, preferEnds) => {
    for (let n = 0; n < count; n++) {
      const pool = [];
      for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
        const k = keyOf(x, y);
        if (taken.has(k)) continue;
        const isEnd = ends.some(c => c.x === x && c.y === y);
        if (preferEnds === isEnd) pool.push({ x, y });
      }
      if (!pool.length) return;
      const cell = pool[Math.floor(rng() * pool.length)];
      items.set(keyOf(cell.x, cell.y), { type });
      taken.add(keyOf(cell.x, cell.y));
    }
  };
  scatter(level.gems, "gem", true);    // gems reward exploring dead ends
  scatter(level.flasks, "flask", false);
  scatter(level.traps, "trap", false); // traps punish the obvious corridor
  return { start, exit, solution, items, doors };
}
