// Game state and rules: the lantern, the oil, the clock, and what a wrong
// turn costs. Rendering and input read this state; only this file mutates it.
import { LEVELS, COSTS } from "./config.js";
import { makeRng, generateMaze, placeFurniture, findPath, wallBetween, keyOf, DIRS } from "./maze-gen.js";
import { sfx } from "./audio.js";

export const state = {
  screen: "title",        // title | play | paused | levelclear | gameover | win
  levelIndex: 0,
  seed: 20261212,
  maze: null, start: null, exit: null, solution: [],
  items: new Map(), doors: new Set(), openedDoors: new Set(),
  explored: new Set(), crumbs: new Set(),
  player: { x: 0, y: 0, px: 0, py: 0, face: 1 },
  moveQueue: [], moving: null,
  time: 0, totalTime: 0, steps: 0, totalSteps: 0,
  oil: 100, keys: 0, gems: 0, gemsTotal: 0, crumbsLeft: 0,
  message: "", messageUntil: 0, flash: 0, shake: 0,
  shotMode: false,
};

export function startRun(seed) {
  state.seed = seed;
  state.levelIndex = 0;
  state.totalTime = 0; state.totalSteps = 0; state.gems = 0;
  startLevel(0);
  state.screen = "play";
}

export function startLevel(index) {
  const level = LEVELS[index];
  const rng = makeRng(state.seed + index * 7919);
  state.maze = generateMaze(level.cols, level.rows, rng);
  const placed = placeFurniture(state.maze, level, rng);
  state.start = placed.start; state.exit = placed.exit;
  state.solution = placed.solution;
  state.items = placed.items; state.doors = placed.doors;
  state.openedDoors = new Set();
  state.explored = new Set(); state.crumbs = new Set();
  state.player = { x: placed.start.x, y: placed.start.y, px: placed.start.x, py: placed.start.y, face: 1 };
  state.moveQueue = []; state.moving = null;
  state.time = 0; state.steps = 0;
  state.oil = level.oil; state.keys = 0;
  state.gemsTotal = level.gems; state.crumbsLeft = level.crumbs;
  state.message = ""; state.flash = 0; state.shake = 0;
  revealAround(state.player.x, state.player.y);
}

// The minimap remembers every cell the lantern light has touched.
export function revealAround(cx, cy) {
  const r = Math.ceil(COSTS.lightRadius);
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
    if (Math.hypot(x - cx, y - cy) <= COSTS.lightRadius) state.explored.add(keyOf(x, y));
  }
}

function say(text, seconds = 2.4) {
  state.message = text;
  state.messageUntil = performance.now() / 1000 + seconds;
}

export function tryStep(dirName) {
  if (state.screen !== "play" || state.moving) return;
  const d = DIRS.find(v => v.name === dirName);
  if (!d) return;
  state.moveQueue = [];
  attemptMove(d);
}

function attemptMove(d) {
  const p = state.player;
  const nx = p.x + d.dx, ny = p.y + d.dy;
  if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows || wallBetween(state.maze, p.x, p.y, d)) {
    sfx.bump(); state.shake = Math.max(state.shake, 0.12);
    say("Solid stone. The lantern finds no way there.", 1.4);
    return false;
  }
  const dk = keyOf(nx, ny);
  if (state.doors.has(dk) && !state.openedDoors.has(dk)) {
    if (state.keys > 0) {
      state.keys--; state.openedDoors.add(dk);
      sfx.door(); say("The key turns. A shortcut — or a trap — opens.");
    } else {
      sfx.bump(); say("Locked. Somewhere in the dark is a brass key.", 2);
      return false;
    }
  }
  state.moving = { fromX: p.x, fromY: p.y, toX: nx, toY: ny, t: 0 };
  if (d.dx) p.face = d.dx;
  return true;
}

