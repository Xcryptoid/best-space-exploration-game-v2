// The screenshot scenes behind ?shot=cover|mine|dock|deep. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (turn toward the target, thrust while far, brake while close,
// fire the laser when the rock is in range), so the frame is what a short game
// really looks like and the same seed always gives the same frame.

import { SHIP, STATION } from './config.js';
import { SCREEN_PLAY } from './render.js';

const STEP = 1 / 60;

function normalize(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

/** Steer toward (tx, ty), holding a standoff distance when one is given. */
function steer(state, tx, ty, mine, standoff) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  const diff = normalize(want - ship.angle);
  const speed = Math.hypot(ship.vx, ship.vy);
  const hold = standoff || 0;
  return {
    rotate: diff > 0.1 ? 1 : diff < -0.1 ? -1 : 0,
    thrust: Math.abs(diff) < 0.5 && dist > hold + 40 && speed < 220,
    brake: dist < hold + 30 && speed > 40,
    mining: !!mine && dist < SHIP.laserRange,
    aimAngle: want,
    interact: false,
  };
}

/** The biggest rock of the wanted ores in a zone: the most dramatic drill target. */
function richestRock(state, zone, ores) {
  let best = null;
  for (const rock of state.rocks) {
    if (rock.zone !== zone || !ores.includes(rock.ore)) continue;
    if (best === null || rock.radius > best.radius) best = rock;
  }
  return best;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Cover: mid-belt drill on a platinum rock. Mine: deep-belt iridium close-up.
 * Dock: cargo sold at the refinery. Deep: a platinum discovery banner.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  const ship = state.ship;

  if (name === 'mine') {
    const rock = richestRock(state, 2, ['iridium', 'platinum']);
    ship.x = rock.x - 210;
    ship.y = rock.y - 30;
    ship.angle = 0;
    for (let index = 0; index < 90; index += 1) {
      world.step(STEP, steer(state, rock.x, rock.y, true, 190));
      if (state.over) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'dock') {
    ship.cargo = [
      { ore: 'iron', count: 5 },
      { ore: 'nickel', count: 3 },
      { ore: 'copper', count: 2 },
    ];
    ship.x = state.station.x + 300;
    ship.y = state.station.y + 60;
    ship.vx = -40;
    ship.vy = 0;
    ship.angle = Math.PI;
    let sold = false;
    for (let index = 0; index < 900; index += 1) {
      const controls = steer(state, state.station.x, state.station.y, false, 0);
      if (state.docked && !sold) {
        controls.interact = true;
        sold = true;
      }
      world.step(STEP, controls);
      if (sold) break;
      if (state.over) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'deep') {
    const rock = richestRock(state, 2, ['platinum']);
    ship.x = rock.x - 230;
    ship.y = rock.y + 20;
    ship.angle = 0;
    for (let index = 0; index < 240; index += 1) {
      world.step(STEP, steer(state, rock.x, rock.y, true, 190));
      if (state.banner) break;
      if (state.over) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }

  // Cover (and any unknown name): mid-belt drill on a rich rock.
  const rock = richestRock(state, 1, ['platinum', 'iridium', 'nickel']);
  ship.x = rock.x - 250;
  ship.y = rock.y + 40;
  ship.angle = 0;
  for (let index = 0; index < 100; index += 1) {
    world.step(STEP, steer(state, rock.x, rock.y, true, 190));
    if (state.over) break;
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
