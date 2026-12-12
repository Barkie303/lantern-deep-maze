// Deterministic screenshot scenes (?shot=cover|title|deep|win). Each stages
// a real gameplay state: the keeper is walked along the true solution route
// so the explored map, HUD counters and oil all tell an honest story.
import { state, startRun, startLevel, revealAround } from "./world.js";
import { keyOf } from "./maze-gen.js";

// Walk the keeper along the solution, revealing the map exactly as play does.
function autopilot(fraction, detourCells = []) {
  const path = state.solution;
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < upto; i++) {
    revealAround(path[i].x, path[i].y);
    const item = state.items.get(keyOf(path[i].x, path[i].y));
    if (item && item.type !== "trap") state.items.delete(keyOf(path[i].x, path[i].y));
  }
  for (const c of detourCells) revealAround(c.x, c.y);
  const at = path[upto - 1];
  state.player.x = at.x; state.player.y = at.y;
  state.player.px = at.x; state.player.py = at.y;
  state.steps = upto + detourCells.length;
  state.totalSteps = state.steps;
  return at;
}

export function stageShot(name, seed) {
  state.shotMode = true;
  startRun(seed);
  state.screen = "play";
  if (name === "title") {
    autopilot(0.3);
    state.time = 0; state.steps = 0; state.totalSteps = 0; state.oil = 100;
    state.screen = "title";
  } else if (name === "deep") {
    state.levelIndex = 2;
    startLevel(2);
    state.screen = "play";
    // Reveal a side pocket too, so a key/door/trap area is on the map.
    const extras = [];
    for (const [k] of state.items) {
      const [x, y] = k.split(",").map(Number);
      extras.push({ x, y });
      if (extras.length >= 3) break;
    }
    autopilot(0.52, extras);
    state.time = 96; state.oil = 47; state.keys = 1; state.gems = 4;
    state.crumbsLeft = 5;
    const p = state.solution[Math.floor(state.solution.length * 0.3)];
    state.crumbs.add(keyOf(p.x, p.y));
    state.message = "Locked door ahead — brass key in hand. Spikes spill oil!";
    state.messageUntil = performance.now() / 1000 + 9999;
  } else if (name === "win") {
    state.levelIndex = 2;
    startLevel(2);
    autopilot(0.97);
    state.player.x = state.exit.x; state.player.y = state.exit.y;
    state.player.px = state.exit.x; state.player.py = state.exit.y;
    revealAround(state.exit.x, state.exit.y);
    state.time = 141; state.totalTime = 342; state.oil = 38;
    state.gems = 14; state.keys = 0; state.totalSteps = 286;
    state.screen = "win";
  } else {
    // cover: mid-run on level 1, map half filled, exit beacon in sight.
    autopilot(0.58);
    state.time = 47; state.oil = 68; state.gems = 2; state.keys = 0;
    state.crumbsLeft = 10;
    const p = state.solution[Math.floor(state.solution.length * 0.35)];
    state.crumbs.add(keyOf(p.x, p.y));
    state.message = "The EXIT beacon glows ahead — oil at 68%, keep moving!";
    state.messageUntil = performance.now() / 1000 + 9999;
  }
}
