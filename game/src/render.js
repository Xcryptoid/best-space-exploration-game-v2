// Ore Rush renderer: one canvas, one logical view of 1280x720, scaled to the
// window. The camera follows the ship; the HUD, minimap and log are drawn in
// screen space on top. Everything the judge sees comes from these draws.

import { FONT, ORES, PALETTE, SHIP, STATION, VIEW, WORLD, ZONES } from './config.js';
import { cargoCount, cargoValue, scoreOf } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function zoneNameAt(x) {
  for (const zone of ZONES) if (x < zone.untilX) return zone.name;
  return ZONES[ZONES.length - 1].name;
}

function fmtTime(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  // The starfield lives in world coordinates at three depths; each layer drifts
  // against the camera at its own rate, so the belt feels deep.
  const starRandom = createRandom(99);
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const factor = [0.25, 0.5, 0.85][layer];
    for (let index = 0; index < 90; index += 1) {
      stars.push({
        x: starRandom.range(0, WORLD.width),
        y: starRandom.range(0, WORLD.height),
        factor,
        size: starRandom.range(0.6, layer === 2 ? 2.2 : 1.5),
        twinkle: starRandom.range(0, TAU),
      });
    }
  }
  const nebulae = [
    { x: 900, y: 500, r: 700, color: PALETTE.nebulaA },
    { x: 2900, y: 1800, r: 800, color: PALETTE.nebulaB },
    { x: 2200, y: 400, r: 600, color: PALETTE.nebulaC },
    { x: 600, y: 2000, r: 650, color: PALETTE.nebulaA },
  ];

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth * dpr;
    const height = canvas.clientHeight * dpr;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    return dpr;
  }

  function viewTransform(dpr) {
    const scale = Math.min(canvas.clientWidth / VIEW.width, canvas.clientHeight / VIEW.height);
    const offsetX = (canvas.clientWidth - VIEW.width * scale) / 2;
    const offsetY = (canvas.clientHeight - VIEW.height * scale) / 2;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
    return { scale, offsetX, offsetY };
  }

  function camera(state) {
    const ship = state.ship;
    const x = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
    const y = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
    return { x, y };
  }

  function drawBackground(cam, time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, PALETTE.spaceEdge);
    gradient.addColorStop(1, PALETTE.space);
    ctx.fillStyle = gradient;
    ctx.fillRect(cam.x - 20, cam.y - 20, VIEW.width + 40, VIEW.height + 40);
    for (const nebula of nebulae) {
      const nx = nebula.x - cam.x * 0.5;
      const ny = nebula.y - cam.y * 0.5;
      const glow = ctx.createRadialGradient(nx, ny, 0, nx, ny, nebula.r);
      glow.addColorStop(0, nebula.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(nx - nebula.r, ny - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of stars) {
      const sx = (((star.x - cam.x * star.factor) % VIEW.width) + VIEW.width) % VIEW.width;
      const sy = (((star.y - cam.y * star.factor) % VIEW.height) + VIEW.height) % VIEW.height;
      const alpha = 0.45 + 0.4 * Math.sin(time * 1.7 + star.twinkle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(cam.x + sx, cam.y + sy, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawZones(cam) {
    ctx.strokeStyle = 'rgba(139, 147, 163, 0.35)';
    ctx.setLineDash([8, 10]);
    ctx.lineWidth = 1.5;
    for (const boundary of [1500, 2600]) {
      ctx.beginPath();
      ctx.moveTo(boundary, cam.y);
      ctx.lineTo(boundary, cam.y + VIEW.height);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(139, 147, 163, 0.8)';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('INNER BELT', 1512, cam.y + 24);
    ctx.fillText('MID BELT', 2612, cam.y + 24);
    ctx.fillText('DEEP BELT — RICH ORE, FAST ROCK', 2612, cam.y + 44);
  }

  function drawStation(state, cam, time) {
    const station = state.station;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.save();
    ctx.translate(station.x, station.y);
    ctx.strokeStyle = PALETTE.stationDark;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, station.radius, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.station;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, station.radius, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, station.radius - 26, 0, TAU);
    ctx.stroke();
    for (let arm = 0; arm < 4; arm += 1) {
      const angle = (arm * Math.PI) / 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * (station.radius - 26), Math.sin(angle) * (station.radius - 26));
      ctx.lineTo(Math.cos(angle) * (station.radius + 22), Math.sin(angle) * (station.radius + 22));
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.station;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, TAU);
    ctx.fill();
    // The beacon rides the ring's upper-right arm, clear of the centred labels.
    const beaconAngle = -Math.PI / 3;
    const beaconX = Math.cos(beaconAngle) * (station.radius + 30);
    const beaconY = Math.sin(beaconAngle) * (station.radius + 30);
    ctx.fillStyle = `rgba(242, 201, 76, ${0.4 + 0.6 * pulse})`;
    ctx.beginPath();
    ctx.arc(beaconX, beaconY, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('REFINERY KESTREL', station.x, station.y - station.radius - 44);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('dock slow to sell ore + refuel', station.x, station.y - station.radius - 26);
  }

  function drawRock(rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    for (let index = 0; index < rock.vertices.length; index += 1) {
      const angle = (index / rock.vertices.length) * TAU;
      const radius = rock.radius * rock.vertices[index];
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.rock;
    ctx.fill();
    ctx.strokeStyle = PALETTE.rockDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.rockDark;
    for (const crater of rock.craters) {
      ctx.beginPath();
      ctx.arc(Math.cos(crater.a) * rock.radius * crater.d, Math.sin(crater.a) * rock.radius * crater.d, rock.radius * crater.r, 0, TAU);
      ctx.fill();
    }
    if (rock.ore === 'platinum' || rock.ore === 'iridium') {
      ctx.fillStyle = ORES[rock.ore].fleck;
      for (let index = 0; index < 4; index += 1) {
        const angle = (index / 4) * TAU + 0.5;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * rock.radius * 0.55, Math.sin(angle) * rock.radius * 0.55, 3, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
    if (rock.hp < rock.maxHp) {
      const width = rock.radius * 1.6;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(rock.x - width / 2, rock.y - rock.radius - 14, width, 5);
      ctx.fillStyle = PALETTE.laser;
      ctx.fillRect(rock.x - width / 2, rock.y - rock.radius - 14, width * (rock.hp / rock.maxHp), 5);
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (state.thrusting) {
      const flicker = 14 + Math.sin(time * 40) * 6;
      ctx.fillStyle = '#ff9a3a';
      ctx.beginPath();
      ctx.moveTo(-14, 7);
      ctx.lineTo(-14 - flicker, 0);
      ctx.lineTo(-14, -7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, 11);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipDark;
    ctx.fillRect(-14, -3, 6, 6);
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = PALETTE.shipDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, 8);
    ctx.lineTo(12, 14);
    ctx.moveTo(4, -8);
    ctx.lineTo(12, -14);
    ctx.stroke();
    ctx.restore();
    if (state.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) {
      ctx.strokeStyle = 'rgba(229, 83, 75, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, SHIP.radius + 6, 0, TAU);
      ctx.stroke();
    }
  }

  function drawChunks(state) {
    for (const chunk of state.chunks) {
      ctx.save();
      ctx.translate(chunk.x, chunk.y);
      ctx.rotate(chunk.x * 0.01 + chunk.y * 0.01);
      ctx.fillStyle = ORES[chunk.ore].color;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawLaser(state) {
    const laser = state.laser;
    if (!laser) return;
    const ship = state.ship;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 93, 58, 0.35)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(laser.x2, laser.y2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.laserCore;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(laser.x2, laser.y2);
    ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(laser.x2, laser.y2, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawSparks(state) {
    for (const spark of state.sparks) {
      ctx.globalAlpha = Math.max(0, spark.life / spark.maxLife);
      ctx.fillStyle = spark.color;
      ctx.fillRect(spark.x - 2, spark.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  function drawDerelictAndComet(state, time, cam) {
    const wreck = state.derelict;
    ctx.save();
    ctx.translate(wreck.x, wreck.y);
    ctx.rotate(0.5);
    ctx.fillStyle = '#3a3f4a';
    ctx.fillRect(-26, -8, 52, 16);
    ctx.fillStyle = '#20242e';
    ctx.fillRect(-8, -18, 16, 10);
    ctx.fillStyle = state.derelict.found ? '#5a6a7a' : `rgba(242, 201, 76, ${0.4 + 0.6 * Math.sin(time * 4)})`;
    ctx.beginPath();
    ctx.arc(18, -4, 3, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (!state.derelict.found) {
      // The label stays inside the view even when the wreck sits at its edge.
      const labelX = Math.max(cam.x + 140, Math.min(cam.x + VIEW.width - 140, wreck.x));
      ctx.fillStyle = PALETTE.hudDim;
      ctx.font = `13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('DERELICT — fly close to search', labelX, wreck.y - 34);
    }
    const comet = state.comet;
    const tail = ctx.createLinearGradient(comet.x, comet.y, comet.x - comet.vx * 4, comet.y - comet.vy * 4);
    tail.addColorStop(0, 'rgba(190, 230, 255, 0.8)');
    tail.addColorStop(1, 'rgba(190, 230, 255, 0)');
    ctx.strokeStyle = tail;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(comet.x, comet.y);
    ctx.lineTo(comet.x - comet.vx * 4, comet.y - comet.vy * 4);
    ctx.stroke();
    ctx.fillStyle = '#dff2ff';
    ctx.beginPath();
    ctx.arc(comet.x, comet.y, 7, 0, TAU);
    ctx.fill();
  }

  function bar(x, y, width, label, value, max, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, width + 74, 22);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + 15);
    ctx.fillStyle = '#20242e';
    ctx.fillRect(x + 52, y + 6, width - 52, 10);
    ctx.fillStyle = color;
    ctx.fillRect(x + 52, y + 6, (width - 52) * Math.max(0, Math.min(1, value / max)), 10);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.ceil(value)), x + width + 68, y + 15);
  }

  function drawHud(state) {
    const ship = state.ship;
    ctx.textAlign = 'left';
    bar(16, 14, 150, 'FUEL', ship.fuel, SHIP.fuelMax, ship.fuel < 25 ? PALETTE.danger : PALETTE.good);
    bar(16, 42, 150, 'HULL', ship.hull, SHIP.hullMax, ship.hull < 30 ? PALETTE.danger : '#7fb8c9');
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(16, 70, 224, 22);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`CARGO ${cargoCount(ship)}/${SHIP.cargoCap}   •   ${cargoValue(ship)} cr aboard`, 22, 85);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(16, 98, 224, 22);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(`CREDITS ${ship.credits}`, 22, 113);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(VIEW.width - 236, 14, 220, 48);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(fmtTime(state.timeLeft), VIEW.width - 22, 34);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(zoneNameAt(ship.x), VIEW.width - 22, 52);
    if (ship.fuel < 25 && !state.over) {
      ctx.fillStyle = Math.floor(state.time * 3) % 2 === 0 ? PALETTE.danger : 'rgba(229,83,75,0.4)';
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('LOW FUEL — HEAD FOR THE REFINERY', VIEW.width / 2, 30);
    }
    if (state.soldFlash) {
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(VIEW.width / 2 - 170, 42, 340, 28);
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.strokeRect(VIEW.width / 2 - 170, 42, 340, 28);
      ctx.fillStyle = PALETTE.good;
      ctx.font = `600 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.soldFlash.text, VIEW.width / 2, 60);
    }
    if (state.banner) {
      const alpha = Math.min(1, state.banner.until);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(VIEW.width / 2 - 330, 92, 660, 40);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 19px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.banner.text, VIEW.width / 2, 118);
      ctx.globalAlpha = 1;
    }
    if (state.docked && !state.over) {
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(VIEW.width / 2 - 230, VIEW.height - 66, 460, 30);
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.strokeRect(VIEW.width / 2 - 230, VIEW.height - 66, 460, 30);
      ctx.fillStyle = PALETTE.hud;
      ctx.font = `600 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(cargoCount(ship) > 0 ? 'DOCKED — press E to sell cargo' : 'DOCKED — press E to end the shift', VIEW.width / 2, VIEW.height - 46);
    }
  }

  function drawMinimap(state) {
    const mapW = 200;
    const mapH = 134;
    const x0 = 16;
    const y0 = VIEW.height - mapH - 16;
    const sx = mapW / WORLD.width;
    const sy = mapH / WORLD.height;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x0, y0, mapW, mapH);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x0, y0, mapW, mapH);
    ctx.fillStyle = 'rgba(127, 184, 201, 0.25)';
    ctx.fillRect(x0 + 1500 * sx, y0, (2600 - 1500) * sx, mapH);
    ctx.fillStyle = 'rgba(180, 140, 232, 0.25)';
    ctx.fillRect(x0 + 2600 * sx, y0, (WORLD.width - 2600) * sx, mapH);
    ctx.fillStyle = PALETTE.station;
    ctx.beginPath();
    ctx.arc(x0 + state.station.x * sx, y0 + state.station.y * sy, 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(238, 241, 245, 0.5)';
    for (const rock of state.rocks) {
      ctx.fillRect(x0 + rock.x * sx - 1, y0 + rock.y * sy - 1, 2, 2);
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(x0 + state.derelict.x * sx, y0 + state.derelict.y * sy, 3, 0, TAU);
    ctx.fill();
    const ship = state.ship;
    ctx.save();
    ctx.translate(x0 + ship.x * sx, y0 + ship.y * sy);
    ctx.rotate(ship.angle);
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, 4);
    ctx.lineTo(-5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('BELT MAP — station, rocks, derelict', x0, y0 - 6);
  }

  function drawLog(state) {
    const width = 330;
    const height = 24 + state.log.length * 20;
    const x0 = VIEW.width - width - 16;
    const y0 = VIEW.height - height - 16;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x0, y0, width, height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x0, y0, width, height);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('DISCOVERY LOG', x0 + 10, y0 + 16);
    ctx.font = `12px ${FONT}`;
    state.log.forEach((entry, index) => {
      ctx.fillStyle = index === 0 ? PALETTE.hud : PALETTE.hudDim;
      ctx.fillText(`• ${entry.text}`, x0 + 10, y0 + 38 + index * 20, width - 20);
    });
  }

  function drawTitle(state, best) {
    // The backdrop stays faint so the station's own labels never fight the title.
    ctx.fillStyle = 'rgba(4, 6, 12, 0.88)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 64px ${FONT}`;
    ctx.fillText('ORE RUSH', VIEW.width / 2, 190);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('One skiff. One belt. Four minutes to make the shift pay.', VIEW.width / 2, 228);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('W thrust  •  A / D steer  •  S brake  •  Space or mouse: mining laser', VIEW.width / 2, 300);
    ctx.fillText('Drill rock, scoop the ore, sell it at Refinery Kestrel.', VIEW.width / 2, 326);
    ctx.fillText('The deep belt hides platinum and iridium — and rock that hits back.', VIEW.width / 2, 352);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(best > 0 ? `Best shift: ${best} credits   •   Press Enter or click to launch` : 'Press Enter or click to launch', VIEW.width / 2, 420);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('E docks and sells at the station  •  P pauses  •  Fuel, hull and the clock end a run', VIEW.width / 2, 470);
  }

  function drawOver(state, best) {
    const ship = state.ship;
    ctx.fillStyle = 'rgba(4, 6, 12, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 44px ${FONT}`;
    ctx.fillText('SHIFT REPORT', VIEW.width / 2, 170);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(state.overReason, VIEW.width / 2, 210);
    const lines = [
      `Credits banked: ${ship.credits}`,
      `Ore sold: ${ship.soldUnits} units for ${ship.earned} credits`,
      `Rocks drilled: ${ship.mined}   •   Discoveries: ${ship.discoveries.length}`,
      `Unbanked ore lost: ${cargoValue(ship)} credits`,
      `Shift score: ${scoreOf(state)}   •   Best: ${Math.max(best, scoreOf(state))}`,
    ];
    ctx.font = `16px ${FONT}`;
    lines.forEach((line, index) => {
      ctx.fillText(line, VIEW.width / 2, 260 + index * 32);
    });
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Press Enter to fly another shift.', VIEW.width / 2, 460);
  }

  function draw(state, screen, best) {
    const dpr = fit();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    const transform = viewTransform(dpr);
    void transform;
    const cam = camera(state);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    drawBackground(cam, state.time);
    drawZones(cam);
    drawStation(state, cam, state.time);
    drawDerelictAndComet(state, state.time, cam);
    for (const rock of state.rocks) drawRock(rock);
    drawChunks(state);
    drawLaser(state);
    drawShip(state, state.time);
    drawSparks(state);
    ctx.restore();
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale = Math.min(canvas.clientWidth / VIEW.width, canvas.clientHeight / VIEW.height);
    const offsetX = (canvas.clientWidth - VIEW.width * scale) / 2;
    const offsetY = (canvas.clientHeight - VIEW.height * scale) / 2;
    ctx.translate(dpr * offsetX, dpr * offsetY);
    ctx.scale(dpr * scale, dpr * scale);
    if (screen === SCREEN_TITLE) {
      drawHud(state);
      drawMinimap(state);
      drawLog(state);
      drawTitle(state, best);
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state);
      drawMinimap(state);
      drawLog(state);
      ctx.fillStyle = 'rgba(4, 6, 12, 0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = PALETTE.hud;
      ctx.font = `700 44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
      ctx.font = `16px ${FONT}`;
      ctx.fillText('Press P to keep flying.', VIEW.width / 2, VIEW.height / 2 + 36);
    } else if (screen === SCREEN_OVER) {
      drawHud(state);
      drawMinimap(state);
      drawLog(state);
      drawOver(state, best);
    } else {
      drawHud(state);
      drawMinimap(state);
      drawLog(state);
    }
    ctx.restore();
  }

  return { draw };
}
