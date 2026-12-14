/* =====================================================================
   levels3.js — Chapters 3, 4 and 5
   Level schema is the same as levels 1-2 in game.js, plus optional:
     theme, ice, fades[], teleports[], saws[], guardian, station.y / station.requires / station.ordered,
     movers with axis 'circle' {cx, cy, r, speed}, drippers with kind 'ice', checkpoints with gy.
   ===================================================================== */
(() => {
const mk = window.CP.mk, GR = 480;
const ground = (x, w) => ({ x, y: GR, w, h: 60 });
const door = (id, x, seal) => ({ id, x, y: 170, w: 30, h: 310, seal });

/* ------------------------- 3. THE INKFALL CAVERNS ------------------------- */
window.CP.extra.push({
  id: 3, name: 'The Inkfall Caverns', theme: 'cave',
  desc: 'A dark underground cave. Ink rains from the ceiling, pages blink in and out of existence, and the seals take real shapes.',
  width: 4300, time: 190, inkRate: 0.5, tol: { cov: 0.85, spillMin: 2, spillPct: 0.18 },
  start: { x: 70, y: 430 },
  platforms: [
    ground(0, 640), ground(930, 1420), ground(2950, 1350),
    { x: 1180, y: 390, w: 110, h: 20 }, { x: 1380, y: 340, w: 110, h: 20 },
    { x: 3250, y: 390, w: 110, h: 20 }, { x: 3600, y: 380, w: 120, h: 20 }
  ],
  movers: [],
  fades: [
    { x: 650, y: 440, w: 100, h: 20, on: 2.6, off: 1.4, phase: 0 },
    { x: 790, y: 440, w: 100, h: 20, on: 2.6, off: 1.4, phase: 0.5 },
    { x: 2380, y: 440, w: 90, h: 20, on: 2.4, off: 1.2, phase: 0 },
    { x: 2530, y: 400, w: 90, h: 20, on: 2.4, off: 1.2, phase: 0.33 },
    { x: 2680, y: 440, w: 90, h: 20, on: 2.4, off: 1.2, phase: 0.66 },
    { x: 2830, y: 400, w: 90, h: 20, on: 2.4, off: 1.2, phase: 0.1 }
  ],
  hidden: [], doors: [door('door1', 1650, 's1'), door('door2', 3400, 's2')],
  stations: [
    { id: 's1', x: 1100, title: 'Seal of the Cross', time: 50, hint: 'A cross-shaped territory. Follow its arms — a plain circle will spill too far.', unlock: 'The first stone gate grinds open!',
      map: mk([['A', 1, 6, 5, 1], ['A', 3, 4, 1, 5]]) },
    { id: 's2', x: 3100, title: 'Seal of the Twin Veins', time: 45, hint: 'An L and a T. Trace each in its own loop.', unlock: 'The second gate crumbles to ink!',
      map: mk([['A', 1, 2, 4, 1], ['A', 4, 2, 1, 4], ['B', 2, 8, 1, 5], ['B', 3, 10, 3, 1]]) },
    { id: 's3', x: 3800, title: 'The Deep Seal', time: 50, hint: 'Three territories, one of them a staggered S. Hug the steps.', unlock: 'The way to the portal is clear.',
      map: mk([['A', 1, 1, 2, 4], ['A', 3, 3, 2, 4], ['B', 6, 8, 2, 5], ['C', 1, 10, 3, 2]]) }
  ],
  spikes: [{ x: 1450, y: GR, w: 60 }, { x: 1570, y: GR, w: 60 }, { x: 2150, y: GR, w: 60 }, { x: 2250, y: GR, w: 60 }, { x: 3250, y: GR, w: 60 }, { x: 3700, y: GR, w: 60 }],
  stars: [
    { x: 700, y: 395 }, { x: 1000, y: 430 }, { x: 1235, y: 350 }, { x: 1435, y: 300 }, { x: 1750, y: 430 }, { x: 2100, y: 430 },
    { x: 2425, y: 395 }, { x: 2735, y: 395 }, { x: 3300, y: 350 }, { x: 3660, y: 340 }, { x: 3950, y: 430 }
  ],
  vials: [{ x: 1050, y: 430 }, { x: 2300, y: 430 }, { x: 3000, y: 430 }],
  blobs: [{ x1: 1700, x2: 1960, y: GR, speed: 65 }, { x1: 3450, x2: 3650, y: GR, speed: 70 }],
  drippers: [
    { x: 1200, period: 2.4, offset: 0 }, { x: 1500, period: 2.6, offset: 0.8 }, { x: 1760, period: 2.2, offset: 1.4 }, { x: 2000, period: 2.5, offset: 0.3 },
    { x: 2200, period: 2.3, offset: 1.1 }, { x: 2480, period: 2.4, offset: 0.6 }, { x: 2780, period: 2.2, offset: 1.5 }, { x: 3150, period: 2.6, offset: 0.2 },
    { x: 3550, period: 2.3, offset: 1 }, { x: 3800, period: 2.4, offset: 0.5 }
  ],
  checkpoints: [{ x: 960, y: 436 }, { x: 1710, y: 436 }, { x: 2970, y: 436 }, { x: 3450, y: 436 }],
  portal: { x: 4180, y: GR },
  tips: [
    { x: 380, text: 'These pages blink out and return — wait for the next one to solidify, then leap.' },
    { x: 1000, text: 'The cave drips ink. Watch a blot swell, then slip past it.' },
    { x: 2300, text: 'A longer crossing of fading pages. Keep moving; they warn you by flickering.' },
    { x: 3050, text: 'The seals are getting complicated. Stay inside the lines.' }
  ]
});

/* ------------------------- 4. THE CLOCKWORK LIBRARY ------------------------- */
window.CP.extra.push({
  id: 4, name: 'The Clockwork Library', theme: 'gears',
  desc: 'Giant gears turn behind the shelves. Ride rotating platforms and mechanical lifts, and beat the clock on every seal.',
  width: 4700, time: 200, inkRate: 0.55, tol: { cov: 0.85, spillMin: 2, spillPct: 0.15 },
  start: { x: 70, y: 430 },
  platforms: [ground(0, 520), ground(1000, 1200), ground(3000, 1000), ground(4350, 350)],
  movers: [
    { id: 'c1', axis: 'circle', cx: 640, cy: 440, r: 60, speed: 1.3, phase: 0, x: 0, y: 0, w: 110, h: 20 },
    { id: 'c2', axis: 'circle', cx: 860, cy: 420, r: 70, speed: 1.3, phase: 0.5, x: 0, y: 0, w: 110, h: 20 },
    { id: 'm1', x: 2230, y: 440, w: 110, h: 20, axis: 'x', min: 2230, max: 2380, speed: 90, phase: 0 },
    { id: 'v1', x: 2480, y: 330, w: 100, h: 20, axis: 'y', min: 260, max: 420, speed: 70, phase: 0.4 },
    { id: 'c3', axis: 'circle', cx: 2700, cy: 400, r: 60, speed: -1.5, phase: 0, x: 0, y: 0, w: 100, h: 20 },
    { id: 'm2', x: 2820, y: 440, w: 110, h: 20, axis: 'x', min: 2820, max: 2890, speed: 60, phase: 0 }
  ],
  hidden: [{ id: 'bridge', x: 4000, y: GR, w: 350, h: 60, seal: 's3' }],
  doors: [door('door1', 1700, 's1'), door('door2', 3550, 's2')],
  stations: [
    { id: 's1', x: 1150, title: 'Seal of the Stair Gear', time: 38, hint: 'A staircase of cells. Trace its steps before the pendulum stops.', unlock: 'The brass gate lifts!',
      map: mk([['A', 2, 3, 1, 2], ['A', 3, 3, 1, 4], ['A', 4, 3, 1, 6], ['A', 5, 3, 1, 8]]) },
    { id: 's2', x: 3150, title: 'Seal of the Twin Cogs', time: 34, hint: 'A square cog and an upright T. Quickly now.', unlock: 'The second gate unwinds!',
      map: mk([['A', 1, 2, 3, 3], ['B', 5, 8, 2, 5], ['B', 3, 10, 2, 1]]) },
    { id: 's3', x: 3800, title: 'The Escapement Seal', time: 32, hint: 'An L and a zig-zag. Seal them both to lower the bridge.', unlock: 'The bridge of gears lowers into place!',
      map: mk([['A', 1, 1, 3, 5], ['B', 5, 6, 2, 4], ['B', 3, 8, 2, 4]]) }
  ],
  spikes: [{ x: 1750, y: GR, w: 80 }, { x: 3400, y: GR, w: 60 }],
  saws: [
    { x1: 1300, y1: 458, x2: 1520, y2: 458, speed: 110, r: 22, phase: 0 },
    { x1: 1860, y1: 458, x2: 2060, y2: 458, speed: 130, r: 22, phase: 0.5 },
    { x1: 3300, y1: 290, x2: 3300, y2: 450, speed: 120, r: 22, phase: 0 },
    { x1: 3690, y1: 290, x2: 3690, y2: 450, speed: 110, r: 22, phase: 0.6 }
  ],
  stars: [
    { x: 650, y: 330 }, { x: 860, y: 290 }, { x: 1100, y: 430 }, { x: 1410, y: 380 }, { x: 1960, y: 380 }, { x: 2290, y: 395 },
    { x: 2535, y: 225 }, { x: 2750, y: 320 }, { x: 2870, y: 395 }, { x: 3200, y: 420 }, { x: 3450, y: 420 }, { x: 3900, y: 420 }
  ],
  vials: [{ x: 1050, y: 430 }, { x: 2100, y: 430 }, { x: 3050, y: 430 }],
  blobs: [], drippers: [],
  checkpoints: [{ x: 1020, y: 436 }, { x: 2150, y: 436 }, { x: 3030, y: 436 }, { x: 4380, y: 436 }],
  portal: { x: 4600, y: GR },
  tips: [
    { x: 360, text: 'Rotating pages! Step on when one swings low; hop between them as they orbit.' },
    { x: 1100, text: 'Time-sensitive seals: the pendulum in the corner is the puzzle clock.' },
    { x: 1250, text: 'Blades patrol the floor. Jump the blade, not the gap.' },
    { x: 2210, text: 'Mechanical lifts and orbiting pages. Mind the long drop below.' },
    { x: 3280, text: 'Blades slide up and down this gate. Pass under when it is high.' }
  ]
});

/* ------------------------- 5. THE CRIMSON SEAL FORTRESS ------------------------- */
window.CP.extra.push({
  id: 5, name: 'The Crimson Seal Fortress', theme: 'fortress',
  desc: 'A red castle of locked gates and hidden pathways. Four seals, sentry blades and a long, unforgiving battlement run.',
  width: 5200, time: 225, inkRate: 0.6, tol: { cov: 0.87, spillMin: 2, spillPct: 0.16 },
  start: { x: 70, y: 430 },
  platforms: [
    ground(0, 760), ground(1300, 1000), ground(3650, 1550),
    { x: 2360, y: 420, w: 90, h: 20 }, { x: 2540, y: 360, w: 80, h: 20 }, { x: 2740, y: 300, w: 80, h: 20 }, { x: 2950, y: 280, w: 70, h: 20 },
    { x: 3200, y: 300, w: 80, h: 20 }, { x: 3420, y: 340, w: 80, h: 20 }, { x: 3560, y: 400, w: 80, h: 20 }
  ],
  movers: [],
  hidden: [
    { id: 'h1', x: 820, y: 430, w: 110, h: 20, seal: 's1' }, { id: 'h2', x: 990, y: 380, w: 110, h: 20, seal: 's1' }, { id: 'h3', x: 1160, y: 430, w: 110, h: 20, seal: 's1' }
  ],
  doors: [door('door1', 2000, 's2'), door('door2', 4300, 's3'), door('door3', 4850, 's4')],
  stations: [
    { id: 's1', x: 300, title: 'Seal of the Hidden Stair', time: 55, hint: 'This seal reveals a hidden pathway across the pit.', unlock: 'Stepping pages shimmer into being over the pit!',
      map: mk([['A', 2, 2, 5, 2], ['A', 2, 4, 2, 6]]) },
    { id: 's2', x: 1500, title: 'Seal of the First Gate', time: 50, hint: 'A square, and a U-shape. Keep out of the U’s hollow.', unlock: 'The first portcullis rises!',
      map: mk([['A', 1, 1, 3, 3], ['B', 4, 5, 3, 1], ['B', 4, 10, 3, 1], ['B', 7, 5, 1, 6]]) },
    { id: 's3', x: 3800, title: 'Seal of the Three Banners', time: 50, hint: 'Three territories: two small, one broad.', unlock: 'The second portcullis rises!',
      map: mk([['A', 1, 1, 2, 3], ['B', 1, 6, 2, 3], ['C', 5, 3, 3, 6]]) },
    { id: 's4', x: 4450, title: 'The Crimson Seal', time: 52, hint: 'The final seal must be stamped in order: A, then B, then C.', unlock: 'The last gate is open!', ordered: true,
      map: mk([['A', 0, 4, 5, 1], ['A', 2, 2, 1, 5], ['B', 1, 9, 3, 4], ['C', 6, 2, 2, 10]]) }
  ],
  spikes: [{ x: 1380, y: GR, w: 60 }, { x: 4020, y: GR, w: 60 }, { x: 4140, y: GR, w: 60 }],
  saws: [
    { x1: 1650, y1: 458, x2: 1850, y2: 458, speed: 120, r: 22, phase: 0 },
    { x1: 2850, y1: 230, x2: 2850, y2: 420, speed: 100, r: 20, phase: 0 },
    { x1: 3340, y1: 230, x2: 3340, y2: 420, speed: 110, r: 20, phase: 0.5 },
    { x1: 4550, y1: 458, x2: 4780, y2: 458, speed: 150, r: 22, phase: 0.3 }
  ],
  stars: [
    { x: 875, y: 390 }, { x: 1045, y: 340 }, { x: 1215, y: 390 }, { x: 1700, y: 410 }, { x: 2150, y: 430 }, { x: 2405, y: 380 }, { x: 2580, y: 320 },
    { x: 2780, y: 260 }, { x: 2985, y: 240 }, { x: 3240, y: 260 }, { x: 3460, y: 300 }, { x: 3950, y: 430 }, { x: 4600, y: 410 }, { x: 5000, y: 430 }
  ],
  vials: [{ x: 650, y: 430 }, { x: 2200, y: 430 }, { x: 3720, y: 430 }, { x: 4960, y: 430 }],
  blobs: [{ x1: 3900, x2: 4250, y: GR, speed: 80 }],
  drippers: [],
  checkpoints: [{ x: 1320, y: 436 }, { x: 2290, y: 436 }, { x: 3200, y: 250, gy: 300 }, { x: 3680, y: 436 }, { x: 4380, y: 436 }],
  portal: { x: 5100, y: GR },
  tips: [
    { x: 40, text: 'Four seals guard this fortress. The first reveals a hidden path across the pit.' },
    { x: 1330, text: 'Portcullis ahead. Only its seal will lift it.' },
    { x: 2330, text: 'The battlements: precise jumps, and a double-jump for the wide gaps.' },
    { x: 2800, text: 'Sentry blades patrol the gaps — time your leap between passes.' },
    { x: 4350, text: 'The final seal is ordered. Stamp the territories A, B, C in that order.' }
  ]
});
})();
