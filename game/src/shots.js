// STELLAR DRIFT — screenshot scenes behind ?shot=start|play|end. Each scene plays
// the real rules forward from a fresh world with a simple autopilot (steer at the
// nearest unscanned site, brake near it, hold the scan), so every frame is what a
// short game really looks like — and the same seed always gives the same frame.
import { RANGE, SHIP, STEP } from './config.js';
import { EVENT_COMPLETE, EVENT_SCANNED, SCREEN_COMPLETE, SCREEN_PLAY, SCREEN_TITLE, resetState, stepWorld } from './world.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Steer the ship at `tx, ty`: turn toward the point, thrust when lined up. */
function steerAt(state, tx, ty) {
  const ship = state.ship;
  const want = Math.atan2(ty - ship.y, tx - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.max(-1, Math.min(1, diff * 2.5));
  const d = Math.hypot(tx - ship.x, ty - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  const thrust = Math.abs(diff) < 0.6 && (d > 120 || speed < 60);
  const brake = d < 160 && speed > 90;
  return { thrust, brake, turn, scan: false, interact: false, target: null };
}

function nearestUnscanned(world) {
  const state = world.state;
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    if (site.scanned) continue;
    const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

/** Autopilot for one step: fly to the nearest unscanned site and scan it.
 *  Fuel is a real constraint here too: below 35 the pilot diverts to the
 *  nearest waystation and waits docked until the tank is nearly full. */
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  if (state.fuel < 35 || (state.docked && state.fuel < 95)) {
    let depot = null;
    let bestD = Infinity;
    for (const d of world.depots) {
      const dd = Math.hypot(d.x - ship.x, d.y - ship.y);
      if (dd < bestD) {
        bestD = dd;
        depot = d;
      }
    }
    if (depot) {
      if (bestD < RANGE.dock * 0.6) {
        return { thrust: false, brake: true, turn: 0, scan: false, interact: false, target: null };
      }
      return steerAt(state, depot.x, depot.y);
    }
  }
  const site = nearestUnscanned(world);
  if (!site) return { thrust: false, brake: true, turn: 0, scan: false, interact: false, target: null };
  const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y) - site.radius;
  if (d < RANGE.scan * 0.7) {
    // In scan range: hold still and scan.
    return { thrust: false, brake: true, turn: 0, scan: true, interact: false, target: null };
  }
  return steerAt(state, site.x, site.y);
}

/**
 * Set `world` to the named scene (start, play, end, survey; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetState(world);
  const state = world.state;
  if (name !== 'play' && name !== 'end' && name !== 'survey') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepWorld(world, { thrust: false, brake: false, turn: 0, scan: false, interact: false, target: null }, STEP);
    state.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  state.screen = SCREEN_PLAY;
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = stepWorld(world, autopilot(world), STEP);
    if (events & EVENT_COMPLETE) break;
    if (state.screen !== SCREEN_PLAY) break;
    // The survey scene stops after two discoveries, mid-route to the third.
    if (name === 'survey' && state.sitesScanned >= 2) break;
  }
  if (name === 'survey') {
    // Nudge the ship toward the next site so the frame shows route + log.
    return { screen: SCREEN_PLAY };
  }
  if (state.screen === SCREEN_PLAY && name === 'play') {
    // Mid-game frame: two or three sites logged, fuel spent, log full.
    return { screen: SCREEN_PLAY };
  }
  return { screen: state.screen === SCREEN_COMPLETE ? SCREEN_COMPLETE : SCREEN_PLAY };
}

// Re-exported so main.js can tell a scan from a win without importing twice.
export { EVENT_SCANNED, EVENT_COMPLETE };
