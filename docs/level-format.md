# Level data format

A chapter is an object pushed onto `window.CP.extra` (see `levels3.js`).

```js
{
  id, name, desc, theme,        // theme key from themes.js
  width, time, inkRate,         // pixels, seconds, ink % lost per second
  tol: { cov, spillMin, spillPct },
  start: { x, y },
  platforms, movers, fades, hidden, doors,
  stations: [{ id, x, y?, title, hint, unlock, time, ordered?, requires?, map }],
  spikes, saws, teleports, drippers, blobs,
  stars, vials, checkpoints, portal, tips,
  guardian?                     // { x1, x2, gy, hp }
}
```

Puzzle maps are built with `mk([[letter, row, col, height, width], ...])`, which fills rectangles of a 14 x 9 grid. Keep different letters from touching and avoid enclosed holes; `tools/validate.js` checks both.
