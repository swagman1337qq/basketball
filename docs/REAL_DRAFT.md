# The real 2027 draft class

New leagues with real players have a real class for their first draft, in June 2027: 95 college players and 10 who play in Europe. The
classes of 2028 and later are made up, like in any league. Code: `src/engine/realDraft.ts`. Data: `src/data/nba-draft-2027.json`,
loaded with the rosters (`src/data/openingRoster2026.ts`). Test: `scripts/realDraft.mts`. Numbers as of December 24, 2026.

## Rules

- **Adults only.** Everyone was at least 18 on December 24, 2026. Freshmen whose birth date isn't in the public data are left out, even
  good ones; nobody looked for it elsewhere. For sophomores and older without a date, the age comes from their class. The file has
  ages, not birth dates. The classes of 2028 and 2029 would mostly be high school students, so they stay made up.
- **No rankings.** No mock drafts, big boards, recruiting ranks or betting lines (the user's rule for players too).
- **Documented facts only,** as for other real people: size, hometown, school, number, college seasons. No made-up family, personality,
  injuries, interviews or earlier seasons. The wingspan is an estimate from his size and the way he plays.

## Who is in it

A model fitted on college seasons from 2018-19 to 2025-26 (everyone who reached the NBA, others who were close, and 1,300 ordinary
players with extra weight) gives two things from a player's own numbers: the chance that he plays in the NBA, and how good he gets
there, on the game's scale. It looks at scoring, shooting, passing, rebounding, defense and minutes per 40, his class and age, size,
team, opponents, and his plus-minus from the box score. On seasons it hadn't seen, 52% of a year's new NBA players were in its first
60, and its level had a correlation of .64 with the real one.

The score (`s`) is 34 + chance × (level − 34). The class is the 95 best college players by score, a little ahead for those likely to
leave this year, and the 10 best from the EuroLeague and EuroCup by a similar model on their numbers there. Players already drafted
or in the rosters are out.

## How they are rated

- **The shape of his game** (`r`, 20 ratings as if his overall were 45): what his numbers say about each skill, learned from 392 NBA
  players' last college seasons. Boxing out, inside scoring, strength and handling can be told well (r above .8), stamina, defensive and
  offensive IQ only a little (below .4).
- **How good he is and gets** is the league's own. The game first makes a normal class. The real prospects then take those 105 places,
  best score first with a little luck (`LUCK`), and are set to the same worth on draft boards at their own age. So the class has as
  much talent, as many hidden gems and as many scouting mistakes as any other, and every league has its own board, steals and busts.
  Over 30 leagues: 46.9 prospects with a true potential of 56 or more (made-up classes 45.6), 21.2 with 63 (21.7), 4.7 with 70 (5.4).

## College numbers

Seasons before this one are his real ones (`past`). 2026-27 is his real average through December 24 (`now`), kept up over a full
season. Prospects abroad show the game's own numbers for this season.

The analytics department doesn't use the real numbers: its models are fitted to the game's own college numbers, and from the real ones
it read the class 6 to 8 points too high. So it gets the game's own for these prospects too (`classStats(…, own)`).

## Photos

College players show their headshot from ESPN, by his number there (`espn`; `collegeHeadshot` in `PlainPortrait.tsx` takes whole numbers
only), because the NBA has none before the draft. Once his official NBA headshot is in `nbaPortraitIds.json`, that one is used. Players
abroad have a plain portrait. **Add portrait** and **Alternative portraits** work as for everyone else.

## Sources

- ESPN (college stats, sizes, hometowns, headshots): https://www.espn.com/mens-college-basketball/
- Bart Torvik (birth dates, playing style, plus-minus against the opponents' strength): https://barttorvik.com/
- EuroLeague Basketball (EuroLeague and EuroCup stats, sizes, birth dates): https://www.euroleaguebasketball.net/
