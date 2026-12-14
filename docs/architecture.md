# Architecture

The game is plain HTML, CSS and JavaScript. There is no build step.

| File | Role |
|---|---|
| `index.html` | Canvas, HUD and menu screens |
| `style.css` | Responsive fantasy UI (sizes scale with `--u`) |
| `themes.js` | Visual and audio themes, plus the `mk()` puzzle-map helper |
| `levels3.js`, `levels6.js`, `levels9.js` | Chapters 3 to 10 as plain data |
| `game.js` | Engine, chapters 1 and 2, puzzle logic, rendering and sound |

## Main loop

A fixed 120 Hz physics step runs inside `requestAnimationFrame`. States are `menu`, `levels`, `help`, `playing`, `puzzle`, `paused`, `finishing`, `complete`, `victory` and `gameover`.

## Rendering

Everything is drawn on one canvas: a themed parallax background, the world, the player and particles, then the puzzle overlay when a seal is open. Art is generated in code, so there are no image assets.
