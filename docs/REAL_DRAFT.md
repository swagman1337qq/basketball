# The real 2027 draft class

New leagues with real players have a real class for their first draft, in June 2027: 95 college players and 10 who play in Europe. The
classes of 2028 and later are made up, like in any league. Code: `src/engine/realDraft.ts`. Data: `src/data/nba-draft-2027.json`,
loaded with the rosters (`src/data/openingRoster2026.ts`). Test: `scripts/realDraft.mts`. Numbers as of December 24, 2026; scores and
skills redone on December 27.

## Rules

- **Adults only.** Everyone was at least 18 on December 24, 2026. Freshmen whose birth date isn't in the public data are left out, even
  good ones; nobody looked for it elsewhere. For sophomores and older without a date, the age comes from their class. The file has
  ages, not birth dates. The classes of 2028 and 2029 would mostly be high school students, so they stay made up.
- **No rankings.** No mock drafts, big boards, recruiting ranks or betting lines (the user's rule for players too).
- **Documented facts only,** as for other real people: size, hometown, school, number, college seasons. No made-up family, personality,
  injuries, interviews or earlier seasons. The wingspan is an estimate from his size and the way he plays.

## Who is in it

95 college players and 10 from the EuroLeague and EuroCup, by my own score for each one. Players already drafted or in the rosters are
out. The class was picked on December 24 and every prospect was looked at again on December 27: six came in (Daniel Jacobsen, Money
Williams, Nick Townsend, Maximo Adams, Eduardo Klafke, Moustapha Thiam) and six went out (Tomislav Ivisic, Chandler Bing, Dame Sarr,
Billy White III, Berke Buyuktuncel, Mo Dioubate).

**The score** (`s`) is the level a prospect should reach on the game's scale, counting the chance that he never plays in the NBA:

1. **His own numbers, for as much as they are worth.** 13 games say little about some things and a lot about others, so every number
   (scoring, shooting, passing, rebounding, steals, blocks, minutes) is pulled toward an ordinary player at his position by how much luck
   is in it, and last season counts at 45%. With his age, size, class and opponents that goes into a model of college seasons from
   2018-19 on (everyone who reached the NBA, others who were close and 1,300 ordinary players) and what became of them.
2. **How similar players turned out.** The 40 past seasons most like his (2019 to 2024). The two together are the starting point, 60 to 40.
3. **The player himself.** Each of the 105 was then looked at one by one, with a reason for every change of a point or more: 24 points and
   12 rebounds per 40 minutes at 19 as the first option of a strong team (Tyran Stokes, up), 45% on ten threes a game (Paul McNeil Jr.,
   up), 7 points in 20 minutes (Joe Philon III, down).

On five classes it hadn't seen (2020 to 2024) the model's correlation with how good the players got is .55, the first version's .50. That
one had two flaws: a strong team counted far too much (its freshmen came out 3 to 4 points too high), and 13 games counted like a
whole season. The numbers in the file are 44 + 1.7 × (score − the class's average), as far apart as before.

## How they are rated

- **The shape of his game** (`r`, 22 ratings as if his overall were 45) is **that of a first-year NBA player**: how far each rating of 392
  NBA players in the game sits above or below their overall, given what they did in college, how old they are and how good, with the
  players under 24 counting double. Free throws come half from his free-throw percentage itself, jumping a third from his dunks, and no
  rating goes much further out than those of NBA players of 22 or younger. Checked on young players it hadn't seen, passing, handling,
  strength, boxing out, inside scoring, shooting and quickness come out well (correlation .73 to .92), stamina, leaping, basketball IQ
  and layups less well (.40 to .67).
- **Stamina is the exception:** what NBA rookies show (5 below their overall) is the few minutes they get, and stamina hardly grows after
  the draft in this game. So the prospects have the lead made-up ones have, 7 above their overall on average; who has more or less of it
  stays as measured.
- **His body is not raised again** (`Game.draftLevel` skips `bodyAhead` for real prospects). In made-up classes a prospect's body arrives
  ahead of his skills, and the game adds that lead. These ratings have it already. Until December 27 it came on top a second time: the
  prospects' speed, quickness and leap sat 20 points above their overall instead of 11, up to 91, and their skills too low.
- **How good he is and gets** is the league's own. The game first makes a normal class. The real prospects then take those 105 places,
  best score first with a little luck (`LUCK`), and are set to the same worth on draft boards at their own age. So the class has as
  much talent, as many hidden gems and as many scouting mistakes as any other, and every league has its own board, steals and busts.
  Over 40 leagues, 43.1 prospects have a true potential (a ceiling, not what they become) of 56 or more (the made-up class they replace
  41.3), 19.4 of 63 (20.2) and 4.9 of 70 (5.1). Three seasons later the class has grown like a made-up one.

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
