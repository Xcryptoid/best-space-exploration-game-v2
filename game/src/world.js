// Ore Rush world: one shift in the belt. The ship flies with thrust and drift,
// drills rocks with a laser, scoops the ore, and sells it at the refinery.
// Fuel, hull and the shift clock are the three things that end a run; depth is
// the gamble — the deep belt pays in platinum and iridium, and punishes mistakes.

import { FINDS, ORES, ROCK, SCOOP, SHIFT_SECONDS, SHIP, STATION, WORLD, ZONES } from './config.js';
import { createRandom } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_DISCOVERY = 2;
export const EVENT_DOCKED = 4;
export const EVENT_SOLD = 8;
export const EVENT_OVER = 16;

const TAU = Math.PI * 2;

function zoneAt(x) {
  for (let index = 0; index < ZONES.length; index += 1) {
    if (x < ZONES[index].untilX) return index;
  }
  return ZONES.length - 1;
}

function zoneBand(index) {
  if (index === 0) return [900, 1500];
  if (index === 1) return [1500, 2600];
  return [2600, 3500];
}

export function cargoCount(ship) {
  let total = 0;
  for (const slot of ship.cargo) total += slot.count;
  return total;
}

export function cargoValue(ship) {
  let total = 0;
  for (const slot of ship.cargo) total += slot.count * ORES[slot.ore].value;
  return total;
}

export function scoreOf(state) {
  return state.ship.credits + state.ship.discoveries.length * 10;
}

function makeRock(random, zoneIndex) {
  const zone = ZONES[zoneIndex];
  const [x0, x1] = zoneBand(zoneIndex);
  const radius = random.range(ROCK.minRadius, ROCK.maxRadius);
  const angle = random.range(0, TAU);
  const speed = random.range(zone.speed * 0.3, zone.speed);
  const vertices = [];
  for (let index = 0; index < 7; index += 1) vertices.push(random.range(0.72, 1.15));
  const craters = [];
  for (let index = 0; index < 3; index += 1) {
    craters.push({ a: random.range(0, TAU), d: random.range(0.1, 0.55), r: random.range(0.08, 0.2) });
  }
  return {
    x: random.range(x0, x1),
    y: random.range(150, WORLD.height - 150),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius,
    rot: random.range(0, TAU),
    vr: random.range(-0.25, 0.25),
    ore: random.pick(zone.ores),
    hp: radius * ROCK.minHpPerRadius,
    maxHp: radius * ROCK.minHpPerRadius,
    zone: zoneIndex,
    vertices,
    craters,
  };
}

