// STELLAR DRIFT — the world: a seeded sector of seven survey sites, three ore rocks
// and two waystations, plus the ship and every rule that moves it. Pure logic, no
// drawing here: render.js paints whatever this module's state holds.
import { ASTEROID_DEFS, DEPOT_DEFS, RANGE, SHIP, SITE_DEFS, STEP, WORLD } from './config.js';
import { intBetween, mulberry32, pick } from './random.js';
import { buildLogEntry } from './log.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_STRANDED = 'stranded';

export const EVENT_NONE = 0;
export const EVENT_SCANNED = 1;
export const EVENT_COMPLETE = 2;
export const EVENT_STRANDED = 4;
export const EVENT_MINED = 8;
export const EVENT_SOLD = 16;
export const EVENT_REFUELLED = 32;

/** Build a fresh sector from `seed`. Planet positions get a small seeded jitter so
 *  the map feels placed, not gridded, while staying identical every run. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 340; i += 1) {
    stars.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: 0.5 + rng() * 1.6,
      tw: rng() * Math.PI * 2,
      warm: rng() < 0.25,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: 220 + rng() * 260,
      hue: pick(rng, [265, 205, 320, 20, 160]),
      alpha: 0.05 + rng() * 0.05,
    });
  }
  const sites = SITE_DEFS.map((def) => ({
    ...def,
    x: def.x + intBetween(rng, -40, 40),
    y: def.y + intBetween(rng, -40, 40),
    scanned: false,
    // Surface flavour, rolled once per site so the log reads like a real place.
    temp: intBetween(rng, -180, 420),
    moons: intBetween(rng, 0, 4),
    anomaly: def.kind === 'anomaly',
    feature: pick(rng, [
      'a tidally-locked terminator storm',
      'glass dunes that sing at dawn',
      'a buried magnetosphere spike',
      'cryovolcanoes venting nitrogen',
      'a ring of captured comet ice',
      'fossil riverbeds under rust dust',
      'a silent beacon, still broadcasting',
      'lightning that never touches ground',
    ]),
  }));
  const asteroids = ASTEROID_DEFS.map((def) => ({ ...def, oreLeft: def.ore, spin: rng() * Math.PI * 2 }));
  const depots = DEPOT_DEFS.map((def) => ({ ...def }));
  return {
    seed,
    stars,
    nebulae,
    sites,
    asteroids,
    depots,
    time: 0,
    state: null, // filled by reset()
  };
}

export function resetState(world) {
  world.state = {
    screen: SCREEN_TITLE,
    ship: { x: 260, y: 640, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: SHIP.fuelMax,
    ore: 0,
    oreMined: 0,
    credits: 0,
    sitesScanned: 0,
    scansDone: 0,
    time: 0,
    log: [],
    scan: null, // { site, progress } while a scan is running
    mining: null, // asteroid id while the laser runs
    docked: null, // depot id while docked
    navTarget: null, // { x, y } set by a mouse click
    message: 'Survey the sector. Scan all 7 sites to complete the dossier.',
    messageUntil: 0,
    stranded: false,
    playSeconds: 0,
  };
  world.time = 0;
  return world.state;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestSiteInRange(state, world, range) {
  let best = null;
  let bestD = range;
  for (const site of world.sites) {
    if (site.scanned) continue;
    const d = dist(state.ship.x, state.ship.y, site.x, site.y) - site.radius;
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

function nearestAsteroidInRange(state, world) {
  for (const rock of world.asteroids) {
    if (rock.oreLeft <= 0) continue;
    if (dist(state.ship.x, state.ship.y, rock.x, rock.y) < RANGE.mine + 26) return rock;
  }
  return null;
}

function nearestDepotInRange(state, world) {
  for (const depot of world.depots) {
    if (dist(state.ship.x, state.ship.y, depot.x, depot.y) < RANGE.dock) return depot;
  }
  return null;
}

function flashMessage(state, text, seconds = 3) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

/** One fixed step of the game. `input` is { thrust, turn, brake, scan, interact,
 *  target } from input.js or the screenshot autopilot. Returns an event bitmask. */
