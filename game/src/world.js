// world.js — the island: analytic terrain height, the airfield, the ring
// course, and every placed landmark (lighthouse, turbines, villages, boats).
// Pure data + maths; render3d.js draws it, flight.js collides with it.

export const SEA_LEVEL = 0;
export const FIELD_ELEVATION = 14;          // airfield plateau height, metres
export const RUNWAY = { x: 0, z: 0, length: 940, width: 64, headingDeg: 360 };

// Deterministic hash so the island is the same on every load and every shot.
export function hash2(a, b) {
  let h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// The coast wanders north–south; west of it is open sea, east is the island.
export function coastX(z) { return -1050 + 340 * Math.sin(z / 1150) + 150 * Math.sin(z / 430 + 1.7); }

// Terrain height in metres at world (x east, z north).
export function terrainHeight(x, z) {
  const inland = x - coastX(z);                       // metres east of the beach
  if (inland < -60) return -3;                        // sea bed under the water
  // Rolling farmland, then a mountain spine along the island's east side.
  let h = 16 + 26 * Math.sin(x / 620 + 1.3) * Math.cos(z / 540)
            + 13 * Math.sin(x / 210) * Math.sin(z / 260 + 0.6)
            + 6 * Math.sin(x / 74 + z / 91);
  const ridge = smooth(1500, 3300, x) * (330 + 190 * Math.sin(z / 780 + 2.1) + 90 * Math.sin(z / 310));
  h += Math.max(0, ridge);
  h += smooth(600, 2100, x) * 70;                     // foothills
  // A river valley carves down to the coast south of the field.
  const riverZ = -1750 + 260 * Math.sin(x / 700);
  h -= 34 * Math.exp(-((z - riverZ) ** 2) / (2 * 190 ** 2)) * smooth(-900, 400, x);
  h = Math.max(h, 2.5);
  // Beach: ease everything down to the waterline at the coast.
  h *= smooth(-60, 420, inland);
  h += 1.2 * smooth(-60, 60, inland);
  // Flatten the airfield plateau around the runway.
  const dField = Math.hypot(x - RUNWAY.x, (z - RUNWAY.z) * 0.62);
  h = h * smooth(520, 1050, dField) + FIELD_ELEVATION * (1 - smooth(520, 1050, dField));
  return h;
}

export function isWater(x, z) { return x < coastX(z) - 25; }

// Ground colour for one terrain cell, by height, slope and field patchwork.
export function groundColour(x, z, h, slope) {
  if (isWater(x, z)) {
    const sparkle = hash2(Math.floor(x / 90), Math.floor(z / 90));
    return sparkle > 0.86 ? [46, 128, 168] : [30, 104, 152];
  }
  if (h < 4.5) return [226, 205, 150];                                   // sand
  if (h > 430) return [238, 242, 246];                                   // snow caps
  if (h > 300 || slope > 0.85) return [118, 112, 104];                   // bare rock
  if (h > 190) return [96, 118, 82];                                     // high pasture
  // Patchwork fields: each 300 m block gets its own crop colour.
  const patch = hash2(Math.floor(x / 300), Math.floor(z / 300));
  const crops = [[104, 166, 74], [138, 188, 82], [196, 178, 92], [86, 148, 70], [160, 196, 96], [118, 172, 88]];
  const c = crops[Math.floor(patch * crops.length) % crops.length];
  const shade = 0.92 + 0.16 * hash2(Math.floor(x / 90), Math.floor(z / 90));
  return [c[0] * shade, c[1] * shade, c[2] * shade];
}

// The ring course: a coastal circuit that starts over the bay, threads the
// lighthouse, climbs the foothills and comes home down the runway centreline.
export const RINGS = [
  { x: -350, y: 150, z: 1250, r: 62 },
  { x: -980, y: 185, z: 2150, r: 62 },
  { x: -1350, y: 230, z: 3250, r: 66 },
  { x: -520, y: 300, z: 4300, r: 66 },
  { x: 720, y: 360, z: 4750, r: 70 },
  { x: 1750, y: 430, z: 3900, r: 70 },
  { x: 1950, y: 380, z: 2500, r: 66 },
  { x: 1050, y: 300, z: 1350, r: 62 },
  { x: 260, y: 210, z: 780, r: 58 },
  { x: 0, y: 130, z: 60, r: 54 },
].map((ring, i, all) => {
  const prev = i === 0 ? { x: -120, z: 330 } : all[i - 1];
  // Face each ring across its approach leg so you fly square through it.
  return { ...ring, face: Math.atan2(ring.x - prev.x, ring.z - prev.z), index: i };
});

// Landmarks placed once: villages, the lighthouse, ridge turbines, boats.
export const LIGHTHOUSE = { x: -1180, z: 2980 };
export const TURBINES = [-600, 250, 1100, 1950].map((z) => ({ x: 2450 + 180 * Math.sin(z / 500), z }));
export const BOATS = [
  { x: -1900, z: 1500, heading: 0.6 }, { x: -2300, z: 3300, heading: -0.4 },
  { x: -1650, z: 4600, heading: 1.2 }, { x: -2600, z: 200, heading: 0.1 },
];

// Scattered trees and houses, seeded so screenshots are reproducible.
export const SCATTER = (() => {
  const items = [];
  for (let i = 0; i < 900; i++) {
    const x = -900 + hash2(i, 7) * 4200;
    const z = -2600 + hash2(i, 13) * 8200;
    const h = terrainHeight(x, z);
    if (isWater(x, z) || h < 5 || h > 300) continue;
    if (Math.hypot(x, z * 0.62) < 700) continue;                 // keep the field clear
    const village = Math.hypot(x - 820, z - 1900) < 420 || Math.hypot(x + 420, z - 3600) < 380;
    items.push({ x, z, h, kind: village && hash2(i, 21) > 0.45 ? 'house' : 'tree', seed: hash2(i, 31) });
  }
  return items;
})();

export const CLOUDS = Array.from({ length: 46 }, (_, i) => ({
  x: -3200 + hash2(i, 41) * 7200,
  y: 620 + hash2(i, 43) * 380,
  z: -2800 + hash2(i, 47) * 9000,
  scale: 130 + hash2(i, 53) * 220,
  seed: hash2(i, 59),
}));
