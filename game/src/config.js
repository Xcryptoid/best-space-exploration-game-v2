// Ore Rush: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical view into a 3600x2400 belt; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One shift lasts this long; when it runs out the run ends wherever the ship is. */
export const SHIFT_SECONDS = 240;

export const WORLD = { width: 3600, height: 2400 };

/** The refinery station sits at the belt's near edge; depth is measured from it. */
export const STATION = { x: 520, y: 1200, radius: 96, dockRadius: 190 };

/** Belt zones, by distance east of the station: richer ore, denser and faster rock. */
export const ZONES = [
  { name: 'INNER BELT', untilX: 1500, rockCount: 22, speed: 12, ores: ['iron', 'iron', 'silicate', 'silicate', 'nickel'] },
  { name: 'MID BELT', untilX: 2600, rockCount: 26, speed: 26, ores: ['nickel', 'copper', 'copper', 'iron', 'platinum'] },
  { name: 'DEEP BELT', untilX: Infinity, rockCount: 24, speed: 46, ores: ['platinum', 'iridium', 'iridium', 'copper', 'platinum'] },
];

/** What each ore is worth per unit, and the colour its chunks and flecks draw in. */
export const ORES = {
  iron: { value: 6, color: '#b8a88f', fleck: '#8a7a63' },
  silicate: { value: 4, color: '#9fb3c8', fleck: '#6f8199' },
  nickel: { value: 14, color: '#d7dee2', fleck: '#9aa7b0' },
  copper: { value: 12, color: '#d08a4e', fleck: '#96602f' },
  platinum: { value: 45, color: '#cfe8ef', fleck: '#7fb8c9' },
  iridium: { value: 60, color: '#b48ce8', fleck: '#7d5cb0' },
};

export const SHIP = {
  radius: 16,
  accel: 300,
  rotSpeed: 3.4,
  maxSpeed: 430,
  fuelMax: 100,
  hullMax: 100,
  cargoCap: 12,
  laserRange: 310,
  laserDps: 55,
  fuelPerThrustSecond: 1.0,
  fuelPerMineSecond: 1.6,
  brake: 2.6,
  drag: 0.06,
};

export const ROCK = { minRadius: 20, maxRadius: 58, minHpPerRadius: 1.5 };

/** How close a chunk must drift before the ship's scoop pulls it in, and collects it. */
export const SCOOP = { magnet: 110, collect: 30 };

/** One-off finds: what they pay, and the log line they write when they land. */
export const FINDS = {
  platinumVein: { bonus: 50, text: 'Platinum vein struck — the deep belt pays for the trip' },
  derelictCache: { bonus: 80, text: 'Derelict cache cracked open — old survey gear, good scrap' },
  cometFragment: { bonus: 40, text: 'Comet fragment sampled — volatiles worth a premium' },
};

export const PALETTE = {
  space: '#070a12',
  spaceEdge: '#0d1322',
  nebulaA: '#1c2b4a',
  nebulaB: '#3a2340',
  nebulaC: '#12333a',
  rock: '#4a4238',
  rockDark: '#332d26',
  ship: '#e8b64c',
  shipDark: '#8a6a2a',
  laser: '#ff5d3a',
  laserCore: '#ffd9a0',
  station: '#7fb8c9',
  stationDark: '#2e5566',
  hud: '#eef1f5',
  hudDim: '#8b93a3',
  panel: 'rgba(16, 22, 36, 0.82)',
  panelEdge: '#2a3548',
  danger: '#e5534b',
  good: '#7fd08a',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best shift score is kept between visits (this browser only). */
export const BEST_KEY = 'ore-rush.best';
