# Efficiency balancing — 2026-11-28

The preceding audit found 4–14 qualified 20-PPG scorers at 65%TS in six generated seasons, versus one in each of the 2023–24 and 2024–25 NBA reference seasons. These counts are diagnostics, not quotas. The baseline is commit 2d01a39.

## Changes and scope

1. Defensive attention blends ordinary selection share with foul-trip shooter share at the expected foul-trip probability. It prices involvement before outcomes; FT accuracy, hot shooting and accumulated PPG do not generate penalties. Existing usage cost and accuracy curves are retained.
2. Automatically generated above-neutral foul appetite uses half its previous deviation from 50. This softens how strongly extreme appetite concentrates trips while maintaining ranking and leaving below-neutral behavior unchanged. Team-trip creation and allocation remain active. The universal score-to-drawing conversion remains intact for authored and locked preferences. Existing automatic players adopt the gentler targets at their normal refresh. Anchored cards retain their original reference model; FT ratings and historical data are not rewritten.
3. New bigs receive symmetric finishing-versus-shooting offsets:85% draw a signed 6–12 point offset to Inside/Dunks (60% of it to Layups) and its opposite to FT/Mid/Three. 15% remain neutral. Expected offsets are zero; physical/defensive ratings receive no profile offset. Exceptional complete players remain possible. The helper runs only during creation, never on existing players or load.

## Staged evidence

The attention-only fixed-player probe reduced Kruz Sanders67.80→67.29%TS and Davontae Johnson68.75→68.27%TS. That was insufficient, motivating the appetite/profile stages. With old player ratings and preferences retained, refreshed norms and current appetite, combined replay results were66.47% and67.86% respectively. These controlled probes use 116 games per player. Generation does not explain these fixed-player improvements.

Validation includes the new regression, full suite, independent multiseason worlds, historical cards, speed comparison and rating guard. Final results are appended after completion. No historical statistics, signed contracts or existing ratings are migrated. No TS ceiling or blanket FG/FT accuracy reduction is applied.


## Validation results

All 69 regression scripts, TypeScript and the production build pass. A pre-existing NCAA-only pathway assertion was corrected to include the already supported rare NAIA college route exposed by the new seeded generation sequence. No college-pathway production logic changed.

In the six matched-seed efficiency-audit seasons,20-PPG/65%-TS player-seasons fall53→30 (43%);20-PPG/70%-TS fall9→2 (78%). These are generated-world trajectory comparisons, not isolated causal estimates, and still exceed the real-NBA reference frequency. One26.1-PPG/74.5%-TS season remains. This correction reduces, rather than claims to eliminate, the excessive tail.

Six additional staged ordinary-contract seasons and three final-source seasons pass all existing bands/invariants, for 15 total league-seasons including the efficiency audit. Automatic-target attenuation is algebraically equivalent to the staged half-log-slope mapping for generated players; the final mapping instead preserves authored/locked preference semantics. Existing automatic preferences change at the normal refresh, not by rerolling player ratings.

Seven historical cards were checked over 480 games per card. Final MVP Embiid31.56PPG/61.40%TS (previous32.91/64.11), peak Barkley26.17/67.58 (previous25.57/68.53), MKG8.89/52.64 (previous8.85/51.59). Inputs were retained; exact historical fits still have gaps and were not silently retuned.

Alternating two before/two after season-and-offseason timings: best totalCPU66.14s before and57.03s after. Machine contention makes wall times noisy; no slowdown was measured.

The 100,000-game rating guard passes against the existing 160,000-game baseline without resetting it. It used the staged automatic mapping; regression checks prove the final automatic mapping equivalent and separately preserve locked/authored meanings. Advisory overall-weight discrepancies remain (notably wing acceleration/FT/handling and big FT/three/rebounding); no overall weights were changed.
