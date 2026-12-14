# Level mechanics

| Mechanic | Data field | Notes |
|---|---|---|
| Static ground and ledges | `platforms` | Solid on all sides |
| Moving platforms | `movers` | `axis` `x` or `y` slides; `axis: 'circle'` orbits a centre |
| Vanishing pages | `fades` | Solid for `on` seconds, gone for `off`; never re-forms inside the player |
| Ice | `ice: true` or per platform | Slow start and slow stop |
| Spikes | `spikes` | Lose a life on touch |
| Saws | `saws` | Patrol between two points |
| Ink drops | `drippers` | Fall from the ceiling after a visible warning; `kind: 'ice'` for icicles |
| Ink blobs | `blobs` | Patrol; stomp from above to defeat |
| Teleport pads | `teleports` | Pairs. Step off every pad before using one again |
| Hidden platforms | `hidden` | Appear when their `seal` is active |
| Gates | `doors` | Open when their `seal` is active |
| Checkpoints | `checkpoints` | Respawn point after a fall; optional `gy` sets where the post is drawn |
| Guardian | `guardian` | Final boss; the portal stays sealed until it is defeated |
