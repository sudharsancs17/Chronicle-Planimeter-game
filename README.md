# Chronicle Planimeter

A hard 2D platformer / puzzle game set inside an ancient illuminated manuscript, built with plain HTML5 Canvas, CSS3 and JavaScript. No libraries, no build step, no external assets: the art is drawn in code and the sound and music are synthesised with WebAudio.

## How to run

Keep every file in this folder together, then double-click `index.html` in a desktop browser (Chrome, Edge, Firefox or Safari). Or serve the folder: `python3 -m http.server 8000` and open http://localhost:8000.

Files: `index.html`, `style.css`, `themes.js` (themes, music, puzzle-map helper), `levels3.js`, `levels6.js`, `levels9.js` (chapters 3-10), `game.js` (engine, chapters 1-2, puzzle logic, rendering, sound).

## Controls

| Key | Action |
|---|---|
| A / Left, D / Right | Move |
| W / Up / Space | Jump (press again in mid-air to double-jump) |
| E | Use a seal lectern (opens the planimeter puzzle) |
| Mouse (hold and drag) | Trace a boundary in a puzzle |
| C / right-click | Clear your trace |
| Esc | Pause / leave a puzzle |
| M | Toggle sound |

## The planimeter puzzle

Press E at a lectern, then trace a closed loop around each glowing territory and release. The game counts the grid cells you enclose (the brass dial shows the reading); cover nearly all of the territory without spilling far outside it. Failed traces cost ink. Some seals are **ordered** (stamp A, then B, then C) and some are **dormant** until an earlier seal is active. The ink meter drains over time and the hints fade with it; if it runs out you lose a life. Vials refill it.

## The ten chapters

1. The Sealed Archive: movement and the basic seal.
2. The Forgotten Manuscript: moving pages, split lanes, dual targets.
3. The Inkfall Caverns: dark cave, falling ink, vanishing pages, cross/L/T/S shapes.
4. The Clockwork Library: giant gears, rotating and mechanical platforms, blades, short seal timers.
5. The Crimson Seal Fortress: red castle, locked gates, hidden stair, four seals, sentry blades, long battlement jumps.
6. The Frozen Parchment: ice (slippery) floors, falling icicles, narrow ledges.
7. The Shattered Dimension: floating islands, teleport pads, vanishing pages, orbiting stones.
8. The Lost Kingdom: ruins, moving blades, rotating stones, four chained seals with short timers.
9. The Infinite Manuscript: brutal platforming, fast-fading ink, five ordered seals, only two checkpoints.
10. The Final Planimeter: every mechanic returns, then the Guardian (strike it from above while it is dizzy, three times) and the golden portal.

Each chapter has its own background, palette, music and ambient sound effects.

## Progress and scoring

Finishing a chapter unlocks the next. Progress (unlocked chapters, best stars, completion %) is saved in your browser. Ratings: 1 star for finishing, 2 for collecting 70% of the golden stars, 3 for that plus 20% of the time left and 2+ lives. Score: stars +100, vials +50, stomped blobs +50, sealed territories +250, completed seals +250, time bonus 10/second and lives bonus 250/life.

## Project structure

```
index.html  style.css  game.js  themes.js
levels3.js  levels6.js  levels9.js
docs/       design notes for every chapter, rules and architecture
tools/      level validator and headless playthrough test
```

## Play online

In the repository settings, open Pages and publish from the `main` branch, root folder. The game is static, so it needs nothing else.

## Documentation

See [`docs/`](docs/README.md) for the puzzle rules, scoring, level format and per-chapter design notes.
