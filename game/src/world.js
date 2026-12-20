// Lanternwing Post — the world: terrain, weather, the aircraft's flight
// model and the sortie rules. One fixed step advances everything, so the
// same inputs always produce the same flight. Nothing here touches the
// screen; render.js draws what this file computes.

import { GRAVITY_PULL, ISLES, LANDING_MAX_SINK, LANDING_MAX_SPEED, PLANE, RING_RADIUS, RUNWAY_LENGTH, SORTIES, STEP } from './config.js';
import { makeNoise, mulberry32 } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_DROP = 2;
export const EVENT_LANDED = 4;
export const EVENT_CRASH = 8;
export const EVENT_SORTIE_DONE = 16;
export const EVENT_FUEL_EMPTY = 32;

// The sea is altitude 0; terrain rises above it. Islands are broad humps
// with a beach, pines on the high ground and a flat strip where a runway
// or a water landing can happen.
function buildTerrain(rand) {
  const noise = makeNoise(rand);
  const peaks = [];
  // Five islands along the chain, each with a crest, a width and a use.
  const specs = [
    { centre: 900, width: 1400, height: 150, use: 'home' },
    { centre: 5200, width: 1700, height: 210, use: 'marsh' },
    { centre: 10500, width: 1900, height: 260, use: 'light' },
    { centre: 16200, width: 1500, height: 190, use: 'north' },
    { centre: 22100, width: 2100, height: 300, use: 'far' },
  ];
  for (const spec of specs) {
    const jitter = (rand() - 0.5) * 260;
    peaks.push({ ...spec, centre: spec.centre + jitter, height: spec.height * (0.9 + rand() * 0.2) });
  }
  // Runways: flat lit water beside the home island and the north island.
  const strips = [
    { name: ISLES.strips[0], x: 300, y: 0, length: RUNWAY_LENGTH },
    { name: ISLES.strips[1], x: 15600, y: 0, length: RUNWAY_LENGTH },
    { name: ISLES.strips[2], x: 4900, y: 0, length: RUNWAY_LENGTH },
    { name: ISLES.strips[3], x: 10300, y: 0, length: RUNWAY_LENGTH },
  ];
  const heightAt = (x) => {
    // A strip is a sheltered bay: flat water, however high the island
    // beside it rises, so a seaplane can always set down on it. The bay
    // reaches well past the lights on both sides, so an approach can
    // settle onto the water before the shore rises again — the bay is the
    // approach corridor, not just the strip itself.
    for (const s of strips) {
      if (x >= s.x - 1500 && x <= s.x + s.length + 1500) return 0;
    }
    let h = 0;
    for (const p of peaks) {
      const d = (x - p.centre) / (p.width / 2);
      if (Math.abs(d) >= 1) continue;
      const bump = Math.cos(d * Math.PI * 0.5);
      h = Math.max(h, p.height * bump * bump + noise(x / 900) * 26);
    }
    return Math.max(0, h);
  };
  return { heightAt, peaks, strips };
}

function buildRings(rand, sortie, terrain) {
  const rings = [];
  const count = sortie.rings;
  for (let i = 0; i < count; i += 1) {
    let x = 1400 + (i + 0.5) * ((ISLES.length - 2800) / Math.max(1, count));
    // Hang each ring over open water: slide it sideways to the lowest
    // ground nearby, so the approach never has to cross a peak to reach it.
    let bestX = x;
    let bestGround = terrain.heightAt(x);
    for (let dx = -400; dx <= 400; dx += 50) {
      const h = terrain.heightAt(x + dx);
      if (h < bestGround) {
        bestGround = h;
        bestX = x + dx;
      }
    }
    x = bestX;
    let alt = 120 + rand() * 260 + Math.sin(i * 1.7) * 60;
    // Never hang a ring inside a hillside: it must clear the ground below
    // it by a full ring's height, and stay under the usable sky. It must
    // also clear the highest ground on its whole approach and on its
    // departure, so a pilot can fly it level instead of diving off a peak
    // at the last second or climbing out of a valley into one.
    let approachMax = 0;
    for (let ax = x - 1500; ax <= x; ax += 100) {
      approachMax = Math.max(approachMax, terrain.heightAt(ax));
    }
    let departureMax = 0;
    for (let ax = x; ax <= x + 1200; ax += 100) {
      departureMax = Math.max(departureMax, terrain.heightAt(ax));
    }
    alt = Math.max(alt, terrain.heightAt(x) + 110, approachMax + 110, departureMax + 110);
    alt = Math.min(alt, 460);
    rings.push({ x, alt: Math.max(90, alt), passed: false, index: i });
  }
  return rings;
}

