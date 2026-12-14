/* =====================================================================
   levels9.js — Chapters 9 and 10
   ===================================================================== */
(() => {
const mk = window.CP.mk, GR = 480;
const ground = (x, w, extra) => Object.assign({ x, y: GR, w, h: 60 }, extra || {});
const door = (id, x, seal) => ({ id, x, y: 170, w: 30, h: 310, seal });

/* ------------------------- 9. THE INFINITE MANUSCRIPT ------------------------- */
window.CP.extra.push({
  id: 9, name: 'The Infinite Manuscript', theme: 'infinite',
  desc: 'The page never ends. Brutal platforming, intricate seal outlines, ink that fades almost twice as fast, five seals and only two checkpoints.',
  width: 6200, time: 270, inkRate: 0.85, tol: { cov: 0.88, spillMin: 2, spillPct: 0.12 },
  start: { x: 70, y: 430 },
  platforms: [
    ground(0, 500), ground(1100, 600), ground(2460, 740), ground(3900, 800), ground(5300, 900),
    { x: 4760, y: 430, w: 60, h: 20 }, { x: 4900, y: 390, w: 60, h: 20 }, { x: 5040, y: 350, w: 60, h: 20 }, { x: 5180, y: 390, w: 60, h: 20 }
  ],
  movers: [
    { id: 'c1', axis: 'circle', cx: 1850, cy: 420, r: 60, speed: 1.5, phase: 0, x: 0, y: 0, w: 100, h: 20 },
    { id: 'c2', axis: 'circle', cx: 2060, cy: 380, r: 70, speed: -1.7, phase: 0.5, x: 0, y: 0, w: 100, h: 20 },
    { id: 'c3', axis: 'circle', cx: 2300, cy: 420, r: 60, speed: 1.6, phase: 0.2, x: 0, y: 0, w: 100, h: 20 },
    { id: 'm1', x: 3230, y: 440, w: 100, h: 20, axis: 'x', min: 3230, max: 3380, speed: 110, phase: 0 }
  ],
  fades: [
    { x: 540, y: 450, w: 80, h: 20, on: 2.0, off: 1.4, phase: 0 },
    { x: 690, y: 410, w: 70, h: 20, on: 2.0, off: 1.4, phase: 0.3 },
    { x: 840, y: 450, w: 70, h: 20, on: 2.0, off: 1.4, phase: 0.6 },
    { x: 990, y: 410, w: 70, h: 20, on: 2.0, off: 1.4, phase: 0.9 },
    { x: 3450, y: 400, w: 70, h: 20, on: 1.8, off: 1.4, phase: 0 },
    { x: 3600, y: 360, w: 70, h: 20, on: 1.8, off: 1.4, phase: 0.4 },
    { x: 3750, y: 400, w: 70, h: 20, on: 1.8, off: 1.4, phase: 0.8 }
  ],
  hidden: [],
  doors: [door('door0', 420, 's1'), door('door1', 1650, 's2'), door('door2', 3050, 's3'), door('door3', 4500, 's4'), door('door4', 5800, 's5')],
  stations: [
    { id: 's1', x: 250, title: 'The First Page', time: 45, hint: 'A deep U. Dip into the hollow — the ink is already fading fast.', unlock: 'The first gate cracks open.',
      map: mk([['A', 2, 3, 5, 1], ['A', 2, 9, 5, 1], ['A', 6, 3, 1, 7]]) },
    { id: 's2', x: 1150, title: 'The Second Page', time: 42, hint: 'A zig-zag and a hooked bar.', unlock: 'The second gate cracks open.',
      map: mk([['A', 1, 1, 1, 4], ['A', 2, 4, 1, 4], ['B', 5, 2, 3, 3], ['B', 7, 5, 1, 4]]) },
    { id: 's3', x: 2600, title: 'The Third Page', time: 45, hint: 'Ordered: an H, a staggered pair, then a bar.', unlock: 'The third gate cracks open.', ordered: true,
      map: mk([['A', 1, 1, 5, 1], ['A', 1, 4, 5, 1], ['A', 3, 1, 1, 4], ['B', 1, 8, 3, 2], ['B', 4, 10, 3, 2], ['C', 8, 6, 1, 6]]) },
    { id: 's4', x: 4000, title: 'The Fourth Page', time: 45, hint: 'Ordered: an S, a long hook, a base.', unlock: 'The fourth gate cracks open.', ordered: true,
      map: mk([['A', 1, 2, 2, 3], ['A', 3, 4, 2, 3], ['B', 1, 9, 6, 1], ['B', 6, 9, 1, 4], ['C', 6, 1, 2, 5]]) },
    { id: 's5', x: 5400, title: 'The Infinite Seal', time: 50, hint: 'The last page. Ordered: a cross, a T, then the long base.', unlock: 'The last gate opens. The portal is near.', ordered: true,
      map: mk([['A', 1, 5, 5, 1], ['A', 3, 3, 1, 5], ['B', 0, 9, 1, 5], ['B', 1, 11, 3, 1], ['C', 7, 2, 2, 4], ['C', 8, 6, 1, 5]]) }
  ],
  spikes: [{ x: 4100, y: GR, w: 60 }, { x: 1400, y: GR, w: 60 }],
  saws: [
    { x1: 1280, y1: 290, x2: 1280, y2: 450, speed: 140, r: 22, phase: 0 },
    { x1: 1450, y1: 458, x2: 1620, y2: 458, speed: 160, r: 22, phase: 0.4 },
    { x1: 2850, y1: 290, x2: 2850, y2: 450, speed: 140, r: 22, phase: 0.2 },
    { x1: 4220, y1: 290, x2: 4220, y2: 450, speed: 140, r: 22, phase: 0 },
    { x1: 4360, y1: 290, x2: 4360, y2: 450, speed: 140, r: 22, phase: 0.5 },
    { x1: 5000, y1: 290, x2: 5000, y2: 440, speed: 120, r: 20, phase: 0 }
  ],
  stars: [
    { x: 580, y: 410 }, { x: 880, y: 410 }, { x: 1500, y: 410 }, { x: 1850, y: 330 }, { x: 2060, y: 280 }, { x: 2300, y: 330 }, { x: 2700, y: 430 }, { x: 3000, y: 430 },
    { x: 3280, y: 395 }, { x: 3485, y: 360 }, { x: 3635, y: 320 }, { x: 3785, y: 360 }, { x: 4290, y: 430 }, { x: 4790, y: 390 }, { x: 5210, y: 350 }, { x: 5950, y: 430 }
  ],
  vials: [{ x: 400, y: 430 }, { x: 1600, y: 430 }, { x: 2520, y: 430 }, { x: 3100, y: 430 }, { x: 3960, y: 430 }, { x: 4420, y: 430 }, { x: 5700, y: 430 }],
  blobs: [{ x1: 2650, x2: 2800, y: GR, speed: 80 }, { x1: 5500, x2: 5700, y: GR, speed: 85 }],
  drippers: [{ x: 2700, period: 2.0, offset: 0 }, { x: 2950, period: 2.0, offset: 0.9 }, { x: 5600, period: 2.0, offset: 0.4 }, { x: 5900, period: 2.0, offset: 1.3 }],
  checkpoints: [{ x: 1120, y: 436 }, { x: 3920, y: 436 }],
  portal: { x: 6100, y: GR },
  tips: [
    { x: 40, text: 'The ink fades almost twice as fast here. Grab every vial you see.' },
    { x: 1130, text: 'Only two checkpoints in this chapter. Choose your risks.' },
    { x: 4700, y: 0, text: 'Narrow pages with a blade between them. One clean jump at a time.' }
  ]
});

/* ------------------------- 10. THE FINAL PLANIMETER ------------------------- */
window.CP.extra.push({
  id: 10, name: 'The Final Planimeter', theme: 'grand',
  desc: 'The grand finale. Every mechanic returns: fading pages, ice, orbiting stones, blades, teleport pads and ordered seals. Then the Guardian awaits.',
  width: 6600, time: 330, inkRate: 0.7, tol: { cov: 0.88, spillMin: 2, spillPct: 0.13 },
  start: { x: 70, y: 430 },
  platforms: [
    ground(0, 600), ground(1130, 770, { ice: true }), ground(2700, 800), ground(4100, 600),
    { x: 5000, y: 380, w: 400, h: 40 },
    ground(5740, 860),
    { x: 6050, y: 390, w: 100, h: 20 }, { x: 6300, y: 390, w: 100, h: 20 }
  ],
  movers: [
    { id: 'c1', axis: 'circle', cx: 2000, cy: 420, r: 60, speed: 1.4, phase: 0, x: 0, y: 0, w: 100, h: 20 },
    { id: 'm1', x: 2150, y: 420, w: 100, h: 20, axis: 'x', min: 2150, max: 2290, speed: 80, phase: 0 },
    { id: 'v1', x: 2430, y: 340, w: 90, h: 20, axis: 'y', min: 270, max: 420, speed: 70, phase: 0.4 },
    { id: 'c2', axis: 'circle', cx: 2620, cy: 400, r: 60, speed: -1.5, phase: 0, x: 0, y: 0, w: 100, h: 20 }
  ],
  fades: [
    { x: 650, y: 440, w: 90, h: 20, on: 2.4, off: 1.3, phase: 0 },
    { x: 810, y: 410, w: 90, h: 20, on: 2.4, off: 1.3, phase: 0.33 },
    { x: 970, y: 440, w: 90, h: 20, on: 2.4, off: 1.3, phase: 0.66 },
    { x: 5450, y: 400, w: 90, h: 20, on: 2.2, off: 1.2, phase: 0 },
    { x: 5600, y: 440, w: 90, h: 20, on: 2.2, off: 1.2, phase: 0.5 }
  ],
  teleports: [{ a: { x: 4600, y: GR }, b: { x: 5100, y: 380 } }],
  hidden: [{ id: 'bridge', x: 3500, y: GR, w: 600, h: 60, seal: 's3' }],
  doors: [door('door1', 520, 's1'), door('door2', 1750, 's2'), door('door4', 5800, 's4')],
  stations: [
    { id: 's1', x: 250, title: 'Seal of the Beginning', time: 50, hint: 'Ordered: the L first, then the block.', unlock: 'The first gate opens.', ordered: true,
      map: mk([['A', 1, 2, 4, 1], ['A', 1, 2, 1, 4], ['B', 5, 6, 3, 6]]) },
    { id: 's2', x: 1250, title: 'Seal of the Ice Court', time: 45, hint: 'Three small marks. You will slide — stop first.', unlock: 'The second gate opens.',
      map: mk([['A', 1, 2, 2, 2], ['B', 1, 9, 2, 2], ['C', 6, 5, 2, 4]]) },
    { id: 's3', x: 3350, title: 'Seal of the Long Bridge', time: 48, hint: 'Ordered: S, then T, then the bar. A bridge of light will follow.', unlock: 'A bridge of golden light spans the final chasm!', ordered: true,
      map: mk([['A', 1, 1, 2, 4], ['A', 3, 3, 2, 4], ['B', 1, 9, 5, 1], ['B', 3, 9, 1, 4], ['C', 7, 3, 1, 8]]) },
    { id: 's4', x: 5250, y: 380, title: 'The Final Planimeter', time: 55, hint: 'Ordered, three stages: the cross, the U, then the great base.', unlock: 'The Guardian’s gate swings open.', ordered: true,
      map: mk([['A', 0, 3, 5, 1], ['A', 2, 1, 1, 5], ['B', 1, 8, 4, 1], ['B', 1, 12, 4, 1], ['B', 4, 8, 1, 5], ['C', 7, 2, 2, 9]]) }
  ],
  spikes: [{ x: 4300, y: GR, w: 60 }, { x: 3000, y: GR, w: 60 }],
  saws: [
    { x1: 2900, y1: 290, x2: 2900, y2: 450, speed: 130, r: 22, phase: 0 },
    { x1: 3150, y1: 290, x2: 3150, y2: 450, speed: 130, r: 22, phase: 0.5 },
    { x1: 1500, y1: 458, x2: 1680, y2: 458, speed: 100, r: 22, phase: 0 }
  ],
  stars: [
    { x: 150, y: 430 }, { x: 695, y: 400 }, { x: 855, y: 370 }, { x: 1015, y: 400 }, { x: 1400, y: 430 }, { x: 2000, y: 340 }, { x: 2200, y: 380 },
    { x: 2475, y: 260 }, { x: 2620, y: 320 }, { x: 3000, y: 430 }, { x: 3700, y: 430 }, { x: 4400, y: 430 }, { x: 5200, y: 330 }, { x: 5495, y: 360 }, { x: 6100, y: 340 }, { x: 6350, y: 340 }
  ],
  vials: [{ x: 400, y: 430 }, { x: 1180, y: 430 }, { x: 2720, y: 430 }, { x: 3600, y: 430 }, { x: 4150, y: 430 }, { x: 5800, y: 430 }],
  blobs: [{ x1: 4200, x2: 4450, y: GR, speed: 80 }, { x1: 3200, x2: 3400, y: GR, speed: 75 }],
  drippers: [
    { x: 1300, period: 2.1, offset: 0, kind: 'ice' }, { x: 1450, period: 2.1, offset: 0.8, kind: 'ice' }, { x: 1620, period: 2.1, offset: 1.4, kind: 'ice' },
    { x: 2800, period: 2.2, offset: 0.4 }, { x: 3050, period: 2.2, offset: 1.2 }
  ],
  checkpoints: [{ x: 1140, y: 436 }, { x: 2720, y: 436 }, { x: 4120, y: 436 }, { x: 5020, y: 336, gy: 380 }, { x: 5760, y: 436 }],
  portal: { x: 6540, y: GR },
  guardian: { x1: 5880, x2: 6560, gy: GR, hp: 3 },
  tips: [
    { x: 40, text: 'The final chapter. Everything you have learned comes back, then the Guardian.' },
    { x: 1150, text: 'Ice again — and falling icicles. Slow down at the lectern.' },
    { x: 4560, text: 'Step onto the glowing pad to cross to the floating island.' },
    { x: 5750, text: 'The Guardian slams down and goes dizzy. Strike it from above three times.' }
  ]
});
})();
