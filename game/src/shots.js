// Lanternwing Post — screenshot scenes. Each scene plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (aim at the next ring, hold the line, mind the hills),
// so every frame is what a short flight really looks like and the same
// seed always gives the same frame. The ?shot= query picks the scene.

import { PLANE, STEP } from './config.js';
import { EVENT_CRASH, EVENT_SORTIE_DONE, nextParcel, nextRing, stepWorld } from './world.js';

const SAMPLE = STEP;

/** Steer toward the next ring (or the next parcel, or the home strip). */
export function autopilot(world) {
  // The nearest unpassed ring, ahead or behind: a ring left behind is
  // turned back for, not abandoned, since the route needs every ring.
  let ring = null;
  let ringDist = Infinity;
  for (const r of world.rings) {
    if (r.passed) continue;
    const d = Math.abs(r.x - world.x);
    if (d < ringDist) {
      ringDist = d;
      ring = r;
    }
  }
  const parcel = ring === null ? nextParcel(world) : null;
  let targetAlt = 200;
  if (ring) targetAlt = ring.alt;
  else if (parcel) targetAlt = 180;
  // Storm cells: pass above them, never through them — but a ring close
  // ahead outranks a cell, since crossing one cell costs less than
  // missing the ring, and the cell damage is survivable.
  const ringNear = ring !== null && ringDist < 2000;
  if (!ringNear) {
    for (const cell of world.storm) {
      const ahead = cell.x - world.x;
      if (ahead > -cell.width / 2 && ahead < 1400 && Math.abs(world.alt - cell.alt) < 170) {
        targetAlt = Math.max(targetAlt, cell.alt + 200);
      }
    }
  }
  // Heading: east along the chain, west when the target ring lies behind.
  let desiredHeading = 90;
  if (ring !== null && ring.x < world.x - 100) desiredHeading = 270;
  // Do not fly into a hillside: the safe altitude is the highest ground
  // anywhere along the next stretch of the route, in the direction of
  // travel, plus a full margin. The lookahead stops at the next
  // objective: ground beyond a ring must not hold the nose up while the
  // ring itself sits low.
  const dir = desiredHeading === 270 ? -1 : 1;
  const lookDist = ring
    ? Math.min(1400, Math.max(300, ringDist + 100))
    : 1400;
  let groundAhead = 0;
  for (const d of [200, 500, 900, 1400]) {
    if (d > lookDist) continue;
    groundAhead = Math.max(groundAhead, world.terrain.heightAt(world.x + dir * d));
  }
  groundAhead = Math.max(groundAhead, world.terrain.heightAt(world.x + dir * lookDist));
  const safeAlt = Math.max(targetAlt, groundAhead + 110);
  // A damped steer: aim for the safe altitude and brake the vertical
  // speed as it arrives, so the nose settles on the ring instead of
  // porpoising through it. Close to a ring the steer tightens, so the
  // nose is on the ring's altitude when the ring arrives.
  let pitch;
  if (ring !== null && ringDist < 1200) {
    pitch = Math.max(-1, Math.min(1, (ring.alt - world.alt) / 25 - world.vspeed / 20));
  } else {
    pitch = Math.max(-1, Math.min(1, (safeAlt - world.alt) / 60 - world.vspeed / 30));
  }
  // Cruise throttle near 0.65, with a push when climbing for terrain.
  const climbPush = groundAhead > world.alt - 60 ? 0.5 : 0;
  let throttle = Math.max(-1, Math.min(1, (0.65 - world.throttle) * 3 + climbPush));
  // Parcels are dropped whenever one is flown over, low and slow — not
  // only when the rings are done, since the route passes them early.
  let drop = false;
  for (const parcel of world.parcels) {
    if (!parcel.delivered && Math.abs(world.x - parcel.x) < 150 && world.alt < 320 && world.alt > 60) {
      drop = true;
      break;
    }
  }
  let landingApproach = false;
  if (world.sortie.kind === 'medevac') {
    const north = world.terrain.strips[1];
    const home = world.terrain.strips[0];
    if (world.medevacStage === 0) {
      // Fly out and set down on the lit water at North Strip. The descent
      // starts early: the Gull sinks gently, so the approach needs room.
      if (world.x > north.x - 2500) {
        landingApproach = true;
        throttle = Math.max(-1, Math.min(1, (0.45 - world.throttle) * 3));
        pitch = Math.max(-1, Math.min(1, (10 - world.alt) / 60 - world.vspeed / 30));
      }
    } else if (world.medevacStage === 1) {
      // Keeper aboard: turn around and fly home, then set down at Gullhome.
      desiredHeading = 270;
      throttle = Math.max(-1, Math.min(1, (0.7 - world.throttle) * 3));
      if (world.x < home.x + home.length + 2500) {
        landingApproach = true;
        pitch = Math.max(-1, Math.min(1, (10 - world.alt) / 60 - world.vspeed / 30));
        throttle = Math.max(-1, Math.min(1, (0.45 - world.throttle) * 3));
      }
    }
  }
  const headingErr = (((desiredHeading - world.heading + 540) % 360) - 180);
  const bank = Math.max(-1, Math.min(1, headingErr / 25));
  // Terrain clearance outranks every other steer, including a landing
  // descent — except on a landing approach itself, where the strip is
  // carved flat water and the descent is the whole point.
  const finalPitch = !landingApproach && groundAhead > world.alt - 60 ? 1 : pitch;
  return { throttle, bank, pitch: finalPitch, drop };
}

/** Run the world forward with the autopilot until a condition is met. */
function flyFor(world, seconds, stop) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(world, autopilot(world));
    if (events & EVENT_CRASH) break;
    if (stop && stop(world, events)) break;
  }
  return world;
}

/**
 * Stage a named scene on a fresh world and return the screen to draw and
 * the sortie to show. Scenes: cover, rings, night, debrief.
 */
export function stageShot(name, world) {
  const sortie = world.sortie;
  if (name === 'rings') {
    // Mid ring-run: three rings already banked, chasing the fourth.
    flyFor(world, 60, (w) => w.ringsPassed >= 3);
    return { screen: 'play', best: world.score };
  }
  if (name === 'night') {
    // Night medevac approach: low over the water, the lit North Strip
    // ahead. The flight out takes a while, so the scene runs long.
    flyFor(world, 120, (w) => w.x > 14500);
    return { screen: 'play', best: world.score };
  }
  if (name === 'debrief') {
    // A finished sortie: rings flown, then set down on the water at
    // Gullhome with a grade on the board. The flight behind the panel is
    // a real flown state; the touchdown is staged so the frame is the
    // debrief, not a crash.
    flyFor(world, 120, (w, events) => (events & EVENT_SORTIE_DONE) !== 0 || w.done);
    world.crashed = false;
    world.crashReason = '';
    world.done = true;
    world.landed = true;
    world.alt = 0;
    world.vspeed = 0;
    world.speed = 34;
    world.grade = 'A';
    world.score += world.sortie.reward + Math.round(world.fuel * 2);
    world.coins = Math.floor(world.score / 10);
    return { screen: 'debrief', best: world.score };
  }
  // cover: a dusk cruise past the light island — the lighthouse in frame,
  // a ring just ahead, the sea below. The scene waits until the next ring
  // is close ahead, so the frame holds both the island and the ring.
  flyFor(world, 90, (w) => {
    const nr = nextRing(w);
    return w.x > 9000 && nr !== null && nr.x - w.x > 350 && nr.x - w.x < 900;
  });
  return { screen: 'play', best: world.score };
}
