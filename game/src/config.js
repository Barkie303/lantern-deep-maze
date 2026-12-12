// LANTERN DEEP tuning: canvas size, the three depths, and what everything costs.
export const VIEW = { width: 1280, height: 800, mazeX: 28, mazeY: 92, mazeW: 884, mazeH: 680, panelX: 940 };

export const LEVELS = [
  { name: "The Shallow Dark", cols: 17, rows: 11, oil: 100, traps: 3, gems: 5, flasks: 2, doors: 0, crumbs: 12 },
  { name: "The Locked Deep", cols: 21, rows: 13, oil: 92, traps: 6, gems: 7, flasks: 2, doors: 1, crumbs: 10 },
  { name: "The Sunken Vault", cols: 25, rows: 15, oil: 84, traps: 9, gems: 9, flasks: 3, doors: 2, crumbs: 8 },
];

export const COSTS = {
  oilPerSecond: 0.5,      // the lantern burns whether you think or wander
  oilPerStep: 0.1,        // every corridor walked drinks a little more
  trapOil: 8,             // spikes spill the lantern
  trapSeconds: 5,         // ...and cost you time picking yourself up
  flaskOil: 38,           // one found flask buys a long detour
  gemScore: 150,
  lightRadius: 3.1,       // in cells: what the lantern truly lights
};

export const PALETTE = {
  ink: "#07090f", panel: "#101623", panelEdge: "#2b3550",
  stoneDark: "#33415f", stone: "#546a94", stoneLit: "#93a9cf",
  floorDark: "#1b2438", floor: "#28355a", floorLit: "#4a5f8f",
  warm: "#ffb84d", warmSoft: "#ffd98a", cream: "#fff3d6",
  exit: "#3dff8e", exitGold: "#ffe14d", gem: "#4de8ff", danger: "#ff5470",
};
