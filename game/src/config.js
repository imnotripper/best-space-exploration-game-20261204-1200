// STELLAR DRIFT — configuration: every tunable number for the survey game lives here,
// so the balance (fuel burn, scan range, mining rate) can be read in one place.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 2600, height: 1700 };

// Ship physics: thrust is the only thing that spends fuel, drift is free.
export const SHIP = {
  radius: 14,
  thrust: 170, // px/s^2 while the main engine burns
  turn: 3.4, // rad/s
  drag: 0.25, // velocity damping per second
  maxSpeed: 300,
  fuelMax: 100,
  fuelBurn: 5.5, // per second of thrust
  brake: 120, // px/s^2 retro burn (also spends a little fuel)
};

// Interaction ranges, in world pixels.
export const RANGE = {
  scan: 230, // scan a planet or anomaly from this far
  mine: 90, // mine an asteroid from this far
  dock: 110, // refuel / sell ore at a depot from this far
  scanTime: 1.4, // seconds a scan takes to complete
  mineRate: 9, // ore per second while the laser runs
  refuelRate: 30, // fuel per second while docked
  orePrice: 3, // credits per unit of ore sold at a depot
  scanReward: 25, // credits for logging a planet
  anomalyReward: 45, // credits for logging an anomaly
};

export const STEP = 1 / 60;

// The seven survey sites. `kind` decides the log template and the reward;
// `x`/`y` are the hand-placed anchors, jittered a little by the seeded RNG.
export const SITE_DEFS = [
  { id: 'veskar', name: 'VESKAR PRIME', kind: 'desert', x: 420, y: 380, radius: 58, hue: 32 },
  { id: 'thalea', name: 'THALEA', kind: 'ocean', x: 1080, y: 300, radius: 66, hue: 205 },
  { id: 'korvus', name: 'KORVUS-9', kind: 'volcanic', x: 2050, y: 420, radius: 54, hue: 8 },
  { id: 'ilyss', name: 'ILYSS', kind: 'ice', x: 620, y: 1150, radius: 62, hue: 190 },
  { id: 'meridian', name: 'MERIDIAN SHARD', kind: 'anomaly', x: 1560, y: 950, radius: 40, hue: 280 },
  { id: 'ostara', name: 'OSTARA BELT', kind: 'asteroid', x: 2250, y: 1250, radius: 70, hue: 45 },
  { id: 'hollow', name: 'THE HOLLOW STAR', kind: 'anomaly', x: 1300, y: 1420, radius: 46, hue: 320 },
];

export const ASTEROID_DEFS = [
  { id: 'rock-a', name: 'ORE ROCK A', x: 850, y: 700, ore: 40 },
  { id: 'rock-b', name: 'ORE ROCK B', x: 1900, y: 800, ore: 40 },
  { id: 'rock-c', name: 'ORE ROCK C', x: 1050, y: 1350, ore: 40 },
];

export const DEPOT_DEFS = [
  { id: 'depot-1', name: 'WAYSTATION KESTREL', x: 300, y: 900 },
  { id: 'depot-2', name: 'WAYSTATION ORIOLE', x: 2250, y: 850 },
];

export const LOG_PANEL = { x: 948, y: 86, width: 312, height: 300 };
export const MINIMAP = { x: 20, y: 560, width: 190, height: 140 };
