# Bronny James — rookie card review, December 3, 2026

The revised 2024–25 NBA card completed **320,000 full possession-engine games**: 160,000 with authored tendencies and 160,000 with AI-refreshed tendencies, across twenty fresh held-out generated worlds. All fixed fit tolerances and all integrity checks passed. Pilot games and runner smoke tests are excluded from this count.

The simulator is unchanged. Only this card’s inputs change. Overall is calculated by the existing engine (46); potential remains 52.

## Production

Counting stats below are normalized to the actual rookie workload, 181/27 minutes. Actual test minutes averaged 7.067 (authored) and 7.073 (AI). Raw per-game output and exact counts are retained in [the full audit](BRONNY_JAMES_CARD_2026-12-03.json). These are generated-team comparisons, not a recreation of the Lakers schedule, DNPs or exact starting assignments.

| Statistic | Real 2024–25 | Authored | AI refreshed |
|---|---:|---:|---:|
| Points | 2.296 | 2.300 | 2.294 |
| Rebounds | 0.667 | 0.664 | 0.665 |
| Assists | 0.815 | 0.709 | 0.695 |
| Steals | 0.333 | 0.246 | 0.246 |
| Blocks | 0.111 | 0.082 | 0.082 |
| Turnovers | 0.481 | 0.563 | 0.545 |
| Fouls | 0.481 | 0.478 | 0.480 |
| FGA | 2.481 | 2.450 | 2.439 |
| 3PA | 1.185 | 1.176 | 1.168 |
| FTA | 0.519 | 0.582 | 0.581 |
| FG% | 31.34% | 30.86% | 30.95% |
| 2P% | 34.29% | 33.59% | 33.69% |
| 3P% | 28.13% | 27.91% | 27.97% |
| FT% | 78.57% | 78.83% | 78.86% |

The source season has 27 appearances, one start, 181 minutes, 21/67 FG, 9/32 3P, 11/14 FT, 18 rebounds, 22 assists, 9 steals, 3 blocks and 13 turnovers. The old 180.9-minute approximation from rounded MPG is corrected to 181. Other historical season totals are preserved.

Mean scoring varies across the twenty roster contexts from 1.597 to 2.886 PPG in authored mode, and 1.577 to 2.873 with AI refreshes. Teammates and opponents still matter.

## Attributes

| Rating | Previous | Revised |
|---|---:|---:|
| Inside | 1 | 20 |
| Dunks | 4 | 40 |
| Mid-range | 2 | 12 |
| Three-point | 36 | 34 |
| Steals | 68 | 72 |
| Passing | 60 | 66 |

Inside controls post/hook touch and does not set the accuracy of an existing layup. Twenty represents weak NBA post scoring instead of an unsupported absolute floor. Dunk ability and dunk frequency stay separate: Dunks 40 permits a credible athletic finish, while the existing 0.8% restricted-area dunk preference keeps attempts rare. Layups remains 31. Mid-range remains weak; passing describes a secondary playmaker, and steals are not maximized from nine observed events. Body ratings, Defensive IQ, work ethic and potential stay unchanged.

Style refinements are usage preference 87 to 88, foul-drawing preference 52 to 48 and explicit ball dominance 60. These are engine preference controls, not literal NBA usage percentages. Shot-zone and jumper-creation shares are unchanged.

These values are judgment-constrained estimates. A 181-minute NBA sample cannot uniquely identify each skill, and 320,000 simulated games do not create more real-world evidence. The card models his rookie NBA season, not his G League production or a current-season projection.

## Checks and reproduction

The final card’s ability/tendency fingerprint is `c07c1299a6e68f35cd28c78877c1bfc8ad1865e7a03d50019e0bb5fc580cb4cb`. The engine-source fingerprint is `ed14e5bbc31af66af97b275b8dcebe786d4ce07a76a72704d46368f0d5700a0d`, from source revision `b9cbb1de39ec02cdb2be59ff76a964cffd4dc71e`. The publication guard checks the tested build before installing it.

The audit checks exact coverage without duplicate chunks, finite nonnegative counts, valid shooting totals, scoring and rebounding identities, rating bounds and both style modes. Fit tolerances were fixed before the large run; exact differences, thresholds and individual results are in the JSON. The separate library check protects 27 kinds of manual edits, apply/undo, identities, contracts, history, saved statistics and existing league records. Unedited library templates update; existing applied players stay unchanged until the card is reapplied in God Mode.

Reproduce the full audit:

```sh
node --import tsx scripts/bronnyCardAudit.mts --out .review/bronny-reproduced --workers 4
```

The optional `--smoke` mode runs only 32 games to check the runner and integrity; it is not a production-fit decision.

## Sources

- [Lakers 2025–26 media guide, Bronny profile](https://lalweb.blob.core.windows.net/public/lakers/media-relations/2025-26-Lakers-Media-Guide.pdf#page=40).
- [NBA combine report: 40.5-inch vertical](https://www.nba.com/news/bronny-james-health-scare-nba-draft-combine). Athletic measurements do not identify post touch or contested-dunk ability by themselves.
- The previous card’s ESPN season data and reconciled secondary NBA-shot archive are retained in its source metadata; the shot diet is unchanged.
