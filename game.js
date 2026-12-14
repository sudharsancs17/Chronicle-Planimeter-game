/* =====================================================================
   CHRONICLE PLANIMETER  —  game.js
   2D platformer / puzzle. Pure HTML5 Canvas + vanilla JavaScript.

   Sections
     1. Constants & helpers
     2. Sound (WebAudio synth, no assets)
     3. Level data (2 levels + planimeter puzzle maps)
     4. Sprites / procedural art caches
     5. Game state & level loading
     6. Input
     7. World update (physics, collisions, hazards, pickups)
     8. Planimeter puzzle (tracing, area calculation, seal logic)
     9. Rendering (background, world, player, puzzle overlay)
    10. UI wiring (menus, HUD, screens)
    11. Main loop
   ===================================================================== */
(() => {
'use strict';

/* ===================================================================
   1. CONSTANTS & HELPERS
   =================================================================== */
const W = 960, H = 540;
const STEP = 1 / 120;                 // fixed physics step
const GROUND_Y = 480;
const PHYS = {
  gravity: 1750, maxFall: 920, runSpeed: 250,
  accelGround: 2800, accelAir: 1800, friction: 3200,
  jumpV: -640, doubleJumpV: -580, coyote: 0.1, buffer: 0.12
};
const PW = 26, PH = 42;               // player size
const GRID = { cols: 14, rows: 9, cell: 40, x: 200, y: 124 };
const CLOSE_DIST = 60;                // how close the trace end must be to its start
const TARGET_COLORS = { A: [222, 150, 24], B: [46, 112, 214], C: [192, 36, 74] };
const SERIF = '"Palatino Linotype","Book Antiqua",Palatino,Georgia,serif';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function rr(g, x, y, w, h, r) {       // rounded-rect path
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }

const canvas = $('game');
const ctx = canvas.getContext('2d');
const wrap = $('wrap');

/* ===================================================================
   2. SOUND — tiny WebAudio synthesiser
   =================================================================== */
const Sound = (() => {
  let ac = null, master = null, enabled = true, noiseBuf = null, musicTimer = null, ambTimer = null;
  let pitch = 1, padOscs = [], padLp = null, arpI = 0;
  let mt = { root: 55, pad: [0, 7, 12, 19], scale: [0, 3, 5, 7, 10, 12, 15, 17], wave: 'sine', every: 1700, p: 0.7, amb: 'none', pitch: 1, vol: 0.035 };
  const semi = (root, n) => root * Math.pow(2, n / 12);
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = enabled ? 0.55 : 0; master.connect(ac.destination);
      const len = ac.sampleRate; noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      startMusic();
    } catch (e) { ac = null; }
  }
  function tone(f, d, type = 'sine', v = 0.15, to = null, delay = 0) {
    if (!ac || !enabled) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    f *= pitch; if (to) to *= pitch;                    // each chapter shifts the pitch of every sound effect
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.05);
  }
  function noise(d, v = 0.2, freq = 1000, type = 'lowpass', delay = 0) {
    if (!ac || !enabled) return;
    const t = ac.currentTime + delay;
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + d + 0.05);
  }
  function startMusic() {
    // soft drone pad
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; padLp = lp;
    const pad = ac.createGain(); pad.gain.value = 0.05; lp.connect(pad); pad.connect(master);
    padOscs = [0, 1, 2, 3].map(i => {
      const o = ac.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = semi(mt.root, mt.pad[i % mt.pad.length]); o.detune.value = (i - 1.5) * 6;
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.07 + i * 0.03;
      const lg = ac.createGain(); lg.gain.value = 0.35; const og = ac.createGain(); og.gain.value = 0.6;
      lfo.connect(lg); lg.connect(og.gain); o.connect(og); og.connect(lp); o.start(); lfo.start();
      return o;
    });
    scheduleMusic();
  }
  /* melody + ambience are driven by the current chapter theme (see setTheme) */
  function scheduleMusic() {
    clearInterval(musicTimer); clearInterval(ambTimer);
    musicTimer = setInterval(() => {
      if (!enabled || !ac || ac.state !== 'running') return;
      if (Math.random() > mt.p) return;
      const idx = mt.arp ? mt.arp[arpI++ % mt.arp.length] : Math.floor(Math.random() * mt.scale.length);
      const f = semi(mt.root * 4, mt.scale[idx % mt.scale.length]);
      tone(f, mt.arp ? Math.max(0.25, mt.every / 1000 * 1.4) : 2.2, mt.wave, mt.vol || 0.035);
    }, mt.every);
    ambTimer = setInterval(() => {
      if (!enabled || !ac || ac.state !== 'running') return;
      const r = Math.random();
      switch (mt.amb) {
        case 'drip': if (r < 0.5) tone(1100 + Math.random() * 900, 0.09, 'sine', 0.04, 450); break;
        case 'tick': tone(r < 0.25 ? 140 : 1900, r < 0.25 ? 0.12 : 0.025, 'square', r < 0.25 ? 0.05 : 0.025); break;
        case 'wind': if (r < 0.2) noise(1.6, 0.035, 700 + Math.random() * 600, 'bandpass'); break;
        case 'fire': if (r < 0.6) noise(0.05, 0.05, 2500, 'highpass'); break;
        case 'chime': if (r < 0.12) tone(semi(mt.root * 16, mt.scale[Math.floor(r * 80) % mt.scale.length]), 1.6, 'sine', 0.025); break;
        case 'hum': if (r < 0.1) tone(mt.root * 2, 2.2, 'sine', 0.03, mt.root * 2.2); break;
        case 'glitch': if (r < 0.35) tone(600 + Math.random() * 3000, 0.04, 'square', 0.02); break;
        default: break;
      }
    }, 420);
  }
  function setTheme(m) {
    if (!m) return;
    mt = Object.assign({ vol: 0.035, arp: null }, m); pitch = m.pitch || 1; arpI = 0;
    if (!ac) return;
    padOscs.forEach((o, i) => o.frequency.setTargetAtTime(semi(mt.root, mt.pad[i % mt.pad.length]), ac.currentTime, 0.8));
    if (padLp) padLp.frequency.setTargetAtTime(m.wave === 'sine' ? 480 : 700, ac.currentTime, 0.5);
    scheduleMusic();
  }
  return {
    init, setTheme,
    warp() { tone(300, 0.35, 'sine', 0.14, 1400); tone(900, 0.4, 'triangle', 0.1, 200, 0.12); },
    get enabled() { return enabled; },
    toggle() { enabled = !enabled; if (master) master.gain.value = enabled ? 0.55 : 0; return enabled; },
    click() { tone(620, 0.06, 'square', 0.05, 900); },
    jump() { tone(300, 0.16, 'square', 0.07, 640); },
    djump() { tone(460, 0.2, 'triangle', 0.1, 960); },
    land() { noise(0.06, 0.06, 500); },
    star() { tone(880, 0.12, 'sine', 0.15); tone(1320, 0.22, 'sine', 0.15, null, 0.08); },
    vial() { tone(520, 0.25, 'sine', 0.16, 820); tone(780, 0.2, 'sine', 0.1, 1100, 0.1); },
    hit() { noise(0.28, 0.3, 700); tone(170, 0.32, 'sawtooth', 0.18, 55); },
    stomp() { tone(220, 0.14, 'square', 0.14, 70); noise(0.1, 0.1, 900); },
    drip() { tone(900, 0.08, 'sine', 0.05, 400); },
    checkpoint() { tone(660, 0.12, 'triangle', 0.1); tone(880, 0.2, 'triangle', 0.1, null, 0.1); },
    openPuzzle() { tone(330, 0.3, 'sine', 0.12, 700); tone(495, 0.3, 'sine', 0.08, 990, 0.08); },
    scratch() { noise(0.045, 0.035, 3200, 'highpass'); },
    target() { tone(660, 0.16, 'triangle', 0.15); tone(990, 0.24, 'triangle', 0.15, null, 0.1); noise(0.12, 0.1, 1800, 'highpass'); },
    seal() {
      [392, 494, 587, 784, 988].forEach((f, i) => tone(f, 0.9, 'triangle', 0.13, null, i * 0.09));
      tone(82, 0.9, 'sine', 0.3, 40); noise(0.4, 0.14, 400);
    },
    fail() { tone(240, 0.35, 'sawtooth', 0.1, 110); noise(0.2, 0.08, 500); },
    door() { noise(0.7, 0.16, 380); tone(95, 0.7, 'sawtooth', 0.12, 50); },
    portal() { [523, 659, 784, 1047, 1318].forEach((f, i) => tone(f, 0.5, 'sine', 0.12, null, i * 0.08)); },
    tick() { tone(1000, 0.05, 'square', 0.05); },
    gameover() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, 'sawtooth', 0.1, f * 0.9, i * 0.22)); },
    victory() { [523, 659, 784, 1047, 784, 1047, 1318].forEach((f, i) => tone(f, 0.4, 'triangle', 0.14, null, i * 0.14)); }
  };
})();

/* ===================================================================
   3. LEVEL DATA
   Puzzle maps: 14 columns x 9 rows. '.' = empty, letters = target cells.
   =================================================================== */
const BASE_LEVELS = [
  /* ----------------------------- LEVEL 1 ----------------------------- */
  {
    id: 1, name: 'The Sealed Archive',
    desc: 'Learn the planimeter. Trace simple territories to raise a hidden bridge and open a sealed door.',
    width: 3400, time: 150, inkRate: 0.4,
    tol: { cov: 0.8, spillMin: 3, spillPct: 0.25 },
    start: { x: 70, y: 430 },
    platforms: [
      { x: 0, y: 480, w: 680, h: 60 },
      { x: 1060, y: 480, w: 1240, h: 60 },
      { x: 2850, y: 480, w: 550, h: 60 },
      { x: 200, y: 400, w: 110, h: 22 },
      { x: 340, y: 335, w: 110, h: 22 },
      { x: 1300, y: 390, w: 130, h: 22 },
      { x: 2380, y: 430, w: 100, h: 22 },
      { x: 2560, y: 380, w: 100, h: 22 },
      { x: 2740, y: 430, w: 100, h: 22 }
    ],
    movers: [],
    hidden: [{ id: 'bridge', x: 680, y: 480, w: 380, h: 60, seal: 's1' }],
    doors: [{ id: 'door1', x: 1900, y: 170, w: 30, h: 310, seal: 's2' }],
    stations: [
      {
        id: 's1', x: 520, title: 'Seal of the Foundation', time: 60,
        hint: 'Trace a closed loop around the glowing territory, then release the mouse.',
        unlock: 'A parchment bridge unfurls across the chasm!',
        map: [
          '..............', '..............', '..............',
          '....AAAA......', '....AAAA......', '....AAAA......',
          '..............', '..............', '..............'
        ]
      },
      {
        id: 's2', x: 1760, title: 'Seal of the Sealed Door', time: 60,
        hint: 'This territory has a corner. Hug the edge of the L-shape.',
        unlock: 'The sealed door dissolves into ink!',
        map: [
          '..............', '..............',
          '...AA.........', '...AA.........', '...AA.........',
          '...AAAAAA.....', '...AAAAAA.....',
          '..............', '..............'
        ]
      }
    ],
    spikes: [
      { x: 1180, y: 480, w: 60 }, { x: 1480, y: 480, w: 60 }, { x: 1590, y: 480, w: 60 },
      { x: 3000, y: 480, w: 80 }
    ],
    stars: [
      { x: 255, y: 368 }, { x: 395, y: 303 }, { x: 1210, y: 415 }, { x: 1365, y: 358 },
      { x: 1565, y: 400 }, { x: 2430, y: 385 }, { x: 2610, y: 335 }, { x: 2790, y: 385 },
      { x: 3040, y: 420 }, { x: 2100, y: 430 }
    ],
    vials: [{ x: 2020, y: 430 }],
    blobs: [],
    drippers: [{ x: 2150, period: 2.6, offset: 0 }, { x: 3150, period: 2.2, offset: 0.8 }],
    checkpoints: [{ x: 1090, y: 436 }, { x: 1960, y: 436 }, { x: 2880, y: 436 }],
    portal: { x: 3280, y: 480 },
    tips: [
      { x: 40, text: 'A / D or \u2190 \u2192 to move  \u00b7  W / \u2191 / Space to jump (press again in mid-air to double-jump)' },
      { x: 220, text: 'Hop across the floating pages and collect the golden stars \u2605' },
      { x: 430, text: 'Stand at the lectern and press E to open the Parchment-Seal Planimeter' },
      { x: 1080, text: 'Spikes ahead \u2014 time your jumps!' },
      { x: 1660, text: 'Another seal lectern. The tall door ahead will not open any other way.' },
      { x: 2030, text: 'Ink drips fall from above \u2014 watch the blot swell, then slip past.' },
      { x: 2320, text: 'Stepping pages ahead. Do not fall into the void!' },
      { x: 3000, text: 'The blue portal awaits \u2014 activate every seal to enter it.' }
    ]
  },
  /* ----------------------------- LEVEL 2 ----------------------------- */
  {
    id: 2, name: 'The Forgotten Manuscript',
    desc: 'Dual-target seals, drifting pages, split lanes and a three-territory final seal. Time is short.',
    width: 4400, time: 170, inkRate: 0.55,
    tol: { cov: 0.88, spillMin: 2, spillPct: 0.15 },
    start: { x: 70, y: 430 },
    platforms: [
      { x: 0, y: 480, w: 520, h: 60 },
      { x: 830, y: 480, w: 700, h: 60 },
      { x: 1600, y: 480, w: 1000, h: 60 },
      { x: 3040, y: 480, w: 780, h: 60 },
      { x: 4200, y: 480, w: 200, h: 60 },
      /* upper lane */
      { x: 1560, y: 330, w: 120, h: 22 },
      { x: 1760, y: 300, w: 100, h: 22 },
      { x: 2140, y: 290, w: 110, h: 22 },
      { x: 2380, y: 330, w: 120, h: 22 }
    ],
    movers: [
      { id: 'm1', x: 530, y: 480, w: 120, h: 22, axis: 'x', min: 530, max: 700, speed: 70, phase: 0 },
      { id: 'v1', x: 1960, y: 330, w: 100, h: 20, axis: 'y', min: 250, max: 400, speed: 60, phase: 0.4 },
      { id: 'm2', x: 2610, y: 480, w: 110, h: 22, axis: 'x', min: 2610, max: 2770, speed: 100, phase: 0 },
      { id: 'm3', x: 2790, y: 440, w: 110, h: 22, axis: 'x', min: 2790, max: 2930, speed: 90, phase: 0.6 }
    ],
    hidden: [{ id: 'bridge', x: 3820, y: 480, w: 380, h: 60, seal: 'B' }],
    doors: [{ id: 'door1', x: 1370, y: 170, w: 30, h: 310, seal: 'A' }],
    stations: [
      {
        id: 'A', x: 960, title: 'Seal of Twin Territories', time: 45,
        hint: 'Two territories this time. Trace each one separately, in any order.',
        unlock: 'The great door crumbles away!',
        map: [
          '..............',
          '.AAA..........',
          '.AAA....BBBBB.',
          '.AAA.....BBB..',
          '.........BBB..',
          '..............', '..............', '..............', '..............'
        ]
      },
      {
        id: 'B', x: 3200, title: 'The Final Seal', time: 40,
        hint: 'Three territories. The ink dries fast \u2014 trace with a steady hand.',
        unlock: 'A bridge of light spans the final chasm!',
        map: [
          '..............',
          '.AAAA.....BB..',
          '.AAAA....BBBB.',
          '..........BB..',
          '..............',
          '...CCCCCC.....',
          '...CCCCCC.....',
          '....CCCC......',
          '..............'
        ]
      }
    ],
    spikes: [
      { x: 1700, y: 480, w: 60 }, { x: 1900, y: 480, w: 60 }, { x: 2100, y: 480, w: 60 }, { x: 2300, y: 480, w: 60 },
      { x: 3580, y: 480, w: 60 }
    ],
    stars: [
      { x: 880, y: 430 }, { x: 1230, y: 400 },
      { x: 1730, y: 395 }, { x: 1930, y: 395 }, { x: 2130, y: 395 }, { x: 2330, y: 395 },
      { x: 1620, y: 285 }, { x: 1810, y: 255 }, { x: 2195, y: 245 }, { x: 2440, y: 285 },
      { x: 2850, y: 380 }, { x: 3610, y: 395 }, { x: 4000, y: 410 }
    ],
    vials: [{ x: 1500, y: 430 }, { x: 2480, y: 430 }, { x: 3100, y: 430 }],
    blobs: [
      { x1: 1080, x2: 1300, y: 480, speed: 70 },
      { x1: 3330, x2: 3480, y: 480, speed: 75 },
      { x1: 3680, x2: 3790, y: 480, speed: 60 }
    ],
    drippers: [
      { x: 1880, period: 2.4, offset: 0 }, { x: 2080, period: 2.4, offset: 0.9 },
      { x: 2270, period: 2.4, offset: 1.7 }, { x: 3530, period: 2.2, offset: 0.5 }
    ],
    checkpoints: [{ x: 870, y: 436 }, { x: 1620, y: 436 }, { x: 3070, y: 436 }, { x: 4230, y: 436 }],
    portal: { x: 4300, y: 480 },
    tips: [
      { x: 40, text: 'Ride the drifting page across the gap \u2014 jump when it is close.' },
      { x: 860, text: 'Seals now hold TWO territories. Trace each one in its own loop.' },
      { x: 1480, text: 'Lower lane: spikes and ink drips. Upper lane: double-jump for bonus stars.' },
      { x: 2540, y: 0, text: 'Two drifting pages. Time your leaps carefully!' },
      { x: 3080, text: 'The final seal holds three territories. Mind the ink!' },
      { x: 3800, text: 'Step onto the bridge of light and reach the portal.' }
    ]
  }
];

