# Real-player rosters

**New league → Players → Real players** starts a league with the NBA's opening-night rosters of 2026-27, from
`src/data/nba-2026-27.json` (one player per line). It's a file of its own in the built site, fetched when Real players is first
chosen (and kept for offline play). Code: `src/engine/realRoster.ts` (load, seat, contracts). Test: `scripts/realRoster.mts`
(add `season` to play all 82 games).

**Where it came from.** Rosters and contracts from the public GitHub project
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
      "wing": 80,
      "r": [48, 66, 68, 62, 64, 40, 45, 58, 72, 60, 66, 62, 55, 24, 58, 68, 66, 40, 36, 60],
      "style": [24, 22, 16, 14, 6, 42, 0.22, 8, 55],
      "past": [
        [2026, "BOS", 0, "PG", 71, 60, 2215, 440, 952, 145, 391, 210, 249, 40, 251, 426, 160, 78, 21, 140, 1235, 41000]
      ]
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
| `wing` | Wingspan in inches. |
| `photo` | His photo's file name in `public/faces/` (240×320 WebP), without the ending; left out if there's none. |
| `r` | Twenty ratings, 1–98, in the order of `REAL_RATINGS` (`realRoster.ts`): strength, speed, burst, leaping, stamina, inside, dunk, layup, free throw, mid-range, three, offensive IQ, defensive IQ, block, steal, dribble, pass, rebound, box out, feel. Height comes from `hgt`. |
| `style` | His habits, left out if unknown: usage %, then the share of his shots from the restricted area, paint, mid-range, corner three and other threes (adding up to 100), free throws per shot, dunks as % of shots at the rim, % of jumpers that are catch-and-shoot. |
| `past` | His NBA career before this league: one row per season and team, playoffs apart. Season (the year it ended), team code, playoffs 0/1, position, then the totals in `PAST_FIELDS`: games to points; for regular seasons also PER × minutes and, when known, makes and attempts by zone (mid-range includes the paint outside the restricted area, as in the game's own lines). Left out if he has never played. |

The file also has each team's dead money (`deadMoney`) and traded picks (`picks`), which the game doesn't use yet.

## Careers

Regular seasons: Basketball Reference totals, shooting and PER, from the public GitHub project sumitrodatta/bball-reference-datasets
(December 1, 2026), through 2025–26. Playoffs: ESPN player pages, plus Basketball Reference for DaQuan Jeffries. Checked: a traded
player's teams add up to his season total, and points match the shots, in every row. Old team codes belong to today's team (NJN →
BKN, SEA → OKC).

## Photos

From Wikimedia Commons, found through each player's Wikidata entry (matched by name and birth date), or by a search for his name
where it has none. 491 of the 585 have one. Every crop was looked at, and where a photo shows several people the player was picked by
its caption and his jersey number; photos of someone else, or with the face hidden, were left out. Only free licenses: public
domain, CC0, CC BY and CC BY-SA. Each is cropped to 3:4 around the face, with no other change. `src/data/photoCredits.json` holds
the credit the license asks for: photo → player, photographer, license, license page, source page. The file name ends in a piece of
the picture's fingerprint, so a replaced photo gets a new name and no browser shows the old one.

## Ratings: a forecast for 2026–27

1. **Last season's level.** Ratings set by hand for all 585, then leveled a little toward how good each player is overall.
2. **The forecast.** Each stat is projected from his last three seasons, pulled toward the average for his position, with aging and
   experience effects fitted on 2006–2025. Tested on 2025–26, it beat "same as last year" in all 14 numbers checked. ESPN's preseason
   projections are mixed in where they did better (shots, points, minutes: his role). Each rating moves by the change expected in the
   stat it stands for; speed, burst, leaping, strength, stamina and IQ move with age and experience.
3. **Offseason.** Weight changes (Basketball Reference listings in spring and fall 2026, training camp reports), returns from major
   injuries, and a small lift for analysts' breakout picks.
4. **The team.** Up to 1.2 points of overall for a team's top ten players, toward the preseason win totals. The league keeps its
   spread of talent from best to worst.
5. **Recheck (2026-12-24).** The four steps above left most players too low, for reasons that had nothing to do with the players:
   ranks 10–150 sat 0.9–1.6 points under generated leagues; skills outside a player's specialty were far below the game's own scale
   (at equal quality, guards: inside 33 against 46, blocks 25 against 40, rebounding 36 against 46; bigs: free throws 42 against
   55, mid-range 38 against 56); players 29 and older were marked down too much and those 21 and under too little. Now:
   - **Overall:** set by judgment for 391 players, team by team, from their stats, their measured impact (box plus-minus, regularized
     plus-minus) and their role and age, with a quarter of the weight on where they rank publicly (ESPN's preseason top 100). The rest
     keep the forecast, moved a third of the way toward measured impact. The level at each rank matches generated leagues. No other
     game's ratings are used.
   - **Skills:** the side skills moved onto the game's own scale, per position group; offense and defense leaned 40% toward
     measured impact; then every skill shifts a little, within limits, until `ovrExact` gives the overall.
   - **Numbers:** passing, rebounding, steals and blocks stepped toward each player's real rates in simulated seasons (three at a
     time), with limits so the ratings still describe the player. Typical miss per 36 minutes against the forecast, same three seasons,
     252 rotation players: rebounds 1.25 → .55, assists .98 → .65, steals .22 → .18, blocks .26 → .22, points 2.15 → 1.82.
   - **Ages:** worked out from birth dates for opening night (567 of the 585 have one); 49 were a year off.

   The overall formula was tested too and stays: 343 real and 316 made-up players each took a starter's place on the same four teams
   (199,000 games), and what a player was worth followed his overall as closely as the test can measure. Weights re-fitted on those
   games predicted players left out of the fit no better for guards and bigs and hardly better for wings.

It's the view from opening night: nothing from the 2026–27 season itself is used. Top rookies' `style` is an estimate from college.
