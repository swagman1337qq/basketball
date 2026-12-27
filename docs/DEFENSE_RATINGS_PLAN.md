# Plan: Perimeter Defense and Interior Defense

*Written 2026-12-27. This is only a plan: nothing in the game has changed. The numbers come from four seasons of real NBA possessions and from trying the plan on a throwaway copy of the game.*

## In short

- **It's a good idea, if the two new ratings share the job Defensive IQ does alone today.** Added on top of it, they would count defense twice.
- **Perimeter Defense** is guarding the man with the ball. **Interior Defense** is guarding the basket and the post. **Defensive IQ** is the help behind them. Blocks and Steals stay as they are.
- **Overalls stay** for all but a handful of players, and with them potential, contracts and trade value.
- **What you gain:** a stopper and a rim protector become two different kinds of player. Today Rudy Gobert guards the perimeter as well as Alex Caruso does.
- **What you don't gain:** different standings. A team's strength moves by 0.8 points per 100 possessions on average, about as much as luck alone moves it.
- **It's a big job:** 26 files of the game use Defensive IQ today, and all 512 real players need a look by hand.

## 1. What each rating means

| Rating | It decides | It doesn't decide |
|---|---|---|
| **Perimeter Defense** | how often his man gets to the basket, and the turnovers he forces | whether threes go in |
| **Interior Defense** | how many shots the other team takes at the basket, how many go in, and post-ups against him | who gets the block |
| **Defensive IQ** | the help: closing lanes, no silly fouls, no three seconds, not gambling, late-game sense | how he guards his own man |
| **Blocks** | who gets the block | |
| **Steals** | who gets the steal | |

Size, quickness and long arms keep helping, as today.

The scale is the same for everybody, so a center's 40 for Perimeter Defense isn't bad: 37 is usual for a big man.

## 2. What's wrong today

One rating does three jobs. Nearly all of a player's defense outside comes from Defensive IQ, and most of his defense inside does too. Whoever is good at one is good at both.

| Defense outside* | Today | With the plan |
|---|---|---|
| Alex Caruso | 72 (14th) | 72 (3rd) |
| Rudy Gobert | 72 (12th) | 47 (228th) |
| Herbert Jones | 66 (28th) | 70 (5th) |
| Luguentz Dort | 51 (177th) | 59 (44th) |
| Brook Lopez | 50 (196th) | 34 (470th) |

\* What games really use: the rating plus size, quickness and arm length. In brackets his place among 476 rotation players.

Of the 20 best perimeter defenders in the game today, 10 are big men. With the plan it's 4.

## 3. What real defenders do

I went through 975,947 possessions from four seasons and took out what a player's teammates do. A real skill shows in both halves of a player's games, luck doesn't. In the table, 1 means the same players are good in both halves and 0 means it's all luck.

| | Guards | Wings | Big men |
|---|---|---|---|
| Keeps opponents from the basket | .62 | .56 | .58 |
| Forces turnovers | .52 | .50 | .53 |
| Makes them miss at the basket | .05 | .30 | .57 |
| Makes them miss threes | 0 | 0 | .08 |

- Keeping opponents from the basket and forcing turnovers are skills at every position. That's Perimeter Defense. Today the game hardly has the first one.
- Making them miss at the basket is mostly a big man's skill. That's Interior Defense.
- Nobody makes opponents miss threes, so no rating should do much there.
- Players who are good outside are often good inside too, once size is taken out (about .5 to .65). That shared part is Defensive IQ.

## 4. What changes in a game

1. **Getting to the basket.** A guard or wing guarded by a man 10 points better outside takes about 7% fewer shots at the rim. He takes threes and mid-range shots instead.
2. **Ball pressure.** Forcing turnovers follows Perimeter Defense, 1.5 times as strongly as it follows Defensive IQ today.
3. **The rim.** Interior Defense decides how many go in, and it scares some shots off: with one big man 10 points better inside, the other team takes about 2% fewer.
4. **The post.** Post-ups go against Interior Defense instead of Defensive IQ.
5. **Help.** The Defensive IQ of all five closes lanes and makes shots near the basket harder.
6. **Threes.** Hardly anything, as in real life.

