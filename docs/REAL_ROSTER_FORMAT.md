# Real-player rosters

**New league → Players → Real players** starts a league with the NBA's opening-night rosters of 2026-27, from
`src/data/nba-2026-27.json` (one player per line). It's a file of its own in the built site, fetched when Real players is first
chosen (and kept for offline play). Code: `src/engine/realRoster.ts` (load, seat, contracts). Test: `scripts/realRoster.mts`
(add `season` to play all 82 games).

**Where it came from.** Rosters from the public GitHub project diabetepanda/basketball-team-architect (Basketball Reference,
Spotrac, ESPN, RealGM; December 11, 2026), with gaps filled from news reports. Contracts and cap sheets from SalarySwish's player,
trade, exception and hard-cap pages (December 24, 2026). Everything is as of opening night (October 21, 2026):

- Trades undone: Jalen Green (Phoenix) and Dejounte Murray (New Orleans), December 3; Nique Clifford (Sacramento), November 8.
- Signed later, so free agents here: Kevin Porter Jr., Gabe Vincent, Cam Thomas, Mason Plumlee, and the two-way deals of Dalton
  Knecht, Rafael Castro, Zack Austin, Jonas Aidoo, Carson Cooper, Johni Broome, Richie Saunders, Sean Pedulla, Micah Peavy, Kobe
  Bufkin and Norchad Omier.
