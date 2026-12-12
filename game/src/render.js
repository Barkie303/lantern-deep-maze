// All drawing: the lamplit maze, the exit beacon, the filling minimap,
// the HUD a judge can read at thumbnail size, and the overlay screens.
import { VIEW, LEVELS, COSTS, PALETTE } from "./config.js";
import { state, formatTime, score } from "./world.js";
import { keyOf } from "./maze-gen.js";
import { isMuted } from "./audio.js";

let ctx = null;
export function initRender(canvas) { ctx = canvas.getContext("2d"); }

// Geometry of the maze board for the current level.
export function board() {
  const { cols, rows } = state.maze;
  const cell = Math.min(VIEW.mazeW / cols, VIEW.mazeH / rows);
  const w = cell * cols, h = cell * rows;
  return { cell, x: VIEW.mazeX + (VIEW.mazeW - w) / 2, y: VIEW.mazeY + (VIEW.mazeH - h) / 2, w, h };
}
const cx = (b, x) => b.x + (x + 0.5) * b.cell;
const cy = (b, y) => b.y + (y + 0.5) * b.cell;

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(str, x, y, size, color, align = "left", weight = "bold") {
  ctx.fillStyle = color;
  ctx.font = weight + " " + size + "px Georgia, serif";
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

export function draw(now) {
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawHeader();
  const b = board();
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * 8 * state.shake, (Math.random() - 0.5) * 8 * state.shake);
  drawMaze(b, now);
  drawExitBeacon(b, now);
  drawItems(b, now);
  drawPlayer(b, now);
  drawDarkness(b);
  ctx.restore();
  drawPanel(b, now);
  drawMessage();
  if (state.flash > 0) {
    ctx.fillStyle = "rgba(255,60,90," + (state.flash * 0.35) + ")";
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (state.screen === "title") drawTitle(now);
  if (state.screen === "paused") drawOverlay("PAUSED", ["The lantern waits with you.", "P or Esc — resume      M — " + (isMuted() ? "unmute" : "mute")]);
  if (state.screen === "levelclear") drawOverlay("LEVEL CLEAR!", [
    LEVELS[state.levelIndex].name + " escaped in " + formatTime(state.time) + " · " + state.steps + " steps",
    "Oil left " + Math.round(state.oil) + "% · Gems " + state.gems + " · Score " + score(),
    "", "ENTER — descend to " + LEVELS[state.levelIndex + 1].name,
  ]);
  if (state.screen === "gameover") drawOverlay("THE LANTERN DIES", [
    "Darkness takes the corridor. The maze keeps its exit.",
    "Reached level " + (state.levelIndex + 1) + " · " + state.totalSteps + " steps · " + state.gems + " gems",
    "", "ENTER — light a fresh lantern and try again",
  ]);
  if (state.screen === "win") drawOverlay("YOU ESCAPED THE DEEP!", [
    "All 3 levels · total time " + formatTime(state.totalTime) + " · " + state.totalSteps + " steps",
    "Gems " + state.gems + " · Oil left " + Math.round(state.oil) + "% · FINAL SCORE " + score(),
    "", "ENTER — play again with a new maze",
  ]);
}

function drawHeader() {
  text("🏮 LANTERN DEEP", 28, 40, 40, PALETTE.warmSoft);
  text("Find the glowing EXIT before your oil runs out — every wrong turn burns light.", 30, 72, 19, "#aebadd", "left", "normal");
  const level = LEVELS[state.levelIndex];
  text("LEVEL " + (state.levelIndex + 1) + " / 3 — " + level.name, 912, 40, 24, PALETTE.cream, "right");
}

function drawMaze(b, now) {
  const { cols, rows, vWall, hWall } = state.maze;
  // Floor: explored corridors remembered dimly, the rest barely a silhouette.
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const seen = state.explored.has(keyOf(x, y));
    const dist = Math.hypot(x - state.player.px, y - state.player.py);
    const lit = Math.max(0, 1 - dist / (COSTS.lightRadius + 0.6));
    ctx.fillStyle = seen ? mix(PALETTE.floor, PALETTE.floorLit, lit) : PALETTE.floorDark;
    ctx.fillRect(b.x + x * b.cell, b.y + y * b.cell, b.cell + 1, b.cell + 1);
    if ((x + y) % 2 === 0 && seen) {
      ctx.fillStyle = "rgba(255,220,160," + (0.03 + lit * 0.05) + ")";
      ctx.fillRect(b.x + x * b.cell, b.y + y * b.cell, b.cell, b.cell);
    }
  }
  // Walls as chunky stone bars, brighter inside the lantern's reach.
  const wall = (x1, y1, x2, y2, mx, my) => {
    const seen = state.explored.has(keyOf(Math.min(cols - 1, Math.max(0, Math.floor(mx))), Math.min(rows - 1, Math.max(0, Math.floor(my)))));
    const dist = Math.hypot(mx - state.player.px, my - state.player.py);
    const lit = Math.max(0, 1 - dist / (COSTS.lightRadius + 0.6));
    ctx.strokeStyle = seen ? mix(PALETTE.stone, PALETTE.stoneLit, lit) : PALETTE.stoneDark;
    ctx.lineWidth = Math.max(5, b.cell * 0.2);
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  for (let y = 0; y < rows; y++) for (let x = 0; x <= cols; x++)
    if (vWall[y][x]) wall(b.x + x * b.cell, b.y + y * b.cell, b.x + x * b.cell, b.y + (y + 1) * b.cell, x - 0.5, y);
  for (let y = 0; y <= rows; y++) for (let x = 0; x < cols; x++)
    if (hWall[y][x]) wall(b.x + x * b.cell, b.y + y * b.cell, b.x + (x + 1) * b.cell, b.y + y * b.cell, x, y - 0.5);
  ctx.strokeStyle = "#54648f"; ctx.lineWidth = 4;
  ctx.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6);
  // Chalk breadcrumbs the player dropped to mark explored dead ends.
  ctx.fillStyle = "#ffe9b0";
  for (const k of state.crumbs) {
    const [x, y] = k.split(",").map(Number);
    ctx.beginPath(); ctx.arc(cx(b, x), cy(b, y), b.cell * 0.11, 0, 7); ctx.fill();
  }
  void now;
}