A defender is compared with the usual defender at his position. Without that, offenses would go at every center just for being a center.

What 10 more points are worth, for one man who plays the whole game (points per 100 possessions the other team loses):

| | Guard | Wing | Big man |
|---|---|---|---|
| Perimeter Defense | 0.3 | 0.4 | 0.2 |
| Interior Defense | 0.1 | 0.2 | 0.2 |
| Defensive IQ | 0.3 | 0.3 | 0.4 |
| *Defensive IQ today* | *0.6* | *0.7* | *0.6* |

## 5. What the tryout showed

**The league stays the same.** 348 games for every real team, per team and game:

| | Today | With the plan |
|---|---|---|
| Points | 117.4 | 117.5 |
| Shots at the rim | 24.7 | 24.9 |
| Made at the rim | 68.2% | 68.6% |
| Threes tried | 34.6 | 34.6 |
| Turnovers | 14.1 | 14.0 |
| Blocks | 3.9 | 3.8 |
| Fouls | 20.3 | 20.1 |

**Defenders act more like the real ones.** Tested on games the split hadn't seen. 1 means the same defenders stand out in the game as in real life, 0 means no connection:

| | Today | With the plan |
|---|---|---|
| All defense: guards | .73 | .76 |
| All defense: wings | .94 | .96 |
| All defense: big men | .56 | .66 |
| Keeping them from the rim: guards | .45 | .56 |
| Keeping them from the rim: wings | .34 | .48 |
| Keeping them from the rim: big men | −.11 | .51 |

So the gain is mostly in *how* players defend, and it's biggest for big men.

- **Scoring:** a player's points move by 0.4 a game on average.
- **Lineups:** small ball and two big men stay even. Neither is better by itself.
- **Speed:** a game takes 3% longer (20.0 instead of 19.4 thousandths of a second). You won't notice, and I'd try to win it back when building.

**Not tried yet:** ten seasons of growing and aging, training, coaches picking their defense by the new ratings, and the screens. Steps 6 and 7 below check those.

## 6. Overalls

| Share of the overall | Guards and wings | Big men |
|---|---|---|
| Perimeter Defense | 4% | 5% |
| Interior Defense | 1% | 7% |
| Defensive IQ | 6% | 10% |
| Together | 11% | 22% |
| *Defensive IQ today* | *11%* | *19%* |

Big men get a little more because hardly anybody is great at all three. With the old 19%, Davis, Gobert and Mobley would drop about two points, or I'd have to hide those points in their shooting and passing. You told me not to make ratings that way, so I won't.

**A player's total is known better than its split.** So Perimeter and Interior start from the evidence, and then the three numbers move a few points (Defensive IQ at most 6) until his overall is what it was. It works out for nearly everybody:

| Lands within half a point | |
|---|---|
| Real players | 469 of 476 |
| A new generated league | 591 of 591 |
| A generated league in its fourth season | 680 of 680 |
| A real-player league in its fourth season | 720 of 727 |

Nobody misses by more than about one point. For those few I'd look for a reason in their other ratings, or tell you that the overall moves by one.

## 7. Real players

How I'd set the ratings:

1. What he did in four seasons: turnovers forced, how often opponents got to the rim, how many went in, and whom he guards.
2. The fewer possessions, the closer to what's usual for his size.
3. His overall stays, as above.
4. Then a look at every one of the 512 by hand, like last time. **You see the list before anything is published.**

First numbers, not final. Per is Perimeter Defense, Int is Interior Defense and IQ is Defensive IQ, with today's in brackets.

| Guards | Per | Int | IQ |
|---|---|---|---|
| Alex Caruso | 93 | 55 | 97 (93) |
| Kris Dunn | 90 | 44 | 88 (86) |
| Jalen Suggs | 82 | 48 | 91 (85) |
| Derrick White | 71 | 52 | 88 (82) |
| Marcus Smart | 71 | 52 | 58 (64) |
| Luguentz Dort | 70 | 43 | 48 (54) |
| Shai Gilgeous-Alexander | 62 | 50 | 76 (70) |
| Jrue Holiday | 61 | 55 | 77 (71) |
| Tyrese Maxey | 52 | 31 | 43 (47) |
| Luka Dončić | 43 | 45 | 56 (52) |
| Stephen Curry | 38 | 28 | 51 (46) |
| Trae Young | 29 | 27 | 35 (34) |