// Click-to-move: pathfind to the clicked cell. Locked doors count as open
// only while the player actually carries a key to spend on them.
export function walkTo(cell) {
  if (state.screen !== "play") return;
  const blocked = new Set([...state.doors].filter(k => !state.openedDoors.has(k)));
  if (state.keys > 0) blocked.clear();
  const path = findPath(state.maze, state.player, cell, blocked);
  if (!path || path.length < 2) { say("No lit route reaches there — yet.", 1.6); return; }
  state.moveQueue = path.slice(1);
}

export function dropBreadcrumb() {
  if (state.screen !== "play") return;
  const k = keyOf(state.player.x, state.player.y);
  if (state.crumbs.has(k)) { state.crumbs.delete(k); state.crumbsLeft++; return; }
  if (state.crumbsLeft <= 0) { say("No chalk left. Trust the map.", 1.6); return; }
  state.crumbs.add(k); state.crumbsLeft--;
  sfx.crumb(); say("Chalk mark left. Dead ends remember you back.", 1.4);
}

function arriveAt(x, y) {
  const p = state.player;
  p.x = x; p.y = y; p.px = x; p.py = y;
  state.steps++; state.totalSteps++;
  state.oil = Math.max(0, state.oil - COSTS.oilPerStep);
  revealAround(x, y);
  sfx.step();
  const k = keyOf(x, y);
  const item = state.items.get(k);
  if (item) {
    state.items.delete(k);
    if (item.type === "gem") { state.gems++; sfx.gem(); say("A vault gem! Worth the detour."); }
    if (item.type === "key") { state.keys++; sfx.key(); say("Brass key in hand. One locked door will open."); }
    if (item.type === "flask") {
      state.oil = Math.min(100, state.oil + COSTS.flaskOil);
      sfx.flask(); say("Oil flask! The flame stands taller.");
    }
    if (item.type === "trap") {
      state.oil = Math.max(0, state.oil - COSTS.trapOil);
      state.time += COSTS.trapSeconds; state.totalTime += COSTS.trapSeconds;
      state.flash = 0.5; state.shake = 0.45;
      sfx.trap(); say("Spikes! Oil spills, time bleeds. Wrong turns cost.");
    }
  }
  if (x === state.exit.x && y === state.exit.y) finishLevel();
  else if (state.oil <= 0) gameOver();
}

function finishLevel() {
  state.totalTime += state.time;
  if (state.levelIndex >= LEVELS.length - 1) { state.screen = "win"; sfx.win(); }
  else { state.screen = "levelclear"; sfx.win(); }
  state.moveQueue = []; state.moving = null;
}

function gameOver() {
  state.screen = "gameover";
  state.moveQueue = []; state.moving = null;
  sfx.lose();
}

export function nextLevel() {
  state.levelIndex++;
  startLevel(state.levelIndex);
  state.screen = "play";
}

export function score() {
  const oilBonus = Math.round(state.oil) * 4;
  const gemBonus = state.gems * COSTS.gemScore;
  const timeCost = Math.round(state.totalTime + (state.screen === "win" ? 0 : state.time)) * 2;
  const stepCost = state.totalSteps;
  return Math.max(0, 3000 + oilBonus + gemBonus - timeCost - stepCost);
}

// Advance animation, the clock and the burning oil by dt seconds.
export function tick(dt) {
  state.flash = Math.max(0, state.flash - dt);
  state.shake = Math.max(0, state.shake - dt);
  if (state.screen !== "play" || state.shotMode) return;
  state.time += dt;
  state.oil = Math.max(0, state.oil - COSTS.oilPerSecond * dt);
  if (state.oil <= 0 && !state.moving) { gameOver(); return; }
  if (state.moving) {
    const m = state.moving;
    m.t += dt / 0.13;
    const e = Math.min(1, m.t);
    state.player.px = m.fromX + (m.toX - m.fromX) * e;
    state.player.py = m.fromY + (m.toY - m.fromY) * e;
    if (e >= 1) { state.moving = null; arriveAt(m.toX, m.toY); }
  } else if (state.moveQueue.length) {
    const next = state.moveQueue.shift();
    const d = DIRS.find(v => v.dx === next.x - state.player.x && v.dy === next.y - state.player.y);
    if (!d || !attemptMove(d)) state.moveQueue = [];
  }
}

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
