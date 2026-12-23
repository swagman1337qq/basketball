# Real-player roster file

**New league → Players → Real players** starts a league from a roster file. The game ships without one: real names never go in
this repository or on the site. The file is read in the browser and kept there (IndexedDB `meta` row `realRoster`), so it's
chosen once. Code: `src/engine/realRoster.ts` (check, seat, contracts), `src/db/realRoster.ts` (storage). Test with made-up
names: `scripts/realRoster.mts`; add a path to check a real file: `npx tsx scripts/realRoster.mts my-rosters.json`.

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
| `team`              | NBA team code (`src/data/realTeams.ts` says which of the game's teams takes its players); `null` for a free agent. Each team needs at least 13 players on standard contracts; past 15, the least valuable go to free agency. |
| `pos`, `age`, `hgt` | Required. Position (PG, SG, G, GF, SF, F, PF, FC, C), age on opening night, `[feet, inches]`.                                                                                                                   |
| `draft`             | Year and overall pick (`pick: null` = undrafted); `null` if unknown.                                                                                                                                            |
| `yos`, `since`      | NBA seasons before 2026–27; the year he joined his team.                                                                                                                                                        |
| `contract`          | `standard`, `rookie` or `twoWay`. `sal`: dollars for each season from 2026–27, option years included. `opt.season` is the year that season ends. Needed for anyone on a team.                                   |
| `stats`             | Last season per game; `null` if he didn't play. `league: "G League"` counts for less.                                                                                                                           |

Anything else in the file (dead money, draft picks, sources) is ignored for now.