| Wings | Per | Int | IQ |
|---|---|---|---|
| Dyson Daniels | 94 | 60 | 97 (94) |
| Ausar Thompson | 91 | 73 | 97 (94) |
| Herbert Jones | 87 | 56 | 74 (78) |
| Jaden McDaniels | 81 | 66 | 95 (89) |
| OG Anunoby | 79 | 67 | 93 (87) |
| Scottie Barnes | 77 | 73 | 94 (88) |
| Dillon Brooks | 70 | 51 | 65 (68) |
| Kawhi Leonard | 60 | 54 | 72 (68) |
| Jaylen Brown | 51 | 43 | 41 (47) |
| LeBron James | 38 | 51 | 43 (44) |
| Kevin Durant | 33 | 48 | 37 (39) |

| Big men | Per | Int | IQ |
|---|---|---|---|
| Walker Kessler | 34 | 94 | 88 (82) |
| Chet Holmgren | 43 | 94 | 92 (86) |
| Victor Wembanyama | 48 | 93 | 87 (83) |
| Rudy Gobert | 39 | 93 | 95 (89) |
| Anthony Davis | 54 | 86 | 97 (92) |
| Evan Mobley | 60 | 76 | 95 (89) |
| Jaren Jackson Jr. | 41 | 72 | 47 (53) |
| Draymond Green | 58 | 72 | 93 (87) |
| Brook Lopez | 22 | 70 | 56 (54) |
| Bam Adebayo | 70 | 66 | 92 (86) |
| Nikola Jokić | 44 | 53 | 78 (72) |
| Karl-Anthony Towns | 42 | 48 | 50 (49) |

Some already look wrong to me and would change by hand:

- **LeBron James:** 43 is too low for his Defensive IQ. At 41 the legs go first, so Perimeter should be lower and IQ higher.
- **Jaren Jackson Jr.:** Interior should be higher and IQ lower.
- **Jaylen Brown:** Perimeter looks low.
- **Marcus Smart:** Defensive IQ looks low.

When one number goes up, another has to come down, because the overall stays.

The real 2027 draft class gets the same treatment from size, college play and games. No rankings, as always.

## 8. Generated players, cards and old saves

- **Generated players and prospects** get both ratings from their size, quickness, strength, blocks, steals and Defensive IQ, plus a bit of their own, so two players with the same build aren't copies.
- **Ready-made cards** (about 40): by hand, overall unchanged.
- **Cards you exported:** both ratings are worked out when you load one, and the overall stays.
- **Leagues under way** get both ratings when you open them. It takes 0.2 seconds, once, and the save grows by about 4%.
- **Real-player leagues in their first two seasons** get the hand-made numbers, plus what each player has gained or lost since opening night. Later ones get worked-out numbers.
- **The ▲▼ arrows don't jump,** because a player's earlier numbers move along.
- **Players you've edited:** the game doesn't remember which ratings you set yourself. So a Defensive IQ you typed in can move by up to 6 points like everybody's. His overall stays.
- **Draft class files** need nothing new.
- **Old seasons** show "–" for the two ratings.

## 9. Growing and aging

- **Growth:** guards and wings grow more outside, big men more inside. The league's average stays level over the years.
- **When:** Perimeter comes early, Interior and Defensive IQ come with experience.
- **Ceilings:** outside they depend on quickness and arm length, inside on size and strength. A slow 7-footer can't become a stopper.
- **Aging:** Perimeter goes with the legs from about 29 on, Interior later, Defensive IQ last. Real data over four seasons is too noisy to prove this, so I'd use the pace the game already has for such skills.
- **Training:** the Defense program covers all five defense ratings, and the growth goes where his size says. Coaches shouldn't start picking Defense for everybody just because it has more ratings, so that gets evened out.

## 10. Coaches, roles, badges and awards

