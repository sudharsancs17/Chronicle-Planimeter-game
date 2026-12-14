# The planimeter puzzle

Stand at a seal lectern and press **E**. A 14 x 9 grid of 40 px cells opens. Coloured **territories** (A, B, C) are groups of cells you must enclose.

## Tracing

1. Hold the mouse and drag a closed loop. The dashed ring around your start point turns green when the loop end is close enough to close (60 px).
2. Release. The game counts every cell whose centre is inside the loop (point-in-polygon test). The brass dial shows the loop area in cell units (shoelace formula).
3. A territory is sealed when enough of its cells are enclosed (coverage) and not too many outside cells are enclosed (spill). Both limits come from the level's `tol` setting.

## Coverage and spill

For a territory with `n` cells:

- coverage = enclosed territory cells / `n`, which must be at least `tol.cov`
- spill = enclosed cells that are not in the territory, which must be at most `max(tol.spillMin, round(n * tol.spillPct))`

## Seal types

- **Plain**: seal the territories in any order.
- **Ordered**: territories must be stamped A, then B, then C.
- **Dormant**: a seal with `requires` cannot be opened until the earlier seal is active.

## Costs

A failed trace costs 8% ink. If the puzzle timer runs out the seal fails and costs 10% ink. Ink also drains faster while a puzzle is open.