- Waived or moved later, so back on their teams: Tony Bradley and Trey Alexander (Utah), Kevin McCullar Jr. (New York).
- Overseas (`abroad`): 40 players with NBA seasons who signed with foreign clubs, from Hoops Rumors'
  [list](https://www.hoopsrumors.com/2026/10/nba-free-agents-who-signed-with-overseas-teams-2.html) and club news through
  December 24, 2026. 33 of them, and six free agents (Dwight Powell, waived by Dallas on October 19, Blake Wesley, Riley Minix, Drew
  Peterson, Christian Koloko, Chris Boucher), were added that day: 624 players in all. Players who retired (Russell Westbrook) or whose
  plans aren't known are left out.
- Checked against the league-wide count that night: 13 teams with 15 on standard deals and 17 with 14. Eleven two-way spots are
  open because the player who held each isn't in the source.
- Checked against each team's payroll: pay, likely bonuses and dead money add up to the recorded total for the 16 teams that
  haven't changed their roster since; the others differ by exactly the players who came or went.

### Opening injuries

`src/data/openingRoster2026.ts` pairs the roster with the players ruled out for injury or illness in each team's first game. The 11:45 p.m. ET NBA reports cover
[October 20](https://ak-static.cms.nba.com/referee/injury/Injury-Report_2026-10-20_11_45PM.pdf),
[October 21](https://ak-static.cms.nba.com/referee/injury/Injury-Report_2026-10-21_11_45PM.pdf) and
[October 22](https://ak-static.cms.nba.com/referee/injury/Injury-Report_2026-10-22_11_45PM.pdf) (Cleveland and Denver only on the 22nd).
This includes 66 roster matches. Otega Oweh and Blake Hinson have no entries in the player file.
Personal absences, G League assignments and players listed as available are excluded.

Each entry uses the roster name, condition and estimated remaining calendar days. The dates are simulation estimates.
The game counts missed games against its own schedule and records an opening absence in injury history.
**Remove starting injuries** skips the entire list for that new league. It leaves subsequent injuries enabled.
Loading a save never reapplies the list.

### Roster file example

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
      "with": 2024,
      "contract": {
        "type": "rookie",
        "sal": [6500000],
        "ext": { "sal": [30000000, 32400000], "opt": { "kind": "player", "season": 2029 } }
      },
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
| `team`              | NBA team code (`src/data/realTeams.ts` says which of the game's teams takes its players); `null` for a free agent or a player overseas. Each team has 14 or 15 players on standard contracts and up to 3 two-ways. |
| `pos`, `age`, `hgt` | Required. Position (PG, SG, G, GF, SF, F, PF, FC, C), age on opening night, `[feet, inches]`.                                                                                                                   |
| `draft`             | Year and overall pick (`pick: null` = undrafted); `null` if unknown.                                                                                                                                            |
| `yos`, `since`      | NBA seasons before 2026–27; the year he joined his team.                                                                                                                                                        |
| `with` | The first season of his current stretch with his team (2010: 2009–10), from his career rows, a season missed injured included; 2027 if he's new. Years with the team (YWT), Bird rights and loyalty count from it. Left out for free agents. |
| `contract` | `type`: `standard`, `rookie`, `min` (signed with the minimum exception, one or two seasons) or `twoWay`. `sal`: dollars for each season from 2026–27, option years included, without bonuses. `opt`: `kind` (`player` or `team`) and the `season` it's for, named by the year it ends (rookies: the next team option). `likely` / `unlikely`: bonuses per season; likely ones count on the cap, unlikely ones only against the aprons and hard caps. `ext`: an extension already signed, with its own `sal` and `opt` (`max`: his share of that season's cap, for a maximum extension). `kick`: trade kicker, a share of his pay. `ntc`: can refuse a trade. Needed for anyone on a team. Leagues from before 2026-12-24 get today's contracts when they open (`syncContracts`). |
| `abroad` | `1` for a player under contract overseas (the clubs were taken out on 2026-12-26: the game doesn't name them). Left out for everyone else. |
| `wing` | Wingspan in inches. |
| `photo` | His photo's file name in `public/faces/` (240×320 WebP), without the ending; left out if there's none. |
| `r` | Twenty-two ratings, 1–98, in the order of `REAL_RATINGS` (`realRoster.ts`): strength, speed, burst, leaping, stamina, inside, dunk, layup, free throw, mid-range, three, offensive IQ, defensive IQ, block, steal, dribble, pass, rebound, box out, feel, perimeter defense, interior defense. Height comes from `hgt`. The last two (2026-12-28) can be left out: the game then gives him the two that usually go with his other ratings (`defense.ts` `giveDefense`). |
| `style` | His habits, left out if unknown: his pull on the ball (tuned so that he gets his real part of the offense next to the teammates he has, on one scale for all 30 teams since 2026-12-27: most are between 10 and 25, the top ones 45 to 65. It is **not** his usage rate: Giannis Antetokounmpo has 23.5 and uses 35% of the plays, because his skills earn him most of it), then the share of his shots from the restricted area, paint, mid-range, corner three and other threes (adding up to 100), free throws per shot, dunks as % of shots at the rim, % of jumpers that are catch-and-shoot, and since 2026-12-26 his pull on the passing (1: he sets up a teammate's basket as often as the average player on the floor; Cade Cunningham 3.3, Paolo Banchero 1.9, Rudy Gobert .5; the top ones are before the game's soft ceiling on one passer's share; left out if his NBA minutes say too little). |
| `past` | His NBA career before this league: one row per season and team, playoffs apart. Season (the year it ended), team code, playoffs 0/1, position, then the totals in `PAST_FIELDS`: games to points; for regular seasons also PER × minutes and, when known, makes and attempts by zone (mid-range includes the paint outside the restricted area, as in the game's own lines). Left out if he has never played. |

`caps` has each team's cap sheet on opening night (`RealCaps`, `realCaps`): `hard` (hard-capped at `AP1` or `AP2`), `used` (cap room
and exceptions spent this summer, in dollars), `baeLast` (the season it last used the bi-annual exception), `dead` (players waived:
name, then what still counts each season from 2026–27) and `tpe` (trade exceptions: from whom, how much, when made). A one-year
veteran minimum counts as the two-year one, as in the NBA. `picks` lists who owns which draft picks,
in words; the game reads them from `src/data/realPicks.ts`, the same list as rules (`docs/REAL_PICKS.md`).

## Careers

Regular seasons: Basketball Reference totals, shooting and PER, from the public GitHub project sumitrodatta/bball-reference-datasets
(December 1, 2026), through 2025–26. Playoffs: ESPN player pages, plus Basketball Reference for DaQuan Jeffries. Checked: a traded
player's teams add up to his season total, and points match the shots, in every row. Old team codes belong to today's team (NJN →
BKN, SEA → OKC).

## Honors

`src/data/nba-honors.json` has what every real player won before this league, one player per line: 261 players, 1,570 honors, from
2003–04 through 2025–26. `src/engine/honors.ts` puts them on the player (`p.honors`) when a league is made, and in older leagues when
they're opened (`syncHonors`, by name). `src/ui/realHonors.ts` turns them into rows of the Accolades tab. Test:
`scripts/realHonors.mts`.

```json
"Example Player": { "CH": [2024], "MVP": [[2023, 2, 0.55, 16], [2024, 1, 0.9, 90]], "AS": [2023, 2024], "CUP": [[2025, "MIL"]] }
```

A season is named by the year it ended. An entry is just the season, with two exceptions: the voted awards have
`[season, place, share of the points, first-place votes]` (places 1 to 10; 1 is a win; `null` or left out if it wasn't published),
and `[season, "TEAM"]` says the team when his games of that season don't (he played for two, or for none).

| Key | Honor |
| --- | --- |
| `CH`, `FMVP`, `ECF`, `WCF` | NBA champion, Finals MVP, conference finals MVPs (since 2022) |
| `MVP`, `DPOY`, `ROY`, `SMOY`, `MIP`, `CPOY` | The voted awards: Most Valuable, Defensive, Rookie, Sixth Man, Most Improved, Clutch (since 2023) |
| `ALL1`–`ALL3`, `DEF1`–`DEF2`, `ALR1`–`ALR2` | All-NBA, All-Defensive and All-Rookie teams |
| `AS`, `ASMVP` | All-Star (injured picks and their replacements count, as in the NBA), All-Star Game MVP |
| `LPTS`, `LTRB`, `LAST`, `LSTL`, `LBLK` | Led the league per game, by the NBA's minimums |
| `CUP`, `CUPMVP`, `CUPT` | NBA Cup champion, its MVP and its All-Tournament Team (since 2023–24) |
| `DUNK`, `THREE`, `HUSTLE`, `MATE`, `SPORT`, `T75` | Dunk and three-point contests, Hustle Award, Teammate of the Year, Sportsmanship Award, 75th Anniversary Team |

**Who counts as a champion:** everybody on the team's roster at the end of the season, with or without a playoff game, as Basketball
Reference and Wikipedia credit it. Without a playoff game: Kevon Looney (2017), Chris Boucher (2018), OG Anunoby (2019), James
Wiseman (2022), Collin Gillespie (2023), JD Davison and Drew Peterson (2024), Branden Carlson and Nikola Topić (2025), Kevin McCullar
Jr. and Trey Jemison (2026). Not champions, because they were traded or waived during the season: Jonas Valančiūnas (2019), Bones
Hyland (2023), Dalano Banton (2024), Malevy Leons (2025), Guerschon Yabusele and Tosan Evbuomwan (2026). **NBA Cup champions** are
everybody on the winner's roster the night of the final.

Read on December 27, 2026 from:

- Votes, season teams and All-Star picks through 2025: Basketball Reference, from the public GitHub project
  sumitrodatta/bball-reference-datasets. The 2026 winners and teams: the
  [NBA's results](https://www.nba.com/news/voting-results-2025-26-nba-regular-season-awards). The other 2026 places and votes:
  [Basketball Reference](https://www.basketball-reference.com/awards/awards_2026.html), theScore
  ([1](https://www.thescore.com/nba/news/3528513), [2](https://www.thescore.com/nba/news/3529677)), Hoops Rumors, NBC Sports and Heavy.
  Rudy Gobert's points for Defensive Player of the Year and the shares for Clutch Player weren't published there, so they're left out.
- Leaders: Basketball Reference's yearly lists ([points](https://www.basketball-reference.com/leaders/pts_per_g_yearly.html), and the
  same for rebounds, assists, steals and blocks). Finals, conference finals and All-Star Game MVPs: its award pages.
- NBA Cup: the [winners](https://www.nba.com/news/history-emirates-nba-cup-winners-index), and the box scores of the finals of
  [2023](https://www.basketball-reference.com/boxscores/202312090LAL.html),
  [2024](https://www.basketball-reference.com/boxscores/202412170OKC.html) and
  [2025](https://www.basketball-reference.com/boxscores/202512160NYK.html).
- NBA.com's lists of the [dunk contest](https://www.nba.com/news/history-slam-dunk-contest),
  [three-point contest](https://www.nba.com/news/history-3-point-contest),
  [Hustle Award](https://www.nba.com/news/history-hustle-award-winners),
  [Teammate of the Year](https://www.nba.com/news/history-teammate-of-the-year-winners) and
  [Sportsmanship Award](https://www.nba.com/news/history-sportsmanship-award-winners); Wikipedia's page on the
  [75th Anniversary Team](https://en.wikipedia.org/wiki/NBA_75th_Anniversary_Team).

Coaches' real titles and Coach of the Year awards come with the staff file (`docs/REAL_STAFF.md`).

## Personalities

`src/data/nba-personalities.json` has what drives a real player, his traits and his work ethic, each with the fact behind it, one
entry per player. 624 players were checked: 466 have something of their own, 158 are neutral. `src/engine/realPersonality.ts` puts
them on the players, in new leagues and once in older ones. Test: `scripts/realPersonality.mts`.

```json
"Example Player": { "mot": "Winning", "why": "Signed for ...", "work": 71, "works": "Went undrafted and ...", "traits": { "pro": "No technical fouls in ..." } }
```

**The rule:** only what is on record. Without a fact he stays neutral (`A bit of everything`, work ethic 50, no traits). The facts are
facts; which motive or trait fits them is a judgment. At most four traits, the most telling ones. The 2027 draft class stays neutral.

| Trait | Given for |
| --- | --- |
| `volatile` | Far more technical fouls and ejections than usual over six seasons, and no sportsmanship or teammate award |
| `pro` | Finalist or winner of the Sportsmanship Award, at most 1.5 technical fouls per 82 games and no ejection in 200 games or more, president of the players' union, the league's social justice award |
| `team` | Teammate of the Year (finalist or winner), the Hustle Award, or many times the usual number of charges taken |
| `touches` | Finishes or sets up the most plays per 36 minutes in the league |
| `heat` | Takes more of the next shots after two makes in a row than after two misses, clearly beyond luck |
| `fearless` | A clearly bigger share of his team's plays in the last two minutes of close games than in other fourth quarters |
| `clutch` | Top three for Clutch Player of the Year, or series and games decided at the end in the playoffs |
| `flashy` | Dunk contest winner, or a share of lob passes among the highest in the league |
| `prone` | On average 27 games or more missed a season. Suspensions don’t count |
| `legacy` | On the NBA's 75th Anniversary Team and still playing |
| `villain` | Dillon Brooks and Trae Young, for how they took on that part in public |

Motives: `Winning` (signed for less, or for the minimum at 30 or older with a good team; asked for a trade to a contender; ten seasons or
more without a title), `Loyalty` (seven seasons or more with one team and signed there again), `Money` (left or held out for a better
contract), `Playing time` (two-way and minimum contracts, few minutes, second-round and undrafted rookies, no team). Work ethic goes
by how far a player came from where he was drafted and how much his free throws and threes improved. It never goes under 50: who
faded may have been hurt.

**Never given:** Egotistic and Selfish (no number shows a man's character), Streaky and Crowd-fed (measured: neither a player's streaks
nor his shooting at home against away repeat from one season to the next), and the motive Fame.

**Looked at and left out,** because the reports don't bear it out: Caleb Martin (turned down $65 million in 2024 and signed for less),
Dennis Schröder (disputes the 2021 Lakers offer) and Bradley Beal (gave back what a buyout under the rules needed, no more).

Read on December 31, 2026 from:

- Play-by-play and box scores, 2020-21 to 2025-26: technical fouls, ejections, charges, last-minute plays, hot hands, lobs, games.
  Honors: `src/data/nba-honors.json`. Contracts and years with a team: the roster file.
- Teammate and sportsmanship awards: [winners](https://www.nba.com/news/history-teammate-of-the-year-winners) and the finalists of
  [2022](https://www.nba.com/news/nba-names-12-finalists-twyman-stokes-2022),
  [2023](https://www.nba.com/news/nba-finalists-twyman-stokes-teammate-of-the-year-2023),
  [2024](https://www.nba.com/news/finalists-for-2023-24-twyman-stokes-teammate-of-the-year-award),
  [2025](https://www.nba.com/news/finalists-for-2024-25-twyman-stokes-teammate-of-the-year-award) and
  [2026](https://www.hoopsrumors.com/2026/03/nba-announces-finalists-for-sportsmanship-teammate-of-the-year-awards-3.html); sportsmanship
  [2023](https://www.nba.com/news/finalists-announced-2022-23-nba-sportsmanship-award),
  [2025](https://www.nba.com/news/finalists-2024-25-nba-sportsmanship-award) and
  [2026](https://www.nba.com/news/finalists-2025-26-nba-sportsmanship-award).
- For less money: [James](https://www.espn.com/nba/story/_/id/49440164),
  [DeRozan](https://wtop.com/nba/2026/08/demar-derozan-agrees-with-nuggets-on-1-year-deal-for-veteran-minimum-ap-source-says/),
  [Curry](https://nbcsports.com/nba/news/stephen-curry-staying-in-bay-area-he-warriors-agree-to-two-year-116-million-extension),
  [Leonard](https://www.thebiglead.com/nba-reacts-kawhi-leonard-raptors-contract/),
  [Durant](https://abc13.com/post/kevin-durant-getting-120m-rockets-extension-30m-max/18038121/),
  [Brunson](https://www.espn.com/nba/story/_/id/40547744/knicks-jalen-brunson-accepts-1565m-113m-less-25-deal),
  [Bridges](https://www.espn.com/nba/story/_/id/48377855/2026-nba-buzz-latest-live-updates-news-intel-nba-draft-offseason),
  [Harden](https://www.bostonglobe.com/2022/06/29/sports/james-harden-declines-47-million-option-allow-76ers-flexibility-sign-other-players/),
  [Wembanyama](https://au.sports.yahoo.com/the-6-best-contracts-in-nba-free-agency-including-victor-wembanyamas-bargain-deal-165618166.html),
  [Portis](https://www.foxsports.com/articles/nba/bobby-portis-agrees-to-3year-44-million-deal-to-remain-with-milwaukee-bucks),
  [Clarkson](https://www.cbssports.com/nba/news/knicks-free-agency-jordan-clarkson-intends-to-sign-with-new-york-after-jazz-buyout-per-reports).
- To win: [Antetokounmpo](https://www.nbcmiami.com/nba/heat-acquire-giannis-antetokounmpo-in-blockbuster-trade-with-bucks/3755910/),
  [Davis](https://www.nba.com/news/report-anthony-davis-requesting-trade-pelicans),
  [Fox](https://nbcsportsbayarea.com/nba/sacramento-kings/deaaron-fox-nba-contract-extension/1795044/),
  [Horford](https://www.cbssports.com/nba/news/al-horford-explains-why-he-left-celtics-for-warriors-role-jayson-tatums-injury-played-in-the-decision).
- For a better contract: [George](https://global.espn.com/nba/story/_/id/40521069/paul-george-wanted-la-clippers-felt-offer-was-disrespectful),
  [Butler](https://www.nbcsports.com/nba/news/jimmy-butler-trade-rumors-latest-news-top-destinations-contract-after-butler-requests-trade-from-miami),
  [Brown](https://hoopsrumors.com/2023/06/pacers-to-sign-bruce-brown-to-two-year-contract.html),
  [VanVleet](https://www.nba.com/news/fred-vanvleet-2023-free-agency),
  [Thomas](https://www.yardbarker.com/nba/articles/cam_thomas_rejected_two_contract_offers_from_nets_before_accepting_6_million_deal_with_no_trade_clause/s1_16751_42686153),
  [Grimes](https://www.hoopsrumors.com/2025/10/sixers-quentin-grimes-signing-qualifying-offer.html),
  [Giddey](https://frontofficesports.com/article/kuminga-grimes-remain-unsigned-as-giddey-agrees-to-100m-deal/),
  [Eason](https://www.hoopsrumors.com/2025/10/2025-nba-rookie-scale-extension-recap.html). For minutes:
  [Kuminga](https://www.hoopsrumors.com/2026/01/warriors-jonathan-kuminga-demands-trade.html).
- Others: [Haliburton's shots](https://www.cbssports.com/nba/news/tyrese-haliburton-ranks-his-four-playoff-buzzer-beaters-amid-incredible-run-for-pacers),
  [Young's bow](https://www.cbssports.com/nba/news/hawks-knicks-trae-young-eliminates-new-york-with-a-bow-joins-michael-jordan-in-madison-square-garden-lore),
  [Brooks](https://cronkitenews.azpbs.org/2026/04/27/dillon-brooks-persona/),
  [McCollum and VanVleet](https://nbpa.com/news/fred-vanvleet-elected-president-of-the-nbpa),
  [Towns](https://www.nba.com/news/karl-anthony-towns-2023-24-nba-social-justice-champion).

## Photos

A real player has **Add portrait** under his picture and no face editor. Generated players, future draft classes among them, have both: **Shuffle face**, **Edit face** and **Add portrait**. Each upload is cropped to 240 × 320 and saved with that player in the league. **Remove upload** restores the default. Coaches have **Add portrait** at the top of their page.

Real-player leagues use NBA.com headshots by default. The game requests the 260 × 190 PNG for the player's NBA ID as you browse. No official image files are bundled. Uploaded images take precedence. The local photo or grey figure stays visible while the NBA photo loads, if the request fails, or for three known placeholder IDs.

**Alternative portraits** in Settings prefers the built-in collection. If a player has no local photo or the file fails to load, the game tries his official headshot. If neither photo is available, the grey figure remains. Existing saves keep explicit choices.

The name-to-ID table in `src/data/nbaPortraitIds.json` matches the names in this season's roster. The IDs come from the [SportsDataverse player crosswalks](https://github.com/sportsdataverse/sportsdataverse-data/releases/tag/nba_crosswalk) for 2026 and 2027 and [NBA player pages](https://www.nba.com/players) for missing entries. New roster names need a verified ID to use official photos. Josh Oduro has none: the NBA has no picture of him.

### Built-in photos

From Wikimedia Commons, found through each player's Wikidata entry (matched by name and birth date), or by a search for his name
where it has none. 491 of the 624 have one (the 39 added on December 24 use the NBA's headshots only). Every crop was looked at, and where a photo shows several people the player was picked by
its caption and his jersey number; photos of someone else, or with the face hidden, were left out. Only free licenses: public
domain, CC0, CC BY and CC BY-SA. Each is cropped to 3:4 around the face, with no other change. `src/data/photoCredits.json` holds
the credit the license asks for: photo → player, photographer, license, license page, source page. The file name ends in a piece of
the picture's fingerprint, so a replaced photo gets a new name and no browser shows the old one.

## Ratings: a forecast for 2026–27, with the season's first weeks

Measured from what happened on the court (redone 2026-12-24, four corrections 2026-12-26): play-by-play, box scores, age, size, draft slot and injuries. **No
rankings, other people's projections or impact numbers, award votes, betting lines or other games' ratings** (the user's rule: every
website has its bias).

1. **What a player adds.** A regression over 1.42 million possessions, 2020–21 to 2025–26 with playoffs, blowout minutes left out:
   who the ten players were and what was scored, with each shooter's long-run percentage in place of whether that three or free throw
   went in. It gives the points per 100 possessions a player adds on offense and on defense, given the nine others, compared with the
   average at his position. It starts from his box-score line of the last three seasons, a year older (weights learned on the same
   possessions), plus his own lasting difference from that. How much of that difference carries over was measured on seasons left
   out: 62% on offense, 92% on defense. A first-year player gets the average for his draft slot, age and size. Margin of error: ±1.1
   for a regular, ±1.6 for a player with few minutes; a point is worth about 3 overall.
   Two kinds of player came out wrong over four seasons left out, and are corrected (2026-12-24, players with 700+
   possessions; each by how clearly he is one):
   - **efficient veteran scorers** (five or more seasons, 9+ points and about 1.15+ points a shot per 36) the regression has below
     average did 2.0 (±.4) per 100 better than it said: up to 80% of the shortfall is taken away;
   - **shooters who don't pass** (non-bigs, 35%+ on 4+ threes, under about 4 assists per 36): their gaps, good or bad, were 20–30%
     too big: 22% smaller;
   - **regulars it has below average** (30+ minutes a game, 2026-12-26) did 1.23 (±.23) per 100 better than it said: up to .9 is
     added back, the more the lower it has them, and .15 for every regular. Players with 20–28 minutes whom it has above average did a
     little worse: up to .4 off.
   Coaches know things a box score doesn't, but votes add nothing: players voted All-NBA the season before did not do better than it
   said (−.26 ±.24), so leaving award votes out costs them nothing.
   A player back from a long injury gets a discount per possession. His minutes limit is temporary, so what he adds counts over 95% of
   the minutes of his last healthy season (2026-12-26; before, the short minutes were held against him a second time).
   (Two more, for bigs who shoot threes and for rebounding backup bigs, were dropped later the same day: only 1–1.5 times their
   margin of error, and this season went against both.)
   **This season's games** (through December 23, about 30 a team, from Basketball Reference's team pages) then move his box-score
   line: each stat by how many minutes or shots the forecast is worth for it. Measured on 2026-12-26 on six seasons, the first 30
   games against the rest (1,750 player seasons): 300 minutes for threes taken, 400 for shots and assists, 600 for free throws taken
   and offensive boards, 800 for turnovers, defensive boards and blocks, 2,000 for steals; 600 tries for three-point %, 400 for
   two-point %, 200 for free throws. **What moves least is how much he scores for the shots he takes:** the forecast is worth 800
   minutes for a player with a short record and 2,000 for one with a long one, so a veteran's hot or cold month counts about a third.
   (Before, it counted about two thirds: Joel Embiid's 21 cold games cost him two points.) What moved for the whole league is taken out
   first. First-year players get a line of their own, blended with their draft slot's average, and theirs moves faster (1,100
   minutes for scoring, 150 for shots, 60 for assists).
2. **Skills.** Set by hand for the first 585 from how each one plays, then moved halfway toward what his numbers say (strength, dunk and
   box out less), a year older, with injuries, on the game's own scale for his position group. Offensive IQ, defensive IQ and feel
   lean toward what he adds on the floor.
3. **Overall.** His place in the league by skills and his place by what he adds, about half each for a regular (less of the second
   the bigger its margin of error; 30% for a first-year player), on the ladder of overalls that generated leagues have. Among
   bench players what he adds hardly separates anyone (over four seasons a point of it below 46 was worth a fifth of a point
   above), so below 46 the gaps in it count half. **Bigs who rebound but don't shoot** are pulled down, up to 5 points: at the same
   rating coaches gave them 5.0 (±.9) fewer minutes than guards this season and part-time ones 6.8 (±1.2) fewer over the four before,
   and their box-score value came out lower (−1.2 ±.3), though the score with them on the floor did not (+.6 ±.4). Each goes half
   the way to what his own minutes, on his own team, say, and nobody is pulled down whose minutes say he is better than that (2026-12-26:
   Ivica Zubac plays like a 52 and was marked down with the group). Bigs who shoot (−.1 ±.7 minutes) and wings showed no gap. Then every
   skill shifts a little, within limits (body and athleticism at most 2 points; no skill more than 15 from the first ratings of
   December 24, less for players who have hardly played), until `ovrExact` gives that overall. 25 players at
   the end of the bench stay 1–5 points above theirs, because no IQ goes below what generated leagues have. Free agents are marked
   down up to 7 points: no team signed them.
4. **Numbers.** Shooting, passing, rebounding, steals, blocks and his share of the ball stepped toward his real rates in simulated
   seasons, with limits so the ratings still describe the player. Since 2026-12-26 the teams keep their opening-night rosters in those
   seasons: who shares the ball with whom decides how much a player shoots, and with trades Tyrese Maxey was tuned on teams without
   LeBron James (with everyone there he took 79% of his real shots; now he scores 25.7 a game, 25.5 in real life). Typical miss per 36 minutes in three seasons not used for that, 280
   rotation players, first ratings (2026-12-23) → now: points 2.5 → 1.7, rebounds 1.5 → .8, assists 1.2 → .8, steals .27 → .20,
   blocks .40 → .35, true shooting 4.3 → 3.5 points; turnovers no better (.48 → .51). With the opening rosters kept together, the last step (December 26) took points from 2.0 to 1.8; true
   shooting stayed at 3.4. Since December 25 a player also fouls and loses
   the ball at his own rate: `syncHabits` turns his last three seasons into the two habit scores of his playing style, beyond what his
   position, age, ratings and share of the ball say. Next to his real rates in simulated seasons (correlation): fouls .15 → .88,
   turnovers .61 → .85.
   **Passing** (2026-12-26) no longer steps toward his assists: on one team's roster the passers pushed each other up. Orlando's Wagner,
   Suggs and Black took assists from Paolo Banchero until his passing stood at 70, and next to three shooters he averaged 8.0 (about
   5 in real life); Shead got to 91, Nurkić to 88, while Dončić sat at 78 and Brunson at 62. In leagues of real players 11 to 15 players
   a season had 8 assists or more (4 to 6 in the NBA). Now the two things are apart:
   - *How well he passes* is the rating: half the first ratings (by hand, December 24, before any stepping; they explain 83% of the real
     pulls below), half what his real pull and position say, at most 9 points from the first; the low end on the scale of generated players.
     Every overall stayed the same (`setPassing`: other skills give or take 1 to 3 points). Banchero 66, Dončić 85, Jokić 97.
   - *How much of the passing he does* is the tenth number of `style`: who set up each of 412,791 made baskets in four regular seasons
     (2022–23 to 2025–26), given who else was on the floor, and this season's games (the four seasons count as 400 minutes next to
     them). `syncPassing` turns it into his own share, `p.tenBase.pass`: what his real games say divided by what his ratings say.
   In simulated seasons: typical miss from this season's real assists per 36 minutes .66 → .51 (186 regulars), players with 8 or more a
   game 12 → 6, centers 2.5 → 3.1 per 36 (3.15 in the NBA). Banchero gets 4.6 a game in Orlando and 7.0 where nobody else passes.
   Since 2026-12-27 his share of the ball is fitted for all teams at once, not team by team: with the teammates he has on opening
   night, each player's part of the plays (`playStyle.ts` `partOf`) is matched with his real one (this season's weeks and the three
   seasons before, on the scale of the teammates he has now), and four played seasons correct what the forecast misses. Typical miss
   1.5 → .7 points of usage for 359 players. Before, a pull had its own scale on each team and stopped at 36, so Stephen Curry
   took 14 shots a game (19 in real life).
5. **Ages.** Worked out from birth dates for opening night (567 of the first 585 have one); 49 were a year off.
6. **The 39 added on December 24** got their ratings from how the other players' ratings go with their numbers: 472 players, their last
   seasons' box scores, shot zones, age, size and draft slot. Left out one by one, those 472 came out 3.1 overall points from their own
   ratings on average, with no lean. Two were changed by hand: Nigel Hayes-Davis, who has played only 195 NBA minutes since 2018, from his
   EuroLeague seasons, and Jonas Valančiūnas, slightly up.
7. **Perimeter Defense, Interior Defense and Defensive IQ (2026-12-28).** Until then Defensive IQ stood for a player's whole defense.
   First numbers from what he did in four seasons of play-by-play: turnovers his teams forced with him on the floor, how often
   opponents got to the rim and how many went in, whom he guards, and how many points they scored (his teammates' part taken out).
   What his size, quickness and arm length give in games by themselves was taken out, and the fewer his possessions, the closer he is
   to what's usual for players like him (`defense.ts` `usualDefense`). Then every player and prospect was looked at by hand: 292 of
   624 were changed, always for a reason that fits in a sentence (All-Defensive teams, who is sent to guard the best scorers, a
   recent injury, too small or too slow for a job). Defensive IQ changed for 143: stoppers whose number had to stand for their work
   on the ball too gave some back, and older players who still read the game got theirs. No rating was changed to keep an overall.
   Judged on games the first numbers weren't made from, against what NBA teams allowed with him on the floor (correlation, luck taken
   out; in brackets with Defensive IQ alone, as before): turnovers .74 (.77), tries at the rim .41 (.20), makes at the rim .74 (.69),
   all of defense .79 (.79).

Checked on seasons left out: full-time centers come out about right as a group (−.3 ±.3 per 100); high-scoring guards and wings of
middling value are still rated a bit kindly (−1.1 ±.3). Over simulated seasons a team's
wins follow what its players add (r = .86). With real-life weights the skills explain what a player adds a little better than the game's overall
did before its new weights (guards .85 against .78): real basketball pays more for offensive IQ, shooting and stamina and less for dribbling and blocks.

The game's overall was checked the same way: 343 real and 316 made-up players each took a starter's place on the same four teams
(199,000 games), and what a player was worth followed his overall closely (r = .87). The same games, with 300,000 more in which
ratings were nudged at random, set the overall's new weights (2026-12-24, `ratings.ts`): one formula for every listed position.

Rosters, contracts and injuries are as of opening night; the ratings also count the season's first weeks (above). Top rookies' `style` is
an estimate from college.
