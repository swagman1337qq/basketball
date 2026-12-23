# Real-player rosters

**New league → Players → Real players** starts a league with the NBA's opening-night rosters of 2026-27, from
`src/data/nba-2026-27.json` (one player per line). It's a file of its own in the built site, fetched when Real players is first
chosen (and kept for offline play). Code: `src/engine/realRoster.ts` (load, seat, contracts). Test: `scripts/realRoster.mts`
(add `season` to play all 82 games).

**Where it came from.** Rosters, contracts and last season's stats from the public GitHub project
diabetepanda/basketball-team-architect (Basketball Reference, Spotrac, ESPN, RealGM; December 11, 2026), with gaps filled from
news reports, then moved back to opening night (October 21, 2026):

- Trades undone: Jalen Green (Phoenix) and Dejounte Murray (New Orleans), December 3; Nique Clifford (Sacramento), November 8.
- Signed later, so free agents here: Kevin Porter Jr., Gabe Vincent, Cam Thomas, and the two-way deals of Dalton Knecht, Rafael
  Castro, Zack Austin, Jonas Aidoo, Carson Cooper, Johni Broome, Richie Saunders, Sean Pedulla, Micah Peavy and Kobe Bufkin.
- Waived or moved later, so back on their teams: Tony Bradley and Trey Alexander (Utah), Kevin McCullar Jr. (New York).
- Checked against the league-wide count that night: 13 teams with 15 on standard deals and 17 with 14. All match but the
  Clippers, who have 15 here and had 14. Ten two-way spots are open because the player who held each isn't in the source.

```json
{
  "label": "Rosters, 2026-27",
  "players": [
    {
      "team": "ATL",
      "first": "Sam",
      "last": "Example",
      "pos": "PG",
      "age": 24,
      "hgt": [6, 4],
      "wt": 200,
      "country": "US",
      "num": 7,
      "draft": { "year": 2023, "pick": 12 },
      "yos": 3,
      "since": 2023,
      "contract": { "type": "rookie", "sal": [6500000, 30000000, 32400000], "opt": { "kind": "team", "season": 2027 } },
      "stats": {
        "gp": 71,
        "mpg": 31.2,
        "ppg": 17.4,
        "rpg": 4.1,
        "apg": 6.0,
        "spg": 1.1,
        "bpg": 0.3,
        "fgPct": 0.462,
        "threePct": 0.371,
        "ftPct": 0.842,
        "threeShare": 0.41,
        "usage": 0.24,
        "ftRate": 0.22
      }
    }
  ]
}
```

| Field               | Meaning                                                                                                                                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `team`              | NBA team code (`src/data/realTeams.ts` says which of the game's teams takes its players); `null` for a free agent. Each team has 14 or 15 players on standard contracts and up to 3 two-ways. |
| `pos`, `age`, `hgt` | Required. Position (PG, SG, G, GF, SF, F, PF, FC, C), age on opening night, `[feet, inches]`.                                                                                                                   |
| `draft`             | Year and overall pick (`pick: null` = undrafted); `null` if unknown.                                                                                                                                            |
| `yos`, `since`      | NBA seasons before 2026–27; the year he joined his team.                                                                                                                                                        |
| `contract`          | `standard`, `rookie` or `twoWay`. `sal`: dollars for each season from 2026–27, option years included. `opt.season` is the year that season ends. Needed for anyone on a team.                                   |
| `stats`             | Last season per game; `null` if he didn't play. `league: "G League"` counts for less.                                                                                                                           |

The file also has each team's dead money (`deadMoney`) and traded picks (`picks`), which the game doesn't use yet.
