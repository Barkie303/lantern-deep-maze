// Keyboard and mouse: WASD/arrows step cell to cell, clicking a corridor
// pathfinds there, and the overlay screens answer to Enter and clicks.
import { state, tryStep, walkTo, dropBreadcrumb, startRun, startLevel, nextLevel } from "./world.js";
import { board } from "./render.js";
import { wakeAudio, toggleMute } from "./audio.js";

const KEY_DIRS = {
  ArrowUp: "up", KeyW: "up", ArrowRight: "right", KeyD: "right",
  ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left",
};

function advance() {
  wakeAudio();
  if (state.screen === "title" || state.screen === "gameover" || state.screen === "win") {
    startRun(state.screen === "title" ? state.seed : Math.floor(Math.random() * 1e9));
  } else if (state.screen === "levelclear") nextLevel();
}

export function initInput(canvas) {
  window.addEventListener("keydown", (event) => {
    wakeAudio();
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!event.repeat) tryStep(KEY_DIRS[event.code]);
      return;
    }
    if (event.code === "Enter" || event.code === "Space") { event.preventDefault(); advance(); }
    else if (event.code === "KeyB") dropBreadcrumb();
    else if (event.code === "KeyM") toggleMute();
    else if (event.code === "KeyP" || event.code === "Escape") {
      if (state.screen === "play") state.screen = "paused";
      else if (state.screen === "paused") state.screen = "play";
    } else if (event.code === "KeyR" && (state.screen === "play" || state.screen === "paused")) {
      startLevel(state.levelIndex);
      state.screen = "play";
    }
  });

  canvas.addEventListener("pointerdown", (event) => {
    wakeAudio();
    if (state.screen !== "play") { advance(); return; }
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width * canvas.width;
    const py = (event.clientY - rect.top) / rect.height * canvas.height;
    const b = board();
    const cellX = Math.floor((px - b.x) / b.cell);
    const cellY = Math.floor((py - b.y) / b.cell);
    if (cellX >= 0 && cellY >= 0 && cellX < state.maze.cols && cellY < state.maze.rows) {
      walkTo({ x: cellX, y: cellY });
    }
  });
}