function buildParcels(rand, sortie) {
  const parcels = [];
  for (let i = 0; i < sortie.parcels; i += 1) {
    const x = 3400 + i * 5200 + rand() * 600;
    parcels.push({ x, alt: 0, dropped: false, delivered: false, index: i });
  }
  return parcels;
}

function buildStorm(rand, sortie) {
  const cells = [];
  const n = Math.round(sortie.storm * 5);
  for (let i = 0; i < n; i += 1) {
    const x = 6000 + rand() * (ISLES.length - 11000);
    cells.push({ x, width: 900 + rand() * 700, alt: 180 + rand() * 160, strength: 0.6 + rand() * 0.4 });
  }
  return cells;
}

/** A fresh flight state for one sortie, seeded and ready to step. */
export function createWorld(seed, sortieId, refits) {
  const rand = mulberry32(seed * 7919 + sortieId * 131);
  const sortie = SORTIES[sortieId - 1];
  const terrain = buildTerrain(rand);
  const tankBonus = refits.includes('tank') ? 1.4 : 1;
  const propBonus = refits.includes('prop') ? 1.08 : 1;
  return {
    seed,
    sortie,
    terrain,
    rings: buildRings(rand, sortie, terrain),
    parcels: buildParcels(rand, sortie),
    storm: buildStorm(rand, sortie),
    refits,
    // Aircraft state
    x: 0,
    alt: 190,
    speed: 120, // knots
    vspeed: 0, // ft/s, positive climbs
    heading: 90, // degrees, 90 is east along the chain
    bank: 0,
    pitch: 0,
    throttle: 0.62,
    fuel: 100 * tankBonus,
    fuelMax: 100 * tankBonus,
    damage: 0,
    score: 0,
    coins: 0,
    time: 0,
    timeLeft: sortie.timeLimit,
    ringsPassed: 0,
    parcelsDone: 0,
    landed: false,
    crashed: false,
    crashReason: '',
    done: false,
    grade: '',
    engineOut: false,
    propBonus,
    wind: (rand() - 0.5) * 8,
    gustPhase: rand() * Math.PI * 2,
    medevacStage: 0, // 0 fly out, 1 landed at north, 2 fly home
    leftNorth: false, // true once the Gull is airborne after the pickup
    message: '',
    messageTime: 0,
  };
}