/* Levels 3-10 live in levels*.js and register themselves in window.CP.extra */
BASE_LEVELS[0].theme = 'archive'; BASE_LEVELS[1].theme = 'manuscript';
const LEVELS = BASE_LEVELS.concat(((window.CP && window.CP.extra) || []).slice().sort((a, b) => a.id - b.id));
const THEMES = (window.CP && window.CP.themes) || {};

/* validate puzzle maps (developer safety net) */
LEVELS.forEach(L => L.stations.forEach(s => {
  if (s.map.length !== GRID.rows || s.map.some(r => r.length !== GRID.cols)) console.warn('Bad puzzle map in', L.name, s.id);
}));

/* ===================================================================
   4. SPRITES / PROCEDURAL ART CACHES
   =================================================================== */
let stonePattern = null;
const pageSprites = [];
let bgTile = null;

function buildArt() {
  /* --- stone brick pattern --- */
  const sc = makeCanvas(128, 96), sg = sc.getContext('2d');
  sg.fillStyle = '#080c22'; sg.fillRect(0, 0, 128, 96);
  const r = mulberry32(11), bh = 24;
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? 32 : 0;
    for (let col = -1; col < 3; col++) {
      const x = col * 64 + off, y = row * bh, sh = Math.floor(r() * 16);
      sg.fillStyle = `rgb(${34 + sh},${42 + sh},${74 + sh})`; sg.fillRect(x + 1, y + 1, 62, bh - 2);
      sg.fillStyle = 'rgba(160,190,255,.08)'; sg.fillRect(x + 1, y + 1, 62, 2);
      for (let i = 0; i < 12; i++) { sg.fillStyle = `rgba(${r() < .5 ? 255 : 0},${r() < .5 ? 255 : 0},255,${r() * 0.07})`; sg.fillRect(x + r() * 60, y + r() * (bh - 3), 2, 2); }
    }
  }
  stonePattern = ctx.createPattern(sc, 'repeat');

  /* --- floating illuminated manuscript pages --- */
  const letters = ['A', 'L', 'S'];
  [5, 17, 29].forEach((seed, idx) => {
    const c = makeCanvas(90, 120), g = c.getContext('2d'), rn = mulberry32(seed);
    const gr = g.createLinearGradient(0, 0, 90, 120); gr.addColorStop(0, '#f0e2b4'); gr.addColorStop(1, '#c8aa6c');
    rr(g, 2, 2, 86, 116, 5); g.fillStyle = gr; g.fill();
    g.strokeStyle = '#c9972b'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(170,110,30,.7)'; g.lineWidth = 1; rr(g, 7, 7, 76, 106, 3); g.stroke();
    g.fillStyle = '#9d1e28'; g.fillRect(12, 12, 26, 26);
    g.strokeStyle = '#e8b83e'; g.strokeRect(12.5, 12.5, 25, 25);
    g.fillStyle = '#f6d36a'; g.font = `bold 22px ${SERIF}`; g.textAlign = 'center'; g.fillText(letters[idx], 25, 32);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = 'rgba(70,45,20,.55)';
      const y = 16 + i * 9.5, x0 = i < 3 ? 44 : 12; g.fillRect(x0, y, (i < 3 ? 34 : 66) - rn() * 14, 2.2);
    }
    g.fillStyle = 'rgba(30,60,160,.5)'; g.beginPath(); g.arc(45, 100, 6, 0, 7); g.fill();
    pageSprites.push(c);
  });

  /* --- bookshelf / arch background tile --- */
  const bt = makeCanvas(360, 540), bg = bt.getContext('2d'), rb = mulberry32(99);
  bg.fillStyle = '#091030'; bg.fillRect(0, 0, 360, 540);
  const bookCols = ['#2b3a78', '#5a2a45', '#3b4d3a', '#6a5030', '#2a4a6a', '#4a2a6a'];
  for (let shelf = 0; shelf < 6; shelf++) {
    const sy = 40 + shelf * 80; let x = 20;
    while (x < 340) {
      const bw = 8 + rb() * 10, bh2 = 40 + rb() * 30;
      bg.fillStyle = bookCols[Math.floor(rb() * bookCols.length)]; bg.globalAlpha = 0.55 + rb() * 0.3;
      bg.fillRect(x, sy + 70 - bh2, bw, bh2);
      bg.globalAlpha = 0.5; bg.fillStyle = '#e6b94a'; bg.fillRect(x + 1, sy + 70 - bh2 + 8, bw - 2, 2);
      bg.globalAlpha = 1; x += bw + 1;
    }
    bg.fillStyle = '#05091e'; bg.fillRect(0, sy + 70, 360, 8);
  }
  // arch silhouette
  bg.fillStyle = '#04071a';
  bg.fillRect(0, 0, 36, 540); bg.fillRect(324, 0, 36, 540);
  bg.beginPath(); bg.moveTo(0, 0); bg.lineTo(360, 0); bg.lineTo(360, 200);
  bg.arc(180, 200, 180, 0, Math.PI, true); bg.lineTo(0, 0); bg.fill();
  bg.strokeStyle = 'rgba(230,185,74,.22)'; bg.lineWidth = 3; bg.beginPath(); bg.arc(180, 200, 180, Math.PI, 0); bg.stroke();
  bg.lineWidth = 2; bg.strokeRect(36, 0, 288, 540);
  bgTile = bt;
}

/* ambient dust motes + floating pages (background decoration) */
const motes = Array.from({ length: 55 }, () => ({ x: Math.random() * W, y: Math.random() * H, par: rand(0.2, 0.9), s: rand(0.6, 2), sp: rand(4, 14), ph: rand(0, 6) }));
const floatPages = Array.from({ length: 9 }, (_, i) => ({ x: i * 420 + rand(0, 200), y: rand(60, 360), par: rand(0.35, 0.75), rot: rand(-0.6, 0.6), ph: rand(0, 6), sp: rand(0.4, 0.9), sc: rand(0.55, 0.95), spr: i % 3 }));

/* ===================================================================
   5. GAME STATE & LEVEL LOADING
   =================================================================== */
const G = {
  state: 'menu',                // menu | levels | help | playing | puzzle | paused | complete | victory | gameover
  pausedFrom: null,
  levelIndex: 0, level: null, ent: null, player: null,
  score: 0, levelStartScore: 0, lives: 3, timeLeft: 0, ink: 100,
  starsGot: 0, starsTotal: 0,
  cam: { x: 0, shake: 0 }, respawn: { x: 0, y: 0 },
  time: 0, menuCam: 0, tipsShown: {}, lastTick: -1,
  campaign: true, flash: 0, endReason: ''
};
let puzzle = null;
const partsW = [];               // world-space particles
const partsS = [];               // screen-space particles (puzzle overlay)

function parsePuzzle(st) {
  const letters = {}, cl = [];
  for (let r = 0; r < GRID.rows; r++) {
    cl.push([]);
    const row = st.map[r] || '';
    for (let c = 0; c < GRID.cols; c++) {
      const ch = row[c] || '.';
      cl[r].push(ch === '.' ? null : ch);
      if (ch !== '.') (letters[ch] = letters[ch] || []).push([r, c]);
    }
  }
  st.cellLetter = cl;
  st.targets = Object.keys(letters).sort().map(k => {
    const cells = letters[k];
    const cr = cells.reduce((a, b) => a + b[0], 0) / cells.length, cc = cells.reduce((a, b) => a + b[1], 0) / cells.length;
    return { letter: k, cells, color: TARGET_COLORS[k] || [120, 120, 120], cx: GRID.x + (cc + 0.5) * GRID.cell, cy: GRID.y + (cr + 0.5) * GRID.cell };
  });
}

function setMoverPos(m) {
  if (m.axis === 'circle') { m.x = m.cx + Math.cos(m.ang) * m.r - m.w / 2; m.y = m.cy + Math.sin(m.ang) * m.r - m.h / 2; return; }
  const pos = m.min + (m.max - m.min) * m.f;
  if (m.axis === 'x') m.x = pos; else m.y = pos;
}

function loadLevel(idx) {
  const L = LEVELS[idx];
  G.level = L; G.levelIndex = idx;
  G.theme = THEMES[L.theme] || THEMES.archive || { sky: ['#04060f', '#0a1233', '#03050d'], edge: '230,185,74', bg: 'library', mote: '#ffdc8a', shaft: '120,150,255' };
  Sound.setTheme(G.theme.music);
  const iceOf = p => (p.ice === undefined ? !!L.ice : p.ice);
  G.ent = {
    platforms: L.platforms.map(p => ({ ...p, ice: iceOf(p) })),
    hidden: L.hidden.map(h => ({ ...h, ice: iceOf(h), revealed: false, anim: 0 })),
    doors: L.doors.map(d => ({ ...d, unlocked: false, anim: 0 })),
    movers: L.movers.map(m => { const o = { ...m, ice: iceOf(m), mover: true, dx: 0, dy: 0, dir: 1, f: m.phase || 0, ang: (m.phase || 0) * Math.PI * 2 }; setMoverPos(o); return o; }),
    fades: (L.fades || []).map(f => ({ ...f, ice: iceOf(f), solid: true, a: 1, warn: false, t: (f.phase || 0) * (f.on + f.off) })),
    teleports: (L.teleports || []).map(t => ({ a: { ...t.a }, b: { ...t.b } })),
    saws: (L.saws || []).map(s => { const f = s.phase || 0; return { ...s, f, dir: 1, ang: 0, x: lerp(s.x1, s.x2, f), y: lerp(s.y1, s.y2, f) }; }),
    guard: L.guardian ? { ...L.guardian, hp: L.guardian.hp || 3, max: L.guardian.hp || 3, state: 'idle', t: 0, x: (L.guardian.x1 + L.guardian.x2) / 2, y: 170, w: 96, h: 84, dir: 1, shoot: 1, atk: 4, flash: 0, dead: false, deadT: 0, tx: 0 } : null,
    bolts: [], waves: [],
    stations: L.stations.map(s => { const o = { ...s, solved: false, solvedLetters: {}, applied: false, glow: 0 }; parsePuzzle(o); return o; }),
    spikes: L.spikes.map(s => ({ ...s })),
    stars: L.stars.map(s => ({ ...s, got: false, ph: rand(0, 6) })),
    vials: L.vials.map(s => ({ ...s, got: false, ph: rand(0, 6) })),
    blobs: L.blobs.map(b => ({ ...b, cx: b.x1, dir: 1, dead: false, deadT: 0, ph: rand(0, 6) })),
    drippers: L.drippers.map(d => ({ ...d, t: d.offset || 0 })),
    drops: [],
    checkpoints: L.checkpoints.map(c => ({ ...c, active: false })),
    portal: { ...L.portal }
  };
  G.starsTotal = L.stars.length; G.starsGot = 0;
  G.timeLeft = L.time; G.ink = 100; G.lives = 3;
  G.tipsShown = {}; G.lastTick = -1; G.flash = 0;
  G.respawn = { x: L.start.x, y: L.start.y };
  G.player = {
    x: L.start.x, y: L.start.y, w: PW, h: PH, vx: 0, vy: 0, face: 1, onGround: false, standing: null,
    coyote: 0, buffer: 0, doubleAvail: true, jumpCut: false, invuln: 0, anim: 0, squash: 0, wasAir: false
  };
  G.cam.x = clamp(L.start.x - W * 0.35, 0, L.width - W); G.cam.shake = 0;
  partsW.length = 0; partsS.length = 0; puzzle = null;
}

function startLevel(idx, freshScore) {
  if (freshScore) G.score = 0;
  G.levelStartScore = G.score;
  G.inRun = true; G.reached = false; G.fin = null;
  loadLevel(idx);
  setState('playing');
  const L = G.level;
  showBanner('Chapter ' + L.id, L.name);
  updateHud(true);
}
function restartLevel() { G.score = G.levelStartScore; startLevel(G.levelIndex, false); }

/* ---------- life / death ---------- */
function loseLife(reason, doRespawn) {
  const p = G.player;
  if (!doRespawn && p.invuln > 0) return;
  G.lives--; Sound.hit(); G.cam.shake = 0.35; G.flash = 0.35;
  burstW(p.x + p.w / 2, p.y + p.h / 2, 22, { color: '#ff6a7a', speed: 220, life: 0.9 });
  updateHud();
  if (G.lives <= 0) { gameOver(reason); return; }
  if (doRespawn) {
    p.x = G.respawn.x; p.y = G.respawn.y; p.vx = 0; p.vy = 0; p.invuln = 1.8; p.standing = null;
    G.ent.drops.length = 0;
    G.cam.x = clamp(p.x - W * 0.35, 0, G.level.width - W);
    toast(reason === 'fall' ? 'You fell into the void \u2014 back to the last checkpoint.' : 'You were struck down \u2014 back to the last checkpoint.', 2.2);
  } else {
    p.invuln = 1.8; p.vy = -420; p.vx = -p.face * 180;
  }
}
function gameOver(reason) {
  recordProgress(false);
  G.endReason = reason; setState('gameover');
  Sound.gameover();
}

/* ---------- saved progress: unlocked chapters, best stars and completion % ---------- */
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem('chroniclePlanimeterSave') || 'null'); if (s && s.levels) return s; } catch (e) { /* ignore */ }
  return { unlocked: 1, levels: {} };
}
function writeSave(s) { try { localStorage.setItem('chroniclePlanimeterSave', JSON.stringify(s)); } catch (e) { /* ignore */ } }
function runPct() {                       // how much of this chapter the current run has achieved
  const E = G.ent, seals = E.stations.filter(s => s.solved).length;
  const total = G.starsTotal + E.stations.length + (E.guard ? 1 : 0) + 1;
  const done = G.starsGot + seals + (E.guard && E.guard.dead ? 1 : 0) + (G.reached ? 1 : 0);
  return Math.round(100 * done / total);
}
function rateRun() {                      // 1 star: finished. 2: 70% of golden stars. 3: also quick and with 2+ lives left.
  const ratio = G.starsTotal ? G.starsGot / G.starsTotal : 1;
  let r = 1; if (ratio >= 0.7) r++;
  if (ratio >= 0.7 && G.timeLeft / G.level.time >= 0.2 && G.lives >= 2) r++;
  return r;
}
function recordProgress(completed) {
  if (!G.inRun || !G.level || !G.ent) return;
  G.inRun = false;
  const s = loadSave(), k = G.level.id, e = s.levels[k] || { stars: 0, pct: 0, done: false };
  e.pct = Math.max(e.pct || 0, runPct());
  if (completed) { e.done = true; e.stars = Math.max(e.stars || 0, rateRun()); s.unlocked = Math.max(s.unlocked, Math.min(LEVELS.length, G.levelIndex + 2)); }
  s.levels[k] = e; writeSave(s);
}

/* reaching the portal plays a short animation, then the tally */
function completeLevel() {
  const p = G.player, pr = G.ent.portal;
  G.reached = true; G.state = 'finishing';
  G.fin = { t: 0, x: p.x + p.w / 2, y: p.y + p.h / 2 };
  Sound.portal(); G.flash = 0.5;
  burstW(pr.x, pr.y - 56, 60, { color: G.levelIndex === LEVELS.length - 1 ? '#ffe08a' : '#9fd0ff', speed: 300, life: 1.4, grav: -40 });
  showBanner('Chapter ' + G.level.id, G.levelIndex === LEVELS.length - 1 ? 'The Chronicle is Restored' : 'Seal Complete');
}
function finishLevel() {
  const L = G.level;
  const timeBonus = Math.floor(G.timeLeft) * 10, lifeBonus = G.lives * 250;
  const starScore = G.starsGot * 100;
  G.score += timeBonus + lifeBonus;
  const best = loadBest(); const key = 'l' + L.id;
  if (!best[key] || G.score > best[key]) best[key] = G.score;
  saveBest(best);
  G.lastResult = { timeBonus, lifeBonus, starScore, rating: rateRun(), pct: runPct() };
  recordProgress(true);
  if (G.levelIndex >= LEVELS.length - 1) { setState('victory'); setTimeout(() => Sound.victory(), 500); }
  else setState('complete');
}
function updateFinishing(dt) {
  const f = G.fin, pr = G.ent.portal; f.t += dt;
  if (Math.random() < 0.7) burstW(pr.x + rand(-30, 30), pr.y - 56 + rand(-50, 50), 1, { color: '#cfe8ff', speed: 40, life: 0.8, grav: -60 });
  updateParts(partsW, dt);
  if (f.t > 2.2) finishLevel();
}
function drawFinishing(t) {
  const f = G.fin, p = G.player, pr = G.ent.portal, k = clamp(f.t / 1.4, 0, 1), e = k * k * (3 - 2 * k);
  const cx = lerp(f.x, pr.x, e), cy = lerp(f.y, pr.y - 56, e), ox = p.x, oy = p.y;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(k * 14); ctx.scale(1 - k * 0.92, 1 - k * 0.92); ctx.translate(-cx, -cy);
  p.x = cx - p.w / 2; p.y = cy - p.h / 2; p.invuln = 0; drawPlayer(p, t); p.x = ox; p.y = oy; ctx.restore();
  const gold = G.levelIndex === LEVELS.length - 1;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const r = ((f.t * 220 + i * 80) % 260); ctx.strokeStyle = gold ? `rgba(255,220,120,${1 - r / 260})` : `rgba(130,190,255,${1 - r / 260})`;
    ctx.beginPath(); ctx.arc(pr.x, pr.y - 56, r, 0, 7); ctx.stroke();
  }
  ctx.restore();
}