| | Today | With the plan |
|---|---|---|
| Role: 3-and-D wing | threes 54, IQ 54 | threes 54, Perimeter 50 |
| Role: Point-of-attack defender | IQ 58, speed 60 | Perimeter 58, speed 60 |
| Role: Rim protector | size 62, IQ 52 | size 62, Interior 60 |
| Badge: Perimeter Lockdown | IQ and speed | Perimeter and quickness |
| Badge: Rim Protector | blocks, IQ, size | blocks, Interior, size |
| Badge: Defensive Anchor | IQ 70 | IQ 74 |
| All-Defensive bonus in a contract | IQ 66 | a mix of the three, 63 |

The bars are counted out so that as many players clear them as today. *Who* clears them changes. The Rim protector role leaves Jokić, Şengün, Duren and Sabonis and goes to Porziņģis, Capela and Sarr. The Lockdown badge leaves Bane and Jalen Johnson and goes to Dort, Dillon Brooks and VanVleet.

- **Coaches:** switching everything needs big men with good Perimeter, dropping back needs good Interior, zones and blitzes need Defensive IQ.
- **Scouts:** their own sentences for both ratings. The searches for a rim protector, a 3-and-D wing and a defender look at them.
- **Awards** go by stats, so nothing changes.
- **Out of position:** whether a man can hold the middle goes by Interior. A guard moved to center loses about a point more than today. Nobody loses anything at his own position.
- **Blocks:** a shot-blocker's timing uses the better of Interior and Defensive IQ, so block numbers stay where they are.

## 11. Screens

- **Profile:** the Skill group of eight becomes two groups of five.
  - **Playmaking and boards:** Offensive IQ, Dribbling, Passing, Rebounding, Boxing out.
  - **Defense:** Perimeter Defense, Interior Defense, Defensive IQ, Blocks, Steals.
- **What's usual:** each of the two says what's usual at his position ("usual for a center: 37"), so nobody thinks a 40 is bad.
- **Charts and comparisons:** the Defense corner is a mix of the three.
- **Everywhere else** ratings are listed (editor, card library, training, draft, scouting): both are added. Short names: PerD and IntD.

What players would read under "What's new":

> **Two new ratings: Perimeter Defense and Interior Defense.** Perimeter Defense is guarding the man with the ball: fewer drives to the basket, more turnovers. Interior Defense is guarding the basket and the post. Defensive IQ is now the help behind them. Everybody's overall is what it was.

## 12. How I'd build it

Everything happens on the side branch. The live game changes once, at the end. After each step there's a check, and I only go on if it passes.

| Step | What | Go on only if |
|---|---|---|
| 1 | Both ratings exist, but equal Defensive IQ | every game comes out exactly as before (tried: it does) |
| 2 | New rules in games | league averages stay within 1 point and half a shot, no position's defense gets less like real life, games at most 3% slower |
| 3 | Overalls | overalls stay for all but a handful of players |
| 4 | Real players by hand | **you've seen the list and it's fine with you** |
| 5 | Generated players, cards, old saves | four old saves open, overalls stay, at most 4% bigger |
| 6 | Growth, aging, training | ten seasons without drift (averages within 2 points) |
| 7 | Roles, badges, coaches, scouts, screens | as many roles and badges as today |
| 8 | Tests, docs, changelog, publish | every test passes |

## 13. What could go wrong

- **A famous player looks wrong.** The most likely problem. That's why every one gets a look and you see the list first.
- **Defense counts twice.** Defensive IQ gives up its share in the same step, and I measure what each rating is worth before and after.
- **Big men are hard to judge outside.** The evidence is thin, so their Perimeter stays close to what's usual unless there's a lot of it.
- **Interior says little about guards and wings.** 93 to 98% of theirs follows from their other ratings. It matters when they defend the post or play bigger, and I won't pretend it's more.
- **Guards still differ less than in real life:** 1.2 against 1.8 points per 100 possessions. More would need stronger effects than the evidence supports.
- **A forgotten place still uses Defensive IQ.** All of them are listed below, and a new test fails if a rating has no name or no ceiling somewhere.
- **Defenders drift up or down over the years.** Step 6 checks ten seasons.

## 14. What I left out

