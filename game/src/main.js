// LANTERN DEEP entry point: boot the world, wire input, run the frame loop.
import { state, startRun, tick } from "./world.js";
import { initRender, draw } from "./render.js";
import { initInput } from "./input.js";
import { stageShot } from "./shots.js";

const canvas = document.getElementById("game");
initRender(canvas);
initInput(canvas);

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed")) || 20261212;
const shot = params.get("shot");
if (shot) {
  stageShot(shot, seed);
} else {
  startRun(seed);
  state.screen = "title"; // the maze glows behind the title until Enter
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt);
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
