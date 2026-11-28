# Five-season review: mixed findings — 2026-11-28

The original review described restrained scoring leaders, quiet movement among top players, and some inefficient scorers retaining substantial roles. Those observations were not all bugs. This follow-up changes three specific decision limits rather than imposing scoring or transfer targets.

## Superstar scoring opportunities

The ordinary on-floor shot selection guard was 33%, even for an exceptional offensive creator. The existing exception required an overall gap of more than 28 points over teammates. The old comment described a 38% ordinary-roster ceiling, which the code did not implement.

`scorerUsageHeadroom` in `sim.ts` grants up to five additional percentage points only when both scoring skill and offensive creation exceed 68, ramping toward 80. It is cached at game construction. The player still needs the appetite and tactical role to use that headroom; defense-driven overall, pure playmaking, low usage and pass-first preferences do not generate extra shots by themselves. This selection share is not displayed USG%. Shooting percentages, usage costs and overall-rating weights retain their existing formulas.

In a controlled 120-game comparison, a willing elite creator increased from 31.69 to 34.30 PPG and 21.52 to 24.30 FGA, with approximately the same minutes. His team's scoring changed from 114.55 to 113.98 PPG. Two ordinary generated worlds, 600 games per world per policy, changed team scoring by +0.02 and +0.28 PPG. This improves opportunity without guaranteeing higher scoring leaders in every league.

## Rotation decisions after sustained poor shooting

Rotations previously used overall and PER relative to expected PER. PER alone could miss the cost of inefficient high-volume shooting.

`efficiencyRolePenalty` in `rosterAI.ts` uses the current season's regular-season shooting, combining traded-team stints. Below .540 true shooting, shooting load above ten shooting possessions per 36 minutes supplies a negative adjustment. The raw adjustment is capped at two rotation-value points and shrunk by both minutes and attempts. Overall and all-around PER still count. A close peer can earn a larger role, while a weak team may still rely on its best scorer. Cold weeks, bench cameos and low-volume defensive/playmaking roles have little or no effect. The current season is passed by AI ordering, automatic minutes and assistant proposals; evidence is cached and reset as stats or seasons change.

The focused integration test checks actual AI ordering and minute targets, weak alternatives, all-around contributions, exact manual minutes, locked tendencies, current-season isolation, stat accumulation, season reset and unchanged historical records.

## Finding a fair trade after a star requests one

The old package search considered at most two outgoing players and two picks from a salary-ranked candidate pool. A deterministic fixture proves it missed an existing legal, mutually acceptable three-player offer. Request frequency, player loyalty and valuation thresholds were not the defect demonstrated by that fixture.

The original search and RNG path remain first. Only after it misses an active request does a bounded fallback consider up to eight buyers, eight non-core player candidates and four candidate picks, with up to three players and three picks per offer. Seller-valued young players can supplement the salary-ranked pool. The buyer's best three remain protected. Shared valuations, the existing request discount, margins, contract restrictions and every cap/pick/roster check still apply. Search-local component caches avoid recalculating the same values. Net opening-night top-30 movement remains a snapshot measure, not an event count or a target to force.

Focused tests cover the previously missed three-player offer, three-pick offers, illegal and unfair packages, human controls, expired requests, unchanged input data, ordinary-path RNG, per-side scalar-read bounds and returned-deal parity against the original valuation function. After eliminating duplicate individual valuations, exhaustive eight-buyer fixtures averaged 17.03ms for impossible value and 48.49ms for cap restrictions. A 32-team test using actual production valuations reduced warm impossible-request searches from 108–126ms to 70–85ms; much of the remaining work belongs to the unchanged ordinary search. These are local engineering measurements under concurrent test load, not browser performance guarantees.

## Broader verification

The comparison baseline is published commit `be7c2d1`. Six ordinary-contract league-seasons (seeds 11 and 12, three seasons each) and the original five-season seed-20261127 replay pass every existing statistical band and roster/contract check. The baseline replay had two extreme-record band flags; those bands were not relaxed.

| Season | Scoring leader before | After | Net top-30 moves before | After |
| --- | ---: | ---: | ---: | ---: |
| 2027 | 31.0 | 31.4 | — | — |
| 2028 | 32.4 | 32.8 | 0 | 2 |
| 2029 | 32.5 | 33.1 | 0 | 1 |
| 2030 | 31.3 | 32.0 | 2 | 2 |
| 2031 | 28.8 | 34.9 | 4 | 2 |

These are seeded trajectory comparisons, not isolated estimates of each change's effect. Team scoring in the five-season replay stays between 112.7 and 116.9 PPG. A quiet year and a large role for a flawed scorer can still be sensible; the deterministic checks test the decision mechanisms directly.

Seven historical cards were compared in authored mode over 480 games per card per policy. PPG changes ranged from −0.17 to +0.57; Embiid MVP was 32.78→32.91 and MKG rookie 8.40→8.85. Card ratings and authored style data were not retuned.

An alternating before/after speed test ran two regular-season/offseason cycles per policy. Best total wall times were 51.1s before and 49.2s after; best total CPU times were 47.9s and 44.4s. Concurrent machine load makes timing noisy; the result shows no measured slowdown rather than establishing a speedup. The subsequent valuation memoization retains the same outcomes while eliminating repeated work.

All 68 regression scripts, TypeScript, formatting and the production build pass on the final source. The build retains its existing size/mixed-import warnings. The 100,000-game rating guard passes against the existing 160,000-game baseline, without rewriting that baseline or overall weights. Its separate share diagnostic flags guard FT (2.3% weight versus 8.2% measured share), guard passing (6.5% versus 10.5%) and big-man rebounding (3.8% versus 7.9%). Those are advisory weight/impact discrepancies to investigate independently, not failed invariants or proof that one noisy measurement should replace the weights.