- **Showing the two numbers without using them in games.** They'd be a lie.
- **Working them out from other ratings instead of real ones.** I tried it. You couldn't train or edit them, it misses specialists (Herbert Jones 68 instead of 88 outside), and overalls would need two rounds of changes instead of one.
- **Only Interior Defense.** Defensive IQ would keep the outside job, and Gobert would still equal Caruso.
- **Even more defense ratings** (help, screens, post). The play-by-play can't tell them apart.
- **Choosing who guards whom.** It would fit well later, as its own project.
- **Threes a defender allows.** Real players do differ in how many threes are tried against them, but nothing in the game explains it yet.

## 15. How the plan changed

**My first answer:** the two ratings share Defensive IQ's job.

**Refined once, by trying it on a copy**
- It starts with a step that changes nothing, so any later change can be traced.
- Interior needs a bigger job than the inside part Defensive IQ had, or it does almost nothing.
- I had said that how well a big man protects the basket tells nothing about his defense outside. That was too strong: about half goes together.

**Refined twice, by attacking it**
- Centers scored more, because offenses went at every center. Now a defender is compared with his own position.
- It's tested on games the numbers hadn't seen.
- I tried a cheaper version without new ratings and dropped it.
- I tried it on old saves.

**Refined a third time, player by player**
- Davis, Gobert and Mobley needed hidden boosts. Now big men's defense counts 22% instead of 19%, and the split bends so the total stays.
- Jaren Jackson Jr. lost a third of his blocks. Now a shot-blocker's timing goes by the better of two ratings.
- Role and badge bars are counted out instead of guessed.
- Positions, the ▲▼ arrows and the overall formula stored in old saves are checked too.

## 16. If you want it

Just say so, now or in a few months. Nothing happens until then.

---

# For building

## Formulas (final trial)

