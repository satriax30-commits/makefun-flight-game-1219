// Lanternwing Post — the game loop and the screens: title, sortie select,
// hangar, briefing, flight, pause, debrief and crash. The loop steps the
// world on a fixed clock and draws every frame; ?shot= renders one staged
// scene instead, for screenshots.

import { ISLES, PLANE, REFITS, SEA_Y, SORTIES, STEP, VIEW } from './config.js';
import { seedFromUrl } from './random.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { EVENT_CRASH, EVENT_DROP, EVENT_LANDED, EVENT_RING, EVENT_SORTIE_DONE, createWorld, stepWorld } from './world.js';
import {
  drawFog, drawHud, drawInstruments, drawIsland, drawLighthouse, drawPanel, drawParcels,
  drawPlane, drawRings, drawSea, drawSky, drawStorm, drawStrips,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = seedFromUrl(window.location.search);
const shotName = params.get('shot');
const shotSortie = Number.parseInt(params.get('sortie') || '1', 10) || 1;

const input = createInput();
input.attach(canvas);
const audio = createAudio();

// Saved progress lives in the browser only; the game never needs it.
function loadSave() {
  try {
    const raw = window.localStorage.getItem('lanternwing-post-save');
    if (!raw) return { unlocked: 1, coins: 0, refits: [], best: {} };
    const save = JSON.parse(raw);
    return {
      unlocked: save.unlocked || 1,
      coins: save.coins || 0,
      refits: Array.isArray(save.refits) ? save.refits : [],
      best: save.best || {},
    };
  } catch {
    return { unlocked: 1, coins: 0, refits: [], best: {} };
  }
}
function storeSave(save) {
  try {
    window.localStorage.setItem('lanternwing-post-save', JSON.stringify(save));
  } catch {
    // Private mode or no storage: the game plays on without saving.
  }
}

const save = loadSave();
let screen = 'title'; // title | select | hangar | briefing | play | pause | debrief | crash
let world = createWorld(seed, 1, save.refits);
let selectedSortie = 1;
let buttons = [];
let camAlt = world.alt - 150;
let accumulator = 0;
let lastTime = 0;
let crashMessage = '';
let debriefGrade = '';

function startSortie(id) {
  selectedSortie = id;
  world = createWorld(seed, id, save.refits);
  camAlt = world.alt - 150;
  screen = 'briefing';
}

function finishSortie() {
  const id = world.sortie.id;
  const best = save.best[id] || 0;
  if (world.score > best) save.best[id] = world.score;
  save.coins += world.coins;
  if (id < SORTIES.length && save.unlocked === id) save.unlocked = id + 1;
  storeSave(save);
  debriefGrade = world.grade || 'A';
  screen = 'debrief';
}

function crash(reason) {
  crashMessage = reason;
  screen = 'crash';
}

function buyRefit(id) {
  const refit = REFITS.find((r) => r.id === id);
  if (!refit || save.refits.includes(id) || save.coins < refit.cost) return;
  save.coins -= refit.cost;
  save.refits.push(id);
  storeSave(save);
}

// ---- drawing one frame ----

function drawFlight() {
  const camX = world.x - PLANE.screenX;
  camAlt += (world.alt - 150 - camAlt) * 0.08;
  drawSky(ctx, world, world.time);
  drawSea(ctx, world, camAlt);
  // Far islands first, then the near chain with its cottages and lighthouse.
  for (const peak of world.terrain.peaks) {
    const far = { ...peak, centre: peak.centre + 900, height: peak.height * 1.25 };
    drawIslandFar(ctx, far, camX, camAlt);
  }
  for (const peak of world.terrain.peaks) drawIsland(ctx, peak, camX, camAlt, true);
  drawLighthouse(ctx, world, camX, camAlt, world.time);
  drawStrips(ctx, world, camX, camAlt, world.time);
  drawRings(ctx, world, camX, camAlt, world.time);
  drawStorm(ctx, world, camX, camAlt, world.time);
  drawParcels(ctx, world, camX, camAlt);
  drawPlane(ctx, world);
  drawFog(ctx, world);
  drawHud(ctx, world);
  drawInstruments(ctx, world);
}

// A far island is drawn by the same island painter, dimmer and higher.
function drawIslandFar(ctx, peak, camX, camAlt) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  const baseY = SEA_Y - (0 - camAlt);
  const topY = SEA_Y - (peak.height - camAlt) - 40;
  const left = peak.centre - peak.width / 2 - camX;
  const right = peak.centre + peak.width / 2 - camX;
  if (right < -50 && left > VIEW.width + 50) {
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#3a3f66';
  ctx.beginPath();
  ctx.moveTo(left, baseY);
  ctx.quadraticCurveTo(peak.centre - camX, topY, right, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---- screens ----

function drawTitle() {
  world.time += STEP;
  drawFlightBackdrop();
  buttons = drawPanel(ctx, 'LANTERNWING POST', [
    `Night mail over the ${ISLES.name} — fly the ${PLANE.name}.`,
    'Eight sorties: ring runs, mail drops, a storm crossing, a night medevac.',
    'Fuel, damage and graded landings. The post always gets through.',
    `Mail-coins banked: ${save.coins}   ·   Sorties open: ${save.unlocked} of ${SORTIES.length}`,
  ], [
    { id: 'fly', label: 'Fly a sortie', primary: true },
    { id: 'hangar', label: 'Hangar — refits' },
    { id: 'how', label: 'How to fly' },
  ]);
}

function drawFlightBackdrop() {
  const camX = world.x - PLANE.screenX;
  camAlt += (world.alt - 150 - camAlt) * 0.08;
  drawSky(ctx, world, world.time);
  drawSea(ctx, world, camAlt);
  for (const peak of world.terrain.peaks) drawIsland(ctx, peak, camX, camAlt, true);
  drawLighthouse(ctx, world, camX, camAlt, world.time);
  drawStrips(ctx, world, camX, camAlt, world.time);
  drawPlane(ctx, world);
}

function drawSelect() {
  drawFlightBackdrop();
  const lines = SORTIES.map((s) => {
    const locked = s.id > save.unlocked;
    const best = save.best[s.id];
    return `${locked ? '🔒' : `${s.id}.`} ${s.name} — ${s.kind}${best ? ` · best ${best}` : ''}`;
  });
  buttons = drawPanel(ctx, 'CHOOSE A SORTIE', lines, [
    { id: 'back', label: 'Back to title' },
  ]);
  // Clickable sortie rows sit above the panel buttons.
  const px = (VIEW.width - 720) / 2;
  const py = (VIEW.height - (150 + lines.length * 30 + 56)) / 2;
  SORTIES.forEach((s, i) => {
    const rect = { x: px + 30, y: py + 66 + i * 30, w: 660, h: 28, id: `sortie-${s.id}` };
    buttons.push(rect);
    if (input.hoverIn(rect) && s.id <= save.unlocked) {
      ctx.fillStyle = 'rgba(255, 196, 107, 0.15)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
  });
}

function drawHangar() {
  drawFlightBackdrop();
  const lines = REFITS.map((r) => {
    const owned = save.refits.includes(r.id);
    return `${owned ? '✓' : '○'} ${r.name} — ${r.cost} coins · ${r.blurb}`;
  });
  lines.push(`Mail-coins banked: ${save.coins}`);
  buttons = drawPanel(ctx, 'HANGAR — REFITS', lines, [
    { id: 'back', label: 'Back to title' },
  ]);
  const px = (VIEW.width - 720) / 2;
  const py = (VIEW.height - (150 + lines.length * 30 + 56)) / 2;
  REFITS.forEach((r, i) => {
    const rect = { x: px + 30, y: py + 66 + i * 30, w: 660, h: 28, id: `refit-${r.id}` };
    buttons.push(rect);
    if (input.hoverIn(rect) && !save.refits.includes(r.id) && save.coins >= r.cost) {
      ctx.fillStyle = 'rgba(255, 196, 107, 0.15)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
  });
}

function drawHow() {
  drawFlightBackdrop();
  buttons = drawPanel(ctx, 'HOW TO FLY', [
    'W / S — throttle up and down. Arrow keys work too.',
    'A / D — bank left and right; the nose follows the bank.',
    'Up / Down — pitch: pull to climb, push to descend.',
    'SPACE — drop a parcel over a lit cottage, low and slow.',
    'Fly through the lamp rings. Land slow and level on lit water.',
    'Watch the fuel and the hills. A stall drops the nose — throttle up.',
  ], [
    { id: 'back', label: 'Back to title' },
  ]);
}

function drawBriefing() {
  drawFlightBackdrop();
  const s = world.sortie;
  buttons = drawPanel(ctx, `SORTIE ${s.id} — ${s.name.toUpperCase()}`, [
    s.brief,
    `Goal: ${goalText(s)}   ·   Time limit: ${Math.floor(s.timeLimit / 60)}:${String(s.timeLimit % 60).padStart(2, '0')}`,
    `Reward on completion: ${s.reward} points, plus a fuel bonus.`,
    `Aircraft: ${PLANE.name} · Fuel ${Math.round(world.fuelMax)}% · Refit: ${save.refits.join(', ') || 'none fitted'}`,
  ], [
    { id: 'launch', label: 'Launch the Gull', primary: true },
    { id: 'back', label: 'Back to sorties' },
  ]);
}

function goalText(s) {
  if (s.kind === 'rings') return `Fly ${s.rings} lamp rings`;
  if (s.kind === 'drop') return `Deliver ${s.parcels} parcels`;
  if (s.kind === 'crossing') return 'Cross the squall line';
  if (s.kind === 'medevac') return 'Land at North Strip, bring the keeper home';
  if (s.kind === 'timed') return `Fly ${s.rings} rings before the clock runs out`;
  return `Fly ${s.rings} rings, drop ${s.parcels} parcels, land at Gullhome`;
}

function drawPause() {
  drawFlight();
  buttons = drawPanel(ctx, 'PAUSED', [
    `${world.sortie.name} — ${Math.round(world.alt)} ft, ${Math.round(world.speed)} kt, fuel ${Math.round(world.fuel)}%.`,
    'The Gull waits on the wind. Take a breath.',
  ], [
    { id: 'resume', label: 'Back to flying', primary: true },
    { id: 'quit', label: 'Abandon the sortie' },
  ]);
}

function drawDebrief() {
  drawFlightBackdrop();
  const s = world.sortie;
  buttons = drawPanel(ctx, `SORTIE COMPLETE — GRADE ${debriefGrade}`, [
    `${s.name} flown. Score ${world.score} · mail-coins earned ${world.coins}.`,
    `Fuel left ${Math.round(world.fuel)}% · damage ${Math.round(world.damage)}% · time ${Math.floor(world.time / 60)}:${String(Math.floor(world.time % 60)).padStart(2, '0')}.`,
    world.sortie.id < SORTIES.length ? `Next up: ${SORTIES[world.sortie.id].name}.` : 'The whole route is flown. The post got through.',
    `Mail-coins banked: ${save.coins}   ·   Sorties open: ${save.unlocked} of ${SORTIES.length}`,
  ], [
    { id: 'next', label: world.sortie.id < SORTIES.length ? 'Next sortie' : 'Back to title', primary: true },
    { id: 'again', label: 'Fly it again' },
    { id: 'title', label: 'Title screen' },
  ]);
}

function drawCrash() {
  drawFlightBackdrop();
  buttons = drawPanel(ctx, 'THE GULL IS DOWN', [
    crashMessage,
    `${world.sortie.name} — score ${world.score}, rings ${world.ringsPassed}, parcels ${world.parcelsDone}.`,
    'The mail floats. The Gull will fly again.',
  ], [
    { id: 'retry', label: 'Fly it again', primary: true },
    { id: 'title', label: 'Title screen' },
  ]);
}

// ---- clicks ----

function handleClick() {
  for (const button of buttons) {
    if (!input.clickedIn(button)) continue;
    const id = button.id;
    if (id === 'fly') screen = 'select';
    else if (id === 'hangar') screen = 'hangar';
    else if (id === 'how') screen = 'how';
    else if (id === 'back') screen = screen === 'briefing' ? 'select' : 'title';
    else if (id === 'launch') screen = 'play';
    else if (id === 'resume') screen = 'play';
    else if (id === 'quit') screen = 'title';
    else if (id === 'retry' || id === 'again') startSortie(selectedSortie);
    else if (id === 'title') screen = 'title';
    else if (id === 'next') {
      if (world.sortie.id < SORTIES.length) startSortie(world.sortie.id + 1);
      else screen = 'title';
    } else if (id.startsWith('sortie-')) {
      const n = Number.parseInt(id.slice(7), 10);
      if (n <= save.unlocked) startSortie(n);
    } else if (id.startsWith('refit-')) {
      buyRefit(id.slice(6));
    }
    break;
  }
}

// ---- the loop ----

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000 || 0);
  lastTime = now;
  audio.ensure();

  if (screen === 'play') {
    accumulator += dt;
    let guard = 0;
    while (accumulator >= STEP && guard < 8) {
      accumulator -= STEP;
      guard += 1;
      const axes = input.flightAxes();
      const events = stepWorld(world, axes);
      if (events & EVENT_RING) audio.chime();
      if (events & EVENT_DROP) audio.chime();
      if (events & EVENT_LANDED) audio.bell();
      if (events & EVENT_SORTIE_DONE) finishSortie();
      if (events & EVENT_CRASH) crash(world.crashReason);
      if (screen !== 'play') break;
    }
    audio.setEngine(world.throttle, world.speed);
    if (input.tap('pause') || input.tap('back')) screen = 'pause';
  } else if (screen === 'pause') {
    if (input.tap('pause') || input.tap('back')) screen = 'play';
  }
  if (input.tap('mute')) audio.toggleMute();
  if (input.tap('confirm') && screen === 'title') screen = 'select';

  handleClick();

  if (screen === 'title') drawTitle();
  else if (screen === 'select') drawSelect();
  else if (screen === 'hangar') drawHangar();
  else if (screen === 'how') drawHow();
  else if (screen === 'briefing') drawBriefing();
  else if (screen === 'play') drawFlight();
  else if (screen === 'pause') drawPause();
  else if (screen === 'debrief') drawDebrief();
  else if (screen === 'crash') drawCrash();

  input.endFrame();
  window.requestAnimationFrame(frame);
}

// ---- screenshot mode: one staged scene, no loop ----

if (shotName) {
  const shotWorld = createWorld(seed, shotSortie, []);
  const staged = stageShot(shotName, shotWorld);
  world = shotWorld;
  camAlt = world.alt - 150;
  drawFlight();
  if (staged.screen === 'debrief') {
    debriefGrade = world.grade || 'A';
    // The staged debrief reads like a finished sortie: bank the coins
    // and open the next one, as finishSortie would.
    save.coins = world.coins;
    if (world.sortie.id < SORTIES.length) save.unlocked = world.sortie.id + 1;
    drawDebrief();
  }
  document.title = `Lanternwing Post — shot ${shotName}`;
} else {
  window.requestAnimationFrame(frame);
}
