/* =====================================================================
   themes.js — visual + audio themes and a puzzle-map helper.
   Loaded before game.js. Exposes window.CP = { mk, themes, extra }.
   ===================================================================== */
window.CP = window.CP || {};
window.CP.extra = window.CP.extra || [];

/* mk([[letter,row,col,height,width], ...]) -> 9 strings of 14 chars */
window.CP.mk = function (rects) {
  const g = Array.from({ length: 9 }, () => Array(14).fill('.'));
  for (const [L, r, c, h, w] of rects) for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) g[r + i][c + j] = L;
  return g.map(r => r.join(''));
};

/* Theme fields
   sky   : 3 gradient stops for the backdrop
   tint  : rgba overlay painted on stone (or null)     edge : "r,g,b" of the platform rim glow
   bg    : background style id (see BG in game.js)     mote : ambient particle colour, fall: particles fall
   shaft : light-shaft colour                          music: see Sound.setTheme in game.js          */
window.CP.themes = {
  archive: {
    sky: ['#04060f', '#0a1233', '#03050d'], tint: null, edge: '230,185,74', bg: 'library', mote: '#ffdc8a', shaft: '120,150,255',
    music: { root: 55, pad: [0, 7, 12, 19], scale: [0, 3, 5, 7, 10, 12, 15, 17], wave: 'sine', every: 1700, p: 0.7, amb: 'none', pitch: 1 }
  },
  manuscript: {
    sky: ['#06050f', '#171040', '#05030d'], tint: 'rgba(90,40,120,.18)', edge: '236,170,90', bg: 'library', mote: '#ffcf8a', shaft: '190,130,255',
    music: { root: 49, pad: [0, 7, 12, 15], scale: [0, 2, 4, 7, 9, 12, 14], wave: 'triangle', every: 1400, p: 0.75, amb: 'chime', pitch: 1.06 }
  },
  cave: {
    sky: ['#020509', '#06151f', '#010306'], tint: 'rgba(10,70,60,.28)', edge: '80,230,200', bg: 'cave', mote: '#6ff2d0', shaft: '60,200,170',
    music: { root: 41.2, pad: [0, 7, 10, 17], scale: [0, 1, 5, 7, 8, 12], wave: 'sine', every: 2300, p: 0.55, amb: 'drip', pitch: 0.92 }
  },
  gears: {
    sky: ['#0b0805', '#2a1a0c', '#080503'], tint: 'rgba(120,70,20,.25)', edge: '255,190,90', bg: 'gears', mote: '#ffc46a', shaft: '255,190,110',
    music: { root: 55, pad: [0, 5, 12, 17], scale: [0, 3, 5, 7, 10, 12, 15], arp: [0, 2, 4, 2, 5, 4, 2, 1], wave: 'square', every: 270, p: 0.9, vol: 0.02, amb: 'tick', pitch: 1 }
  },
  fortress: {
    sky: ['#0d0204', '#35080f', '#080102'], tint: 'rgba(150,20,30,.28)', edge: '255,90,90', bg: 'fortress', mote: '#ff8a5a', shaft: '255,80,70',
    music: { root: 43.65, pad: [0, 7, 12, 15], scale: [0, 1, 3, 5, 7, 8, 10, 12], wave: 'sawtooth', every: 1500, p: 0.7, vol: 0.02, amb: 'fire', pitch: 0.95 }
  },
  ice: {
    sky: ['#03101c', '#0f3550', '#041018'], tint: 'rgba(150,220,255,.22)', edge: '170,235,255', bg: 'ice', mote: '#e8f8ff', fall: true, shaft: '170,230,255',
    music: { root: 65.4, pad: [0, 7, 12, 16], scale: [0, 2, 4, 7, 11, 12, 16, 19], wave: 'sine', every: 1150, p: 0.85, amb: 'wind', pitch: 1.15 }
  },
  islands: {
    sky: ['#0a0420', '#2a1060', '#05020f'], tint: 'rgba(120,60,200,.2)', edge: '200,150,255', bg: 'islands', mote: '#d8b0ff', shaft: '200,140,255',
    music: { root: 58.3, pad: [0, 5, 7, 12], scale: [0, 2, 4, 6, 7, 9, 11, 12], arp: [0, 3, 5, 7, 5, 3], wave: 'triangle', every: 420, p: 0.8, amb: 'hum', pitch: 1.1 }
  },
  ruins: {
    sky: ['#120a05', '#4a2410', '#0a0503'], tint: 'rgba(160,110,50,.22)', edge: '255,200,120', bg: 'ruins', mote: '#ffd49a', shaft: '255,190,110',
    music: { root: 36.7, pad: [0, 7, 10, 15], scale: [0, 2, 3, 5, 7, 9, 10, 12], wave: 'triangle', every: 1900, p: 0.65, amb: 'wind', pitch: 0.88 }
  },
  infinite: {
    sky: ['#050010', '#1a0030', '#020008'], tint: 'rgba(200,40,140,.2)', edge: '255,110,230', bg: 'infinite', mote: '#ff9af0', shaft: '255,100,220',
    music: { root: 55, pad: [0, 6, 12, 18], scale: [0, 1, 3, 6, 7, 10, 12, 13], arp: [0, 3, 1, 5, 2, 6, 3, 7], wave: 'sawtooth', every: 200, p: 0.9, vol: 0.016, amb: 'glitch', pitch: 1.05 }
  },
  grand: {
    sky: ['#0a0614', '#2a1850', '#070310'], tint: 'rgba(240,190,60,.16)', edge: '255,225,120', bg: 'grand', mote: '#fff0a0', shaft: '255,220,130',
    music: { root: 49, pad: [0, 7, 12, 19], scale: [0, 2, 4, 7, 9, 12, 14, 16], arp: [0, 2, 4, 7, 4, 2], wave: 'triangle', every: 340, p: 0.85, amb: 'chime', pitch: 1 }
  }
};
