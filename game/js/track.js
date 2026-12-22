// CRACKLINE GP — track geometry: a closed sunset circuit defined by a
// Catmull-Rom centerline. Everything (off-track tests, AI racing line,
// lap progress, minimap) derives from the sampled centerline.
'use strict';

const Track = (() => {
  const WIDTH = 168;               // asphalt width in world units
  const WORLD = { w: 2700, h: 1800 };
  // Control points: a fast left straight, a hairpin top-right, an S-bend
  // through the middle and a sweeping bottom curve. Not an oval.
  const CONTROL = [
    [430, 1280], [410, 760], [610, 420], [1010, 300], [1330, 520],
    [1640, 310], [2040, 330], [2260, 640], [1960, 900], [2180, 1210],
    [1860, 1460], [1360, 1330], [1040, 1510], [690, 1460],
  ];

  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return [
      0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
    ];
  }

  const SAMPLES = [];
  const PER_SEGMENT = 56;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < PER_SEGMENT; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / PER_SEGMENT);
      SAMPLES.push({ x, y, angle: 0, curve: 0 });
    }
  }
  const N = SAMPLES.length;
  for (let i = 0; i < N; i++) {
    const a = SAMPLES[(i - 2 + N) % N], b = SAMPLES[(i + 2) % N];
    SAMPLES[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < N; i++) {
    let d = SAMPLES[(i + 14) % N].angle - SAMPLES[i].angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    SAMPLES[i].curve = d; // signed upcoming bend, drives AI drift + braking
  }

  function at(index, lateral = 0) {
    const s = SAMPLES[((Math.round(index) % N) + N) % N];
    return {
      x: s.x + Math.cos(s.angle + Math.PI / 2) * lateral,
      y: s.y + Math.sin(s.angle + Math.PI / 2) * lateral,
      angle: s.angle, curve: s.curve,
    };
  }

  // Nearest centerline sample; search a window around a hint when given
  // (karts move continuously), full scan otherwise.
  function nearest(x, y, hint = -1) {
    let best = 0, bestD = Infinity;
    const scan = (i) => {
      const s = SAMPLES[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    };
    if (hint >= 0) {
      for (let k = -70; k <= 70; k++) scan(((hint + k) % N + N) % N);
    } else {
      for (let i = 0; i < N; i++) scan(i);
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  // Deterministic decoration: trees, cones and tyre stacks kept off the
  // asphalt so the racing surface always reads clean.
  function mulberry(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rng = mulberry(20261222);
  const TREES = [], CONES = [], TYRES = [], GRASS_PATCHES = [];
  for (let i = 0; i < 260 && TREES.length < 110; i++) {
    const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 120);
    if (nearest(x, y).dist > WIDTH / 2 + 55) {
      TREES.push({ x, y, r: 17 + rng() * 20, tone: rng() });
    }
  }
  for (let i = 0; i < 130; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    GRASS_PATCHES.push({ x, y, r: 45 + rng() * 110, tone: rng() });
  }
  for (let i = 0; i < N; i += 26) {
    const side = (i / 26) % 2 === 0 ? 1 : -1;
    const p = at(i, side * (WIDTH / 2 + 26));
    TYRES.push({ x: p.x, y: p.y, red: side > 0 });
    const c = at(i + 13, -side * (WIDTH / 2 + 18));
    CONES.push({ x: c.x, y: c.y });
  }

  // Item boxes sit on alternate racing lines so grabbing one costs a
  // small detour; coin arcs reward the wide, clean line.
  const ITEM_SPOTS = [0.07, 0.20, 0.34, 0.48, 0.61, 0.73, 0.82]
    .map((f, i) => ({ index: Math.floor(f * N), lateral: (i % 2 ? -38 : 38) }));
  const COINS = [];
  for (const f of [0.12, 0.40, 0.67, 0.78]) {
    for (let k = 0; k < 6; k++) {
      const p = at(Math.floor(f * N) + k * 7, Math.sin(k / 5 * Math.PI) * 52 - 26);
      COINS.push({ x: p.x, y: p.y, taken: false, phase: k * 0.7 });
    }
  }

  return { WIDTH, WORLD, SAMPLES, N, TREES, CONES, TYRES, GRASS_PATCHES, ITEM_SPOTS, COINS, at, nearest };
})();