/* ---------- best score persistence ---------- */
function loadBest() { try { return JSON.parse(localStorage.getItem('chroniclePlanimeterBest') || '{}'); } catch (e) { return {}; } }
function saveBest(b) { try { localStorage.setItem('chroniclePlanimeterBest', JSON.stringify(b)); } catch (e) { /* ignore */ } }

/* ---------- particles ---------- */
function burst(list, x, y, n, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = rand(0.2, 1) * (o.speed || 100);
    list.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + (o.up || 0), life: 0, max: rand(0.5, 1) * (o.life || 1),
      size: rand(1.5, 3.6) * (o.size || 1), color: o.color || '#ffd966', grav: o.grav === undefined ? 220 : o.grav
    });
  }
}
const burstW = (x, y, n, o) => burst(partsW, x, y, n, o);
const burstS = (x, y, n, o) => burst(partsS, x, y, n, o);
function updateParts(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]; p.life += dt;
    if (p.life >= p.max) { list.splice(i, 1); continue; }
    p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
}
function drawParts(list) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of list) {
    const a = 1 - p.life / p.max; ctx.globalAlpha = a; ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, 7); ctx.fill();
  }
  ctx.restore();
}

/* ===================================================================
   6. INPUT
   =================================================================== */
const keys = {};
const JUMP_CODES = ['Space', 'ArrowUp', 'KeyW'];
const GAME_CODES = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

window.addEventListener('keydown', e => {
  Sound.init();
  const playing = G.state === 'playing' || G.state === 'puzzle';
  if (playing && GAME_CODES.includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (G.state === 'playing') {
    if (JUMP_CODES.includes(e.code)) G.player.buffer = PHYS.buffer;
    if (e.code === 'KeyE') tryInteract();
    if (e.code === 'Escape') togglePause();
  } else if (G.state === 'puzzle') {
    if (e.code === 'Escape' || e.code === 'KeyE') closePuzzle();
    if (e.code === 'KeyC' || e.code === 'Backspace') clearTrace();
  } else if (G.state === 'paused') {
    if (e.code === 'Escape') togglePause();
  }
  if (e.code === 'KeyM') { toggleSound(); }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (puzzle) puzzle.drawing = false; });

/* ===================================================================
   7. WORLD UPDATE
   =================================================================== */
function getSolids() {
  const E = G.ent, out = [];
  for (const p of E.platforms) out.push(p);
  for (const h of E.hidden) if (h.revealed) out.push(h);
  for (const d of E.doors) if (!d.unlocked) out.push(d);
  for (const m of E.movers) out.push(m);
  for (const f of E.fades) if (f.solid) out.push(f);
  return out;
}

function updateMover(m, dt) {
  if (m.axis === 'circle') {
    const ox = m.x, oy = m.y; m.ang += m.speed * dt; setMoverPos(m);
    m.dx = m.x - ox; m.dy = m.y - oy; return;
  }
  const range = m.max - m.min;
  m.f += m.dir * m.speed * dt / range;
  if (m.f >= 1) { m.f = 1; m.dir = -1; }
  if (m.f <= 0) { m.f = 0; m.dir = 1; }
  const ox = m.x, oy = m.y; setMoverPos(m);
  m.dx = m.x - ox; m.dy = m.y - oy;
}

function updatePlayer(dt, solids) {
  const p = G.player;
  const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
  const dir = (right ? 1 : 0) - (left ? 1 : 0);
  const target = dir * PHYS.runSpeed;
  const ice = p.onGround && p.standing && p.standing.ice;       // slippery surface: slow to start, slow to stop
  const acc = ice ? (dir !== 0 ? 620 : 150) : dir !== 0 ? (p.onGround ? PHYS.accelGround : PHYS.accelAir) : (p.onGround ? PHYS.friction : PHYS.accelAir * 0.45);
  if (p.vx < target) p.vx = Math.min(target, p.vx + acc * dt); else if (p.vx > target) p.vx = Math.max(target, p.vx - acc * dt);
  if (dir !== 0) p.face = dir;

  /* jump handling (coyote time, buffering, double jump, variable height) */
  if (p.onGround) { p.coyote = PHYS.coyote; p.doubleAvail = true; } else p.coyote -= dt;
  p.buffer -= dt;
  if (p.buffer > 0) {
    if (p.coyote > 0) {
      p.vy = PHYS.jumpV; p.coyote = 0; p.buffer = 0; p.onGround = false; p.jumpCut = false; p.squash = -0.5;
      Sound.jump(); burstW(p.x + p.w / 2, p.y + p.h, 5, { color: '#cfe0ff', speed: 60, grav: 100, life: 0.5, size: 0.8 });
    } else if (p.doubleAvail) {
      p.vy = PHYS.doubleJumpV; p.doubleAvail = false; p.buffer = 0; p.jumpCut = false;
      Sound.djump(); burstW(p.x + p.w / 2, p.y + p.h, 12, { color: '#9fd0ff', speed: 110, grav: 60, life: 0.6, size: 1 });
    }
  }
  const jumpHeld = keys.Space || keys.ArrowUp || keys.KeyW;
  if (!jumpHeld && p.vy < -220 && !p.jumpCut) { p.vy *= 0.5; p.jumpCut = true; }

  p.vy = Math.min(p.vy + PHYS.gravity * dt, PHYS.maxFall);

  /* carried by moving platform */
  if (p.standing && p.standing.mover) { p.x += p.standing.dx; p.y += p.standing.dy; }

  /* horizontal move + collision */
  const wasAir = !p.onGround;
  const dx = p.vx * dt; p.x += dx;
  for (const s of solids) {
    if (overlap(p, s)) {
      if (dx > 0) p.x = s.x - p.w;
      else if (dx < 0) p.x = s.x + s.w;
      else p.x += (p.x + p.w / 2 < s.x + s.w / 2) ? -(p.x + p.w - s.x) : (s.x + s.w - p.x);
      p.vx = 0;
    }
  }
  p.x = clamp(p.x, 0, G.level.width - p.w);

  /* vertical move + collision */
  p.y += p.vy * dt; p.onGround = false; p.standing = null;
  for (const s of solids) {
    if (overlap(p, s)) {
      if (p.vy >= 0 && p.y + p.h - s.y <= Math.max(14, p.vy * dt + 6) + (s.mover ? Math.abs(s.dy) : 0)) {
        p.y = s.y - p.h; p.onGround = true; p.standing = s; p.vy = 0;
      } else if (p.vy < 0) { p.y = s.y + s.h; p.vy = 0; }
      else { /* shoved sideways into a wall bottom */ p.y = s.y - p.h; p.vy = 0; p.onGround = true; p.standing = s; }
    }
  }
  if (wasAir && p.onGround) {
    p.squash = 0.8; Sound.land();
    burstW(p.x + p.w / 2, p.y + p.h, 4, { color: '#b8c8ff', speed: 50, grav: 80, life: 0.4, size: 0.7 });
  }
  p.anim += Math.abs(p.vx) * dt * 0.05;
  p.squash = lerp(p.squash, 0, Math.min(1, dt * 12));
  if (p.invuln > 0) p.invuln -= dt;
}

function updateWorld(dt) {
  const E = G.ent, p = G.player, L = G.level;

  /* movers first, then resolve overlaps with a non-riding player */
  for (const m of E.movers) updateMover(m, dt);
  updateFades(dt);
  const solids = getSolids();
  for (const m of E.movers) {
    if (p.standing !== m && overlap(p, m)) {
      const penL = p.x + p.w - m.x, penR = m.x + m.w - p.x, penT = p.y + p.h - m.y, penB = m.y + m.h - p.y;
      const mn = Math.min(penL, penR, penT, penB);
      if (mn === penT) p.y = m.y - p.h; else if (mn === penB) p.y = m.y + m.h;
      else if (mn === penL) p.x = m.x - p.w; else p.x = m.x + m.w;
    }
  }
  updatePlayer(dt, solids);

  /* animated reveals */
  for (const h of E.hidden) if (h.revealed) h.anim = Math.min(1, h.anim + dt * 1.2);
  for (const d of E.doors) if (d.unlocked) d.anim = Math.min(1, d.anim + dt * 0.9);
  for (const s of E.stations) s.glow = lerp(s.glow, s.solved ? 1 : 0, Math.min(1, dt * 4));

  /* falling into the void */
  if (p.y > H + 90) { loseLife('fall', true); return; }

  const hb = { x: p.x + 3, y: p.y + 2, w: p.w - 6, h: p.h - 2 };
  const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2;

  /* spikes */
  for (const s of E.spikes) {
    if (overlap(hb, { x: s.x + 6, y: s.y - 16, w: s.w - 12, h: 16 })) { loseLife('spikes', false); break; }
  }

  /* ink blobs (patrolling, stompable) */
  for (let i = E.blobs.length - 1; i >= 0; i--) {
    const b = E.blobs[i];
    if (b.dead) { b.deadT += dt; if (b.deadT > 0.4) E.blobs.splice(i, 1); continue; }
    b.cx += b.dir * b.speed * dt;
    if (b.cx < b.x1) { b.cx = b.x1; b.dir = 1; } else if (b.cx > b.x2) { b.cx = b.x2; b.dir = -1; }
    const br = { x: b.cx - 17, y: b.y - 26, w: 34, h: 26 };
    if (overlap(hb, br)) {
      if (p.vy > 60 && (p.y + p.h) - br.y < 22) {
        b.dead = true; G.score += 50; p.vy = -500; p.doubleAvail = true; p.jumpCut = true;
        Sound.stomp(); burstW(b.cx, b.y - 12, 16, { color: '#5a7bff', speed: 160, life: 0.8 });
      } else loseLife('inkblot', false);
    }
  }

  /* ink drippers */
  for (const d of E.drippers) {
    d.t += dt;
    if (d.t >= d.period) { d.t -= d.period; E.drops.push({ x: d.x, y: 86, vy: 0, kind: d.kind }); Sound.drip(); }
  }
  for (let i = E.drops.length - 1; i >= 0; i--) {
    const dr = E.drops[i];
    dr.vy = Math.min(dr.vy + 1500 * dt, 760); dr.y += dr.vy * dt;
    let dead = dr.y > H + 20;
    if (!dead) for (const s of solids) if (dr.x > s.x && dr.x < s.x + s.w && dr.y + 8 > s.y && dr.y < s.y + s.h) { dead = true; burstW(dr.x, Math.min(dr.y, s.y), 7, { color: '#4a64d8', speed: 90, up: -60, life: 0.6, size: 0.9 }); break; }
    if (!dead && overlap(hb, { x: dr.x - 6, y: dr.y - 9, w: 12, h: 18 })) { dead = true; burstW(dr.x, dr.y, 8, { color: '#4a64d8', speed: 100, life: 0.6 }); loseLife('ink', false); }
    if (dead) E.drops.splice(i, 1);
  }

  updateExtras(dt, hb, pcx);
  if (G.state !== 'playing') return;

  /* collectibles */
  for (const s of E.stars) {
    if (!s.got && Math.abs(s.x - pcx) < 24 && Math.abs(s.y - pcy) < 30) {
      s.got = true; G.starsGot++; G.score += 100; Sound.star();
      burstW(s.x, s.y, 16, { color: '#ffd34e', speed: 150, life: 0.8, grav: 80 });
    }
  }
  for (const v of E.vials) {
    if (!v.got && Math.abs(v.x - pcx) < 24 && Math.abs(v.y - pcy) < 30) {
      v.got = true; G.ink = Math.min(100, G.ink + 25); G.score += 50; Sound.vial();
      burstW(v.x, v.y, 16, { color: '#7a9cff', speed: 130, life: 0.9, grav: 40 });
      toast('Ink replenished \u2014 the hints grow bright again.', 1.6);
    }
  }

  /* checkpoints */
  for (const c of E.checkpoints) {
    if (!c.active && pcx >= c.x) {
      c.active = true; G.respawn = { x: c.x, y: c.y }; Sound.checkpoint();
      burstW(c.x, GROUND_Y - 30, 10, { color: '#ffb84a', speed: 80, up: -60, life: 0.8, grav: 20 });
    }
  }

  /* tips */
  L.tips.forEach((t, i) => { if (!G.tipsShown[i] && pcx >= t.x && pcx < t.x + 300) { G.tipsShown[i] = true; toast(t.text, 4); } });

  /* portal */
  const pr = G.ent.portal;
  if (overlap(hb, { x: pr.x - 32, y: pr.y - 112, w: 64, h: 112 })) {
    if (portalOpen()) { completeLevel(); return; }
    if (G.time - (G.lastPortalMsg || -9) > 3) {
      G.lastPortalMsg = G.time; Sound.fail();
      toast(E.stations.every(s => s.solved) ? 'The portal is sealed \u2014 defeat the Guardian first!' : 'The portal is sealed \u2014 activate every seal first!', 2.5);
    }
  }

  /* ink fades with time */
  G.ink -= L.inkRate * dt;
  if (G.ink <= 0) inkRanOut();

  /* countdown timer */
  G.timeLeft -= dt;
  const secs = Math.ceil(G.timeLeft);
  if (G.timeLeft <= 10 && secs !== G.lastTick && secs > 0) { G.lastTick = secs; Sound.tick(); }
  if (G.timeLeft <= 0) { G.timeLeft = 0; gameOver('time'); return; }

  /* camera */
  const look = p.face * 70;
  const tx = clamp(pcx + look - W / 2, 0, L.width - W);
  G.cam.x = lerp(G.cam.x, tx, Math.min(1, dt * 5));

  updateParts(partsW, dt);
}

function inkRanOut() {
  G.ink = 45;
  const p = G.player;
  if (G.lives > 0) {
    p.invuln = 0;
    toast('The ink ran dry! The manuscript fades \u2014 a life is lost.', 3);
    loseLife('ink', false);
  }
}

/* ---------- extra mechanics: crumbling pages, saws, teleporters, guardian ---------- */
function portalOpen() {
  const E = G.ent;
  return E.stations.every(s => s.solved) && (!E.guard || E.guard.dead);
}

function updateFades(dt) {                // pages that blink out and return on a timer
  const p = G.player;
  for (const f of G.ent.fades) {
    f.t += dt;
    const ph = f.t % (f.on + f.off), want = ph < f.on;
    f.warn = want && ph > f.on - 0.6;
    if (want && !f.solid) { if (!overlap(p, f)) f.solid = true; else f.t -= dt; }   // never re-form inside the player
    else if (!want) f.solid = false;
    f.a = lerp(f.a, f.solid ? 1 : 0, Math.min(1, dt * 14));
  }
}

function updateExtras(dt, hb, pcx) {
  const E = G.ent, p = G.player;

  /* patrolling saws */
  for (const s of E.saws) {
    const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1;
    s.f += s.dir * s.speed * dt / len;
    if (s.f >= 1) { s.f = 1; s.dir = -1; } else if (s.f <= 0) { s.f = 0; s.dir = 1; }
    s.x = lerp(s.x1, s.x2, s.f); s.y = lerp(s.y1, s.y2, s.f); s.ang += dt * 9;
    const cx = clamp(s.x, hb.x, hb.x + hb.w), cy = clamp(s.y, hb.y, hb.y + hb.h);
    if (Math.hypot(s.x - cx, s.y - cy) < (s.r || 22) - 3) { loseLife('saw', false); break; }
  }

  /* teleport pads (bidirectional pairs) */
  /* a pad only fires after the player has stepped off every pad (so arriving on one never bounces you back) */
  let onPad = false;
  for (const tp of E.teleports) {
    for (const [from, to] of [[tp.a, tp.b], [tp.b, tp.a]]) {
      if (Math.abs(pcx - from.x) < 24 && Math.abs(p.y + p.h - from.y) < 16) {
        onPad = true;
        if (p.tpArmed) {
          burstW(from.x, from.y - 30, 26, { color: '#d8a0ff', speed: 170, life: 0.8, grav: -30 });
          p.x = to.x - p.w / 2; p.y = to.y - p.h; p.vx = 0; p.vy = 0; p.tpArmed = false; p.standing = null; p.onGround = false;
          G.cam.x = clamp(p.x - W * 0.35, 0, G.level.width - W);
          burstW(to.x, to.y - 30, 26, { color: '#a0d8ff', speed: 170, life: 0.8, grav: -30 });
          Sound.warp(); G.flash = 0.25;
          return;
        }
      }
    }
  }
  if (!onPad) p.tpArmed = true;
  if (E.guard) updateGuardian(dt, hb, pcx);
}

function updateGuardian(dt, hb, pcx) {
  const E = G.ent, g = E.guard, p = G.player;
  g.flash = Math.max(0, g.flash - dt);
  const gy = g.gy;                          // ground line of the arena
  /* hazards fired by the guardian */
  for (let i = E.bolts.length - 1; i >= 0; i--) {
    const b = E.bolts[i]; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y > gy || b.x < 0 || b.x > G.level.width) { E.bolts.splice(i, 1); continue; }
    if (overlap(hb, { x: b.x - 8, y: b.y - 8, w: 16, h: 16 })) { E.bolts.splice(i, 1); loseLife('guardian', false); }
  }
  for (let i = E.waves.length - 1; i >= 0; i--) {
    const w = E.waves[i]; w.x += w.vx * dt;
    if (w.x < g.x1 - 140 || w.x > g.x2 + 140) { E.waves.splice(i, 1); continue; }
    if (overlap(hb, { x: w.x - 14, y: gy - 34, w: 28, h: 34 })) loseLife('guardian', false);
  }
  if (g.dead) { g.deadT += dt; return; }
  if (g.state === 'idle') {
    if (pcx > g.x1 - 140) { g.state = 'patrol'; g.shoot = 1.4; g.atk = 4.2; toast('The Guardian of the Final Seal awakens!', 3); Sound.hit(); G.cam.shake = 0.5; }
    return;
  }
  const rage = g.hp <= 1 ? 0.65 : 1;
  const L = g.x1 + 60, R = g.x2 - 60;
  if (g.state === 'patrol') {
    g.x += g.dir * 130 / rage * dt * 0.8; if (g.x > R) { g.x = R; g.dir = -1; } if (g.x < L) { g.x = L; g.dir = 1; }
    g.y = lerp(g.y, 170 + Math.sin(G.time * 2) * 12, Math.min(1, dt * 4));
    g.shoot -= dt; g.atk -= dt;
    if (g.shoot <= 0) {
      g.shoot = 1.9 * rage;
      const a = Math.atan2(p.y + 20 - g.y, pcx - g.x), n = g.hp <= 1 ? [-0.3, 0, 0.3] : [0];
      for (const o of n) E.bolts.push({ x: g.x, y: g.y + 20, vx: Math.cos(a + o) * 250, vy: Math.sin(a + o) * 250 });
      Sound.drip();
    }
    if (g.atk <= 0) { g.state = 'tele'; g.t = 0.95 * rage + 0.2; g.tx = clamp(pcx, L, R); toast('Slam incoming — keep moving!', 1.2); }
  } else if (g.state === 'tele') {
    g.x = lerp(g.x, g.tx, Math.min(1, dt * 7)); g.y = lerp(g.y, 120, Math.min(1, dt * 4)); g.t -= dt;
    if (g.t <= 0) { g.state = 'slam'; g.vy = 200; }
  } else if (g.state === 'slam') {
    g.vy = Math.min(g.vy + 3200 * dt, 1100); g.y += g.vy * dt;
    if (g.y + g.h / 2 >= gy) {
      g.y = gy - g.h / 2; g.state = 'stun'; g.t = g.hp <= 1 ? 2.4 : 3.0;
      E.waves.push({ x: g.x, vx: -280 }, { x: g.x, vx: 280 });
      G.cam.shake = 0.45; Sound.hit(); burstW(g.x, gy, 30, { color: '#7a8cff', speed: 260, up: -120, life: 1 });
    }
  } else if (g.state === 'stun') {
    g.t -= dt; if (g.t <= 0) g.state = 'rise';
  } else if (g.state === 'rise') {
    g.y -= 320 * dt; if (g.y <= 170) { g.y = 170; g.state = 'patrol'; g.atk = 4.2 * rage; g.shoot = 1; }
  }
  /* contact */
  const r = { x: g.x - g.w / 2 + 8, y: g.y - g.h / 2 + 6, w: g.w - 16, h: g.h - 6 };
  if (overlap(hb, r)) {
    if (g.state === 'stun' && p.vy > 0 && (p.y + p.h) < r.y + 40) {
      g.hp--; g.flash = 0.6; p.vy = -600; p.doubleAvail = true; p.jumpCut = true; G.score += 300; Sound.stomp(); G.cam.shake = 0.3;
      burstW(g.x, g.y - 20, 28, { color: '#ffd34e', speed: 260, life: 1 });
      if (g.hp <= 0) {
        g.dead = true; g.state = 'dead'; E.bolts.length = 0; E.waves.length = 0; G.score += 1000; G.flash = 0.7; Sound.seal();
        burstW(g.x, g.y, 90, { color: '#ffe08a', speed: 380, life: 1.6 });
        toast('The Guardian is vanquished — the golden portal awakens!', 4);
      } else { g.state = 'rise'; toast(g.hp + ' strike' + (g.hp > 1 ? 's' : '') + ' left!', 1.4); }
    } else if (g.state !== 'stun') loseLife('guardian', false);
  }
}

