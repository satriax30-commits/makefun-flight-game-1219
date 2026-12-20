// Lanternwing Post — rendering: the dusk sky, the island chain, the Gull,
// the lit instruments and every screen. All drawing is Canvas 2D from the
// world state; no image assets, so the game loads nothing over the network.

import { PALETTE, PLANE, SEA_Y, VIEW } from './config.js';

// ---- helpers ----

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function lerp(a, b, t) { return a + (b - a) * t; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

// ---- sky, sea and islands ----

/** Paint the dusk sky, stars, moon and drifting cloud bands. */
export function drawSky(ctx, world, time) {
  const night = world.sortie.night ? 1 : 0;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, night ? '#0b1026' : PALETTE.skyTop);
  g.addColorStop(0.55, night ? '#1a2140' : PALETTE.skyMid);
  g.addColorStop(1, night ? '#3a2a4a' : PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stars come out as the sortie darkens.
  const starAlpha = 0.25 + night * 0.75;
  ctx.fillStyle = `rgba(232, 236, 244, ${starAlpha})`;
  for (let i = 0; i < 70; i += 1) {
    const sx = (i * 197.3) % VIEW.width;
    const sy = (i * 89.7) % 260;
    const tw = 0.5 + 0.5 * Math.sin(time * 1.3 + i);
    ctx.globalAlpha = starAlpha * tw;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Low moon, high over the chain.
  ctx.fillStyle = night ? '#f4ead0' : '#f7e3b0';
  ctx.beginPath();
  ctx.arc(1060, 96, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = night ? 'rgba(244, 234, 208, 0.25)' : 'rgba(247, 227, 176, 0.2)';
  ctx.beginPath();
  ctx.arc(1060, 96, 52, 0, Math.PI * 2);
  ctx.fill();

  // Slow cloud bands, two depths.
  for (let layer = 0; layer < 2; layer += 1) {
    const speed = layer === 0 ? 6 : 14;
    const yBase = 90 + layer * 110;
    ctx.fillStyle = night ? 'rgba(120, 130, 170, 0.35)' : 'rgba(255, 190, 150, 0.4)';
    for (let i = 0; i < 6; i += 1) {
      const cx = ((i * 430 - time * speed) % (VIEW.width + 400) + VIEW.width + 400) % (VIEW.width + 400) - 200;
      const cy = yBase + Math.sin(i * 2.3) * 22;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 150 - layer * 40, 16 + layer * 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Paint the sea with a moving swell and the glint of the low sun. */
export function drawSea(ctx, world, camAlt) {
  const y = SEA_Y - (0 - camAlt);
  const g = ctx.createLinearGradient(0, y, 0, VIEW.height);
  g.addColorStop(0, PALETTE.seaLight);
  g.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, y, VIEW.width, VIEW.height - y);
  // Swell lines.
  ctx.strokeStyle = 'rgba(180, 220, 240, 0.25)';
  ctx.lineWidth = 1.5;
  for (let row = 0; row < 5; row += 1) {
    const yy = y + 14 + row * 22;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 16) {
      const wave = Math.sin(x * 0.02 + world.time * 1.4 + row * 1.7) * 3;
      if (x === 0) ctx.moveTo(x, yy + wave);
      else ctx.lineTo(x, yy + wave);
    }
    ctx.stroke();
  }
  // Sun glint path on the water.
  const glintX = 1060;
  ctx.fillStyle = 'rgba(255, 196, 107, 0.20)';
  for (let i = 0; i < 8; i += 1) {
    const w = 60 + i * 26;
    ctx.fillRect(glintX - w / 2, y + 8 + i * 16, w, 3);
  }
  return y;
}

/** One island silhouette: beach, hill, pines and lit cottages. */
export function drawIsland(ctx, peak, camX, camAlt, near) {
  const left = peak.centre - peak.width / 2 - camX;
  const right = peak.centre + peak.width / 2 - camX;
  if (right < -50 || left > VIEW.width + 50) return;
  const baseY = SEA_Y - (0 - camAlt);
  const topY = SEA_Y - (peak.height - camAlt);
  ctx.fillStyle = near ? PALETTE.islandNear : PALETTE.islandFar;
  ctx.beginPath();
  ctx.moveTo(left, baseY);
  ctx.quadraticCurveTo(peak.centre - camX - peak.width * 0.18, topY + 30, peak.centre - camX, topY);
  ctx.quadraticCurveTo(peak.centre - camX + peak.width * 0.18, topY + 30, right, baseY);
  ctx.closePath();
  ctx.fill();
  if (!near) return;
  // Beach line.
  ctx.strokeStyle = '#c9a06b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(left + 8, baseY - 2);
  ctx.quadraticCurveTo(peak.centre - camX, topY + 44, right - 8, baseY - 2);
  ctx.stroke();
  // Pines on the high ground.
  ctx.fillStyle = PALETTE.pine;
  for (let i = 0; i < 9; i += 1) {
    const px = peak.centre - camX + (i - 4) * (peak.width / 11);
    const py = SEA_Y - (peak.height * 0.72 - camAlt) + Math.sin(i * 5.1) * 8;
    ctx.beginPath();
    ctx.moveTo(px, py - 26);
    ctx.lineTo(px - 9, py);
    ctx.lineTo(px + 9, py);
    ctx.closePath();
    ctx.fill();
  }
  // Cottages with lit windows near the shore.
  for (let i = 0; i < 3; i += 1) {
    const cx = peak.centre - camX + (i - 1) * (peak.width / 4.4);
    const cy = baseY - 16;
    ctx.fillStyle = '#2c2118';
    ctx.fillRect(cx - 14, cy - 12, 28, 12);
    ctx.fillStyle = '#3a2c1e';
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy - 12);
    ctx.lineTo(cx, cy - 22);
    ctx.lineTo(cx + 16, cy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.lampWarm;
    ctx.fillRect(cx - 6, cy - 8, 5, 5);
    ctx.fillRect(cx + 3, cy - 8, 5, 5);
  }
}

/** The lighthouse on the light island, beam sweeping the dusk. */
export function drawLighthouse(ctx, world, camX, camAlt, time) {
  const peak = world.terrain.peaks.find((p) => p.use === 'light');
  if (!peak) return;
  const x = peak.centre - camX;
  if (x < -80 || x > VIEW.width + 80) return;
  const baseY = SEA_Y - (peak.height - camAlt);
  const h = 64;
  ctx.fillStyle = '#e8e2d4';
  ctx.fillRect(x - 9, baseY - h, 18, h);
  ctx.fillStyle = '#b3402f';
  ctx.fillRect(x - 9, baseY - h + 14, 18, 10);
  ctx.fillRect(x - 9, baseY - h + 38, 18, 10);
  ctx.fillStyle = '#20242e';
  ctx.fillRect(x - 11, baseY - h - 8, 22, 8);
  // Rotating beam.
  const angle = time * 0.5;
  const bx = Math.cos(angle);
  const by = Math.sin(angle) * 0.4;
  const grad = ctx.createLinearGradient(x, baseY - h - 4, x + bx * 340, baseY - h - 4 + by * 340);
  grad.addColorStop(0, 'rgba(255, 220, 130, 0.55)');
  grad.addColorStop(1, 'rgba(255, 220, 130, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, baseY - h - 4);
  ctx.lineTo(x + bx * 340, baseY - h - 4 + by * 340 - 26);
  ctx.lineTo(x + bx * 340, baseY - h - 4 + by * 340 + 26);
  ctx.closePath();
  ctx.fill();
  // Lamp glow.
  ctx.fillStyle = PALETTE.lampWarm;
  ctx.beginPath();
  ctx.arc(x, baseY - h - 4, 5, 0, Math.PI * 2);
  ctx.fill();
}

/** Lit runway strips: edge lights and threshold bars on the water. */
export function drawStrips(ctx, world, camX, camAlt, time) {
  for (const strip of world.terrain.strips) {
    const x0 = strip.x - camX;
    const x1 = strip.x + strip.length - camX;
    if (x1 < -20 || x0 > VIEW.width + 20) continue;
    const y = SEA_Y - (0 - camAlt);
    ctx.strokeStyle = 'rgba(255, 196, 107, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    const blink = 0.6 + 0.4 * Math.sin(time * 3);
    for (let x = x0; x <= x1; x += 42) {
      ctx.fillStyle = `rgba(255, 196, 107, ${blink})`;
      ctx.beginPath();
      ctx.arc(x, y - 3, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Threshold bars and the strip name.
    ctx.fillStyle = PALETTE.lampWarm;
    ctx.fillRect(x0, y - 8, 26, 4);
    ctx.fillRect(x1 - 26, y - 8, 26, 4);
    text(ctx, strip.name, (x0 + x1) / 2, y + 22, 13, 'rgba(232, 236, 244, 0.85)', 'center');
  }
}

/** Glowing target rings floating over the chain. */
export function drawRings(ctx, world, camX, camAlt, time) {
  for (const ring of world.rings) {
    const x = ring.x - camX;
    if (x < -80 || x > VIEW.width + 80) continue;
    const y = SEA_Y - (ring.alt - camAlt);
    const pulse = 1 + 0.06 * Math.sin(time * 2 + ring.index);
    const r = 46 * pulse;
    if (ring.passed) {
      ctx.strokeStyle = 'rgba(125, 220, 138, 0.7)';
    } else {
      ctx.strokeStyle = PALETTE.ringGlow;
      ctx.shadowColor = PALETTE.ringGlow;
      ctx.shadowBlur = 18;
    }
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(x, y, r - 7, 0, Math.PI * 2);
    ctx.stroke();
    if (!ring.passed) {
      text(ctx, `RING ${ring.index + 1}`, x, y - r - 12, 13, PALETTE.ringGlow, 'center', '700');
    }
  }
}

/** Storm cells: dark columns with rain streaks and lightning flicker. */
export function drawStorm(ctx, world, camX, camAlt, time) {
  for (const cell of world.storm) {
    const x0 = cell.x - cell.width / 2 - camX;
    const x1 = cell.x + cell.width / 2 - camX;
    if (x1 < -40 || x0 > VIEW.width + 40) continue;
    const topY = SEA_Y - (cell.alt + 160 - camAlt);
    const botY = SEA_Y - (cell.alt - 170 - camAlt);
    const g = ctx.createLinearGradient(0, topY, 0, botY);
    g.addColorStop(0, 'rgba(24, 26, 44, 0.9)');
    g.addColorStop(1, 'rgba(24, 26, 44, 0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, topY, x1 - x0, botY - topY);
    // Rain streaks.
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i += 1) {
      const rx = x0 + ((i * 53 + time * 260) % (x1 - x0));
      const ry = topY + ((i * 97) % (botY - topY));
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 18);
      ctx.stroke();
    }
    // Lightning flicker.
    const flash = Math.sin(time * 7 + cell.x) > 0.93;
    if (flash) {
      ctx.strokeStyle = 'rgba(255, 240, 170, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      let lx = x0 + (x1 - x0) / 2;
      let ly = topY + 10;
      ctx.moveTo(lx, ly);
      for (let k = 0; k < 5; k += 1) {
        lx += (k % 2 === 0 ? -14 : 14);
        ly += 34;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
  }
}

/** Parcel drop markers: a lit chimney and a drifting parcel. */
export function drawParcels(ctx, world, camX, camAlt) {
  for (const parcel of world.parcels) {
    if (parcel.delivered) continue;
    const x = parcel.x - camX;
    if (x < -40 || x > VIEW.width + 40) continue;
    const y = SEA_Y - (0 - camAlt);
    ctx.fillStyle = '#2c2118';
    ctx.fillRect(x - 12, y - 34, 24, 34);
    ctx.fillStyle = PALETTE.lampWarm;
    ctx.fillRect(x - 4, y - 30, 8, 8);
    text(ctx, 'POST', x, y - 42, 12, PALETTE.lampWarm, 'center', '700');
    if (parcel.dropped && !parcel.delivered) {
      ctx.fillStyle = '#d8b25e';
      ctx.fillRect(x - 8, y - 60, 16, 12);
    }
  }
}

// ---- the aircraft ----

/** The Gull in chase profile: fuselage, wing, floats, prop and nav lights. */
export function drawPlane(ctx, world) {
  const px = PLANE.screenX;
  const py = SEA_Y - 150; // the plane rides 150 above the camera floor
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(1.25, 1.25);
  ctx.rotate((world.bank * Math.PI) / 180 / 2.4);
  // Landing lamp beam at night or with the refit.
  if (world.sortie.night || world.refits.includes('lamps')) {
    const beam = ctx.createLinearGradient(0, 0, 260, 40);
    beam.addColorStop(0, 'rgba(255, 220, 130, 0.35)');
    beam.addColorStop(1, 'rgba(255, 220, 130, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(52, 2);
    ctx.lineTo(300, 42);
    ctx.lineTo(300, -14);
    ctx.closePath();
    ctx.fill();
  }
  // Floats.
  ctx.fillStyle = '#3d4a5c';
  roundRect(ctx, -28, 16, 62, 8, 4);
  ctx.fill();
  roundRect(ctx, -28, 26, 62, 5, 2);
  ctx.fill();
  // Fuselage.
  const body = ctx.createLinearGradient(0, -18, 0, 16);
  body.addColorStop(0, '#f2e8d5');
  body.addColorStop(0.6, '#e3d3ae');
  body.addColorStop(1, '#b9a06e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-58, 2);
  ctx.quadraticCurveTo(-58, -14, -30, -16);
  ctx.lineTo(28, -14);
  ctx.quadraticCurveTo(56, -12, 62, 0);
  ctx.quadraticCurveTo(56, 10, 28, 12);
  ctx.lineTo(-30, 12);
  ctx.quadraticCurveTo(-56, 12, -58, 2);
  ctx.closePath();
  ctx.fill();
  // Teal cheatline and the post lantern roundel.
  ctx.fillStyle = '#2e6f73';
  ctx.fillRect(-52, 2, 104, 4);
  ctx.fillStyle = PALETTE.lampWarm;
  ctx.beginPath();
  ctx.arc(-6, -4, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242e';
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('L-9', -6, -1);
  // Cabin windows, lit.
  ctx.fillStyle = world.sortie.night ? '#ffd98a' : '#9fc4d8';
  ctx.beginPath();
  ctx.moveTo(8, -13);
  ctx.lineTo(26, -13);
  ctx.lineTo(30, -4);
  ctx.lineTo(8, -4);
  ctx.closePath();
  ctx.fill();
  // Wing and tail.
  ctx.fillStyle = '#c96f4a';
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.lineTo(6, -14);
  ctx.lineTo(22, -44);
  ctx.lineTo(4, -44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b35a38';
  ctx.beginPath();
  ctx.moveTo(-56, -4);
  ctx.lineTo(-40, -4);
  ctx.lineTo(-48, -26);
  ctx.lineTo(-58, -26);
  ctx.closePath();
  ctx.fill();
  // Prop blur and spinner.
  ctx.fillStyle = 'rgba(40, 44, 56, 0.35)';
  ctx.beginPath();
  ctx.ellipse(64, 0, 4, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242e';
  ctx.beginPath();
  ctx.arc(62, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  // Nav lights: red port, green starboard, white tail blink.
  const blink = Math.sin(world.time * 6) > 0;
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.arc(-2, -44, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5eff8a';
  ctx.beginPath();
  ctx.arc(22, -44, 3, 0, Math.PI * 2);
  ctx.fill();
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-58, -2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---- HUD and instruments ----

/** Compass tape: the heading strip across the top of the screen. */
function drawCompass(ctx, heading) {
  const cx = VIEW.width / 2;
  const y = 34;
  ctx.fillStyle = 'rgba(16, 20, 32, 0.55)';
  roundRect(ctx, cx - 190, 14, 380, 40, 8);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 190, 14, 380, 40);
  ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const h = ((Math.round(heading) + d) % 360 + 360) % 360;
    const x = cx + d * 3;
    const major = h % 30 === 0;
    ctx.strokeStyle = 'rgba(232, 236, 244, 0.7)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, major ? 22 : 28);
    ctx.lineTo(x, 40);
    ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[h] || String(h).padStart(3, '0');
      text(ctx, label, x, 52, 11, PALETTE.hudInk, 'center', '700');
    }
  }
  ctx.restore();
  // Centre caret and digital heading.
  ctx.fillStyle = PALETTE.ringGlow;
  ctx.beginPath();
  ctx.moveTo(cx, 14);
  ctx.lineTo(cx - 6, 6);
  ctx.lineTo(cx + 6, 6);
  ctx.closePath();
  ctx.fill();
  text(ctx, `${String(Math.round(heading)).padStart(3, '0')}°`, cx, 72, 12, PALETTE.hudInk, 'center', '700');
}

/** The top HUD bar: altitude, speed, heading, fuel, damage, score, time. */
export function drawHud(ctx, world) {
  ctx.fillStyle = 'rgba(12, 16, 28, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, 84);
  text(ctx, 'ALT', 24, 26, 12, PALETTE.hudDim, 'left', '700');
  text(ctx, `${Math.round(world.alt)} ft`, 24, 52, 22, PALETTE.hudInk, 'left', '700');
  text(ctx, 'SPD', 168, 26, 12, PALETTE.hudDim, 'left', '700');
  const speedColor = world.speed < PLANE.stallSpeed + 8 ? PALETTE.danger : PALETTE.hudInk;
  text(ctx, `${Math.round(world.speed)} kt`, 168, 52, 22, speedColor, 'left', '700');
  drawCompass(ctx, world.heading);
  // Objective, one line at the bottom-left of the bar, clear of the tape.
  const s = world.sortie;
  let objective = '';
  if (s.kind === 'rings' || s.kind === 'timed' || s.kind === 'finale') objective = `Rings ${world.ringsPassed}/${s.rings}`;
  if (s.kind === 'drop') objective = `Parcels ${world.parcelsDone}/${s.parcels}`;
  if (s.kind === 'crossing') objective = `Cross the front — ${Math.max(0, Math.round((ISLES.length - 1200 - world.x) / 100) / 10)} nm left`;
  if (s.kind === 'medevac') objective = ['Fly to North Strip', 'Keeper aboard — fly home', 'Medevac complete'][world.medevacStage];
  text(ctx, `${objective} · ${s.name} — ${Math.floor(world.timeLeft / 60)}:${String(Math.floor(world.timeLeft % 60)).padStart(2, '0')}`, 24, 78, 13, PALETTE.hudInk, 'left', '700');
  // Fuel and damage bars.
  const fuelW = 150;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, 940, 18, fuelW, 12, 6);
  ctx.fill();
  ctx.fillStyle = world.fuel < 20 ? PALETTE.danger : PALETTE.ok;
  roundRect(ctx, 940, 18, fuelW * clamp(world.fuel / world.fuelMax, 0, 1), 12, 6);
  ctx.fill();
  text(ctx, 'FUEL', 940, 48, 11, PALETTE.hudDim, 'left', '700');
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, 1100, 18, 110, 12, 6);
  ctx.fill();
  ctx.fillStyle = world.damage > 60 ? PALETTE.danger : '#e8b34a';
  roundRect(ctx, 1100, 18, 110 * clamp(world.damage / 100, 0, 1), 12, 6);
  ctx.fill();
  text(ctx, 'DMG', 1100, 48, 11, PALETTE.hudDim, 'left', '700');
  text(ctx, `SCORE ${world.score}`, 1224, 52, 15, PALETTE.ringGlow, 'right', '700');
  // Stall warning and transient message.
  if (world.speed < PLANE.stallSpeed + 8 && !world.landed) {
    text(ctx, 'STALL — NOSE DOWN, THROTTLE UP', VIEW.width / 2, 110, 16, PALETTE.danger, 'center', '800');
  }
  if (world.messageTime > 0) {
    ctx.globalAlpha = clamp(world.messageTime, 0, 1);
    text(ctx, world.message, VIEW.width / 2, 140, 16, PALETTE.hudInk, 'center', '700');
    ctx.globalAlpha = 1;
  }
}

/** One round gauge with a needle, a label and a lit face. */
function drawGauge(ctx, cx, cy, r, value, min, max, label, unit, dangerLow) {
  ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a5468';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  const frac = clamp((value - min) / (max - min), 0, 1);
  const angle = -Math.PI * 0.75 + frac * Math.PI * 1.5;
  for (let i = 0; i <= 8; i += 1) {
    const a = -Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    ctx.strokeStyle = 'rgba(232, 236, 244, 0.5)';
    ctx.lineWidth = i % 4 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
    ctx.lineTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10));
    ctx.stroke();
  }
  ctx.strokeStyle = dangerLow && frac < 0.25 ? PALETTE.danger : PALETTE.lampWarm;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angle) * (r - 12), cy + Math.sin(angle) * (r - 12));
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudInk;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, label, cx, cy + r + 16, 11, PALETTE.hudDim, 'center', '700');
  text(ctx, `${Math.round(value)}${unit}`, cx, cy - r + 20, 12, PALETTE.hudInk, 'center', '700');
}

/** Artificial horizon: sky and ground split by the banked horizon line. */
function drawHorizon(ctx, cx, cy, r, bank, pitch) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate((-bank * Math.PI) / 180);
  ctx.translate(0, clamp(pitch, -0.5, 0.5) * r * 1.4);
  ctx.fillStyle = '#3a5a8a';
  ctx.fillRect(-r, -r, r * 2, r);
  ctx.fillStyle = '#5a3a28';
  ctx.fillRect(-r, 0, r * 2, r);
  ctx.strokeStyle = '#e8ecf4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#4a5468';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings marker.
  ctx.fillStyle = PALETTE.ringGlow;
  ctx.fillRect(cx - 16, cy - 2, 10, 3);
  ctx.fillRect(cx + 6, cy - 2, 10, 3);
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'ATTITUDE', cx, cy + r + 16, 11, PALETTE.hudDim, 'center', '700');
}

/** The lit instrument panel along the bottom of the screen. */
export function drawInstruments(ctx, world) {
  ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
  ctx.fillRect(0, VIEW.height - 96, VIEW.width, 96);
  ctx.strokeStyle = 'rgba(255, 196, 107, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height - 96);
  ctx.lineTo(VIEW.width, VIEW.height - 96);
  ctx.stroke();
  drawHorizon(ctx, 90, VIEW.height - 50, 30, world.bank, world.pitch);
  drawGauge(ctx, 210, VIEW.height - 50, 30, world.alt, 0, 600, 'ALTITUDE', ' ft');
  drawGauge(ctx, 330, VIEW.height - 50, 30, world.speed, 0, 220, 'AIRSPEED', ' kt', true);
  drawGauge(ctx, 450, VIEW.height - 50, 30, world.throttle * 100, 0, 100, 'THROTTLE', '%');
  // Fuel bar gauge.
  const fx = 540;
  const fy = VIEW.height - 82;
  text(ctx, 'FUEL', fx, fy + 12, 11, PALETTE.hudDim, 'left', '700');
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, fx, fy + 18, 170, 14, 7);
  ctx.fill();
  ctx.fillStyle = world.fuel < 20 ? PALETTE.danger : PALETTE.ok;
  roundRect(ctx, fx, fy + 18, 170 * clamp(world.fuel / world.fuelMax, 0, 1), 14, 7);
  ctx.fill();
  text(ctx, `${Math.round(world.fuel)}%`, fx + 178, fy + 31, 12, PALETTE.hudInk, 'left', '700');
  // Throttle hint and controls reminder.
  text(ctx, 'W/S throttle · A/D bank · ↑/↓ pitch · SPACE drop parcel · P pause', 1224, VIEW.height - 30, 12, PALETTE.hudDim, 'right');
  text(ctx, `LANTERNWING POST — ${world.sortie.name}`, 1224, VIEW.height - 52, 12, PALETTE.hudDim, 'right', '700');
}

// ---- screens ----

/** Darken the scene and draw a centred panel with a title and lines. */
export function drawPanel(ctx, title, lines, buttons) {
  ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const pw = 720;
  const ph = 150 + lines.length * 30 + buttons.length * 56;
  const px = (VIEW.width - pw) / 2;
  const py = (VIEW.height - ph) / 2;
  ctx.fillStyle = 'rgba(16, 22, 40, 0.96)';
  roundRect(ctx, px, py, pw, ph, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 196, 107, 0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, px, py, pw, ph, 14);
  ctx.stroke();
  text(ctx, title, VIEW.width / 2, py + 52, 30, PALETTE.lampWarm, 'center', '800');
  lines.forEach((line, i) => {
    text(ctx, line, VIEW.width / 2, py + 96 + i * 30, 15, PALETTE.hudInk, 'center');
  });
  const rects = [];
  buttons.forEach((button, i) => {
    const bw = 420;
    const bx = (VIEW.width - bw) / 2;
    const by = py + 110 + lines.length * 30 + i * 56;
    ctx.fillStyle = button.primary ? '#c96f4a' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, bx, by, bw, 44, 9);
    ctx.fill();
    text(ctx, button.label, VIEW.width / 2, by + 29, 16, '#ffffff', 'center', '700');
    rects.push({ x: bx, y: by, w: bw, h: 44, id: button.id });
  });
  return rects;
}

/** Fog veil over the scene for fog sorties. */
export function drawFog(ctx, world) {
  if (world.sortie.fog <= 0) return;
  const a = 0.28 * world.sortie.fog;
  const g = ctx.createRadialGradient(640, 360, 120, 640, 360, 700);
  g.addColorStop(0, `rgba(200, 205, 215, ${a * 0.4})`);
  g.addColorStop(1, `rgba(200, 205, 215, ${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
