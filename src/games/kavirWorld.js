// Kavir's world, as plain functions: the dune height field, the landmark layout and a seeded
// random source. The scene and the walker both read the same height(), so feet meet sand.

/** Small, fast, seeded PRNG (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth value noise in [0, 1]. */
function noise(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi);
  const b = hash(xi + 1, zi);
  const c = hash(xi, zi + 1);
  const d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export const WORLD = 360; // terrain size
export const BOUND = 120; // how far the walker may go from the centre
export const SPAWN = { x: 0, z: 10 };

// Eight landmarks, one per chapter. `r` is the flat pad the structure stands on.
export const LANDMARKS = [
  { id: 'pylon', x: 18, z: -20, r: 7 },
  { id: 'car', x: -24, z: -10, r: 6 },
  { id: 'caravanserai', x: -10, z: -50, r: 11 },
  { id: 'monolith', x: 26, z: -56, r: 6 },
  { id: 'lift', x: 54, z: -18, r: 6 },
  { id: 'crane', x: -56, z: -40, r: 9 },
  { id: 'beams', x: 42, z: 20, r: 7 },
  { id: 'candles', x: -38, z: 24, r: 7 },
];

function dunes(x, z) {
  const long = 1.9 * Math.sin(x * 0.045 + Math.sin(z * 0.021) * 2.2) * Math.cos(z * 0.034 + 0.6);
  const cross = 0.8 * Math.sin((x + z) * 0.085) * Math.sin(z * 0.05 + 1.3);
  const grain = 0.5 * noise(x * 0.18, z * 0.18) + 0.18 * noise(x * 0.9, z * 0.9);
  return 1.6 + long + cross + grain;
}

/** Ground height at (x, z). Flattened under the landmarks and around the spawn point. */
export function height(x, z) {
  let flat = smooth(3, 12, Math.hypot(x - SPAWN.x, z - SPAWN.z));
  for (const l of LANDMARKS) {
    flat = Math.min(flat, smooth(l.r * 0.6, l.r + 6, Math.hypot(x - l.x, z - l.z)));
  }
  const h = dunes(x, z);
  return 0.7 + (h - 0.7) * flat;
}
