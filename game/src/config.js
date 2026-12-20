// Lanternwing Post — configuration: the world, the aircraft, the eight sorties
// and the hangar refits. Every number the simulation and the renderer share
// lives here, so tuning the game means editing this file alone.

export const VIEW = { width: 1280, height: 720 };
export const SEA_Y = 560; // screen y of the water line when the camera is level
export const GROUND_SCALE = 1; // 1 world unit of altitude = 1 screen pixel

// The aircraft: the Lanternwing L-9 "Gull", a night-mail seaplane.
export const PLANE = {
  name: 'Lanternwing L-9 "Gull"',
  cruiseSpeed: 145, // knots at full throttle, level flight
  stallSpeed: 52, // knots; below this the wing quits and the nose drops
  maxSpeed: 210,
  climbRate: 9.5, // feet per second per unit of pitch input, scaled by speed
  turnRate: 26, // degrees of heading per second at full bank
  fuelCapacity: 100, // percent
  fuelBurn: 0.32, // percent per second at cruise throttle
  hull: 100, // damage points; 0 means the airframe is gone
  screenX: 300, // the plane stays near this screen x; the world scrolls past
};

// Physics step, fixed so a replayed input log always lands the same way.
export const STEP = 1 / 60;
export const GRAVITY_PULL = 26; // ft/s^2 the nose drops when stalled
export const RING_RADIUS = 46; // pixels; a ring counts when the nose passes its disc
export const RUNWAY_LENGTH = 420; // world units of lit strip
export const LANDING_MAX_SPEED = 78; // knots; faster than this on touchdown is a crash
export const LANDING_MAX_SINK = 14; // ft/s of descent; harder is a crash

// The Merrow Isles: one fictional chain, flown at dusk and after dark.
export const ISLES = {
  name: 'Merrow Isles',
  homeStrip: 'Gullhome Water',
  strips: ['Gullhome Water', 'North Strip', 'Saltmarsh Reach', 'Tarn Light'],
  length: 26000, // world units of flyable chain, about 40 nautical miles
};

// One sortie: id, name, brief, goal type and the numbers that shape it.
export const SORTIES = [
  {
    id: 1, name: 'First Light Run', kind: 'rings',
    brief: 'Six lamp rings over Gull Island. Learn the Gull: throttle holds speed, bank turns the nose, pitch climbs and dives.',
    rings: 6, parcels: 0, storm: 0, fog: 0, night: 0, timeLimit: 240,
    reward: 600,
  },
  {
    id: 2, name: 'Saltmarsh Mail', kind: 'drop',
    brief: 'Three cottages on the saltmarsh wait for the post. Drop each parcel over its lit chimney, low and slow, then come home.',
    rings: 0, parcels: 3, storm: 0, fog: 0, night: 0, timeLimit: 300,
    reward: 900,
  },
  {
    id: 3, name: 'Lighthouse Relay', kind: 'rings',
    brief: 'Eight rings past Tarn Light in a crosswind. The wind pushes the nose off line; bank into it and hold the ring line.',
    rings: 8, parcels: 0, storm: 0.25, fog: 0, night: 0, timeLimit: 300,
    reward: 1100,
  },
  {
    id: 4, name: 'Storm Front', kind: 'crossing',
    brief: 'A squall line sits across the chain. Thread the gaps between the cells, keep the wings level in the gusts, and do not fly into a cell.',
    rings: 4, parcels: 0, storm: 1, fog: 0, night: 0, timeLimit: 360,
    reward: 1400,
  },
  {
    id: 5, name: 'Night Medevac', kind: 'medevac',
    brief: 'A keeper is hurt at North Strip. Land on the lit water at dusk, take him aboard, and bring him home to Gullhome before the lamps dim.',
    rings: 0, parcels: 0, storm: 0, fog: 0, night: 1, timeLimit: 420,
    reward: 1800,
  },
  {
    id: 6, name: 'Fog Bank', kind: 'rings',
    brief: 'Fog lies thick over the marsh. Seven rings, low over the water, lamps on. Trust the gauges when the world goes grey.',
    rings: 7, parcels: 0, storm: 0, fog: 1, night: 0, timeLimit: 300,
    reward: 1300,
  },
  {
    id: 7, name: 'Twin Isle Dash', kind: 'timed',
    brief: 'Ten rings, two islands, one tank. Fly clean and fast: every ring pays seconds back, every wide turn burns fuel you do not have.',
    rings: 10, parcels: 0, storm: 0.3, fog: 0, night: 0, timeLimit: 210,
    reward: 1600,
  },
  {
    id: 8, name: 'The Long Night', kind: 'finale',
    brief: 'The whole route in one sortie: ten rings, two mail drops, a storm cell and a night landing at Gullhome. Bring the post home.',
    rings: 10, parcels: 2, storm: 0.6, fog: 0.5, night: 1, timeLimit: 540,
    reward: 3000,
  },
];

// Hangar refits, bought with mail-coins earned in sorties.
export const REFITS = [
  { id: 'tank', name: 'Long-Range Tank', cost: 400, blurb: '+40% fuel. The far isles stop feeling far.' },
  { id: 'hull', name: 'Reinforced Floats', cost: 350, blurb: 'Hard knocks cost half the damage they used to.' },
  { id: 'lamps', name: 'Landing Lamps', cost: 250, blurb: 'A beam that cuts the fog and finds the strip.' },
  { id: 'prop', name: 'Fine-Pitch Prop', cost: 300, blurb: '+12 knots on the top end. Rings come sooner.' },
];

// Colours of one dusk: the whole game is painted from this palette.
export const PALETTE = {
  skyTop: '#1c2a52',
  skyMid: '#4a4a7d',
  skyLow: '#c96f4a',
  seaDeep: '#16283e',
  seaLight: '#2e5a72',
  islandFar: '#3a3f66',
  islandNear: '#232c3e',
  pine: '#1d2f24',
  lampWarm: '#ffc46b',
  ringGlow: '#ffd166',
  hudInk: '#e8ecf4',
  hudDim: '#9aa5bd',
  danger: '#ff6b5e',
  ok: '#7ddc8a',
};