export function resetWorld(world, seed, sortieId, refits) {
  const fresh = createWorld(seed, sortieId, refits);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

function applyRefitDamage(world, amount) {
  const reduced = world.refits.includes('hull') ? amount * 0.5 : amount;
  world.damage = Math.min(100, world.damage + reduced);
  return world.damage >= 100;
}

/** Grade a touchdown: speed, sink rate and alignment decide the letter. */
export function gradeLanding(world) {
  const speedOk = world.speed <= LANDING_MAX_SPEED;
  const sinkOk = -world.vspeed <= LANDING_MAX_SINK;
  const levelOk = Math.abs(world.bank) < 18;
  if (speedOk && sinkOk && levelOk) {
    if (world.speed <= 62 && -world.vspeed <= 6 && Math.abs(world.bank) < 8) return 'S';
    if (world.speed <= 70 && -world.vspeed <= 10) return 'A';
    return 'B';
  }
  return 'C';
}

function checkLanding(world) {
  // Landing counts on a lit strip or on open water, slow and level.
  const onStrip = world.terrain.strips.some((s) => world.x >= s.x && world.x <= s.x + s.length);
  const overWater = world.terrain.heightAt(world.x) <= 2;
  if (!onStrip && !overWater) return EVENT_NONE;
  if (world.alt > 26) return EVENT_NONE;
  if (world.speed > LANDING_MAX_SPEED + 26 || -world.vspeed > LANDING_MAX_SINK + 16) {
    world.crashed = true;
    world.crashReason = 'Came in too hot and broke up on the water.';
    return EVENT_CRASH;
  }
  world.landed = true;
  world.grade = gradeLanding(world);
  world.alt = 0;
  world.vspeed = 0;
  const bonus = { S: 500, A: 350, B: 200, C: 100 }[world.grade];
  world.score += bonus;
  return EVENT_LANDED;
}

function sortieComplete(world) {
  const s = world.sortie;
  if (s.kind === 'rings' || s.kind === 'timed' || s.kind === 'finale') {
    if (world.ringsPassed < s.rings) return false;
    if (s.parcels > 0 && world.parcelsDone < s.parcels) return false;
  }
  if (s.kind === 'drop' && world.parcelsDone < s.parcels) return false;
  if (s.kind === 'crossing' && world.x < ISLES.length - 1200) return false;
  if (s.kind === 'medevac' && world.medevacStage < 2) return false;
  return true;
}

/**
 * Advance the world one fixed step. `input` is { throttle, bank, pitch,
 * drop } with each axis in [-1, 1]. Returns an event bitmask.
 */
export function stepWorld(world, input) {
  if (world.done || world.crashed) return EVENT_NONE;
  let events = EVENT_NONE;
  const s = world.sortie;

  // --- Throttle and speed ---
  const targetThrottle = Math.max(0, Math.min(1, world.throttle + input.throttle * STEP * 0.8));
  world.throttle = targetThrottle;
  const cruise = PLANE.cruiseSpeed * world.propBonus;
  // On the water the Gull taxis at a walking pace — unless the pilot is
  // pulling back for takeoff, when the throttle spools up as in the air.
  const wantTakeoff = world.landed && input.pitch > 0.25;
  const targetSpeed = world.landed && !wantTakeoff
    ? 14
    : world.engineOut ? 0 : cruise * (0.35 + 0.65 * targetThrottle);
  world.speed += (targetSpeed - world.speed) * STEP * 0.55;
  world.speed = Math.min(PLANE.maxSpeed, Math.max(0, world.speed));

  // --- Bank, heading and pitch ---
  const bankTarget = input.bank * 42;
  world.bank += (bankTarget - world.bank) * STEP * 3.2;
  world.heading += (world.bank / 42) * PLANE.turnRate * STEP * (world.speed / cruise);
  world.heading = ((world.heading % 360) + 360) % 360;
  const pitchTarget = input.pitch * 0.5;
  world.pitch += (pitchTarget - world.pitch) * STEP * 2.6;

  // --- Climb, stall and gravity ---
  // Vertical speed chases a pitch-set target: about 22 ft/s at full pull
  // near cruise speed, and a steady sink when the wing stalls.
  const stalled = world.speed < PLANE.stallSpeed;
  const climbTarget = stalled
    ? -GRAVITY_PULL
    : world.pitch * 45 * (world.speed / cruise);
  world.vspeed += (climbTarget - world.vspeed) * STEP * 2.2;
  world.alt += world.vspeed * STEP;
  // The nose follows the heading: east along the chain at 090, west at
  // 270, and slower across the ground while turning between them.
  const along = Math.cos(((world.heading - 90) * Math.PI) / 180);
  world.x += world.speed * 1.68781 * 0.9 * along * STEP; // knots -> ft/s, scaled to world units

  // --- Weather: gusts push the nose, storm cells batter the airframe ---
  const gust = Math.sin(world.time * 0.9 + world.gustPhase) * s.storm * 6;
  world.alt += gust * STEP * 0.35;
  world.bank += gust * STEP * 0.06;
  for (const cell of world.storm) {
    const inside = Math.abs(world.x - cell.x) < cell.width / 2 && Math.abs(world.alt - cell.alt) < 130;
    if (inside) {
      world.bank += (world.time % 2 < 1 ? 1 : -1) * cell.strength * STEP * 9;
      if (Math.floor(world.time * 2) !== Math.floor((world.time - STEP) * 2)) {
        if (applyRefitDamage(world, 2)) {
          world.crashed = true;
          world.crashReason = 'The storm cell tore the Gull apart.';
          return EVENT_CRASH;
        }
      }
    }
  }

  // --- Fuel ---
  if (!world.engineOut) {
    const burn = PLANE.fuelBurn * (0.4 + targetThrottle) * STEP;
    world.fuel = Math.max(0, world.fuel - burn);
    if (world.fuel <= 0) {
      world.engineOut = true;
      world.message = 'Fuel bingo — engine out. Glide her down.';
      world.messageTime = 4;
      events |= EVENT_FUEL_EMPTY;
    }
  }

  // --- Time ---
  world.time += STEP;
  world.timeLeft = Math.max(0, s.timeLimit - world.time);
  if (world.messageTime > 0) world.messageTime -= STEP;

  // --- Rings ---
  for (const ring of world.rings) {
    if (ring.passed) continue;
    const dx = world.x - ring.x;
    if (dx > -8 && dx < 8 && Math.abs(world.alt - ring.alt) < RING_RADIUS) {
      ring.passed = true;
      world.ringsPassed += 1;
      world.score += 100;
      if (s.kind === 'timed') world.timeLeft += 12;
      world.message = `Ring ${world.ringsPassed} of ${s.rings} — clean through!`;
      world.messageTime = 2.5;
      events |= EVENT_RING;
    }
  }

  // --- Mail drops (Space over a lit cottage) ---
  if (input.drop) {
    for (const parcel of world.parcels) {
      if (parcel.dropped || parcel.delivered) continue;
      if (Math.abs(world.x - parcel.x) < 260 && world.alt < 320 && world.alt > 60) {
        parcel.dropped = true;
        parcel.delivered = true;
        world.parcelsDone += 1;
        world.score += 150;
        world.message = `Parcel ${world.parcelsDone} of ${s.parcels} delivered — right on the chimney.`;
        world.messageTime = 2.5;
        events |= EVENT_DROP;
        break;
      }
    }
  }

  // --- Medevac stages ---
  if (s.kind === 'medevac') {
    const north = world.terrain.strips[1];
    const home = world.terrain.strips[0];
    if (world.medevacStage === 0 && world.landed && world.x >= north.x && world.x <= north.x + north.length) {
      world.medevacStage = 1;
      world.leftNorth = false;
      // The keeper boards; the Gull turns around on the water, nose west,
      // ready for the flight home. A seaplane turns where she floats.
      world.heading = 270;
      world.alt = 0;
      world.speed = 25;
      world.message = 'Keeper aboard — turned her around on the water. Now bring him home to Gullhome.';
      world.messageTime = 4;
    } else if (world.medevacStage === 1) {
      if (world.alt > 120) world.leftNorth = true;
      if (world.landed && world.leftNorth) {
        // The return leg only counts when the floats touch Gullhome water,
        // not any strip along the way.
        if (world.x >= home.x && world.x <= home.x + home.length) {
          world.medevacStage = 2;
        } else {
          world.landed = false;
          world.message = 'Not home yet — Gullhome is the lit water at the start of the chain.';
          world.messageTime = 3;
        }
      }
    }
  }

  // --- Terrain and water ---
  // Over water the floats touch at 26 ft: a seaplane settling to that
  // height is landing, not flying. Over land the ground itself decides.
  const ground = world.terrain.heightAt(world.x);
  const contactAlt = ground <= 2 ? 26 : ground;
  if (world.alt <= contactAlt) {
    if (ground <= 2) {
      if (world.landed) {
        // Sitting on the water: a firm pull with flying speed lifts off.
        if (input.pitch > 0.25 && world.speed > 65) {
          world.landed = false;
          world.alt = 10;
          world.vspeed = 6;
        } else {
          world.alt = 0;
          world.vspeed = 0;
        }
      } else if (world.vspeed < 4) {
        // Settling onto the water or a lit strip: grade the touchdown.
        const landed = checkLanding(world);
        if (landed & EVENT_CRASH) return landed;
        if (landed & EVENT_LANDED) events |= EVENT_LANDED;
      }
    } else {
      // Flew into a hillside.
      if (applyRefitDamage(world, 100)) {
        world.crashed = true;
        world.crashReason = 'Flew into the hillside above the marsh.';
        return EVENT_CRASH;
      }
    }
  }
  if (world.alt < -4) {
    world.crashed = true;
    world.crashReason = 'Ditched hard and went under.';
    return EVENT_CRASH;
  }

  // --- Time out ---
  if (world.timeLeft <= 0 && !sortieComplete(world)) {
    world.crashed = true;
    world.crashReason = 'Out of time — the post never arrived.';
    return EVENT_CRASH;
  }

  // --- Sortie complete: back at the home strip, or the route done ---
  if (sortieComplete(world)) {
    const home = world.terrain.strips[0];
    const homeward = s.kind === 'medevac' || s.kind === 'finale';
    if (!homeward || world.landed || world.x > ISLES.length - 1400) {
      world.done = true;
      const fuelBonus = Math.round(world.fuel * 2);
      world.score += fuelBonus + s.reward;
      world.coins = Math.floor(world.score / 10);
      events |= EVENT_SORTIE_DONE;
    } else if (homeward && world.x > home.x + home.length + 600 && world.alt < 200) {
      world.message = 'Route done — set her down at Gullhome to finish.';
      world.messageTime = 2;
    }
  }
  return events;
}

/** The next ring the pilot should aim for, or null when the route is done. */
export function nextRing(world) {
  for (const ring of world.rings) if (!ring.passed) return ring;
  return null;
}

/** The next parcel drop point, or null. */
export function nextParcel(world) {
  for (const parcel of world.parcels) if (!parcel.delivered) return parcel;
  return null;
}
