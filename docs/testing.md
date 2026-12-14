# Testing

Two scripts live in `tools/`.

## `npm run validate`

Static checks on chapters 3 to 10 with no browser:

- every puzzle map is 14 x 9 with no touching letters and no enclosed holes
- every platform, station, checkpoint and portal can be reached with the jump physics (double jumps allowed, moving platforms and teleport pads counted, gates and hidden platforms assumed open)

## `npm test`

Needs `npm install` and a Chromium or Chrome (set `CHROME_PATH` if Playwright's own browser is not installed). It opens `index.html`, then for each chapter traces every seal with the mouse, defeats the Guardian in chapter 10, and walks into the portal. Pass chapter numbers to run some: `node tools/play.js 3,4`. Screenshots go to `screenshots/`.

These tests do not play the platforming sections, so how hard a chapter feels still needs a human.