export function stepWorld(world, input, dt = STEP) {
  const state = world.state;
  let events = EVENT_NONE;
  if (!state || state.screen === SCREEN_TITLE || state.screen === SCREEN_COMPLETE) return events;
  if (state.screen === SCREEN_STRANDED) return events;

  state.time += dt;
  state.playSeconds += dt;
  world.time += dt;
  const ship = state.ship;

  // --- steering: turn, thrust with drift, retro brake -------------------------
  ship.angle += input.turn * SHIP.turn * dt;
  const burning = input.thrust && state.fuel > 0;
  if (burning) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
  }
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * 0.35 * dt);
    }
  }
  // Drag + speed cap, then move, then bounce softly off the sector edge.
  const damp = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.4; }
  ship.thrusting = burning;

  // --- mouse nav target: autopilot steers toward the clicked point ------------
  if (input.target) {
    state.navTarget = { x: input.target.x, y: input.target.y };
  }
  if (state.navTarget) {
    const d = dist(ship.x, ship.y, state.navTarget.x, state.navTarget.y);
    if (d < 30) {
      state.navTarget = null;
    } else {
      const want = Math.atan2(state.navTarget.y - ship.y, state.navTarget.x - ship.x);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-1, Math.min(1, diff * 2.2));
      ship.angle += turn * SHIP.turn * dt;
      if (Math.abs(diff) < 0.5 && state.fuel > 0) {
        ship.vx += Math.cos(ship.angle) * SHIP.thrust * 0.7 * dt;
        ship.vy += Math.sin(ship.angle) * SHIP.thrust * 0.7 * dt;
        state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * 0.7 * dt);
        ship.thrusting = true;
      }
    }
  }

  // --- scanning: hold SPACE near an unscanned site ----------------------------
  const site = nearestSiteInRange(state, world, RANGE.scan);
  if (input.scan && site && !state.scan) {
    state.scan = { site, progress: 0 };
  }
  if (state.scan) {
    const target = state.scan.site;
    const stillNear = dist(ship.x, ship.y, target.x, target.y) - target.radius < RANGE.scan + 30;
    if (!stillNear || target.scanned) {
      state.scan = null; // drifted out of range: the scan aborts
    } else {
      state.scan.progress += dt / RANGE.scanTime;
      if (state.scan.progress >= 1) {
        target.scanned = true;
        state.sitesScanned += 1;
        state.scansDone += 1;
        const reward = target.anomaly ? RANGE.anomalyReward : RANGE.scanReward;
        state.credits += reward;
        const entry = buildLogEntry(target, world.seed);
        state.log.unshift(entry);
        if (state.log.length > 7) state.log.pop(); // keep the whole dossier: all 7 reports
        flashMessage(state, `Survey logged: ${target.name}  (+${reward} cr)`, 3.5);
        state.scan = null;
        events |= EVENT_SCANNED;
        if (state.sitesScanned >= world.sites.length) {
          state.screen = SCREEN_COMPLETE;
          events |= EVENT_COMPLETE;
        }
      }
    }
  }

  // --- mining: hold E near an ore rock ----------------------------------------
  const rock = nearestAsteroidInRange(state, world);
  if (input.interact && rock) {
    const take = Math.min(RANGE.mineRate * dt, rock.oreLeft);
    rock.oreLeft -= take;
    state.ore += take;
    state.oreMined += take;
    state.mining = rock.id;
    events |= EVENT_MINED;
    if (rock.oreLeft <= 0) flashMessage(state, `${rock.name} depleted.`, 2.5);
  } else {
    state.mining = null;
  }

  // --- depots: refuel automatically, sell ore with E --------------------------
  const depot = nearestDepotInRange(state, world);
  state.docked = depot ? depot.id : null;
  if (depot) {
    if (state.fuel < SHIP.fuelMax) {
      state.fuel = Math.min(SHIP.fuelMax, state.fuel + RANGE.refuelRate * dt);
      events |= EVENT_REFUELLED;
    }
    if (input.interact && state.ore >= 1) {
      const whole = Math.floor(state.ore);
      state.credits += whole * RANGE.orePrice;
      state.ore -= whole;
      flashMessage(state, `Sold ${whole} ore at ${depot.name}  (+${whole * RANGE.orePrice} cr)`, 3);
      events |= EVENT_SOLD;
    }
  }

  // --- stranded: out of fuel, adrift, no depot in reach -----------------------
  if (state.fuel <= 0 && speed < 4 && !depot && state.screen === SCREEN_PLAY) {
    state.screen = SCREEN_STRANDED;
    state.stranded = true;
    events |= EVENT_STRANDED;
  }
  return events;
}

/** Restart after stranding: keep the log and credits, lose half the ore, refuel. */
export function rescue(state) {
  state.ore = Math.floor(state.ore / 2);
  state.fuel = 40;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.x = 300;
  state.ship.y = 900;
  state.ship.angle = -Math.PI / 2;
  state.navTarget = null;
  state.scan = null;
  state.stranded = false;
  state.screen = SCREEN_PLAY;
  flashMessage(state, 'Rescue tug dropped you at Waystation Kestrel. Fuel 40. Keep surveying.', 4);
}

/** The nearest unscanned site — the objective marker points at it. */
export function nextObjective(world) {
  const state = world.state;
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    if (site.scanned) continue;
    const d = dist(state.ship.x, state.ship.y, site.x, site.y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}
