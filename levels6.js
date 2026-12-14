/* =====================================================================
   levels6.js — Chapters 6, 7 and 8
   ===================================================================== */
(() => {
const mk = window.CP.mk, GR = 480;
const ground = (x, w) => ({ x, y: GR, w, h: 60 });
const door = (id, x, seal) => ({ id, x, y: 170, w: 30, h: 310, seal });

/* ------------------------- 6. THE FROZEN PARCHMENT ------------------------- */
window.CP.extra.push({
  id: 6, name: 'The Frozen Parchment', theme: 'ice', ice: true,
  desc: 'A manuscript locked in ice. Every surface is slippery, icicles fall, and the pages are narrow. Precision is everything.',
  width: 4700, time: 215, inkRate: 0.55, tol: { cov: 0.87, spillMin: 2, spillPct: 0.15 },
  start: { x: 70, y: 430 },
  platforms: [
    ground(0, 650), ground(1000, 300), ground(2200, 800), ground(3000, 250), ground(3900, 800),
    { x: 1370, y: 440, w: 80, h: 20 }, { x: 1530, y: 400, w: 70, h: 20 }, { x: 1690, y: 440, w: 70, h: 20 }, { x: 1850, y: 380, w: 70, h: 20 }, { x: 2010, y: 420, w: 70, h: 20 },
    { x: 3560, y: 400, w: 70, h: 20 }, { x: 3720, y: 360, w: 70, h: 20 }
  ],
  movers: [{ id: 'm1', x: 3290, y: 440, w: 100, h: 20, axis: 'x', min: 3290, max: 3470, speed: 80, phase: 0 }],
  hidden: [{ id: 'b1', x: 650, y: GR, w: 350, h: 60, seal: 's1' }],
  doors: [door('door1', 2850, 's2'), door('door2', 4400, 's3')],
  stations: [
    { id: 's1', x: 350, title: 'Seal of the Frozen Diamond', time: 55, hint: 'The ice makes you slide — stop before the lectern, then press E.', unlock: 'A bridge of frost forms across the chasm!',
      map: mk([['A', 1, 6, 1, 2], ['A', 2, 5, 1, 4], ['A', 3, 4, 1, 6], ['A', 4, 5, 1, 4], ['A', 5, 6, 1, 2]]) },
    { id: 's2', x: 2350, title: 'Seal of the Twin Frosts', time: 48, hint: 'A triangle and a T. Mind the falling icicles while you walk up.', unlock: 'The ice wall shatters!',
      map: mk([['A', 1, 1, 1, 2], ['A', 2, 1, 1, 4], ['A', 3, 1, 1, 6], ['B', 5, 7, 1, 6], ['B', 6, 9, 3, 2]]) },
    { id: 's3', x: 4050, title: 'The Frozen Seal', time: 48, hint: 'A tiny square, a long L, and a block. Precision.', unlock: 'The last ice wall melts away!',
      map: mk([['A', 1, 2, 2, 2], ['B', 1, 7, 5, 1], ['B', 5, 7, 1, 5], ['C', 1, 10, 2, 3]]) }
  ],
  spikes: [{ x: 3150, y: GR, w: 60 }],
  stars: [
    { x: 500, y: 430 }, { x: 800, y: 430 }, { x: 1410, y: 400 }, { x: 1565, y: 360 }, { x: 1725, y: 400 }, { x: 1885, y: 340 }, { x: 2045, y: 380 },
    { x: 2300, y: 430 }, { x: 2600, y: 430 }, { x: 3100, y: 430 }, { x: 3595, y: 360 }, { x: 3755, y: 320 }, { x: 4200, y: 430 }, { x: 4550, y: 430 }
  ],
  vials: [{ x: 700, y: 430 }, { x: 2230, y: 430 }, { x: 3100, y: 430 }, { x: 3930, y: 430 }],
  blobs: [],
  drippers: [
    { x: 2450, period: 2.1, offset: 0, kind: 'ice' }, { x: 2600, period: 2.1, offset: 0.7, kind: 'ice' }, { x: 2750, period: 2.1, offset: 1.4, kind: 'ice' },
    { x: 1500, period: 2.6, offset: 0.4, kind: 'ice' }, { x: 4150, period: 2.1, offset: 0.2, kind: 'ice' }, { x: 4300, period: 2.1, offset: 1.1, kind: 'ice' }
  ],
  checkpoints: [{ x: 1020, y: 436 }, { x: 2220, y: 436 }, { x: 3020, y: 436 }, { x: 3920, y: 436 }],
  portal: { x: 4600, y: GR },
  tips: [
    { x: 40, text: 'Everything here is ice: you slide when you start and when you stop. Plan ahead.' },
    { x: 1250, text: 'Narrow frozen pages. Short, precise hops — and keep your speed under control.' },
    { x: 2300, text: 'Icicles fall from the ceiling. Wait for the shard to drop, then move.' },
    { x: 3300, text: 'A sliding ice floe, then two tiny ledges. Time it.' }
  ]
});

/* ------------------------- 7. THE SHATTERED DIMENSION ------------------------- */
window.CP.extra.push({
  id: 7, name: 'The Shattered Dimension', theme: 'islands',
  desc: 'The manuscript has broken into floating islands. Use teleport pads, vanishing pages and orbiting stones to reach the dual-target seals.',
  width: 4800, time: 230, inkRate: 0.6, tol: { cov: 0.87, spillMin: 2, spillPct: 0.15 },
  start: { x: 70, y: 430 },
  platforms: [
    ground(0, 450),
    { x: 900, y: 360, w: 400, h: 40 }, { x: 1810, y: 380, w: 380, h: 40 }, { x: 2350, y: 400, w: 350, h: 40 }, { x: 3300, y: 360, w: 420, h: 40 },
    { x: 3900, y: 440, w: 900, h: 60 }
  ],
  movers: [
    { id: 'c1', axis: 'circle', cx: 2900, cy: 380, r: 70, speed: 1.2, phase: 0, x: 0, y: 0, w: 110, h: 20 },
    { id: 'c2', axis: 'circle', cx: 3150, cy: 360, r: 70, speed: -1.3, phase: 0.5, x: 0, y: 0, w: 110, h: 20 }
  ],
  fades: [
    { x: 1360, y: 340, w: 90, h: 20, on: 2.6, off: 1.3, phase: 0 },
    { x: 1510, y: 310, w: 90, h: 20, on: 2.6, off: 1.3, phase: 0.3 },
    { x: 1660, y: 340, w: 90, h: 20, on: 2.6, off: 1.3, phase: 0.6 }
  ],
  teleports: [{ a: { x: 2130, y: 380 }, b: { x: 2420, y: 400 } }],
  hidden: [
    { id: 'hid1', x: 520, y: 440, w: 90, h: 20, seal: 's1' }, { id: 'hid2', x: 660, y: 400, w: 90, h: 20, seal: 's1' }, { id: 'hid3', x: 800, y: 360, w: 90, h: 20, seal: 's1' },
    { id: 'hp1', x: 3760, y: 400, w: 90, h: 20, seal: 's3' }
  ],
  doors: [],
  stations: [
    { id: 's1', x: 200, title: 'Seal of the First Shard', time: 50, hint: 'Two territories: a square and a staircase.', unlock: 'Shards of parchment assemble into a stair!',
      map: mk([['A', 1, 2, 3, 3], ['B', 4, 7, 1, 2], ['B', 5, 7, 1, 4], ['B', 6, 7, 1, 6]]) },
    { id: 's2', x: 1950, y: 380, title: 'Seal of the Drifting Page', time: 45, hint: 'Dual target: an arrowhead and a bar. After this, use the teleport pad.', unlock: 'The seal hums — the pad ahead is ready.',
      map: mk([['A', 1, 2, 1, 2], ['A', 2, 1, 1, 4], ['A', 3, 2, 1, 2], ['B', 5, 6, 3, 6]]) },
    { id: 's3', x: 3500, y: 360, title: 'The Shattered Seal', time: 45, hint: 'Two broken halves of one seal: an L and a mirrored L.', unlock: 'A last shard drifts into place.',
      map: mk([['A', 1, 1, 4, 1], ['A', 4, 1, 1, 4], ['B', 1, 12, 4, 1], ['B', 4, 9, 1, 4]]) }
  ],
  spikes: [{ x: 1050, y: 360, w: 60 }, { x: 2550, y: 400, w: 60 }, { x: 4150, y: 440, w: 60 }],
  stars: [
    { x: 565, y: 400 }, { x: 705, y: 360 }, { x: 845, y: 320 }, { x: 1100, y: 320 }, { x: 1405, y: 300 }, { x: 1555, y: 270 }, { x: 1705, y: 300 },
    { x: 2000, y: 340 }, { x: 2500, y: 360 }, { x: 2900, y: 280 }, { x: 3150, y: 260 }, { x: 3400, y: 320 }, { x: 3805, y: 360 }, { x: 4050, y: 400 }, { x: 4650, y: 400 }
  ],
  vials: [{ x: 1250, y: 320 }, { x: 1900, y: 340 }, { x: 3350, y: 320 }, { x: 4500, y: 400 }],
  blobs: [{ x1: 4250, x2: 4500, y: 440, speed: 70 }],
  drippers: [],
  checkpoints: [{ x: 960, y: 316, gy: 360 }, { x: 1840, y: 336, gy: 380 }, { x: 2380, y: 356, gy: 400 }, { x: 3320, y: 316, gy: 360 }, { x: 3930, y: 396, gy: 440 }],
  portal: { x: 4700, y: 440 },
  tips: [
    { x: 40, text: 'There is no solid ground here — only islands. Fall and you return to the last checkpoint.' },
    { x: 1320, text: 'These pages vanish and return. Hop across when the next one glows solid.' },
    { x: 1960, text: 'Step onto a glowing pad to teleport to its twin. Step off before using one again.' },
    { x: 2800, text: 'Orbiting stones carry you to the final island.' }
  ]
});

/* ------------------------- 8. THE LOST KINGDOM ------------------------- */
window.CP.extra.push({
  id: 8, name: 'The Lost Kingdom', theme: 'ruins',
  desc: 'Crumbling ruins guarded by moving blades and rotating stones. Four connected seals, each dormant until the last is stamped. The clock is short.',
  width: 5400, time: 235, inkRate: 0.65, tol: { cov: 0.88, spillMin: 2, spillPct: 0.14 },
  start: { x: 70, y: 430 },
  platforms: [
    ground(0, 800), ground(1300, 900), ground(3000, 700), ground(4300, 1100),
    { x: 3150, y: 400, w: 70, h: 20 }, { x: 3300, y: 340, w: 70, h: 20 }, { x: 3450, y: 400, w: 70, h: 20 }
  ],
  movers: [
    { id: 'c1', axis: 'circle', cx: 2350, cy: 420, r: 60, speed: 1.6, phase: 0, x: 0, y: 0, w: 100, h: 20 },
    { id: 'c2', axis: 'circle', cx: 2600, cy: 380, r: 70, speed: -1.8, phase: 0.5, x: 0, y: 0, w: 100, h: 20 },
    { id: 'c3', axis: 'circle', cx: 2850, cy: 420, r: 60, speed: 1.6, phase: 0.25, x: 0, y: 0, w: 100, h: 20 },
    { id: 'm1', x: 3740, y: 440, w: 100, h: 20, axis: 'x', min: 3740, max: 3900, speed: 100, phase: 0 }
  ],
  fades: [
    { x: 4000, y: 420, w: 90, h: 20, on: 2.2, off: 1.2, phase: 0 },
    { x: 4140, y: 380, w: 90, h: 20, on: 2.2, off: 1.2, phase: 0.5 }
  ],
  hidden: [{ id: 'bridge', x: 800, y: GR, w: 500, h: 60, seal: 's2' }],
  doors: [door('door0', 600, 's1'), door('door1', 2120, 's3'), door('door2', 3550, 's4')],
  stations: [
    { id: 's1', x: 250, title: 'The Lost Gate', time: 40, hint: 'The first of four connected seals: the base of a ruined crown.', unlock: 'The sealed gate of the kingdom opens.',
      map: mk([['A', 6, 2, 2, 10]]) },
    { id: 's2', x: 700, title: 'The Twin Towers', time: 34, hint: 'Dormant until the gate seal woke it. Two towers rise from the ruin.', unlock: 'A road of old parchment crosses the chasm.', requires: 's1',
      map: mk([['A', 2, 2, 3, 3], ['B', 2, 9, 3, 3]]) },
    { id: 's3', x: 1380, title: 'The Three Jewels', time: 32, hint: 'Three small jewels of the crown. Be exact: they are tiny.', unlock: 'The great portcullis lifts.', requires: 's2',
      map: mk([['A', 3, 2, 2, 2], ['B', 3, 6, 2, 2], ['C', 3, 10, 2, 2]]) },
    { id: 's4', x: 3200, title: 'The Crown Seal', time: 36, hint: 'The last seal, stamped in order: A, B, then C.', unlock: 'The kingdom’s final gate falls.', requires: 's3', ordered: true,
      map: mk([['A', 0, 2, 4, 1], ['A', 3, 2, 1, 4], ['B', 0, 10, 4, 1], ['B', 3, 8, 1, 3], ['C', 6, 4, 2, 6]]) }
  ],
  spikes: [{ x: 1650, y: GR, w: 60 }, { x: 4700, y: GR, w: 80 }, { x: 5050, y: GR, w: 60 }],
  saws: [
    { x1: 1500, y1: 290, x2: 1500, y2: 450, speed: 120, r: 22, phase: 0 },
    { x1: 1800, y1: 290, x2: 1800, y2: 450, speed: 120, r: 22, phase: 0.5 },
    { x1: 1900, y1: 458, x2: 2060, y2: 458, speed: 140, r: 22, phase: 0 },
    { x1: 3640, y1: 290, x2: 3640, y2: 450, speed: 130, r: 22, phase: 0.3 }
  ],
  stars: [
    { x: 150, y: 430 }, { x: 450, y: 430 }, { x: 900, y: 430 }, { x: 1100, y: 430 }, { x: 1700, y: 400 }, { x: 2350, y: 340 }, { x: 2600, y: 290 }, { x: 2850, y: 340 },
    { x: 3185, y: 360 }, { x: 3335, y: 300 }, { x: 3485, y: 360 }, { x: 3800, y: 395 }, { x: 4045, y: 380 }, { x: 4185, y: 340 }, { x: 4500, y: 430 }, { x: 5100, y: 430 }
  ],
  vials: [{ x: 700, y: 430 }, { x: 1330, y: 430 }, { x: 3060, y: 430 }, { x: 4320, y: 430 }, { x: 5000, y: 430 }],
  blobs: [{ x1: 4400, x2: 4650, y: GR, speed: 75 }, { x1: 4800, x2: 5000, y: GR, speed: 80 }],
  drippers: [],
  checkpoints: [{ x: 660, y: 436 }, { x: 1320, y: 436 }, { x: 3020, y: 436 }, { x: 4320, y: 436 }],
  portal: { x: 5300, y: GR },
  tips: [
    { x: 40, text: 'Four connected seals. Each stays dormant until the one before it is stamped.' },
    { x: 1350, text: 'Moving blades guard the road. Cross at the gaps in their rhythm.' },
    { x: 2230, text: 'Rotating stones carry you across. They never stop turning.' },
    { x: 3050, text: 'The final seal is ordered and the clock is short.' }
  ]
});
})();