export function createWorld(seed) {
  let random = createRandom(seed);
  const state = {
    time: 0,
    timeLeft: SHIFT_SECONDS,
    ship: null,
    rocks: [],
    chunks: [],
    sparks: [],
    station: { x: STATION.x, y: STATION.y, radius: STATION.radius },
    derelict: { x: 3300, y: 480, found: false },
    comet: { x: 3450, y: 2200, vx: -26, vy: -16, found: false },
    log: [],
    banner: null,
    soldFlash: null,
    docked: false,
    over: false,
    overReason: '',
    invulnerable: 0,
    laser: null,
    thrusting: false,
    lowFuelWarned: false,
    hullWarned: false,
  };

  function log(text) {
    state.log.unshift({ text, age: 0 });
    if (state.log.length > 5) state.log.length = 5;
  }

  function discover(key) {
    const find = FINDS[key];
    state.ship.discoveries.push(key);
    state.ship.credits += find.bonus;
    state.banner = { text: `${find.text}  (+${find.bonus} cr)`, until: 4 };
    log(find.text);
  }

  function endRun(reason) {
    state.over = true;
    state.overReason = reason;
    state.laser = null;
  }

  function reset() {
    random = createRandom(seed);
    state.time = 0;
    state.timeLeft = SHIFT_SECONDS;
    state.ship = {
      x: STATION.x + 260, y: STATION.y, vx: 0, vy: 0, angle: 0,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, cargo: [], credits: 0,
      discoveries: [], mined: 0, soldUnits: 0, earned: 0,
    };
    state.rocks = [];
    for (let zone = 0; zone < ZONES.length; zone += 1) {
      for (let index = 0; index < ZONES[zone].rockCount; index += 1) {
        state.rocks.push(makeRock(random, zone));
      }
    }
    state.chunks = [];
    state.sparks = [];
    state.derelict.found = false;
    state.comet = { x: 3450, y: 2200, vx: -26, vy: -16, found: false };
    state.log = [];
    state.banner = null;
    state.soldFlash = null;
    state.docked = false;
    state.over = false;
    state.overReason = '';
    state.invulnerable = 0;
    state.laser = null;
    state.thrusting = false;
    state.lowFuelWarned = false;
    state.hullWarned = false;
    log('Shift started — drill rock, sell ore, watch the fuel gauge.');
  }

  function breakRock(rock) {
    const count = 3 + Math.floor(rock.radius / 14);
    for (let index = 0; index < count; index += 1) {
      const angle = random.range(0, TAU);
      const speed = random.range(30, 120);
      state.chunks.push({
        x: rock.x, y: rock.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        ore: rock.ore,
      });
    }
    state.ship.mined += 1;
    if ((rock.ore === 'platinum' || rock.ore === 'iridium') && rock.zone === 2
      && !state.ship.discoveries.includes('platinumVein')) {
      discover('platinumVein');
    }
  }

  function addSparks(x, y, count, color) {
    for (let index = 0; index < count; index += 1) {
      if (state.sparks.length > 160) return;
      const angle = random.range(0, TAU);
      const speed = random.range(40, 190);
      state.sparks.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: random.range(0.2, 0.55), maxLife: 0.55, color,
      });
    }
  }

  function step(dt, controls) {
    if (state.over) return 0;
    let events = 0;
    const ship = state.ship;
    state.time += dt;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endRun('Shift complete — the tug collects the skiff.');
      return EVENT_OVER;
    }
    if (state.invulnerable > 0) state.invulnerable -= dt;
    if (state.banner) {
      state.banner.until -= dt;
      if (state.banner.until <= 0) state.banner = null;
    }
    if (state.soldFlash) {
      state.soldFlash.until -= dt;
      if (state.soldFlash.until <= 0) state.soldFlash = null;
    }
    for (const entry of state.log) entry.age += dt;
    while (state.log.length > 0 && state.log[state.log.length - 1].age > 16) state.log.pop();

    // --- flying: rotate, thrust, brake, drag, then move ---
    ship.angle += controls.rotate * SHIP.rotSpeed * dt;
    state.thrusting = controls.thrust && ship.fuel > 0 && !state.docked;
    if (state.thrusting) {
      ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerThrustSecond * dt);
      const back = ship.angle + Math.PI;
      state.sparks.push({
        x: ship.x + Math.cos(back) * 18, y: ship.y + Math.sin(back) * 18,
        vx: Math.cos(back) * 90 + random.range(-15, 15),
        vy: Math.sin(back) * 90 + random.range(-15, 15),
        life: 0.3, maxLife: 0.3, color: '#ff9a3a',
      });
    }
    if (controls.brake) {
      const factor = Math.exp(-SHIP.brake * dt);
      ship.vx *= factor;
      ship.vy *= factor;
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.4; }

    // --- fuel warnings and the empty-tank end ---
    if (ship.fuel < 25 && !state.lowFuelWarned) {
      state.lowFuelWarned = true;
      log('Fuel low — head back to Refinery Kestrel.');
    } else if (ship.fuel > 30) state.lowFuelWarned = false;
    if (ship.fuel <= 0) {
      endRun('Out of fuel — the rescue tug tows the skiff home.');
      return EVENT_OVER;
    }

    // --- mining laser: nearest rock in range, inside the aim cone ---
    state.laser = null;
    if (controls.mining && ship.fuel > 0 && !state.docked) {
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerMineSecond * dt);
      let target = null;
      let best = Infinity;
      for (const rock of state.rocks) {
        const dx = rock.x - ship.x;
        const dy = rock.y - ship.y;
        const dist = Math.hypot(dx, dy);
        if (dist > SHIP.laserRange + rock.radius) continue;
        let diff = Math.atan2(dy, dx) - controls.aimAngle;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        if (Math.abs(diff) > 0.45) continue;
        if (dist < best) { best = dist; target = rock; }
      }
      if (target) {
        const hx = target.x - (Math.cos(Math.atan2(target.y - ship.y, target.x - ship.x)) * target.radius * 0.7);
        const hy = target.y - (Math.sin(Math.atan2(target.y - ship.y, target.x - ship.x)) * target.radius * 0.7);
        state.laser = { x2: hx, y2: hy, target };
        target.hp -= SHIP.laserDps * dt;
        addSparks(hx, hy, 2, '#ffd9a0');
        if (target.hp <= 0) {
          breakRock(target);
          state.rocks.splice(state.rocks.indexOf(target), 1);
          state.laser = null;
        }
      } else {
        const ex = ship.x + Math.cos(controls.aimAngle) * SHIP.laserRange;
        const ey = ship.y + Math.sin(controls.aimAngle) * SHIP.laserRange;
        state.laser = { x2: ex, y2: ey, target: null };
      }
    }

    // --- ore chunks: drift, magnet toward the scoop, collect ---
    for (let index = state.chunks.length - 1; index >= 0; index -= 1) {
      const chunk = state.chunks[index];
      const dx = ship.x - chunk.x;
      const dy = ship.y - chunk.y;
      const dist = Math.hypot(dx, dy);
      if (dist < SCOOP.magnet) {
        chunk.vx += (dx / (dist || 1)) * 520 * dt;
        chunk.vy += (dy / (dist || 1)) * 520 * dt;
      }
      chunk.x += chunk.vx * dt;
      chunk.y += chunk.vy * dt;
      if (dist < SCOOP.collect) {
        if (cargoCount(ship) < SHIP.cargoCap) {
          const slot = ship.cargo.find((s) => s.ore === chunk.ore);
          if (slot) slot.count += 1;
          else ship.cargo.push({ ore: chunk.ore, count: 1 });
          state.chunks.splice(index, 1);
        }
      }
    }

    // --- rocks drift, tumble, and hurt when hit hard ---
    for (const rock of state.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.vr * dt;
      if (rock.x < 30 || rock.x > WORLD.width - 30) rock.vx *= -1;
      if (rock.y < 30 || rock.y > WORLD.height - 30) rock.vy *= -1;
      const dx = ship.x - rock.x;
      const dy = ship.y - rock.y;
      const dist = Math.hypot(dx, dy);
      if (dist < rock.radius + SHIP.radius && state.invulnerable <= 0) {
        const nx = dx / (dist || 1);
        const ny = dy / (dist || 1);
        const rel = Math.abs((ship.vx - rock.vx) * nx + (ship.vy - rock.vy) * ny);
        ship.x = rock.x + nx * (rock.radius + SHIP.radius + 1);
        ship.y = rock.y + ny * (rock.radius + SHIP.radius + 1);
        const push = Math.max(0, rel);
        ship.vx = nx * push * 0.6 + rock.vx;
        ship.vy = ny * push * 0.6 + rock.vy;
        if (rel > 55) {
          ship.hull = Math.max(0, ship.hull - (rel - 55) * 0.1);
          state.invulnerable = 0.9;
          addSparks(ship.x, ship.y, 6, '#e5534b');
          events |= EVENT_HIT;
          if (ship.hull < 30 && !state.hullWarned) {
            state.hullWarned = true;
            log('Hull critical — one more hard hit ends the shift.');
          } else if (ship.hull > 35) state.hullWarned = false;
          if (ship.hull <= 0) {
            endRun('Hull breached — the skiff is a wreck.');
            return events | EVENT_OVER;
          }
        }
      }
    }

    // --- the derelict and the comet: one-off finds in the deep belt ---
    if (!state.derelict.found && Math.hypot(ship.x - state.derelict.x, ship.y - state.derelict.y) < 150) {
      state.derelict.found = true;
      discover('derelictCache');
      events |= EVENT_DISCOVERY;
      for (let index = 0; index < 4; index += 1) {
        const angle = random.range(0, TAU);
        state.chunks.push({
          x: state.derelict.x, y: state.derelict.y,
          vx: Math.cos(angle) * 70, vy: Math.sin(angle) * 70,
          ore: index % 2 === 0 ? 'platinum' : 'iridium',
        });
      }
    }
    state.comet.x += state.comet.vx * dt;
    state.comet.y += state.comet.vy * dt;
    if (state.comet.y < 100) { state.comet.y = WORLD.height - 100; state.comet.x = random.range(2600, 3500); }
    if (!state.comet.found && Math.hypot(ship.x - state.comet.x, ship.y - state.comet.y) < 230) {
      state.comet.found = true;
      discover('cometFragment');
      events |= EVENT_DISCOVERY;
    }

    // --- docking: close and slow at the refinery, refuel, sell, or end the shift ---
    const stationDist = Math.hypot(ship.x - state.station.x, ship.y - state.station.y);
    const wasDocked = state.docked;
    state.docked = stationDist < STATION.dockRadius && Math.hypot(ship.vx, ship.vy) < 80;
    if (state.docked && !wasDocked) {
      events |= EVENT_DOCKED;
      log('Docked at Refinery Kestrel — fuel flowing, cargo buyer waiting.');
    }
    if (state.docked) {
      ship.vx *= Math.exp(-3 * dt);
      ship.vy *= Math.exp(-3 * dt);
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 30 * dt);
      if (controls.interact) {
        if (cargoCount(ship) > 0) {
          const value = cargoValue(ship);
          const units = cargoCount(ship);
          ship.credits += value;
          ship.earned += value;
          ship.soldUnits += units;
          ship.cargo = [];
          state.soldFlash = { text: `Sold ${units} units — ${value} credits banked`, until: 4 };
          log(`Sold ${units} units of ore for ${value} credits.`);
          events |= EVENT_SOLD;
        } else {
          endRun('Shift ended at the refinery — cargo bay empty, books closed.');
          return events | EVENT_OVER;
        }
      }
    }

    // --- sparks fade ---
    for (let index = state.sparks.length - 1; index >= 0; index -= 1) {
      const spark = state.sparks[index];
      spark.life -= dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      if (spark.life <= 0) state.sparks.splice(index, 1);
    }

    return events;
  }

  /**
   * The title screen's living backdrop: the clock, fuel and ship stay untouched,
   * but time advances so stars twinkle and beacons pulse, the rocks drift and
   * tumble, the comet crosses, and old sparks fade out.
   */
  function stepAmbient(dt) {
    state.time += dt;
    for (const rock of state.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.vr * dt;
      if (rock.x < 30 || rock.x > WORLD.width - 30) rock.vx *= -1;
      if (rock.y < 30 || rock.y > WORLD.height - 30) rock.vy *= -1;
    }
    state.comet.x += state.comet.vx * dt;
    state.comet.y += state.comet.vy * dt;
    if (state.comet.y < 100) { state.comet.y = WORLD.height - 100; state.comet.x = 2600 + (state.comet.x % 900); }
    for (let index = state.sparks.length - 1; index >= 0; index -= 1) {
      const spark = state.sparks[index];
      spark.life -= dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      if (spark.life <= 0) state.sparks.splice(index, 1);
    }
  }

  return { state, reset, step, stepAmbient, zoneAt };
}