/* ---------- interaction ---------- */
function nearestStation() {
  const p = G.player;
  for (const s of G.ent.stations) {
    if (Math.abs(p.x + p.w / 2 - s.x) < 58 && p.onGround && Math.abs(p.y + p.h - (s.y || GROUND_Y)) < 8) return s;
  }
  return null;
}
function tryInteract() {
  const s = nearestStation();
  if (!s) return;
  if (s.solved) { toast('This seal is already active.', 1.8); return; }
  if (s.requires && !G.ent.stations.find(q => q.id === s.requires).solved) { toast('This seal is dormant — awaken the earlier seal first.', 2.4); Sound.fail(); return; }
  openPuzzle(s);
}
function applySeal(st) {
  const E = G.ent; st.applied = true;
  for (const h of E.hidden) if (h.seal === st.id) {
    h.revealed = true;
    for (let i = 0; i < 40; i++) burstW(h.x + Math.random() * h.w, h.y + 4, 1, { color: '#ffe08a', speed: 60, up: -80, life: 1.2, grav: -20 });
  }
  for (const d of E.doors) if (d.seal === st.id) {
    d.unlocked = true; Sound.door();
    for (let i = 0; i < 30; i++) burstW(d.x + Math.random() * d.w, d.y + Math.random() * d.h, 1, { color: '#ff5a6a', speed: 80, life: 1.2, grav: 40 });
  }
  toast(st.unlock, 3.5);
}

/* ===================================================================
   8. PLANIMETER PUZZLE
   =================================================================== */
function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
function polyArea(pts) {                  // shoelace formula, in pixels^2
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; a += pts[i].x * pts[j].y - pts[j].x * pts[i].y; }
  return Math.abs(a) / 2;
}
function enclosedCells(pts) {             // set of r*cols+c whose centre lies inside the loop
  const set = new Set();
  if (pts.length < 3) return set;
  for (let r = 0; r < GRID.rows; r++) for (let c = 0; c < GRID.cols; c++) {
    if (pointInPoly(GRID.x + (c + 0.5) * GRID.cell, GRID.y + (r + 0.5) * GRID.cell, pts)) set.add(r * GRID.cols + c);
  }
  return set;
}

function openPuzzle(st) {
  puzzle = {
    st, path: [], drawing: false, enclosed: new Set(), reading: 0,
    timeLeft: st.time, message: st.hint, msgColor: '#4a2a12', msgT: 0, fadeT: 0, failed: false,
    stamps: [], complete: false, sealT: 0, shake: 0, closeAt: 0, scratchT: 0
  };
  G.state = 'puzzle'; Sound.openPuzzle();
  canvas.style.cursor = 'crosshair';
}
function closePuzzle() {
  if (!puzzle) return;
  const st = puzzle.st;
  puzzle = null; G.state = 'playing'; canvas.style.cursor = 'default'; partsS.length = 0;
  G.player.buffer = 0;
  if (st.solved && !st.applied) applySeal(st);
  updateHud();
}
function clearTrace() {
  if (!puzzle || puzzle.complete) return;
  puzzle.path = []; puzzle.enclosed = new Set(); puzzle.drawing = false; puzzle.reading = 0; puzzle.failed = false; puzzle.fadeT = 0;
}

