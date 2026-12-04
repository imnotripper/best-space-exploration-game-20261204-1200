// STELLAR DRIFT — rendering: one canvas, everything painted by hand. The camera
// follows the ship; the HUD, the Discovery Log and the minimap are drawn in screen
// space, so every screenshot carries the ship, the map, a resource figure and the log.
import { LOG_PANEL, MINIMAP, RANGE, SHIP, VIEW, WORLD } from './config.js';
import { SCREEN_COMPLETE, SCREEN_STRANDED, SCREEN_TITLE, nextObjective } from './world.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(8, 14, 28, 0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2);
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function camera(state) {
    const ship = state.ship;
    return {
      x: clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
      y: clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
    };
  }

  function drawStars(world, cam, t) {
    for (const star of world.stars) {
      const sx = star.x - cam.x;
      const sy = star.y - cam.y;
      if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(t * 1.7 + star.tw);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.warm ? '#ffd9a0' : '#cfe4ff';
      ctx.beginPath();
      ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawNebulae(world, cam) {
    for (const neb of world.nebulae) {
      const sx = neb.x - cam.x;
      const sy = neb.y - cam.y;
      if (sx < -neb.r || sx > VIEW.width + neb.r || sy < -neb.r || sy > VIEW.height + neb.r) continue;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
      grad.addColorStop(0, `hsla(${neb.hue}, 70%, 55%, ${neb.alpha})`);
      grad.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSite(world, cam, site, t) {
    const sx = site.x - cam.x;
    const sy = site.y - cam.y;
    if (sx < -120 || sx > VIEW.width + 120 || sy < -120 || sy > VIEW.height + 120) return;
    // Halo for unscanned sites so the objective reads at a glance.
    if (!site.scanned) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
      ctx.strokeStyle = `rgba(255, 214, 110, ${0.25 + 0.35 * pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const grad = ctx.createRadialGradient(sx - site.radius * 0.35, sy - site.radius * 0.4, site.radius * 0.1, sx, sy, site.radius);
    grad.addColorStop(0, `hsl(${site.hue}, 65%, 62%)`);
    grad.addColorStop(0.55, `hsl(${site.hue}, 55%, 38%)`);
    grad.addColorStop(1, `hsl(${site.hue}, 60%, 16%)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface shading bands, frozen per site by its own seed-less angles.
    ctx.strokeStyle = `hsla(${site.hue}, 60%, 20%, 0.55)`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const yy = sy - site.radius * 0.5 + i * site.radius * 0.5;
      ctx.beginPath();
      ctx.arc(sx, yy, site.radius * 0.55, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    if (site.kind === 'asteroid' || site.id === 'ostara') {
      ctx.strokeStyle = 'rgba(220, 200, 160, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, site.radius + 26, 9, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (site.scanned) {
      ctx.fillStyle = '#7dffb0';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✓ LOGGED', sx, sy - site.radius - 22);
    }
    ctx.fillStyle = '#eaf2ff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(site.name, sx, sy + site.radius + 20);
    ctx.fillStyle = '#9db8dd';
    ctx.font = '11px monospace';
    const kindLabel = site.anomaly ? 'ANOMALY' : site.kind.toUpperCase();
    ctx.fillText(kindLabel, sx, sy + site.radius + 36);
  }

  function drawAsteroid(world, cam, rock, t) {
    const sx = rock.x - cam.x;
    const sy = rock.y - cam.y;
    if (sx < -60 || sx > VIEW.width + 60 || sy < -60 || sy > VIEW.height + 60) return;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.spin + t * 0.08);
    ctx.fillStyle = '#8a7a5c';
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r = 20 + ((i * 7) % 9);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9b98a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffd27d';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${rock.name} · ${Math.ceil(rock.oreLeft)} ORE`, sx, sy + 34);
  }

  function drawDepot(world, cam, depot, t) {
    const sx = depot.x - cam.x;
    const sy = depot.y - cam.y;
    if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) return;
    const blink = 0.5 + 0.5 * Math.sin(t * 3);
    ctx.strokeStyle = '#6fd3ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - 26, sy - 16, 52, 32);
    ctx.fillStyle = '#12344d';
    ctx.fillRect(sx - 26, sy - 16, 52, 32);
    ctx.fillStyle = `rgba(111, 211, 255, ${0.5 + 0.5 * blink})`;
    ctx.beginPath();
    ctx.arc(sx - 18, sy, 3, 0, Math.PI * 2);
    ctx.arc(sx + 18, sy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bfe9ff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(depot.name, sx, sy + 34);
    ctx.fillStyle = '#7fb8d8';
    ctx.font = '10px monospace';
    ctx.fillText('REFUEL · SELL ORE', sx, sy + 48);
  }

  function drawShip(state, cam, t) {
    const ship = state.ship;
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flick = 14 + Math.sin(t * 40) * 5;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + flick);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a survey skiff silhouette — swept wings, bright canopy.
    ctx.fillStyle = '#e8eefc';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(11, 10);
    ctx.lineTo(4, 6);
    ctx.lineTo(0, 10);
    ctx.lineTo(-4, 6);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#37c8ff';
    ctx.beginPath();
    ctx.arc(0, -6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8fa8cc';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    // Scan ring while a scan runs.
    if (state.scan) {
      const p = state.scan.progress;
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, 34, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#7dffb0';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${Math.floor(p * 100)}%`, sx, sy - 46);
    }
    // Scan-range circle, faint, so the player can feel the reach.
    ctx.strokeStyle = 'rgba(125, 255, 176, 0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, RANGE.scan, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawRoute(world, cam, state) {
    const target = state.navTarget || nextObjective(world);
    if (!target) return;
    const sx = target.x - cam.x;
    const sy = target.y - cam.y;
    const ship = state.ship;
    const shx = ship.x - cam.x;
    const shy = ship.y - cam.y;
    ctx.strokeStyle = 'rgba(255, 214, 110, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(shx, shy);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.setLineDash([]);
    // Off-screen objective arrow at the screen edge.
    if (sx < 0 || sx > VIEW.width || sy < 0 || sy > VIEW.height) {
      const cx = clamp(sx, 40, VIEW.width - 40);
      const cy = clamp(sy, 70, VIEW.height - 40);
      const ang = Math.atan2(sy - shy, sx - shx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#ffd66e';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-8, -9);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffd66e';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(target.name || 'TARGET', cx, cy + 24);
    }
  }

  function drawHud(world, state) {
    // Top bar.
    ctx.fillStyle = 'rgba(6, 10, 22, 0.82)';
    ctx.fillRect(0, 0, VIEW.width, 64);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('STELLAR DRIFT', 20, 26);
    ctx.fillStyle = '#8fb4e8';
    ctx.font = '11px monospace';
    ctx.fillText('SURVEY VESSEL SSV KESTREL · SECTOR 7G', 20, 46);
    bar(ctx, 330, 14, 190, 18, state.fuel / SHIP.fuelMax, state.fuel < 25 ? '#ff6b5e' : '#37c8ff', `FUEL ${Math.floor(state.fuel)}`);
    bar(ctx, 330, 38, 190, 18, Math.min(1, state.ore / 60), '#ffb347', `ORE ${Math.floor(state.ore)}`);
    ctx.fillStyle = '#ffd66e';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`◈ ${state.credits} CR`, 545, 28);
    ctx.fillStyle = '#dfe9ff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`SITES ${state.sitesScanned}/7`, 545, 50);
    const speed = Math.hypot(state.ship.vx, state.ship.vy);
    ctx.fillStyle = '#9db8dd';
    ctx.font = '12px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`SPEED ${Math.round(speed)} · TIME ${fmtTime(state.playSeconds)}`, VIEW.width - 20, 28);
    ctx.fillText('WASD fly · SPACE scan · E mine/sell · CLICK navigate', VIEW.width - 20, 48);
    ctx.textAlign = 'left';
    // Message line under the bar.
    if (state.time < state.messageUntil) {
      ctx.fillStyle = 'rgba(6, 10, 22, 0.7)';
      const w = ctx.measureText(state.message).width + 24;
      ctx.fillRect((VIEW.width - w) / 2, 72, w, 26);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, VIEW.width / 2, 90);
      ctx.textAlign = 'left';
    }
  }

  function drawLog(world, state) {
    const p = LOG_PANEL;
    ctx.fillStyle = 'rgba(6, 10, 22, 0.82)';
    ctx.fillRect(p.x, p.y, p.width, p.height);
    ctx.strokeStyle = 'rgba(160, 200, 255, 0.4)';
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.width, p.height);
    ctx.fillStyle = '#ffd66e';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('▤ DISCOVERY LOG', p.x + 12, p.y + 22);
    ctx.fillStyle = '#8fb4e8';
    ctx.font = '11px monospace';
    ctx.fillText(`${state.log.length} field report${state.log.length === 1 ? '' : 's'} filed`, p.x + 12, p.y + 40);
    if (state.log.length === 0) {
      ctx.fillStyle = '#9db8dd';
      ctx.font = '12px monospace';
      ctx.fillText('No discoveries yet.', p.x + 12, p.y + 70);
      ctx.fillText('Fly to a named planet,', p.x + 12, p.y + 88);
      ctx.fillText('hold SPACE to scan it.', p.x + 12, p.y + 106);
      return;
    }
    let y = p.y + 62;
    for (const entry of state.log.slice(0, 3)) {
      if (y + 30 > p.y + p.height) break;
      ctx.fillStyle = entry.anomaly ? '#e0aaff' : '#7dffb0';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(entry.site, p.x + 12, y);
      y += 16;
      ctx.fillStyle = '#c7d6ee';
      ctx.font = '11px monospace';
      const words = entry.text.split(' ');
      let line = '';
      let clipped = false;
      for (const word of words) {
        if ((line + word).length > 40) {
          if (y + 14 > p.y + p.height - 6) { clipped = true; break; }
          ctx.fillText(line, p.x + 12, y);
          y += 14;
          line = '';
        }
        line += `${word} `;
      }
      if (!clipped && line.trim()) {
        if (y + 14 > p.y + p.height - 6) clipped = true;
        else {
          ctx.fillText(line, p.x + 12, y);
          y += 14;
        }
      }
      y += 8;
      if (clipped) break;
    }
  }

  function drawMinimap(world, state) {
    const m = MINIMAP;
    const sx = WORLD.width / m.width;
    const sy = WORLD.height / m.height;
    ctx.fillStyle = 'rgba(6, 10, 22, 0.82)';
    ctx.fillRect(m.x, m.y, m.width, m.height);
    ctx.strokeStyle = 'rgba(160, 200, 255, 0.4)';
    ctx.strokeRect(m.x + 0.5, m.y + 0.5, m.width, m.height);
    for (const site of world.sites) {
      ctx.fillStyle = site.scanned ? '#7dffb0' : '#ffd66e';
      ctx.beginPath();
      ctx.arc(m.x + site.x / sx, m.y + site.y / sy, site.scanned ? 3 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const depot of world.depots) {
      ctx.fillStyle = '#6fd3ff';
      ctx.fillRect(m.x + depot.x / sx - 3, m.y + depot.y / sy - 3, 6, 6);
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(m.x + state.ship.x / sx, m.y + state.ship.y / sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9db8dd';
    ctx.font = '10px monospace';
    ctx.fillText('SECTOR MAP', m.x + 4, m.y + m.height - 6);
  }

  function drawTitle(world, state, t) {
    ctx.fillStyle = 'rgba(4, 7, 16, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf2ff';
    ctx.font = 'bold 64px monospace';
    ctx.fillText('STELLAR DRIFT', VIEW.width / 2, 250);
    ctx.fillStyle = '#ffd66e';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('A SURVEY GAME · SECTOR 7G', VIEW.width / 2, 292);
    ctx.fillStyle = '#c7d6ee';
    ctx.font = '16px monospace';
    ctx.fillText('Pilot the survey skiff SSV Kestrel. Scan all 7 sites,', VIEW.width / 2, 340);
    ctx.fillText('mine ore, mind your fuel — and file the dossier.', VIEW.width / 2, 364);
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.fillStyle = `rgba(125, 255, 176, ${pulse})`;
    ctx.font = 'bold 18px monospace';
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 430);
    ctx.fillStyle = '#8fb4e8';
    ctx.font = '13px monospace';
    ctx.fillText('WASD / arrows — fly      SPACE — scan a planet      E — mine ore / sell at a depot', VIEW.width / 2, 480);
    ctx.fillText('CLICK — set a nav target      R — rescue when stranded      M — mute', VIEW.width / 2, 502);
    ctx.textAlign = 'left';
  }

  function drawComplete(world, state) {
    ctx.fillStyle = 'rgba(4, 7, 16, 0.93)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dffb0';
    ctx.font = 'bold 40px monospace';
    ctx.fillText('SURVEY DOSSIER COMPLETE', VIEW.width / 2, 130);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '17px monospace';
    ctx.fillText(`All 7 sites logged in ${fmtTime(state.playSeconds)} · ${state.credits} credits earned · ${Math.floor(state.oreMined)} ore mined`, VIEW.width / 2, 166);
    let y = 210;
    for (const entry of [...state.log].reverse()) {
      ctx.fillStyle = entry.anomaly ? '#e0aaff' : '#7dffb0';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(`✓ ${entry.site}`, VIEW.width / 2, y);
      y += 19;
      ctx.fillStyle = '#c7d6ee';
      ctx.font = '12px monospace';
      // Wrap the report to two short centred lines so it never runs off-screen.
      const words = entry.text.split(' ');
      let line = '';
      let lines = 0;
      for (const word of words) {
        if ((line + word).length > 88 && lines < 1) {
          ctx.fillText(line, VIEW.width / 2, y);
          y += 15;
          line = '';
          lines += 1;
        }
        line += `${word} `;
      }
      if (line.trim()) {
        ctx.fillText(line, VIEW.width / 2, y);
        y += 15;
      }
      y += 8;
    }
    ctx.fillStyle = '#ffd66e';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('The sector is mapped. The guild pays in full.', VIEW.width / 2, y + 8);
    ctx.textAlign = 'left';
  }

  function drawStranded(world, state) {
    ctx.fillStyle = 'rgba(20, 4, 4, 0.88)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 44px monospace';
    ctx.fillText('OUT OF FUEL — ADRIFT', VIEW.width / 2, 300);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '17px monospace';
    ctx.fillText('The skiff drifts, dark and silent, between the stars.', VIEW.width / 2, 344);
    ctx.fillText('Press R — a rescue tug tows you to Waystation Kestrel (half your ore is lost).', VIEW.width / 2, 372);
    ctx.textAlign = 'left';
  }

  /** Paint one frame. `t` is wall-clock seconds for twinkle/pulse only. */
  function draw(world, t) {
    const state = world.state;
    ctx.fillStyle = '#04060f';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cam = camera(state);
    drawNebulae(world, cam);
    drawStars(world, cam, t);
    for (const depot of world.depots) drawDepot(world, cam, depot, t);
    for (const rock of world.asteroids) drawAsteroid(world, cam, rock, t);
    for (const site of world.sites) drawSite(world, cam, site, t);
    drawRoute(world, cam, state);
    drawShip(state, cam, t);
    drawHud(world, state);
    // The dossier and stranded overlays are full-screen: hide the side panels
    // behind them so their text never collides with the overlay's.
    if (state.screen !== SCREEN_COMPLETE && state.screen !== SCREEN_STRANDED) {
      drawLog(world, state);
      drawMinimap(world, state);
    }
    if (state.screen === SCREEN_TITLE) drawTitle(world, state, t);
    if (state.screen === SCREEN_COMPLETE) drawComplete(world, state);
    if (state.screen === SCREEN_STRANDED) drawStranded(world, state);
  }

  /** Screen point -> world point, for click-to-navigate. */
  function screenToWorld(state, px, py) {
    const cam = camera(state);
    return { x: px + cam.x, y: py + cam.y };
  }

  return { draw, screenToWorld };
}
