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


## Follow-up — 2026-11-29: help at the rim

An independent audit of the live code (four fresh leagues, seeds 61–64, three seasons each; 20+ PPG, 58+ games) found 6.5 qualified 20-PPG/65%-TS seasons per season (3–12), 7 at 70%+ in 12 seasons and a median TS of 60.7–62.8% among 20-PPG scorers (NBA 2023–24/2024–25: 1, 0, 59.1–59.3%). The matched comparison with 2d01a39 on those seeds: 65%+ 89 → 78, 70%+ 14 → 7. The tail grew after the first season (about 4 → 7–8 a season), because the yearly drift correction (`Game.leagueDrift`) adds the same rim bonus to everyone and the first season's league rim percentage sits near 63% against the 67% target.

Every extreme season was a high-volume center who took about half his shots at the rim and made 77–85% of them. Shot events showed the 20-PPG bigs getting clear looks more often than other bigs (52% of rim attempts against 47%), so nearly half their rim shots were dunks at 90–95%. Their free-throw percentage (82% for 15+ PPG bigs, 76% for all bigs) matches the NBA's high-scoring centers and was left alone.

`RIM_FOCUS` makes the help defense wait for a high-usage scorer at the rim. Both parts scale with usage past 20% times rim share: fewer clear gathers (so fewer dunks) and a make-chance cost at the rim. The league-wide cost is given back to every rim shot, so a new league's first season is unchanged (league rim percentage within 0.3 points). Variants were measured on eight leagues: raising the general usage trade-off (`USG_K` 0.45 → 0.7–0.9), or charging every high-usage rim shot (star guards too), shrank the tail about as much but halved the 25+ PPG scorers and failed the realism bands (10+ APG, best record); both were rejected.

Result (eight leagues, three seasons): 3.1 / 3.6 / 5.2 a season at 65%+ in seasons 1–3 (baseline 4.5 / 6.8 / about 7); on the original four leagues over all three seasons, 65%+ 78 → 49 and 70%+ 7 → 4. Median TS of 20-PPG scorers 59.3 / 59.5 / 60.4% (60.6 / 61.5 / 61.8%). 20-PPG bigs make 66–70% at the rim (71–74%); low-usage rim-running bigs keep TS about 61%. The league realism check passes every band, with 5–11 players at 25+ PPG a season (7–14 before).

Still above the NBA: the remaining 65%+ seasons are half bigs, half guards and wings, good at everything (73–76% at the rim, 38–41% from three, 83–85% from the line). Closing the rest needs compressing the top of the shooting and finishing curves (which changes every rating's value) and letting stars take more shots so 25+ PPG scoring holds.

## Follow-up — 2026-12-26: stars at the rim

Reported: Giannis Antetokounmpo made about 55% at the rim (62% in a league played on), 76.5% in real life (2,004 shots, 2023–26). Fixed games on common seeds, full seasons and the NBA's own shot counts of 2023–26 (`stats.nba.com` zones and dunks by player) showed five causes:

1. **A season that wasn't played here.** `Game.leagueDrift` corrects next season's level from the season just played. A new league with real players was "corrected" from their real 2025–26 totals: −2.7 points at the rim, −2 from mid-range and a quarter more shots at the rim, for everyone.
2. **No limit on the help at the rim** (`RIM_FOCUS`): −10 points for Antetokounmpo. In the NBA the biggest rim scorers make as many there as anybody of their size.
3. **Little more than half as many dunks as the NBA:** .124–.144 of rim shots against .216. `ten.dunk` was a wish, lost on most looks, with a cliff at a 55 Dunks rating.
4. **Height counted three times:** in the finishing ratings, the dunks and blocks, and once more as a flat bonus.
5. **Generated stars kept a role player's easy shots** as their share of the offense grew, so once the league's rim level was right again they'd have been too efficient.

What changed: the correction only reads seasons played in this league and starts from a measured level (`CAL`, `REAL_ADJ`); the help costs 3 points at most (`rimFocus`); a player dunks the share he's meant to (`dunkShare`), his natural share fitted on 292 players; `RIM_SIZE` is a third of what it was; and the more of the offense a player carries, the more floaters and mid-range shots he takes (`LOAD_TILT`, fitted on the same players).

Full seasons (before: four generated leagues, three seasons; now: two leagues of each kind, two seasons):

| | Before (generated) | Now, generated | Now, real players | NBA 2024–26 |
|---|---|---|---|---|
| Rim shots made | .616–.628 in a new league, then .652–.668 | .661–.680 | .659–.667 | .664–.671 |
| Dunks, share of rim shots | .124–.144 | .185–.190 | .213–.223 | .216–.219 |
| Points a game | 107.7–110.4 in a new league, then 113.2–115.6 | 111.6–112.2, then 115.2–115.4 | 114.6–115.6 | about 114 |
| 20-point scorers a season | 40.3 | 42 | 37 | 39.7 |
| … median true shooting | .604 | .606 | .606 | .591 |
| … at 65%+ | 6.2 | 6.5 | 3.8 | 1.5 |
| … at 70%+ | 0.8 | 0.3 | 0.3 | 0.2 |

Real stars, first season (points, true shooting, rim): Antetokounmpo 30.4, .618, .745 (was .526 and about .55 at the rim); Wembanyama 28.8, .577, .693; Gilgeous-Alexander 28.7, .602, .679; Dončić 32.2, .584, .725; Jokić 25.8, .604, .638; Edwards 23.8, .627, .800; Williamson 22.0, .628, .682.

Checks: 12 league-seasons in the realism bands (seeds 11 and 12, generated and real, three seasons each), the ratings' value in games (100,000 games; the baseline was recorded again), `scripts/rimShooting.mts` (level, stars, dunks, older saves and cards). Still above the NBA: scorers at 65%+ in generated leagues.