// The exit is always marked: a green-gold gate with a beacon you can aim for.
function drawExitBeacon(b, now) {
  const x = cx(b, state.exit.x), y = cy(b, state.exit.y), s = b.cell;
  const pulse = 0.75 + Math.sin(now / 280) * 0.25;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, s * 2.4 * pulse);
  glow.addColorStop(0, "rgba(61,255,142,0.55)");
  glow.addColorStop(1, "rgba(61,255,142,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - s * 2.5, y - s * 2.5, s * 5, s * 5);
  ctx.fillStyle = "#0c3d24";
  roundRect(x - s * 0.38, y - s * 0.44, s * 0.76, s * 0.88, s * 0.3); ctx.fill();
  ctx.strokeStyle = PALETTE.exit; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = PALETTE.exitGold;
  ctx.beginPath(); ctx.arc(x, y - s * 0.08, s * 0.13, 0, 7); ctx.fill();
  const labelX = Math.min(x, b.x + b.w - s * 0.7);
  ctx.fillStyle = "rgba(4,26,16,0.9)";
  roundRect(labelX - s * 0.62, y - s * 0.98, s * 1.24, s * 0.52, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.exit; ctx.lineWidth = 2; ctx.stroke();
  text("EXIT ➜", labelX, y - s * 0.71, Math.max(16, s * 0.44), PALETTE.exit, "center");
  text("START", cx(b, state.start.x) + s * 0.3, cy(b, state.start.y) + s * 0.62, Math.max(12, s * 0.32), "#aebadd", "center");
}

function drawItems(b, now) {
  const s = b.cell;
  for (const [k, item] of state.items) {
    const [x, y] = k.split(",").map(Number);
    if (!state.explored.has(k)) continue; // discoveries wait in the dark
    const px = cx(b, x), py = cy(b, y);
    if (item.type === "gem") {
      const bob = Math.sin(now / 300 + x) * s * 0.05;
      ctx.fillStyle = PALETTE.gem;
      ctx.beginPath();
      ctx.moveTo(px, py - s * 0.26 + bob); ctx.lineTo(px + s * 0.2, py + bob);
      ctx.lineTo(px, py + s * 0.28 + bob); ctx.lineTo(px - s * 0.2, py + bob);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.beginPath(); ctx.arc(px - s * 0.06, py - s * 0.08 + bob, s * 0.05, 0, 7); ctx.fill();
    } else if (item.type === "key") {
      ctx.strokeStyle = PALETTE.exitGold; ctx.lineWidth = Math.max(3, s * 0.1);
      ctx.beginPath(); ctx.arc(px - s * 0.12, py, s * 0.16, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + s * 0.02, py); ctx.lineTo(px + s * 0.3, py);
      ctx.moveTo(px + s * 0.22, py); ctx.lineTo(px + s * 0.22, py + s * 0.14); ctx.stroke();
    } else if (item.type === "flask") {
      ctx.fillStyle = "#ff8a3d";
      roundRect(px - s * 0.16, py - s * 0.2, s * 0.32, s * 0.42, s * 0.1); ctx.fill();
      ctx.fillStyle = PALETTE.cream;
      ctx.fillRect(px - s * 0.07, py - s * 0.32, s * 0.14, s * 0.13);
      text("OIL", px, py + s * 0.02, Math.max(10, s * 0.24), "#3a1c00", "center");
    } else if (item.type === "trap") {
      ctx.fillStyle = PALETTE.danger;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(px + i * s * 0.22 - s * 0.1, py + s * 0.24);
        ctx.lineTo(px + i * s * 0.22, py - s * 0.26);
        ctx.lineTo(px + i * s * 0.22 + s * 0.1, py + s * 0.24);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  // Locked doors block whole cells until a key is spent.
  for (const k of state.doors) {
    const [x, y] = k.split(",").map(Number);
    const px = cx(b, x), py = cy(b, y);
    if (state.openedDoors.has(k)) {
      ctx.strokeStyle = "rgba(255,225,77,.5)"; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
      ctx.strokeRect(px - s * 0.4, py - s * 0.4, s * 0.8, s * 0.8);
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = "#6b4423";
      roundRect(px - s * 0.42, py - s * 0.42, s * 0.84, s * 0.84, 5); ctx.fill();
      ctx.strokeStyle = "#3d2712"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = PALETTE.exitGold;
      ctx.beginPath(); ctx.arc(px, py - s * 0.06, s * 0.13, 0, 7); ctx.fill();
      ctx.fillRect(px - s * 0.045, py, s * 0.09, s * 0.2);
      text("LOCKED", px, py + s * 0.62, Math.max(11, s * 0.3), PALETTE.exitGold, "center");
    }
  }
}

function drawPlayer(b, now) {
  const x = cx(b, state.player.px), y = cy(b, state.player.py), s = b.cell;
  const flicker = 0.92 + Math.sin(now / 90) * 0.05 + Math.sin(now / 37) * 0.03;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, s * COSTS.lightRadius * flicker);
  glow.addColorStop(0, "rgba(255,190,90,0.5)");
  glow.addColorStop(0.55, "rgba(255,150,50,0.18)");
  glow.addColorStop(1, "rgba(255,140,40,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - s * 3.4, y - s * 3.4, s * 6.8, s * 6.8);
  // Hooded keeper with a swinging lantern.
  ctx.fillStyle = "#2e6f6a";
  ctx.beginPath(); ctx.arc(x, y + s * 0.05, s * 0.3, Math.PI, 0); ctx.fill();
  roundRect(x - s * 0.3, y + s * 0.02, s * 0.6, s * 0.34, s * 0.12); ctx.fill();
  ctx.fillStyle = "#f2c99a";
  ctx.beginPath(); ctx.arc(x, y - s * 0.1, s * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = "#173f3c";
  ctx.beginPath(); ctx.arc(x, y - s * 0.16, s * 0.2, Math.PI, 0); ctx.fill();
  const lx = x + state.player.face * s * 0.42, ly = y + s * 0.16 + Math.sin(now / 200) * s * 0.03;
  ctx.strokeStyle = "#8a6a3a"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + state.player.face * s * 0.2, y + s * 0.05); ctx.lineTo(lx, ly - s * 0.16); ctx.stroke();
  ctx.fillStyle = "#3a2a12";
  roundRect(lx - s * 0.13, ly - s * 0.16, s * 0.26, s * 0.34, 4); ctx.fill();
  ctx.fillStyle = PALETTE.warmSoft;
  ctx.beginPath(); ctx.arc(lx, ly + s * 0.01, s * 0.09 * flicker, 0, 7); ctx.fill();
  text("YOU", x, y - s * 0.62, Math.max(12, s * 0.32), PALETTE.warmSoft, "center");
}

// Darkness beyond the lantern: explored stone stays dim, the rest is night.
function drawDarkness(b) {
  const x = cx(b, state.player.px), y = cy(b, state.player.py);
  const r = b.cell * (COSTS.lightRadius + 1.1) * (0.55 + state.oil / 220);
  const g = ctx.createRadialGradient(x, y, r * 0.35, x, y, r * 1.9);
  g.addColorStop(0, "rgba(4,6,12,0)");
  g.addColorStop(0.6, "rgba(4,6,12,0.18)");
  g.addColorStop(1, "rgba(4,6,12,0.45)");
  ctx.fillStyle = g;
  ctx.fillRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
}

function drawPanel(b, now) {
  const x = VIEW.panelX, w = VIEW.width - x - 24;
  ctx.fillStyle = PALETTE.panel;
  roundRect(x, 92, w, 680, 16); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  const row = (label, value, y, color = PALETTE.cream) => {
    text(label, x + 20, y, 19, "#93a5cc");
    text(value, x + w - 20, y, 27, color, "right");
  };
  row("⏱ TIME", formatTime(state.time), 128);
  row("👣 STEPS", String(state.steps), 166);
  row("🗝 KEYS", String(state.keys), 204, PALETTE.exitGold);
  row("💎 GEMS", state.gems + " collected", 242, PALETTE.gem);
  row("✎ CHALK", String(state.crumbsLeft) + " left", 280);
  // Oil bar: the run's real health.
  text("🏮 LANTERN OIL", x + 20, 322, 19, "#93a5cc");
  text(Math.round(state.oil) + "%", x + w - 20, 322, 24, state.oil < 25 ? PALETTE.danger : PALETTE.warm, "right");
  ctx.fillStyle = "#0a0f1c"; roundRect(x + 20, 340, w - 40, 24, 12); ctx.fill();
  const oilW = (w - 40) * Math.max(0, state.oil) / 100;
  ctx.fillStyle = state.oil < 25 ? PALETTE.danger : PALETTE.warm;
  if (oilW > 4) { roundRect(x + 20, 340, oilW, 24, 12); ctx.fill(); }
  // Compass needle always points at the exit gate.
  const compX = x + 52, compY = 412;
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(compX, compY, 30, 0, 7); ctx.stroke();
  const ang = Math.atan2(state.exit.y - state.player.py, state.exit.x - state.player.px);
  ctx.strokeStyle = PALETTE.exit; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(compX, compY);
  ctx.lineTo(compX + Math.cos(ang) * 24, compY + Math.sin(ang) * 24); ctx.stroke();
  text("EXIT →", compX + 44, compY, 21, PALETTE.exit);
  const dist = Math.abs(state.exit.x - state.player.x) + Math.abs(state.exit.y - state.player.y);
  text(dist + " cells away", compX + 44, compY + 30, 17, "#93a5cc", "left", "normal");
  drawMinimap(x + 20, 486, w - 40, 182);
  text("WASD / arrows · click a cell to walk", x + w / 2, 700, 16.5, "#aebadd", "center", "normal");
  text("B chalk mark · P pause · M mute · R retry", x + w / 2, 726, 16.5, "#aebadd", "center", "normal");
  text("Score now: " + score(), x + w / 2, 754, 19, PALETTE.warmSoft, "center");
  void b; void now;
}

// The map that fills as you go: blank where unexplored, stone where seen.
function drawMinimap(x, y, w, h) {
  text("🗺 MAP (fills as you go)", x, y - 14, 16, "#93a5cc");
  const { cols, rows } = state.maze;
  const cell = Math.min(w / cols, h / rows);
  const ox = x + (w - cell * cols) / 2, oy = y + (h - cell * rows) / 2;
  ctx.fillStyle = "#0a0f1c";
  roundRect(x - 4, y - 4, w + 8, h + 8, 10); ctx.fill();
  for (let cyv = 0; cyv < rows; cyv++) for (let cxv = 0; cxv < cols; cxv++) {
    if (!state.explored.has(keyOf(cxv, cyv))) continue;
    ctx.fillStyle = "#33436b";
    ctx.fillRect(ox + cxv * cell + 0.5, oy + cyv * cell + 0.5, cell - 1, cell - 1);
  }
  const dot = (cellX, cellY, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (cellX + 0.5) * cell, oy + (cellY + 0.5) * cell, r, 0, 7); ctx.fill();
  };
  for (const k of state.crumbs) { const [a, c] = k.split(",").map(Number); dot(a, c, "#ffe9b0", 2.4); }
  dot(state.exit.x, state.exit.y, PALETTE.exit, Math.max(4, cell * 0.42));
  dot(state.player.px, state.player.py, PALETTE.warm, Math.max(4, cell * 0.42));
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(ox + (state.player.px + 0.5) * cell, oy + (state.player.py + 0.5) * cell, Math.max(4, cell * 0.42), 0, 7); ctx.stroke();
  const pct = Math.round(state.explored.size / (cols * rows) * 100);
  text(pct + "% mapped", x + w, y - 14, 18, PALETTE.warmSoft, "right");
}

function drawMessage() {
  if (!state.message || performance.now() / 1000 > state.messageUntil) return;
  ctx.fillStyle = "rgba(10,14,24,0.88)";
  const w = Math.min(840, 40 + state.message.length * 10.5);
  roundRect(28 + (884 - w) / 2, 736, w, 40, 20); ctx.fill();
  ctx.strokeStyle = PALETTE.warm; ctx.lineWidth = 1.6; ctx.stroke();
  text(state.message, 28 + 884 / 2, 757, 20, PALETTE.cream, "center");
}

function drawOverlay(title, lines) {
  ctx.fillStyle = "rgba(5,7,13,0.72)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(240, 210, 800, 360, 22); ctx.fill();
  ctx.strokeStyle = PALETTE.warm; ctx.lineWidth = 3; ctx.stroke();
  text(title, 640, 290, 54, PALETTE.warmSoft, "center");
  lines.forEach((line, i) => text(line, 640, 362 + i * 44, i === lines.length - 1 && line ? 25 : 23,
    i === lines.length - 1 && line ? PALETTE.exit : PALETTE.cream, "center", i === lines.length - 1 ? "bold" : "normal"));
}

function drawTitle(now) {
  ctx.fillStyle = "rgba(5,7,13,0.55)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const pulse = 0.9 + Math.sin(now / 400) * 0.1;
  const glow = ctx.createRadialGradient(640, 240, 10, 640, 240, 340 * pulse);
  glow.addColorStop(0, "rgba(255,180,80,0.4)"); glow.addColorStop(1, "rgba(255,180,80,0)");
  ctx.fillStyle = glow; ctx.fillRect(240, 0, 800, 560);
  text("🏮", 640, 150, 84, PALETTE.warmSoft, "center");
  text("LANTERN DEEP", 640, 248, 92, PALETTE.warmSoft, "center");
  text("A maze of oil, keys and wrong turns", 640, 308, 30, PALETTE.cream, "center", "normal");
  const lines = [
    "Carry your lantern to the glowing EXIT gate — before the oil dies.",
    "Wrong turns burn light. Spikes spill it. Keys open shortcuts.",
    "Your map fills cell by cell as the lantern reveals the stone.",
    "",
    "WASD / arrows or click to walk · B chalk · P pause · M mute",
    "3 levels, each deeper, darker and hungrier than the last.",
  ];
  lines.forEach((line, i) => text(line, 640, 372 + i * 40, 24, "#d7e0f5", "center", "normal"));
  text("▶  PRESS ENTER OR CLICK TO BEGIN", 640, 660, 34, PALETTE.exit, "center");
}

// Blend two #rrggbb colours; t=0 gives a, t=1 gives b.
function mix(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return "rgb(" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(",") + ")";
}