function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('pointerdown', e => {
  Sound.init();
  if (G.state !== 'puzzle' || !puzzle || puzzle.complete || e.button === 2) return;
  const pt = canvasPoint(e);
  puzzle.path = [pt]; puzzle.drawing = true; puzzle.failed = false; puzzle.fadeT = 0; puzzle.enclosed = new Set(); puzzle.reading = 0;
  puzzle.message = 'Trace around the territory...'; puzzle.msgColor = '#4a2a12';
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
canvas.addEventListener('pointermove', e => {
  if (G.state !== 'puzzle' || !puzzle || !puzzle.drawing) return;
  const pt = canvasPoint(e), last = puzzle.path[puzzle.path.length - 1];
  if (Math.hypot(pt.x - last.x, pt.y - last.y) < 3) return;
  puzzle.path.push(pt);
  if (puzzle.path.length > 3) {
    puzzle.enclosed = enclosedCells(puzzle.path);
    puzzle.reading = polyArea(puzzle.path) / (GRID.cell * GRID.cell);
  }
  if (puzzle.scratchT <= 0) { Sound.scratch(); puzzle.scratchT = 0.07; }
});
const endTrace = () => { if (G.state === 'puzzle' && puzzle && puzzle.drawing) finishTrace(); };
canvas.addEventListener('pointerup', endTrace);
canvas.addEventListener('pointercancel', endTrace);
canvas.addEventListener('contextmenu', e => { if (G.state === 'puzzle') { e.preventDefault(); clearTrace(); } });

function failTrace(msg) {
  const P = puzzle;
  P.failed = true; P.fadeT = 1.0; P.message = msg; P.msgColor = '#9a1420'; P.shake = 0.35;
  G.ink = Math.max(0, G.ink - 8);
  Sound.fail();
  if (G.ink <= 0) { closePuzzle(); inkRanOut(); }
}

function finishTrace() {
  const P = puzzle; P.drawing = false;
  const pts = P.path;
  if (pts.length < 12) { P.path = []; P.enclosed = new Set(); P.reading = 0; return; }
  const first = pts[0], last = pts[pts.length - 1];
  const gap = Math.hypot(first.x - last.x, first.y - last.y);
  P.reading = polyArea(pts) / (GRID.cell * GRID.cell);
  const enc = enclosedCells(pts); P.enclosed = enc;
  if (gap > CLOSE_DIST) { failTrace('The boundary is not closed \u2014 finish your loop near where you began.'); return; }
  if (enc.size === 0) { failTrace('Nothing was enclosed \u2014 draw a larger loop around the territory.'); return; }

  const tol = G.level.tol;
  let best = null;
  const nextT = P.st.targets.find(q => !P.st.solvedLetters[q.letter]);
  for (const T of P.st.targets) {
    if (P.st.solvedLetters[T.letter]) continue;
    if (P.st.ordered && T !== nextT) continue;           // ordered seals: stamp A, then B, then C
    let inter = 0;
    for (const [r, c] of T.cells) if (enc.has(r * GRID.cols + c)) inter++;
    const cov = inter / T.cells.length, spill = enc.size - inter;
    const allowed = Math.max(tol.spillMin, Math.round(T.cells.length * tol.spillPct));
    if (cov >= tol.cov && spill <= allowed) { sealTarget(T, enc.size); return; }
    const sc = cov - spill * 0.03;
    if (!best || sc > best.sc) best = { T, cov, spill, allowed, sc };
  }
  if (!best) { failTrace('Every territory here is already sealed.'); return; }  const pct = Math.round(best.cov * 100);
  if (best.cov < tol.cov) failTrace(`The seal rejects it: only ${pct}% of Territory ${best.T.letter} is enclosed (${enc.size} cells traced, ${best.T.cells.length} needed).`);
  else failTrace(`The seal rejects it: your loop spills ${best.spill} cells outside Territory ${best.T.letter} (max ${best.allowed}).`);
}

function sealTarget(T, cellCount) {
  const P = puzzle, st = P.st;
  st.solvedLetters[T.letter] = true;
  P.stamps.push({ letter: T.letter, t: 0, x: T.cx, y: T.cy, color: T.color });
  G.score += 250;
  P.fadeT = 0.6; P.failed = false;
  burstS(T.cx, T.cy, 36, { color: '#ffd34e', speed: 220, life: 1.1 });
  P.message = `Territory ${T.letter} sealed \u2014 ${cellCount} cells enclosed. (+250)`; P.msgColor = '#1c6a2a';
  if (st.targets.every(t => st.solvedLetters[t.letter])) {
    st.solved = true; P.complete = true; P.sealT = 0; P.closeAt = 2.0;
    G.score += 250; Sound.seal(); G.flash = 0.5;
    P.message = 'The seal is complete!  (+250)';
    burstS(W / 2, H / 2, 70, { color: '#ff6a5a', speed: 300, life: 1.4 });
  } else {
    Sound.target();
    const left = st.targets.filter(t => !st.solvedLetters[t.letter]).length;
    P.message += `  ${left} territor${left > 1 ? 'ies' : 'y'} remaining.`;
  }
  updateHud();
}

function updatePuzzle(dt) {
  const P = puzzle; if (!P) return;
  P.scratchT -= dt; P.shake = Math.max(0, P.shake - dt);
  updateParts(partsS, dt);
  for (const s of P.stamps) s.t += dt;
  if (P.fadeT > 0) { P.fadeT -= dt; if (P.fadeT <= 0 && !P.complete) { P.path = []; P.enclosed = new Set(); P.reading = 0; P.failed = false; } }
  if (P.complete) {
    P.sealT += dt;
    if (P.sealT >= P.closeAt) closePuzzle();
    return;
  }
  /* time pressure: the puzzle timer and the ink both run out */
  P.timeLeft -= dt;
  G.ink -= G.level.inkRate * 1.5 * dt;
  if (P.timeLeft <= 0) {
    G.ink = Math.max(0, G.ink - 10);
    closePuzzle(); toast('The ink dried before the seal could form! (-10% ink)', 3); Sound.fail();
    if (G.ink <= 0) inkRanOut();
    return;
  }
  if (G.ink <= 0) { closePuzzle(); inkRanOut(); }
}

/* ===================================================================
   9. RENDERING
   =================================================================== */
/* parallax helper: calls fn(screenX, tileIndex, seededRandom) for each visible tile of width `span` */
function layer(camX, par, span, fn) {
  const off = camX * par, i0 = Math.floor(off / span) - 1, i1 = Math.floor((off + W) / span) + 1;
  for (let i = i0; i <= i1; i++) fn(i * span - off, i, mulberry32(i * 7919 + 13));
}
function drawGear(cx, cy, R, teeth, ang, fill, stroke) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.beginPath();
  const s = Math.PI / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * 2 * s;
    ctx.lineTo(Math.cos(a - s * 0.55) * R, Math.sin(a - s * 0.55) * R); ctx.lineTo(Math.cos(a - s * 0.3) * R * 1.15, Math.sin(a - s * 0.3) * R * 1.15);
    ctx.lineTo(Math.cos(a + s * 0.3) * R * 1.15, Math.sin(a + s * 0.3) * R * 1.15); ctx.lineTo(Math.cos(a + s * 0.55) * R, Math.sin(a + s * 0.55) * R);
  }
  ctx.closePath(); ctx.moveTo(R * 0.38, 0); ctx.arc(0, 0, R * 0.38, 0, Math.PI * 2, true);
  ctx.fillStyle = fill; ctx.fill('evenodd');
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.restore();
}
const BG = {
  cave(camX, t) {
    layer(camX, 0.1, 360, (x, i, r) => {
      ctx.fillStyle = '#06141c';
      for (let k = 0; k < 4; k++) { const sx = x + k * 90 + r() * 40, h = 90 + r() * 140; ctx.beginPath(); ctx.moveTo(sx - 30, 0); ctx.lineTo(sx + 30, 0); ctx.lineTo(sx + r() * 12, h); ctx.fill(); }
    });
    layer(camX, 0.25, 300, (x, i, r) => {
      ctx.fillStyle = '#030b10';
      for (let k = 0; k < 3; k++) { const sx = x + r() * 280, h = 60 + r() * 120; ctx.beginPath(); ctx.moveTo(sx - 20, 0); ctx.lineTo(sx + 20, 0); ctx.lineTo(sx, h); ctx.fill(); }
      for (let k = 0; k < 2; k++) { const sx = x + r() * 280, h = 70 + r() * 90; ctx.beginPath(); ctx.moveTo(sx - 26, H); ctx.lineTo(sx + 26, H); ctx.lineTo(sx, H - h); ctx.fill(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const fx = x + r() * 280, fy = 430 + r() * 40, pulse = 0.5 + 0.5 * Math.sin(t * 1.6 + i);
      ctx.fillStyle = `rgba(80,240,200,${0.1 + 0.12 * pulse})`; ctx.beginPath(); ctx.arc(fx, fy, 22, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(160,255,230,${0.4 + 0.3 * pulse})`; ctx.beginPath(); ctx.arc(fx, fy, 4, 0, 7); ctx.fill(); ctx.restore();
    });
  },
  gears(camX, t) {
    layer(camX, 0.1, 520, (x, i, r) => drawGear(x + 260, 220 + r() * 120, 170 + r() * 50, 18, t * 0.12 * (i % 2 ? -1 : 1) + i, '#1e1209', 'rgba(255,190,90,.12)'));
    layer(camX, 0.24, 340, (x, i, r) => {
      drawGear(x + 90 + r() * 120, 120 + r() * 300, 60 + r() * 40, 12, -t * 0.4 * (i % 2 ? -1 : 1) + i, '#2c1b0c', 'rgba(255,190,90,.22)');
      ctx.fillStyle = 'rgba(255,190,90,.07)'; ctx.fillRect(x + 20, 0, 6, H);               // hanging chains of the library
    });
  },
  fortress(camX, t) {
    layer(camX, 0.12, 320, (x, i, r) => {
      ctx.fillStyle = '#240509'; ctx.fillRect(x, 300, 320, 240);
      for (let k = 0; k < 8; k++) ctx.fillRect(x + k * 40 + 6, 276, 26, 26);
      ctx.fillStyle = 'rgba(255,90,60,.12)'; for (let k = 0; k < 3; k++) ctx.fillRect(x + 40 + k * 100, 340, 14, 40);
    });
    layer(camX, 0.3, 280, (x, i, r) => {
      ctx.fillStyle = '#12030a'; ctx.fillRect(x + 60, 0, 50, H);
      ctx.fillStyle = '#7a0e1c'; ctx.beginPath(); ctx.moveTo(x + 66, 60); ctx.lineTo(x + 104, 60); ctx.lineTo(x + 104, 210); ctx.lineTo(x + 85, 186); ctx.lineTo(x + 66, 210); ctx.fill();
      ctx.fillStyle = '#e8b83e'; ctx.beginPath(); ctx.arc(x + 85, 110, 9, 0, 7); ctx.fill();
      const fx = x + 200, fl = 1 + 0.15 * Math.sin(t * 12 + i * 3);
      ctx.fillStyle = '#2a0a0a'; ctx.fillRect(fx - 3, 320, 6, 60);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,120,40,.22)'; ctx.beginPath(); ctx.arc(fx, 308, 36 * fl, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff9a3a'; ctx.beginPath(); ctx.ellipse(fx, 308, 6, 13 * fl, 0, 0, 7); ctx.fill(); ctx.restore();
    });
  },
  ice(camX, t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) for (let x = 0; x < W; x += 16) {          // aurora ribbons
      const y = 70 + k * 46 + Math.sin(x * 0.012 + t * 0.5 + k * 2 - camX * 0.0006) * 28;
      const g = ctx.createLinearGradient(0, y, 0, y + 110); g.addColorStop(0, k ? 'rgba(120,255,200,.10)' : 'rgba(120,180,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, 16, 110);
    }
    ctx.restore();
    layer(camX, 0.1, 420, (x, i, r) => { ctx.fillStyle = '#0a2236'; ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 120 + r() * 60, 230 + r() * 80); ctx.lineTo(x + 250, H); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 180, H); ctx.lineTo(x + 300 + r() * 50, 270 + r() * 70); ctx.lineTo(x + 440, H); ctx.fill(); });
    layer(camX, 0.26, 260, (x, i, r) => {
      for (let k = 0; k < 2; k++) {
        const cx = x + r() * 230, h = 90 + r() * 140, w = 18 + r() * 16;
        ctx.fillStyle = 'rgba(140,210,255,.16)'; ctx.beginPath(); ctx.moveTo(cx - w, H); ctx.lineTo(cx - w * 0.6, H - h); ctx.lineTo(cx, H - h - 28); ctx.lineTo(cx + w * 0.6, H - h); ctx.lineTo(cx + w, H); ctx.fill();
        ctx.strokeStyle = 'rgba(200,240,255,.3)'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    });
  },
  islands(camX, t) {
    const sr = mulberry32(5); ctx.fillStyle = '#fff';
    for (let k = 0; k < 90; k++) { const x = ((sr() * W * 2 - camX * 0.03) % W + W) % W, y = sr() * 380; ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 0.8 + k)); ctx.fillRect(x, y, 2, 2); }
    ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(W * 0.72, 150, 10, W * 0.72, 150, 150); g.addColorStop(0, 'rgba(255,230,255,.5)'); g.addColorStop(1, 'rgba(160,100,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const isl = (x, y, w, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, w / 2, 11, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + 6, y + w * 0.6); ctx.lineTo(x + w / 2, y); ctx.fill(); };
    layer(camX, 0.12, 420, (x, i, r) => isl(x + 100 + r() * 200, 200 + r() * 120 + Math.sin(t * 0.5 + i) * 8, 140 + r() * 90, '#150a38'));
    layer(camX, 0.3, 330, (x, i, r) => isl(x + 60 + r() * 220, 120 + r() * 260 + Math.sin(t * 0.7 + i * 2) * 10, 90 + r() * 80, '#0d0626'));
  },
  ruins(camX, t) {
    const g = ctx.createRadialGradient(W * 0.7 - (camX * 0.03) % 80, 400, 10, W * 0.7, 400, 330); g.addColorStop(0, 'rgba(255,170,70,.55)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffcf8a'; ctx.beginPath(); ctx.arc(W * 0.7, 380, 46, 0, 7); ctx.fill();
    layer(camX, 0.12, 300, (x, i, r) => {
      ctx.fillStyle = '#2a1508';
      for (let k = 0; k < 3; k++) { const cx = x + 30 + k * 90, h = 120 + r() * 160; ctx.fillRect(cx, H - h, 34, h); if (r() < 0.6) ctx.fillRect(cx - 6, H - h - 12, 46, 12); }
    });
    layer(camX, 0.28, 360, (x, i, r) => {
      ctx.fillStyle = '#170c05'; const cx = x + 60 + r() * 100, h = 200 + r() * 120;
      ctx.fillRect(cx, H - h, 46, h); ctx.fillRect(cx + 150, H - h * 0.7, 46, h * 0.7);
      ctx.beginPath(); ctx.moveTo(cx + 46, H - h); ctx.arc(cx + 98, H - h, 52, Math.PI, 0); ctx.lineTo(cx + 150, H - h * 0.7); ctx.lineTo(cx + 150, H - h + 20); ctx.lineTo(cx + 46, H - h + 20); ctx.fill();
    });
  },
  infinite(camX, t) {
    ctx.save(); ctx.translate(W * 0.5, 250); ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#ff6ee0'; ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) { ctx.save(); ctx.rotate(t * 0.12 * (k % 2 ? -1 : 1)); ctx.beginPath(); ctx.ellipse(0, 0, 60 + k * 55, 18 + k * 20, k * 0.6, 0, 7); ctx.stroke(); ctx.restore(); }
    ctx.restore();
    const glyphs = 'ΑΩΣΨΦΛΞΠΔΘ'; ctx.font = `15px ${SERIF}`; ctx.textAlign = 'center';
    layer(camX, 0.2, 200, (x, i, r) => {
      for (let k = 0; k < 2; k++) {
        const cx = x + r() * 180, sp = 20 + r() * 40, y0 = r() * H;
        for (let j = 0; j < 12; j++) { const y = ((y0 + t * sp + j * 24) % (H + 80)) - 40; ctx.fillStyle = `rgba(255,120,230,${0.05 + 0.25 * (1 - j / 12)})`; ctx.fillText(glyphs[Math.floor(r() * glyphs.length)], cx, y); }
      }
    });
    layer(camX, 0.1, 480, (x, i, r) => { ctx.strokeStyle = 'rgba(255,100,220,.08)'; ctx.lineWidth = 1; ctx.beginPath(); for (let k = 0; k < 6; k++) { ctx.moveTo(x + r() * 480, 0); ctx.lineTo(x + r() * 480, H); } ctx.stroke(); });
  },
  grand(camX, t) {
    ctx.save(); ctx.translate(W * 0.6, 210); ctx.globalAlpha = 0.14; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(0, 0, 90 + k * 40, 0, 7); ctx.stroke(); }
    ctx.rotate(t * 0.06); for (let k = 0; k < 36; k++) { ctx.rotate(Math.PI / 18); ctx.fillStyle = '#ffe08a'; ctx.fillRect(250, -3, 14, 6); } ctx.restore();
    layer(camX, 0.14, 380, (x, i, r) => {
      const wx = x + 120, g = ctx.createLinearGradient(0, 80, 0, 420); g.addColorStop(0, 'rgba(255,200,90,.35)'); g.addColorStop(0.5, 'rgba(200,90,255,.22)'); g.addColorStop(1, 'rgba(60,120,255,.18)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(wx, 420); ctx.lineTo(wx, 170); ctx.arc(wx + 70, 170, 70, Math.PI, 0); ctx.lineTo(wx + 140, 420); ctx.fill();
      ctx.strokeStyle = 'rgba(255,225,130,.5)'; ctx.lineWidth = 3; ctx.stroke(); ctx.beginPath(); ctx.moveTo(wx + 70, 100); ctx.lineTo(wx + 70, 420); ctx.moveTo(wx, 260); ctx.lineTo(wx + 140, 260); ctx.stroke();
    });
    layer(camX, 0.3, 300, (x, i, r) => { ctx.fillStyle = '#0a0518'; ctx.fillRect(x + 30, 0, 56, H); ctx.fillStyle = 'rgba(255,225,130,.5)'; ctx.fillRect(x + 30, 0, 3, H); ctx.fillRect(x + 83, 0, 3, H); });
  }
};

function drawBackground(camX, t) {
  const th = G.theme || THEMES.archive, sky = th.sky;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, sky[0]); g.addColorStop(0.55, sky[1]); g.addColorStop(1, sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (th.bg === 'library') { drawLibraryBg(camX, t); if (th.tint) { ctx.fillStyle = th.tint; ctx.fillRect(0, 0, W, H); } }
  else if (BG[th.bg]) BG[th.bg](camX, t);
  if (th.bg === 'infinite' || th.bg === 'grand') drawFloatPages(camX, t);
  drawMotes(camX, t);
}
function drawLibraryBg(camX, t) {
  /* big faint rune circle */
  ctx.save(); ctx.translate(W * 0.68 - (camX * 0.04) % 400, 190); ctx.globalAlpha = 0.09;
  ctx.strokeStyle = '#e6b94a'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, 90 + i * 28, 0, 7); ctx.stroke(); }
  ctx.rotate(t * 0.05);
  for (let i = 0; i < 24; i++) { ctx.rotate(Math.PI / 12); ctx.fillStyle = '#e6b94a'; ctx.fillRect(116, -3, 8, 6); }
  ctx.restore();

  /* arches + bookshelves (two parallax layers) */
  for (const L of [{ par: 0.12, a: 0.45 }, { par: 0.28, a: 0.8 }]) {
    ctx.globalAlpha = L.a;
    const off = -((camX * L.par) % 360);
    for (let x = off - 360; x < W + 360; x += 360) ctx.drawImage(bgTile, Math.round(x), 0);
  }
  ctx.globalAlpha = 1;

  /* light shafts */
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const x0 = ((i * 380 + 120 - camX * 0.2) % (W + 300) + W + 300) % (W + 300) - 150;
    const lg = ctx.createLinearGradient(x0, 0, x0 + 150, H);
    const sc = (G.theme && G.theme.shaft) || '120,150,255';
    lg.addColorStop(0, `rgba(${sc},.07)`); lg.addColorStop(1, `rgba(${sc},0)`);
    ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0 + 60, 0); ctx.lineTo(x0 + 250, H); ctx.lineTo(x0 + 90, H); ctx.fill();
  }
  ctx.restore();
  drawFloatPages(camX, t);
}
function drawFloatPages(camX, t) {
  for (const p of floatPages) {
    const span = W + 400;
    const x = (((p.x - camX * p.par) % span) + span) % span - 200;
    const y = p.y + Math.sin(t * p.sp + p.ph) * 14;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot + Math.sin(t * p.sp * 0.7 + p.ph) * 0.15);
    ctx.globalAlpha = 0.35 + p.par * 0.35; ctx.scale(p.sc, p.sc);
    ctx.drawImage(pageSprites[p.spr], -45, -60);
    ctx.restore();
  }
}
function drawMotes(camX, t) {
  const th = G.theme || THEMES.archive, dir = th.fall ? -1 : 1;     // snow falls, embers and dust rise
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const m of motes) {
    const x = (((m.x - camX * m.par * 0.6 + t * m.sp) % W) + W) % W;
    const y = (((m.y - dir * t * m.sp * 0.8) % H) + H) % H;
    ctx.globalAlpha = 0.25 + 0.35 * Math.sin(t * 1.5 + m.ph) ** 2;
    ctx.fillStyle = th.mote; ctx.beginPath(); ctx.arc(x, y, m.s * (th.fall ? 1.3 : 1), 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawStone(r, thick) {
  ctx.fillStyle = stonePattern; ctx.fillRect(r.x, r.y, r.w, r.h);
  const sh = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,10,.55)');
  ctx.fillStyle = sh; ctx.fillRect(r.x, r.y, r.w, r.h);
  /* golden glowing border */
  const th = G.theme || THEMES.archive, E = th.edge;
  if (th.tint) { ctx.fillStyle = th.tint; ctx.fillRect(r.x, r.y, r.w, r.h); }
  if (r.ice) {                                    // glazed surface
    ctx.fillStyle = 'rgba(170,230,255,.32)'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let x = r.x + 14; x < r.x + r.w - 10; x += 46) ctx.fillRect(x, r.y + 6, 16, 2);
  }
  const gl = ctx.createLinearGradient(0, r.y - 14, 0, r.y);
  gl.addColorStop(0, `rgba(${E},0)`); gl.addColorStop(1, `rgba(${E},.28)`);
  ctx.fillStyle = gl; ctx.fillRect(r.x, r.y - 14, r.w, 14);
  ctx.fillStyle = `rgb(${E})`; ctx.fillRect(r.x, r.y, r.w, 3);
  ctx.fillStyle = 'rgba(255,250,220,.7)'; ctx.fillRect(r.x, r.y, r.w, 1);
  ctx.fillStyle = `rgba(${E},.6)`; ctx.fillRect(r.x, r.y, 2, r.h); ctx.fillRect(r.x + r.w - 2, r.y, 2, r.h);
  if (thick) { ctx.fillStyle = `rgba(${E},.4)`; ctx.fillRect(r.x, r.y + r.h - 2, r.w, 2); }
  if (th.bg === 'islands' && r.y + r.h < 520 && !r.mover) {   // floating rock underside
    ctx.fillStyle = '#1a0e3a'; ctx.beginPath(); ctx.moveTo(r.x, r.y + r.h); ctx.lineTo(r.x + r.w / 2, r.y + r.h + Math.min(90, r.w * 0.45)); ctx.lineTo(r.x + r.w, r.y + r.h); ctx.fill();
    ctx.strokeStyle = `rgba(${E},.4)`; ctx.lineWidth = 1.5; ctx.stroke();
  }
}

function drawHidden(h, t) {
  if (!h.revealed) {
    ctx.save(); ctx.globalAlpha = 0.14 + 0.08 * Math.sin(t * 2);
    ctx.strokeStyle = '#e6b94a'; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 20; ctx.lineWidth = 2;
    ctx.strokeRect(h.x + 1, h.y + 1, h.w - 2, 18); ctx.restore();
    return;
  }
  ctx.save(); ctx.globalAlpha = h.anim;
  const g = ctx.createLinearGradient(0, h.y, 0, h.y + h.h);
  g.addColorStop(0, '#f6e6b2'); g.addColorStop(0.35, '#d8bd80'); g.addColorStop(1, '#3a3050');
  ctx.shadowColor = '#ffd870'; ctx.shadowBlur = 18 * h.anim;
  ctx.fillStyle = g; ctx.fillRect(h.x, h.y, h.w, h.h);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f6d36a'; ctx.fillRect(h.x, h.y, h.w, 3);
  ctx.strokeStyle = 'rgba(120,60,20,.5)'; ctx.lineWidth = 1.5;
  for (let x = h.x + 30; x < h.x + h.w - 20; x += 54) { ctx.beginPath(); ctx.moveTo(x, h.y + 12); ctx.lineTo(x + 12, h.y + 12); ctx.moveTo(x + 6, h.y + 8); ctx.lineTo(x + 6, h.y + 24); ctx.stroke(); }
  ctx.restore();
}

function drawMover(m, t) {
  drawStone(m, true);
  ctx.save(); ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 3);
  ctx.fillStyle = '#9fd0ff';
  for (let x = m.x + 12; x < m.x + m.w - 8; x += 22) ctx.fillRect(x, m.y + m.h - 7, 10, 2);
  ctx.restore();
}

function drawSpikes(s) {
  const n = Math.max(1, Math.round(s.w / 20)), w = s.w / n;
  for (let i = 0; i < n; i++) {
    const x = s.x + i * w;
    const g = ctx.createLinearGradient(x, s.y - 22, x, s.y);
    g.addColorStop(0, '#e2ecff'); g.addColorStop(1, '#55668f');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + 1, s.y); ctx.lineTo(x + w / 2, s.y - 22); ctx.lineTo(x + w - 1, s.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,15,40,.8)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(x + w / 2, s.y - 20); ctx.lineTo(x + w / 2 - 2, s.y - 6); ctx.stroke();
  }
}

function drawStar(x, y, t, ph) {
  const sx = Math.cos(t * 2.2 + ph), by = Math.sin(t * 2 + ph) * 3;
  ctx.save(); ctx.translate(x, y + by); ctx.scale(0.35 + Math.abs(sx) * 0.65, 1);
  ctx.shadowColor = '#ffc800'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffd34e'; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 14; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill();
  ctx.restore();
}
function drawVial(x, y, t, ph) {
  const by = Math.sin(t * 2.4 + ph) * 3;
  ctx.save(); ctx.translate(x, y + by);
  ctx.shadowColor = '#6f8dff'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#16205e'; rr(ctx, -8, -4, 16, 16, 5); ctx.fill();
  ctx.fillStyle = '#6f8dff'; rr(ctx, -6, 0, 12, 10, 3); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#c9a15a'; ctx.fillRect(-4, -9, 8, 6); ctx.fillStyle = '#e8d6a0'; ctx.fillRect(-3, -12, 6, 3);
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-5, 1, 2, 7);
  ctx.restore();
}

function drawBlob(b, t) {
  const bx = b.cx, by = b.y;
  const sq = b.dead ? 1 - b.deadT / 0.4 : 1;
  ctx.save(); ctx.translate(bx, by); ctx.scale(1 + (1 - sq) * 0.8, sq * (1 + Math.sin(t * 8 + b.ph) * 0.08));
  ctx.shadowColor = '#3a54e0'; ctx.shadowBlur = 12;
  const g = ctx.createRadialGradient(-4, -16, 2, 0, -12, 22); g.addColorStop(0, '#4a62d8'); g.addColorStop(1, '#0b1038');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.quadraticCurveTo(-20, -26, 0, -27); ctx.quadraticCurveTo(20, -26, 18, 0);
  ctx.quadraticCurveTo(10, 4, 4, 0); ctx.quadraticCurveTo(-4, 5, -10, 0); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe36a'; ctx.beginPath(); ctx.arc(-6 * b.dir * -1 + (b.dir > 0 ? -1 : 1), -15, 3.4, 0, 7); ctx.arc(6 + (b.dir > 0 ? 1 : -1) * 0, -15, 3.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#100808'; ctx.beginPath(); ctx.arc(-5 + b.dir * 1.2, -15, 1.5, 0, 7); ctx.arc(7 + b.dir * 1.2, -15, 1.5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#100808'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-10, -21); ctx.lineTo(-2, -18); ctx.moveTo(12, -21); ctx.lineTo(4, -18); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-8, -22, 4, 2.2, -0.5, 0, 7); ctx.fill();
  ctx.restore();
}

function drawDripper(d) {
  ctx.fillStyle = '#05081c'; ctx.beginPath(); ctx.moveTo(d.x - 16, 0); ctx.lineTo(d.x + 16, 0); ctx.lineTo(d.x + 4, 52); ctx.quadraticCurveTo(d.x, 68, d.x - 4, 52); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(111,141,255,.4)'; ctx.stroke();
  const tel = clamp((d.t - (d.period - 0.8)) / 0.8, 0, 1);
  if (tel > 0) {
    ctx.save(); ctx.shadowColor = '#4a64d8'; ctx.shadowBlur = 10; ctx.fillStyle = '#4a64d8';
    ctx.beginPath(); ctx.arc(d.x, 64 + tel * 18, 3 + tel * 5, 0, 7); ctx.fill(); ctx.restore();
  }
}
function drawDrop(dr) {
  const ice = dr.kind === 'ice';
  ctx.save(); ctx.shadowColor = ice ? '#9fe8ff' : '#4a64d8'; ctx.shadowBlur = 12; ctx.fillStyle = ice ? '#cdf4ff' : '#5870ea';
  if (ice) { ctx.beginPath(); ctx.moveTo(dr.x, dr.y + 12); ctx.lineTo(dr.x - 6, dr.y - 8); ctx.lineTo(dr.x + 6, dr.y - 8); ctx.closePath(); ctx.fill(); }
  else { ctx.beginPath(); ctx.moveTo(dr.x, dr.y - 12); ctx.quadraticCurveTo(dr.x + 8, dr.y + 2, dr.x, dr.y + 8); ctx.quadraticCurveTo(dr.x - 8, dr.y + 2, dr.x, dr.y - 12); ctx.fill(); }
  ctx.restore();
}

/* ---- new level objects ---- */
function drawFade(f, t) {
  const E = (G.theme || THEMES.archive).edge;
  if (f.a < 0.05) {                                   // ghost outline while gone
    ctx.save(); ctx.strokeStyle = `rgba(${E},.35)`; ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeRect(f.x + 1, f.y + 1, f.w - 2, f.h - 2); ctx.restore(); return;
  }
  ctx.save(); ctx.globalAlpha = f.a * (f.warn ? 0.5 + 0.5 * Math.sin(t * 40) ** 2 : 1);
  drawStone(f, true);
  ctx.fillStyle = `rgba(${E},.6)`; for (let x = f.x + 10; x < f.x + f.w - 8; x += 16) ctx.fillRect(x, f.y + f.h - 8, 8, 2);
  ctx.restore();
}
function drawOrbit(m) {
  ctx.save(); ctx.strokeStyle = `rgba(${(G.theme || THEMES.archive).edge},.16)`; ctx.setLineDash([4, 8]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(m.cx, m.cy, m.r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = `rgba(${(G.theme || THEMES.archive).edge},.35)`; ctx.beginPath(); ctx.arc(m.cx, m.cy, 5, 0, 7); ctx.fill(); ctx.restore();
}
function drawTeleport(p, t, hue) {
  ctx.save(); ctx.translate(p.x, p.y - 34);
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 54); g.addColorStop(0, `hsla(${hue},100%,75%,.5)`); g.addColorStop(1, `hsla(${hue},100%,60%,0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 54, 0, 7); ctx.fill();
  ctx.strokeStyle = `hsl(${hue},100%,78%)`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 22, 34, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = `hsla(${hue},100%,70%,.35)`; ctx.fill();
  ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(t * (1.6 + i * 0.5) * (i % 2 ? -1 : 1)); ctx.beginPath(); ctx.ellipse(0, 0, 8 + i * 5, 14 + i * 8, 0, 0, Math.PI * 1.4); ctx.stroke(); ctx.restore(); }
  ctx.fillStyle = `rgba(220,200,255,.5)`; ctx.fillRect(-26, 32, 52, 3); ctx.restore();
}
function drawSaw(s) {
  ctx.save(); ctx.strokeStyle = 'rgba(160,170,200,.25)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();   // rail
  ctx.translate(s.x, s.y); ctx.rotate(s.ang); const R = s.r || 22;
  ctx.shadowColor = '#ff4050'; ctx.shadowBlur = 12; ctx.fillStyle = '#c9d2e8'; ctx.beginPath();
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr2 = i % 2 ? R * 0.78 : R; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
  ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = '#4a5270'; ctx.beginPath(); ctx.arc(0, 0, R * 0.5, 0, 7); ctx.fill(); ctx.fillStyle = '#d33a4a'; ctx.beginPath(); ctx.arc(0, 0, R * 0.18, 0, 7); ctx.fill();
  ctx.restore();
}
function drawGuardian(g, t) {
  const E = G.ent;
  for (const b of E.bolts) { ctx.save(); ctx.shadowColor = '#8a7aff'; ctx.shadowBlur = 14; ctx.fillStyle = '#b8a8ff'; ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, 7); ctx.fill(); ctx.restore(); }
  for (const w of E.waves) { ctx.save(); ctx.shadowColor = '#6a7aff'; ctx.shadowBlur = 14; ctx.fillStyle = '#7a8cff'; ctx.beginPath(); ctx.moveTo(w.x - 14, g.gy); ctx.quadraticCurveTo(w.x, g.gy - 46, w.x + 14, g.gy); ctx.fill(); ctx.restore(); }
  if (g.state === 'idle') { return; }
  if (g.dead) { if (g.deadT > 1.2) return; ctx.globalAlpha = 1 - g.deadT / 1.2; }
  if (g.state === 'tele') {                          // landing marker on the floor
    ctx.save(); ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 20) ** 2; ctx.fillStyle = '#ff4a5a'; ctx.beginPath(); ctx.ellipse(g.tx, g.gy - 2, g.w / 2, 8, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  ctx.save(); ctx.translate(g.x, g.y);
  const stun = g.state === 'stun', fl = g.flash > 0 && Math.sin(t * 50) > 0;
  const hover = stun ? 0 : Math.sin(t * 3) * 4;
  ctx.translate(0, hover);
  ctx.shadowColor = stun ? '#ffd34e' : '#6a5aff'; ctx.shadowBlur = stun ? 26 : 18;
  const gr = ctx.createRadialGradient(0, -10, 6, 0, 0, 56); gr.addColorStop(0, fl ? '#fff' : stun ? '#5a4a9a' : '#3a2a8a'); gr.addColorStop(1, '#0a0620');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-46, 40); ctx.quadraticCurveTo(-56, -30, -22, -40); ctx.lineTo(22, -40); ctx.quadraticCurveTo(56, -30, 46, 40);
  for (let i = 0; i < 5; i++) ctx.quadraticCurveTo(46 - i * 20 - 5, 54 + (i % 2) * 8, 46 - (i + 1) * 18.4, 40);
  ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = '#e6b94a'; ctx.beginPath(); ctx.moveTo(-26, -40); ctx.lineTo(-20, -58); ctx.lineTo(-9, -44); ctx.lineTo(0, -62); ctx.lineTo(9, -44); ctx.lineTo(20, -58); ctx.lineTo(26, -40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = stun ? '#888' : '#ff4a5a'; ctx.shadowColor = '#ff2030'; ctx.shadowBlur = stun ? 0 : 12;
  ctx.beginPath(); ctx.ellipse(-16, -12, 7, stun ? 2 : 8, 0, 0, 7); ctx.ellipse(16, -12, 7, stun ? 2 : 8, 0, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  if (stun) { ctx.fillStyle = '#ffe08a'; ctx.font = `bold 15px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText('STRIKE FROM ABOVE', 0, -70); }
  ctx.restore();
  if (!g.dead) for (let i = 0; i < g.max; i++) { ctx.fillStyle = i < g.hp ? '#ff4a5c' : '#3a2a33'; ctx.beginPath(); ctx.arc(g.x - (g.max - 1) * 9 + i * 18, g.y - 84 + hover, 6, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
}

function drawCheckpoint(c, t) {
  const x = c.x, y = c.gy || GROUND_Y;
  ctx.fillStyle = '#4a3a20'; ctx.fillRect(x - 2, y - 38, 4, 38);
  ctx.fillStyle = '#c9972b'; ctx.fillRect(x - 7, y - 40, 14, 4);
  if (c.active) {
    ctx.save(); ctx.shadowColor = '#ff9a2a'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffb84a'; ctx.beginPath(); ctx.ellipse(x, y - 48 + Math.sin(t * 10) * 1, 5, 9 + Math.sin(t * 12) * 1.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.ellipse(x, y - 46, 2.2, 5, 0, 0, 7); ctx.fill(); ctx.restore();
  } else { ctx.fillStyle = '#3a3a55'; ctx.beginPath(); ctx.ellipse(x, y - 46, 3, 6, 0, 0, 7); ctx.fill(); }
}

function drawPrompt(x, y, key, label) {
  ctx.save(); ctx.font = `bold 13px ${SERIF}`;
  const tw = ctx.measureText(label).width, w = tw + 46, h = 26, bob = Math.sin(G.time * 4) * 2;
  rr(ctx, x - w / 2, y + bob, w, h, 8); ctx.fillStyle = 'rgba(8,12,36,.9)'; ctx.fill(); ctx.strokeStyle = '#e6b94a'; ctx.lineWidth = 1.5; ctx.stroke();
  rr(ctx, x - w / 2 + 6, y + bob + 4, 18, 18, 4); ctx.fillStyle = '#e6b94a'; ctx.fill();
  ctx.fillStyle = '#1a1000'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(key, x - w / 2 + 15, y + bob + 14);
  ctx.fillStyle = '#ffeebb'; ctx.textAlign = 'left'; ctx.fillText(label, x - w / 2 + 30, y + bob + 14);
  ctx.restore();
}

function drawStation(st, t, near) {
  const x = st.x, y = st.y || GROUND_Y;
  /* pedestal */
  ctx.fillStyle = stonePattern; ctx.fillRect(x - 16, y - 52, 32, 52);
  ctx.fillStyle = 'rgba(0,0,12,.35)'; ctx.fillRect(x - 16, y - 52, 32, 52);
  ctx.fillStyle = '#2d3868'; ctx.fillRect(x - 26, y - 62, 52, 11);
  ctx.fillStyle = '#e6b94a'; ctx.fillRect(x - 26, y - 62, 52, 2); ctx.fillRect(x - 20, y - 4, 40, 4);
  /* open book */
  ctx.fillStyle = '#efe0b0'; ctx.beginPath(); ctx.moveTo(x - 22, y - 63); ctx.lineTo(x, y - 70); ctx.lineTo(x, y - 63); ctx.fill();
  ctx.fillStyle = '#d9c68e'; ctx.beginPath(); ctx.moveTo(x + 22, y - 63); ctx.lineTo(x, y - 70); ctx.lineTo(x, y - 63); ctx.fill();
  /* floating wax seal */
  const solved = st.solved, partial = Object.keys(st.solvedLetters).length;
  const sy = y - 104 + Math.sin(t * 2 + x) * 4;
  ctx.save(); ctx.translate(x, sy);
  const col = solved ? [255, 210, 80] : [255, 50, 70];
  const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
  rg.addColorStop(0, `rgba(${col},${0.55 + 0.15 * Math.sin(t * 3)})`); rg.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.fill();
  ctx.save(); ctx.rotate(t * (solved ? 0.8 : -0.5)); ctx.strokeStyle = solved ? '#ffe08a' : '#ff8090'; ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.stroke(); ctx.restore();
  ctx.fillStyle = solved ? '#e0a82a' : '#b3121f'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
  ctx.strokeStyle = solved ? '#fff1b0' : '#ff9aa4'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.stroke();
  ctx.fillStyle = solved ? '#fff1b0' : '#ffb0b8';
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.5 : 8; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill();
  ctx.restore();
  if (!solved && partial > 0) { ctx.fillStyle = '#ffe08a'; ctx.font = `bold 12px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText(`${partial}/${st.targets.length} sealed`, x, sy + 38); }
  if (near && !solved) drawPrompt(x, y - 164, 'E', 'Trace the seal');
}

function drawDoor(d, t) {
  const a = 1 - d.anim; if (a <= 0.01) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, -d.anim * 90);
  const fieldA = 0.12 + 0.07 * Math.sin(t * 4);
  const fg = ctx.createLinearGradient(d.x - 22, 0, d.x + d.w + 22, 0);
  fg.addColorStop(0, 'rgba(255,40,60,0)'); fg.addColorStop(0.5, `rgba(255,40,60,${fieldA + 0.1})`); fg.addColorStop(1, 'rgba(255,40,60,0)');
  ctx.fillStyle = fg; ctx.fillRect(d.x - 22, d.y, d.w + 44, d.h);
  const g = ctx.createLinearGradient(d.x, 0, d.x + d.w, 0); g.addColorStop(0, '#141a3a'); g.addColorStop(0.5, '#34417c'); g.addColorStop(1, '#10163a');
  ctx.fillStyle = g; ctx.fillRect(d.x, d.y, d.w, d.h);
  ctx.strokeStyle = '#d9a935'; ctx.lineWidth = 2; ctx.strokeRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
  ctx.fillStyle = '#ff4a5a'; ctx.shadowColor = '#ff2030'; ctx.shadowBlur = 8;
  for (let i = 0; i < 7; i++) {
    const yy = d.y + 22 + i * (d.h - 44) / 6; ctx.globalAlpha = a * (0.55 + 0.4 * Math.sin(t * 3 + i));
    ctx.fillRect(d.x + 8, yy, 14, 2); ctx.fillRect(d.x + 14, yy - 5, 2, 12);
  }
  ctx.globalAlpha = a; ctx.fillStyle = '#b3121f'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(d.x + d.w / 2, d.y + d.h / 2, 11, 0, 7); ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = '#ffb0b8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(d.x + d.w / 2, d.y + d.h / 2, 7, 0, 7); ctx.stroke();
  ctx.restore();
}

function drawPortal(pr, t, open) {
  const cx = pr.x, cy = pr.y - 56;
  ctx.save(); ctx.translate(cx, cy);
  const gold = G.levelIndex === LEVELS.length - 1;               // the final chapter ends in an ultimate golden portal
  const col = open ? (gold ? [255, 205, 90] : [90, 170, 255]) : [140, 60, 80];
  const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 100);
  glow.addColorStop(0, `rgba(${col},${open ? 0.55 : 0.25})`); glow.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 100, 0, 7); ctx.fill();
  /* stone frame */
  ctx.strokeStyle = '#e6b94a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 0, 42, 62, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#3a4478'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 47, 67, 0, 0, 7); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 38, 58, 0, 0, 7); ctx.clip();
  const ig = ctx.createRadialGradient(0, 0, 4, 0, 0, 62);
  ig.addColorStop(0, open ? (gold ? '#fffbe0' : '#e8f4ff') : '#503040'); ig.addColorStop(0.5, open ? (gold ? '#ffc94a' : '#4a9cff') : '#2a1428'); ig.addColorStop(1, open ? (gold ? '#8a5a10' : '#102a8a') : '#0a0612');
  ctx.fillStyle = ig; ctx.fillRect(-40, -60, 80, 120);
  ctx.strokeStyle = open ? 'rgba(220,240,255,.7)' : 'rgba(180,80,100,.4)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.rotate(t * (open ? 1.4 : 0.3) * (i % 2 ? -1 : 1) + i);
    ctx.beginPath(); ctx.ellipse(0, 0, 10 + i * 9, 18 + i * 12, 0, 0, Math.PI * 1.3); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
  if (!open) { ctx.fillStyle = '#ff6070'; ctx.font = `bold 13px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText('SEALED', 0, 4); }
  ctx.restore();
  if (open && Math.random() < 0.4) burstW(cx + rand(-30, 30), cy + rand(-50, 50), 1, { color: '#9fd0ff', speed: 20, up: -40, life: 1, grav: -30, size: 0.9 });
}

function drawPlayer(p, t) {
  ctx.save();
  if (p.invuln > 0) ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t * 40) ** 2;
  ctx.translate(p.x + p.w / 2, p.y + p.h); ctx.scale(p.face, 1);
  let sy = 1, sx = 1;
  if (!p.onGround) { sy = 1 + clamp(-p.vy / 2600, -0.1, 0.16); sx = 1 / sy; }
  sy *= 1 - p.squash * 0.18; sx *= 1 + p.squash * 0.18;
  ctx.scale(sx, sy);
  const run = p.onGround && Math.abs(p.vx) > 30, sw = run ? Math.sin(p.anim * 2) : 0;
  const bob = run ? Math.abs(Math.sin(p.anim * 2)) * 2.2 : Math.sin(t * 2.5) * 1;
  /* aura */
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const ag = ctx.createRadialGradient(0, -22, 4, 0, -22, 34); ag.addColorStop(0, 'rgba(110,150,255,.22)'); ag.addColorStop(1, 'rgba(110,150,255,0)');
  ctx.fillStyle = ag; ctx.fillRect(-40, -62, 80, 80); ctx.restore();
  /* boots */
  ctx.fillStyle = '#120e26';
  const air = !p.onGround;
  ctx.fillRect(-9 + (air ? -2 : sw * 6), -5 - (air ? 2 : Math.max(0, -sw) * 3), 8, 5);
  ctx.fillRect(2 + (air ? 3 : -sw * 6), -5 - (air ? 0 : Math.max(0, sw) * 3), 8, 5);
  ctx.translate(0, -bob);
  /* cape tail */
  const tail = -clamp(p.vx * 0.04, -9, 9) - 2;
  ctx.fillStyle = '#7a1424'; ctx.beginPath(); ctx.moveTo(-8, -28); ctx.quadraticCurveTo(-18 + tail, -14, -14 + tail * 1.4, -4); ctx.lineTo(-6, -8); ctx.closePath(); ctx.fill();
  /* robe */
  const rg = ctx.createLinearGradient(-12, -30, 12, -4); rg.addColorStop(0, '#4658d0'); rg.addColorStop(1, '#1b2470');
  ctx.fillStyle = rg; ctx.strokeStyle = '#0b1038'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-11, -5); ctx.quadraticCurveTo(-13, -22, -8, -30); ctx.lineTo(8, -30); ctx.quadraticCurveTo(13, -22, 11, -5);
  ctx.lineTo(7, -7); ctx.lineTo(3, -4); ctx.lineTo(-1, -7); ctx.lineTo(-5, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e6b94a'; ctx.fillRect(-11, -18, 22, 3); ctx.fillRect(-1, -29, 2, 24);
  ctx.fillStyle = '#fff1b0'; ctx.fillRect(-1, -19, 3, 5);
  /* hood & face */
  ctx.fillStyle = '#26308f'; ctx.beginPath(); ctx.arc(1, -34, 10, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, -36); ctx.lineTo(-13, -26); ctx.lineTo(-4, -29); ctx.fill();
  ctx.fillStyle = '#04060f'; ctx.beginPath(); ctx.ellipse(4, -33, 6, 7, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.shadowColor = '#7ff4ff'; ctx.shadowBlur = 8; ctx.fillStyle = '#9ff8ff';
  ctx.fillRect(3, -35, 2.4, 3); ctx.fillRect(7.5, -35, 2.4, 3); ctx.restore();
  ctx.strokeStyle = '#e6b94a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(1, -34, 10, Math.PI * 1.05, Math.PI * 1.8); ctx.stroke();
  /* quill staff */
  const armSw = run ? sw * 4 : 0;
  ctx.strokeStyle = '#c9972b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, -13 + armSw * 0.3); ctx.lineTo(17, -35); ctx.stroke();
  ctx.save(); ctx.shadowColor = '#7ff4ff'; ctx.shadowBlur = 10; ctx.fillStyle = '#c8fbff';
  ctx.beginPath(); ctx.arc(17, -37 + Math.sin(t * 4) * 1, 2.8, 0, 7); ctx.fill(); ctx.restore();
  ctx.restore();
}

function drawWorld(t) {
  const E = G.ent, cam = G.cam;
  const vis = (x, w) => x + w > cam.x - 80 && x < cam.x + W + 80;
  const near = nearestStation();

  for (const d of E.drippers) if (vis(d.x - 20, 40)) drawDripper(d);
  for (const h of E.hidden) if (vis(h.x, h.w)) drawHidden(h, t);
  for (const p of E.platforms) if (vis(p.x, p.w)) drawStone(p, p.h < 40);
  for (const m of E.movers) if (m.axis === 'circle' && vis(m.cx - m.r, m.r * 2)) drawOrbit(m);
  for (const m of E.movers) if (vis(m.x, m.w)) drawMover(m, t);
  for (const f of E.fades) if (vis(f.x, f.w)) drawFade(f, t);
  for (const c of E.checkpoints) if (vis(c.x, 20)) drawCheckpoint(c, t);
  for (const s of E.stations) if (vis(s.x - 40, 80)) drawStation(s, t, near === s);
  for (const s of E.spikes) if (vis(s.x, s.w)) drawSpikes(s);
  for (const d of E.doors) if (vis(d.x - 30, d.w + 60)) drawDoor(d, t);
  E.teleports.forEach((tp, i) => { const hue = 270 + i * 40; if (vis(tp.a.x - 40, 80)) drawTeleport(tp.a, t, hue); if (vis(tp.b.x - 40, 80)) drawTeleport(tp.b, t, hue); });
  for (const s of E.saws) if (vis(Math.min(s.x1, s.x2) - 30, Math.abs(s.x2 - s.x1) + 60)) drawSaw(s);
  if (E.guard) drawGuardian(E.guard, t);
  drawPortal(E.portal, t, portalOpen());
  for (const s of E.stars) if (!s.got && vis(s.x - 20, 40)) drawStar(s.x, s.y, t, s.ph);
  for (const v of E.vials) if (!v.got && vis(v.x - 20, 40)) drawVial(v.x, v.y, t, v.ph);
  for (const b of E.blobs) if (vis(b.cx - 30, 60)) drawBlob(b, t);
  for (const dr of E.drops) drawDrop(dr);
  if (G.state === 'finishing' && G.fin) drawFinishing(t); else drawPlayer(G.player, t);
  drawParts(partsW);
}

/* ---------- puzzle overlay ---------- */
function drawPuzzle() {
  const P = puzzle, st = P.st, t = G.time;
  const L = G.level;
  ctx.fillStyle = 'rgba(2,4,14,.84)'; ctx.fillRect(0, 0, W, H);

  ctx.save();
  if (P.shake > 0) ctx.translate(Math.sin(P.shake * 90) * 5 * (P.shake / 0.35), 0);
  const px = 110, py = 54, pw = 740, ph = 466;
  /* parchment */
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 36;
  const pg = ctx.createLinearGradient(px, py, px + pw, py + ph); pg.addColorStop(0, '#efe0ae'); pg.addColorStop(0.5, '#e2cb90'); pg.addColorStop(1, '#cdac6c');
  rr(ctx, px, py, pw, ph, 14); ctx.fillStyle = pg; ctx.fill(); ctx.restore();
  ctx.save(); rr(ctx, px, py, pw, ph, 14); ctx.clip();
  const bg = ctx.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 440); bg.addColorStop(0, 'rgba(120,70,20,0)'); bg.addColorStop(1, 'rgba(90,50,10,.42)');
  ctx.fillStyle = bg; ctx.fillRect(px, py, pw, ph);
  ctx.restore();
  rr(ctx, px, py, pw, ph, 14); ctx.strokeStyle = '#c9972b'; ctx.lineWidth = 4; ctx.stroke();
  rr(ctx, px + 7, py + 7, pw - 14, ph - 14, 10); ctx.strokeStyle = 'rgba(150,90,20,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  for (const [cx2, cy2] of [[px + 14, py + 14], [px + pw - 14, py + 14], [px + 14, py + ph - 14], [px + pw - 14, py + ph - 14]]) {
    ctx.fillStyle = '#c9972b'; ctx.beginPath(); ctx.arc(cx2, cy2, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#9d1e28'; ctx.beginPath(); ctx.arc(cx2, cy2, 2.5, 0, 7); ctx.fill();
  }

  /* titles */
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#5a1710'; ctx.font = `bold 23px ${SERIF}`; ctx.fillText(st.title, W / 2, py + 34);
  ctx.fillStyle = '#5a3a1a'; ctx.font = `italic 13px ${SERIF}`; ctx.fillText(st.hint, W / 2, py + 54);

  /* timer bar */
  const frac = clamp(P.timeLeft / st.time, 0, 1);
  const bx = GRID.x, bw = GRID.cols * GRID.cell, by = py + 62;
  ctx.fillStyle = 'rgba(70,40,15,.25)'; rr(ctx, bx, by, bw, 7, 3); ctx.fill();
  ctx.fillStyle = frac > 0.3 ? '#3a4fc0' : '#b31b2a'; rr(ctx, bx, by, Math.max(2, bw * frac), 7, 3); ctx.fill();
  ctx.fillStyle = '#5a3a1a'; ctx.font = `bold 11px ${SERIF}`; ctx.textAlign = 'left'; ctx.fillText(Math.ceil(P.timeLeft) + 's', bx + bw + 8, by + 8);

  /* ink-controlled hint visibility */
  const inkF = clamp(G.ink / 100, 0, 1);
  const hintA = clamp(0.2 + 0.8 * inkF * (0.35 + 0.65 * frac), 0.14, 1);

  /* grid cells */
  for (let r = 0; r < GRID.rows; r++) for (let c = 0; c < GRID.cols; c++) {
    const x = GRID.x + c * GRID.cell, y = GRID.y + r * GRID.cell;
    const letter = st.cellLetter[r][c];
    if (letter) {
      const T = st.targets.find(q => q.letter === letter), col = T.color;
      if (st.solvedLetters[letter]) { ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},.55)`; ctx.fillRect(x, y, GRID.cell, GRID.cell); }
      else {
        ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.12 + 0.42 * hintA})`; ctx.fillRect(x, y, GRID.cell, GRID.cell);
        ctx.fillStyle = `rgba(${col[0] * 0.55},${col[1] * 0.55},${col[2] * 0.55},${0.15 + 0.7 * hintA})`;
        ctx.font = `bold 15px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText(letter, x + GRID.cell / 2, y + GRID.cell / 2 + 5);
      }
    }
    if (P.enclosed.has(r * GRID.cols + c)) { ctx.fillStyle = 'rgba(40,60,180,.17)'; ctx.fillRect(x, y, GRID.cell, GRID.cell); }
  }
  /* grid lines (fade with ink) */
  ctx.strokeStyle = `rgba(80,45,15,${0.16 + 0.38 * inkF})`; ctx.lineWidth = 1; ctx.beginPath();
  for (let c = 0; c <= GRID.cols; c++) { ctx.moveTo(GRID.x + c * GRID.cell + 0.5, GRID.y); ctx.lineTo(GRID.x + c * GRID.cell + 0.5, GRID.y + GRID.rows * GRID.cell); }
  for (let r = 0; r <= GRID.rows; r++) { ctx.moveTo(GRID.x, GRID.y + r * GRID.cell + 0.5); ctx.lineTo(GRID.x + GRID.cols * GRID.cell, GRID.y + r * GRID.cell + 0.5); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,50,12,.85)'; ctx.lineWidth = 2.5; ctx.strokeRect(GRID.x, GRID.y, GRID.cols * GRID.cell, GRID.rows * GRID.cell);
  /* outline each unsolved target faintly so edges stay readable */
  ctx.save(); ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
  for (const T of st.targets) {
    if (st.solvedLetters[T.letter]) continue;
    ctx.strokeStyle = `rgba(${T.color[0] * 0.6},${T.color[1] * 0.6},${T.color[2] * 0.6},${0.2 + 0.6 * hintA})`;
    for (const [r, c] of T.cells) {
      const x = GRID.x + c * GRID.cell, y = GRID.y + r * GRID.cell;
      const has = (rr2, cc2) => st.cellLetter[rr2] && st.cellLetter[rr2][cc2] === T.letter;
      ctx.beginPath();
      if (!has(r - 1, c)) { ctx.moveTo(x, y); ctx.lineTo(x + GRID.cell, y); }
      if (!has(r + 1, c)) { ctx.moveTo(x, y + GRID.cell); ctx.lineTo(x + GRID.cell, y + GRID.cell); }
      if (!has(r, c - 1)) { ctx.moveTo(x, y); ctx.lineTo(x, y + GRID.cell); }
      if (!has(r, c + 1)) { ctx.moveTo(x + GRID.cell, y); ctx.lineTo(x + GRID.cell, y + GRID.cell); }
      ctx.stroke();
    }
  }
  ctx.restore();

  /* wax stamps on solved territories */
  for (const s of P.stamps) {
    const k = clamp(s.t / 0.35, 0, 1), sc = 1 + (1 - k) * 1.6, a = k;
    ctx.save(); ctx.translate(s.x, s.y); ctx.scale(sc, sc); ctx.globalAlpha = a;
    ctx.shadowColor = '#ff3040'; ctx.shadowBlur = 10;
    ctx.fillStyle = '#a8121e'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = '#f6d36a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.stroke();
    ctx.fillStyle = '#f6d36a'; ctx.font = `bold 15px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText(s.letter, 0, 5);
    ctx.restore();
  }

  /* player's trace */
  if (P.path.length > 1) {
    const col = P.failed ? '160,16,32' : '26,26,110';
    const fa = P.fadeT > 0 ? clamp(P.fadeT / (P.failed ? 1 : 0.6), 0, 1) : 1;
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = fa;
    ctx.beginPath(); ctx.moveTo(P.path[0].x, P.path[0].y); for (const q of P.path) ctx.lineTo(q.x, q.y);
    ctx.strokeStyle = P.failed ? 'rgba(255,90,100,.45)' : 'rgba(110,130,255,.45)'; ctx.lineWidth = 9; ctx.stroke();
    ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 4; ctx.stroke();
    if (P.drawing) {                                    // closing guide
      const a0 = P.path[0], a1 = P.path[P.path.length - 1];
      ctx.setLineDash([5, 6]); ctx.strokeStyle = 'rgba(26,26,110,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a0.x, a0.y); ctx.stroke(); ctx.setLineDash([]);
    }
    const a0 = P.path[0];
    ctx.strokeStyle = Math.hypot(a0.x - P.path[P.path.length - 1].x, a0.y - P.path[P.path.length - 1].y) <= CLOSE_DIST ? '#1c8a3a' : 'rgba(157,30,40,.8)';
    ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(a0.x, a0.y, CLOSE_DIST, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#c9972b'; ctx.beginPath(); ctx.arc(a0.x, a0.y, 5, 0, 7); ctx.fill();
    ctx.restore();
  }

  /* left: territory legend */
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a1710'; ctx.font = `bold 10px ${SERIF}`; ctx.fillText('TERRITORIES', 155, GRID.y + 8);
  st.targets.forEach((T, i) => {
    const y = GRID.y + 22 + i * 50, done = !!st.solvedLetters[T.letter];
    ctx.fillStyle = `rgba(${T.color[0]},${T.color[1]},${T.color[2]},${done ? 0.9 : 0.55})`; rr(ctx, 142, y, 26, 26, 5); ctx.fill();
    ctx.strokeStyle = '#5a1710'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = done ? '#fff' : '#3a1a08'; ctx.font = `bold 15px ${SERIF}`; ctx.fillText(done ? '\u2713' : T.letter, 155, y + 19);
    ctx.fillStyle = '#5a3a1a'; ctx.font = `11px ${SERIF}`; ctx.fillText(T.cells.length + ' cells', 155, y + 40);
  });

  /* right: brass planimeter dial */
  const dx = 802, dy = 196;
  ctx.fillStyle = '#5a1710'; ctx.font = `bold 10px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText('PLANIMETER', dx, GRID.y + 8);
  const bgr = ctx.createRadialGradient(dx - 8, dy - 8, 4, dx, dy, 38); bgr.addColorStop(0, '#f2d98a'); bgr.addColorStop(1, '#8a5d10');
  ctx.fillStyle = bgr; ctx.beginPath(); ctx.arc(dx, dy, 36, 0, 7); ctx.fill();
  ctx.strokeStyle = '#3a2506'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f6ecc8'; ctx.beginPath(); ctx.arc(dx, dy, 29, 0, 7); ctx.fill();
  ctx.strokeStyle = '#3a2506'; ctx.lineWidth = 1;
  for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.8 + i * Math.PI * 1.4 / 10; ctx.beginPath(); ctx.moveTo(dx + Math.cos(a) * 24, dy + Math.sin(a) * 24); ctx.lineTo(dx + Math.cos(a) * 28, dy + Math.sin(a) * 28); ctx.stroke(); }
  const shown = P.reading;
  P.dial = lerp(P.dial || 0, shown, 0.25);
  const na = Math.PI * 0.8 + clamp(P.dial / 30, 0, 1) * Math.PI * 1.4;
  ctx.strokeStyle = '#a8121e'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx + Math.cos(na) * 24, dy + Math.sin(na) * 24); ctx.stroke();
  ctx.fillStyle = '#3a2506'; ctx.beginPath(); ctx.arc(dx, dy, 3.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a1a08'; ctx.font = `bold 18px ${SERIF}`; ctx.fillText(shown.toFixed(1), dx, dy + 66);
  ctx.fillStyle = '#5a3a1a'; ctx.font = `11px ${SERIF}`; ctx.fillText('area (cells)', dx, dy + 82);
  ctx.fillStyle = '#3a1a08'; ctx.font = `bold 15px ${SERIF}`; ctx.fillText(String(P.enclosed.size), dx, dy + 112);
  ctx.fillStyle = '#5a3a1a'; ctx.font = `11px ${SERIF}`; ctx.fillText('cells enclosed', dx, dy + 128);
  /* ink gauge */
  ctx.fillStyle = '#5a3a1a'; ctx.fillText('ink ' + Math.round(G.ink) + '%', dx, dy + 160);
  ctx.fillStyle = 'rgba(70,40,15,.25)'; rr(ctx, dx - 32, dy + 166, 64, 7, 3); ctx.fill();
  ctx.fillStyle = G.ink > 30 ? '#3a4fc0' : '#b31b2a'; rr(ctx, dx - 32, dy + 166, Math.max(2, 64 * inkF), 7, 3); ctx.fill();

  /* messages */
  ctx.textAlign = 'center';
  ctx.fillStyle = P.msgColor; ctx.font = `bold 13px ${SERIF}`;
  const msg = P.message, maxW = 700;
  if (ctx.measureText(msg).width > maxW) {
    const words = msg.split(' '); let l1 = '', l2 = '';
    for (const w of words) { if (ctx.measureText(l1 + w).width < maxW && !l2) l1 += w + ' '; else l2 += w + ' '; }
    ctx.fillText(l1.trim(), W / 2, 500); ctx.fillText(l2.trim(), W / 2, 514);
  } else ctx.fillText(msg, W / 2, 503);
  if (!P.complete) {
    ctx.fillStyle = 'rgba(70,40,15,.7)'; ctx.font = `10px ${SERIF}`;
    ctx.fillText('Hold mouse & drag \u00b7 release to seal \u00b7 C: clear \u00b7 E / Esc: leave', W / 2, ph + py - 5 > 520 ? 516 : 516);
  }
  ctx.restore();

  /* big seal stamp on completion */
  if (P.complete) {
    const k = clamp(P.sealT / 0.4, 0, 1), sc = 4 - 3 * k;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(sc, sc); ctx.globalAlpha = k;
    ctx.shadowColor = '#ff2030'; ctx.shadowBlur = 40;
    ctx.fillStyle = '#a8121e'; ctx.beginPath(); ctx.arc(0, 0, 90, 0, 7); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = '#f6d36a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 76, 0, 7); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 64, 0, 7); ctx.stroke();
    ctx.fillStyle = '#f6d36a'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 16 : 40; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r - 6); } ctx.closePath(); ctx.fill();
    ctx.font = `bold 22px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText('SEALED', 0, 58);
    ctx.restore();
  }
  drawParts(partsS);
}

function drawVignette() {
  const fade = 1 - clamp(G.ink / 100, 0, 1);
  if (fade > 0.04) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, 'rgba(235,220,170,0)'); g.addColorStop(1, `rgba(235,220,170,${fade * 0.5})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,240,200,${G.flash * 0.5})`; ctx.fillRect(0, 0, W, H); }
}

function render() {
  const t = G.time;
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const worldStates = ['playing', 'puzzle', 'paused', 'finishing', 'complete', 'victory', 'gameover'];
  if (!worldStates.includes(G.state) || !G.ent) {
    drawBackground(G.menuCam, t);
    return;
  }
  const cam = G.cam;
  drawBackground(cam.x, t);
  const sh = cam.shake > 0 ? cam.shake : 0;
  ctx.save();
  ctx.translate(-Math.round(cam.x + (Math.random() - 0.5) * sh * 22), Math.round((Math.random() - 0.5) * sh * 22));
  drawWorld(t);
  ctx.restore();
  drawVignette();
  if (G.state === 'puzzle' && puzzle) drawPuzzle();
}

/* ===================================================================
   10. UI WIRING
   =================================================================== */
const screens = ['menu', 'levels', 'help', 'pause', 'complete', 'victory', 'gameover'];
function showScreen(name) { screens.forEach(s => $('screen-' + s).classList.toggle('active', s === name)); }

function setState(s) {
  G.state = s;
  if (!['playing', 'puzzle', 'finishing'].includes(s)) { $('toast').classList.remove('show'); toastTimer = 0; }
  const hudOn =['playing', 'puzzle', 'paused', 'finishing', 'complete', 'victory', 'gameover'].includes(s);
  $('hud').classList.toggle('hidden', !hudOn);
  if (['menu', 'levels', 'help'].includes(s)) {
    recordProgress(false);                                   // leaving a run keeps its best completion %
    if (G.theme !== THEMES.archive && THEMES.archive) { G.theme = THEMES.archive; Sound.setTheme(THEMES.archive.music); }
  }
  if (s === 'menu') { refreshMenu(); showScreen('menu'); }
  else if (s === 'levels') { buildLevelCards(); showScreen('levels'); }
  else if (s === 'help') showScreen('help');
  else if (s === 'paused') showScreen('pause');
  else if (s === 'complete') { fillComplete(); showScreen('complete'); }
  else if (s === 'victory') { fillVictory(); showScreen('victory'); }
  else if (s === 'gameover') { fillGameOver(); showScreen('gameover'); }
  else showScreen(null);
  canvas.style.cursor = s === 'puzzle' ? 'crosshair' : 'default';
}

function togglePause() {
  if (G.state === 'playing') { G.pausedFrom = 'playing'; setState('paused'); }
  else if (G.state === 'puzzle') { G.pausedFrom = 'puzzle'; G.state = 'paused'; showScreen('pause'); if (puzzle) puzzle.drawing = false; }
  else if (G.state === 'paused') {
    if (G.pausedFrom === 'puzzle') { G.state = 'puzzle'; showScreen(null); canvas.style.cursor = 'crosshair'; }
    else setState('playing');
  }
}

function toggleSound() {
  Sound.init();
  const on = Sound.toggle();
  $('btn-sound').innerHTML = '&#9835; ' + (on ? 'On' : 'Off');
  $('btn-menu-sound').textContent = 'Sound: ' + (on ? 'On' : 'Off');
}

let toastTimer = 0;
function toast(msg, sec = 3) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show'); toastTimer = sec;
}
function showBanner(small, big) {
  const el = $('banner'); $('banner-small').textContent = small; $('banner-big').textContent = big;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

/* ---------- HUD ---------- */
const hearts = [];
for (let i = 0; i < 3; i++) { const h = document.createElement('span'); h.className = 'heart'; h.innerHTML = '&#10084;'; $('hearts').appendChild(h); hearts.push(h); }
let hudCache = {};
function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
function updateHud(force) {
  if (force) hudCache = {};
  if (!G.level) return;
  hearts.forEach((h, i) => h.classList.toggle('lost', i >= G.lives));
  setText('hud-level', 'Chapter ' + G.level.id + ' \u00b7 ' + G.level.name);
  setText('hud-timer', fmtTime(G.timeLeft));
  $('hud-timer').classList.toggle('low', G.timeLeft <= 10);
  setText('hud-score', String(G.score));
  setText('hud-stars', G.starsGot + '/' + G.starsTotal);
  const done = G.ent ? G.ent.stations.filter(s => s.solved).length : 0;
  setText('hud-seals', done + '/' + G.level.stations.length);
  const pct = Math.max(0, Math.round(G.ink));
  $('inkfill').style.width = pct + '%'; $('inkfill').classList.toggle('low', pct <= 30);
  setText('inkpct', pct + '%');
}

/* ---------- menus ---------- */
function refreshMenu() {
  const b = loadBest(), sv = loadSave();
  const best = Math.max(0, ...LEVELS.map(L => b['l' + L.id] || 0), b.campaign || 0);
  $('menu-best').textContent = 'Best score: ' + best + '  \u00b7  Chapters unlocked: ' + sv.unlocked + ' / ' + LEVELS.length;
  $('btn-continue').style.display = sv.unlocked > 1 || Object.keys(sv.levels).length ? '' : 'none';
}
const starsStr = n => '\u2605'.repeat(n) + '\u2606'.repeat(3 - n);
function buildLevelCards() {
  const sv = loadSave(), best = loadBest(), box = $('level-cards'); box.innerHTML = '';
  let sum = 0, stars = 0;
  LEVELS.forEach((L, i) => {
    const e = sv.levels[L.id] || { stars: 0, pct: 0 }, locked = i + 1 > sv.unlocked;
    sum += e.pct || 0; stars += e.stars || 0;
    const d = document.createElement('div'); d.className = 'card' + (locked ? ' locked' : ''); d.title = L.desc;
    d.innerHTML = `<div class="num">Chapter ${L.id}</div><h3>${L.name}</h3><div class="cstars">${locked ? 'Locked' : starsStr(e.stars || 0)}</div>` +
      `<div class="cbar"><i style="width:${locked ? 0 : e.pct || 0}%"></i></div><div class="best">${locked ? 'Finish chapter ' + (i) + ' to open' : (e.pct || 0) + '% complete' + (best['l' + L.id] ? ' \u00b7 best ' + best['l' + L.id] : '')}</div>`;
    const b = document.createElement('button'); b.className = 'btn primary'; b.type = 'button'; b.textContent = locked ? 'Sealed' : (e.done ? 'Replay' : 'Play'); b.disabled = locked;
    b.addEventListener('click', ev => { ev.currentTarget.blur(); Sound.init(); Sound.click(); G.campaign = false; startLevel(i, true); });
    d.appendChild(b); box.appendChild(d);
  });
  $('overall-pct').textContent = 'Overall completion ' + Math.round(sum / LEVELS.length) + '%  \u00b7  ' + stars + ' / ' + LEVELS.length * 3 + ' stars';
}
function row(label, val, cls) { return `<div class="stat-row ${cls || ''}"><span>${label}</span><span>${val}</span></div>`; }
function fillComplete() {
  const r = G.lastResult || {};
  $('complete-name').textContent = G.level.name + ' \u2014 all seals activated';
  $('complete-stats').innerHTML =
    row('Rating', '<span class="rate">' + starsStr(r.rating || 1) + '</span>') + row('Chapter completion', (r.pct || 100) + '%') +
    row('Golden stars', `${G.starsGot} / ${G.starsTotal}`) + row('Time remaining', fmtTime(G.timeLeft)) +
    row('Time bonus', '+' + (r.timeBonus || 0)) + row('Lives bonus', '+' + (r.lifeBonus || 0)) + row('Score', G.score, 'total');
  $('btn-next').style.display = (G.levelIndex < LEVELS.length - 1) ? '' : 'none';
}
function fillVictory() {
  const r = G.lastResult || {}, b = loadBest(), sv = loadSave();
  if (!b.campaign || G.score > b.campaign) { b.campaign = G.score; saveBest(b); }
  const done = Object.values(sv.levels).filter(e => e.done).length, st = Object.values(sv.levels).reduce((a, e) => a + (e.stars || 0), 0);
  $('victory-stats').innerHTML =
    row('Chapters restored', done + ' / ' + LEVELS.length) + row('Total stars', st + ' / ' + LEVELS.length * 3) + row('Final chapter rating', '<span class="rate">' + starsStr(r.rating || 1) + '</span>') +
    row('Golden stars (this chapter)', `${G.starsGot} / ${G.starsTotal}`) + row('Time bonus', '+' + (r.timeBonus || 0)) +
    row('Lives bonus', '+' + (r.lifeBonus || 0)) + row('Final score', G.score, 'total') + row('Best campaign score', b.campaign);
}
function fillGameOver() {
  const msg = { time: 'The hourglass ran out \u2014 the manuscript crumbles to dust.', ink: 'The ink has faded away \u2014 the pages go blank.', fall: 'You were lost to the void between the pages.', spikes: 'Impaled on the spikes of the archive.', inkblot: 'The ink creatures consumed you.', saw: 'Torn apart by the manuscript’s blades.', guardian: 'The Guardian of the Final Seal has struck you down.' }[G.endReason] || 'The ink has faded...';
  $('gameover-reason').textContent = msg;
  $('gameover-stats').innerHTML = row('Chapter', G.level.name) + row('Stars collected', `${G.starsGot} / ${G.starsTotal}`) + row('Score', G.score, 'total');
}

function bind(id, fn) { $(id).addEventListener('click', e => { e.currentTarget.blur(); Sound.init(); Sound.click(); fn(); }); }
bind('btn-start', () => { G.campaign = true; startLevel(0, true); });
bind('btn-continue', () => { G.campaign = true; startLevel(Math.min(LEVELS.length, loadSave().unlocked) - 1, true); });
bind('btn-levels', () => setState('levels'));
bind('btn-help', () => setState('help'));
bind('btn-levels-back', () => setState('menu'));
bind('btn-help-back', () => setState('menu'));
bind('btn-menu-sound', toggleSound);
bind('btn-sound', toggleSound);
bind('btn-pause', () => { if (G.state === 'playing' || G.state === 'puzzle') togglePause(); else if (G.state === 'paused') togglePause(); });
bind('btn-hrestart', () => { if (G.level && ['playing', 'puzzle', 'paused'].includes(G.state)) restartLevel(); });
bind('btn-resume', togglePause);
bind('btn-pause-restart', restartLevel);
bind('btn-pause-menu', () => setState('menu'));
bind('btn-next', () => { startLevel(G.levelIndex + 1, false); });
bind('btn-complete-replay', restartLevel);
bind('btn-complete-menu', () => setState('menu'));
bind('btn-victory-again', () => { G.campaign = true; startLevel(0, true); });
bind('btn-victory-menu', () => setState('menu'));
bind('btn-retry', restartLevel);
bind('btn-gameover-menu', () => setState('menu'));

/* responsive sizing: keep 16:9, scale HUD via --u */
function resize() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  const cw = Math.max(320, Math.floor(W * s)), ch = Math.floor(cw * H / W);
  wrap.style.width = cw + 'px'; wrap.style.height = ch + 'px'; wrap.style.setProperty('--u', (cw / W).toFixed(4));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
}
window.addEventListener('resize', resize);

/* ===================================================================
   11. MAIN LOOP
   =================================================================== */
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; G.time += dt;
  if (G.state === 'playing') {
    acc += dt; let n = 0;
    while (acc >= STEP && n < 14 && G.state === 'playing') { updateWorld(STEP); acc -= STEP; n++; }
    if (n >= 14) acc = 0;
    updateHud();
  } else {
    acc = 0;
    if (G.state === 'puzzle') { updatePuzzle(dt); updateHud(); }
    if (G.state === 'finishing') updateFinishing(dt);
    if (!G.ent || ['menu', 'levels', 'help'].includes(G.state)) G.menuCam += dt * 60;
  }
  if (G.cam.shake > 0) G.cam.shake = Math.max(0, G.cam.shake - dt);
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.5);
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').classList.remove('show'); }
  render();
  requestAnimationFrame(frame);
}

buildArt();
resize();
refreshMenu();
requestAnimationFrame(frame);

/* small debug hook (used by automated tests; harmless in normal play) */
window.__chronicle = { G, LEVELS, GRID, getPuzzle: () => puzzle, startLevel, setState };
})();