- **Outside number** (`sim.ts` `perimD`): .5 Perimeter + .125 speed + .125 acceleration + .25 size + .8 per inch of extra wingspan. Perimeter takes Defensive IQ's place, the rest is as today.
- **Inside number** (`interiorD`): .7 Interior + .15 size + .05 blocks + .10 strength + 1.5 per inch of extra wingspan. Today: .3 Defensive IQ, .35 size, .15 blocks, .1 jumping, .1 strength, 1.5 per inch.
- **Turnovers:** exp(gap ÷ 75) for the ball pressure (`TOV_K.press`, 110 today).
- **Shots at the rim (new):** × exp(−.015 × (his defender's outside number − the usual one at that position)) for guards and wings; × exp(−.005 × inside gap of the two tallest) and × exp(−.004 × Defensive IQ gap of the five) for everybody. Together between .65 and 1.35. Of the shots that go away, 40% become threes and 60% mid-range.
- **Makes at the rim:** .0021 × inside gap and the block part as today.
- **Defensive IQ of the five:** .0015 a point on close shots, .0003 on mid-range, nothing on threes (today .0008 on every shot).
- **Contest outside:** mid-range .0006 (today .001), threes .0002 (today .0008).
- **Post-ups** (`marker` in the shot part): Interior instead of `defense.position`.
- **`blockSkill`:** the better of Interior and Defensive IQ in place of Defensive IQ.
- **Averages:** the trial used fixed offsets (outside 2.2, inside 3, IQ 2.5). The real build should use on-the-floor averages in `norms.ts`, like `blkL`, plus the usual outside number per position.
- **Tired defenders** (`defensiveExecution`): `perimEdge` and `interiorEdge` use the two new ratings with the new shares.
- **Overall** (`OVR_W`): guards and wings `pdef` 4.3, `idef` 1.2, `diq` 5.9; big men 5.5, 7.9, 11.1. Measured in 60,000 games (+10 for everybody of a group, net per 100, ±.02): guards .09, .00, .16; wings .12, .04, .20; big men .13, .14, .21. Measure again when it's built.
- **Worked-out ratings**, with h = (size − 50) ÷ 20 and every rating taken as its distance from 50:
  - Perimeter = 45.5 + .46 IQ − .27 IQ·h + .32 steals + .16 quickness + .16 quickness·h − .02 strength − .18 size − .01 size²/20, ± 5 of his own.
  - Interior = 44.7 + .36 IQ + .27 blocks + .24 blocks·h + .12 strength + .45 size − .06 size²/20 + .06 quickness·h, ± 2.5 of his own (big men 4.5).
- **The split:** move the three numbers in proportion to share × room² until the overall is back. Room: 6 points each, 4 for a guard's or wing's Interior, 3 where a number was set by hand. Limits: Perimeter and Interior 9 from the start (4 by hand), Defensive IQ 6 from today's, never above 97.

## Places in the code

- **Keys:** `pdef` and `idef`, appended to `RATING_KEYS` (`world.ts`) and to `REAL_RATINGS` (`realRoster.ts`, optional in the file).
- **Making players:** `Game.ts` `makePlayer` and `randomRatings` (after the loop over the ratings), `ratings.ts` `deriveDefense` and `deriveDefenseKeepOvr`, `Game.ts:2706` (athletes and shooters), `BIAS`.
- **Growth:** `development.ts` `GROUPS.def`, `SKILLS`, `LATE`, `SLIP`, `skillAging`, a fit by size within the group; `ratingCeilings.ts` `BASKETBALL`; `potential.ts`; `translation.ts` `GROUPS.def` and `SKILLS`; `progress.ts`.
- **Training:** `Game.ts` `FOCUS`; `coaches.ts` `FOCUS`, `NAME` and `coachFocus` (it divides by the root of the number of ratings); `tactics.ts` `REPS` and `fitsOf`.
- **Roles, badges, positions:** `world.ts` `roleDefs` and the closeness table below it; `ProfileExtras.tsx` `ROLE_REQ`; `ratings.ts` `DEFS` (lockdown .7 Perimeter + .3 quickness, bar 61; rim .4 blocks + .4 Interior + .2 size, bar 63); `jobs.ts` `insideSkill`.
- **Scouts, media, contracts:** `scoutBrief.ts` (names and the briefs `rim`, `wing3d`, `defender`), `scoutReport.ts` (`GOOD`, `BAD`, the Defense grade), `media.ts` `defense` and `dpB`, `frontOffice.ts` `allDef`, `tendencies.ts` `defAbility`.
- **Screens:** `viewModel.ts` rating groups and scouting words, `ProfileExtras.tsx` names and `AX`, `CardLibrary.tsx`, `DevelopmentScreen.tsx`.
- **Cards and rosters:** `playerCard.ts`, `cardBuilds.ts`, `public/cards/`, `realRoster.ts` (`realRatings`, `GIVE`, and a sync for leagues under way like `syncPassing`).
- **Stays on Defensive IQ:** fouls, three seconds, gambling, late-game sense (`sim.ts`, `ccp.ts`, `amateurStats.ts`). CCP games use the outside and inside numbers, so they follow by themselves.
- **Tests that name Defensive IQ:** `defensiveWorkload`, `dunkBody`, `foulHabits`, `measureOvr`, `offensiveWorkload`, `ovrMigration`, `ovrRefit/specs`, `ratingValues.json`, `rimAttention`, `scorerHeadroom`, `unit`. New: `scripts/defenseRatings.mts`.
- **Docs:** `PLAYER_CARD_GUIDE.md`, `RATING_CEILINGS.md`, `REAL_ROSTER_FORMAT.md`, `DRAFT_CLASS_FORMAT.md`, `HANDOFF.md`, `FEATURE_MAP.md`.

## Traps

- **Overalls could move twice.** Each save stores the formula its overalls were made with (`db.ovrW`), and `migrateOverallWeights` acts when it changes. So: old overall with the stored formula first, then the two ratings and the split, then store the new formula.
- **Arrows could jump.** Shift his snapshots (`p.rh`) by the same amounts, as `syncPassing` does.
- **No ceiling means no growth** (`ratingLimit`). Both ratings need one, with the room his Defensive IQ has.
- **The same league should have the same players.** The loops over `RATING_KEYS` draw a random number for each rating, so the two new ones must come after the loop, from his id.
- **Similar-player searches break on a missing rating** (`Object.keys(q.r)` in `viewModel.ts` and `scoutReport.ts`). Everybody who isn't retired needs both, prospects and CCP players included.
- **Old seasons keep their own list of ratings** (`saveCodec.ts`), so old saves still open.
