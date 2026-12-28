# Plan: Perimeter Defense and Interior Defense

*Written 2026-12-27, corrected 2026-12-28 after your review, then built. The plan is kept as it was. Where the finished version came out differently, "What was built" right below says so; how it works in the code is in `FEATURE_MAP.md`.*

## What was built (2026-12-28)

- **How much defense counts:** 542 whole players took the same place on the same teams, for 867,200 games. Guards and wings: 14% of the overall (the test said 14.4, give or take 1.1). Big men: 21% (20.1, give or take 1.7). **The review's 19 to 21% for big men was right; my 22% or more was too high.**
- **Real players:** 354 of 624 show the same overall, 241 differ by one point, 29 by two or three. No other rating was touched to save an overall.
- **How real the defenders are,** against four seasons of NBA possessions (1 is a perfect match): guards .89, wings .95, big men .96. Before: .79, .79 and .78.
- **Growing and aging:** real players keep their Perimeter Defense until about 33. From 34 on it's about 6 points under what's usual with the rest of their game. So it slips slowly at first and fast from the age the shot goes (31 to 33), and not evenly from 29 on, as section 9 has it. Interior Defense fades later and slower, Defensive IQ slowest.

## In short

- **It's a good idea, if the two new ratings share the job Defensive IQ does alone today.** Added on top of it, they would count defense twice.
- **Perimeter Defense** is guarding the man with the ball. **Interior Defense** is guarding the basket and the post. **Defensive IQ** is the help behind them. Blocks and Steals stay as they are.
- **The ratings come first, the overall follows.** Nobody's Defensive IQ, shooting or passing changes to save an old overall. Of 584 real players, 389 would show the same overall, 185 move by one and 10 by two.
- **What you gain:** a stopper and a rim protector become two different kinds of player. Today Rudy Gobert guards the perimeter better than Alex Caruso does.
- **What you don't gain:** defense as a whole isn't more real than today, and the standings stay about the same.
- **It's a big job:** 26 files of the game use Defensive IQ today, and all 512 real players need a look by hand.

## 1. What each rating means

| Rating | What it stands for |
|---|---|
| **Perimeter Defense** | staying in front of his man, getting around screens, pressure on the ball, closing out |
| **Interior Defense** | protecting the rim, holding position against strong finishers, defending the post |
| **Defensive IQ** | helping at the right time, reading the play, recovering, not gambling, late-game sense |
| **Blocks** | who gets the block |
| **Steals** | who gets the steal |

| In games it decides | It doesn't decide |
|---|---|
| **Perimeter:** how often his man gets to the basket, and the turnovers he forces | whether threes go in, except a little |
| **Interior:** how many shots the other team takes at the basket, how many go in, and post-ups against him | who gets the block |
| **Defensive IQ:** the help behind the ball | how he guards his own man, and how often he fouls |

Size, quickness and long arms keep helping, as today.

The scale is the same for everybody, so a center's 40 for Perimeter Defense isn't bad: 36 is usual for a big man.

## 2. What's wrong today

One rating does three jobs. Nearly all of a player's defense outside comes from Defensive IQ, and much of his defense inside does too. Whoever is good at one is good at both.

| Defense outside* | Today | With the plan |
|---|---|---|
| Alex Caruso | 69 (18th) | 71 (1st) |
| Herbert Jones | 67 (28th) | 70 (2nd) |
| Bam Adebayo | 73 (10th) | 62 (12th) |
| Luguentz Dort | 52 (157th) | 56 (66th) |
| Rudy Gobert | 76 (6th) | 47 (253rd) |
| Brook Lopez | 51 (177th) | 39 (491st) |

\* What games really use: the rating plus size, quickness and arm length. In brackets his place among 584 real players.

Of the 20 best perimeter defenders in the game today, 9 are big men. With the plan it's 3: Wembanyama, Adebayo and Eason.

## 3. What real defenders do

I went through 975,947 possessions from four seasons and took out what a player's teammates do. A real skill shows in both halves of a player's games, luck doesn't. In the table, 1 means the same players are good in both halves and 0 means it's all luck.

| | Guards | Wings | Big men |
|---|---|---|---|
| Keeps opponents from the basket | .62 | .56 | .58 |
| Forces turnovers | .52 | .50 | .53 |
| Makes them miss at the basket | .05 | .30 | .57 |
| Makes them miss threes | 0 | 0 | .08 |

- **Keeping opponents from the basket and forcing turnovers** are skills at every position. That's Perimeter Defense. Today the game hardly has the first one.
- **Making them miss at the basket** is mostly a big man's skill. That's Interior Defense.
- **Threes that miss:** I can't find a skill that lasts. That isn't proof that defenders do nothing, so a small effect stays: a quarter of today's.
- **Threes that are never taken:** defenders who keep men from the basket allow *more* threes, not fewer. And how many threes a defender allows says next to nothing about how many points he allows. The play-by-play doesn't tell how open a shot was, so I can't rate that part.
- **What the two have in common:** players who are good outside are often good inside too, once size is taken out (about .5 to .65). That could be reading the game, but also effort, legs or whom they're sent to guard. Giving it to Defensive IQ is my choice, not something the numbers prove.
- **Long arms** help in real life too, most of all big men. The game already counts them.

The [study you named](https://arxiv.org/pdf/1405.0231) separates how often men shoot against a defender from how well they shoot. The plan does the same.

## 4. What changes in a game

1. **Getting to the basket.** A man guarded by somebody 10 points better in Perimeter Defense takes about 7% fewer shots at the rim. He takes his other usual shots instead, so a center who never shoots threes doesn't start now.
2. **One rule for the rim, not two.** Today's game already keeps main scorers away from the rim when the defense is ready for them. The new effect goes into that rule, so nothing counts twice.
3. **Ball pressure.** Forcing turnovers follows Perimeter Defense, 1.5 times as strongly as it follows Defensive IQ today. That's not too much: turnovers stay at 14 a game, and defenders still differ a little less than in real life.
4. **The rim.** Interior Defense decides how many go in, and it scares some shots off: with one big man 10 points better inside, the other team takes about 1% fewer.
5. **The post.** Post-ups go against Interior Defense instead of Defensive IQ.
6. **Help.** The Defensive IQ of all five closes lanes and makes shots near the basket harder.
7. **Switching.** A big man who switches has to guard outside. So his Perimeter Defense counts half again as much in a switching defense, and speed alone counts less.

A defender is compared with the usual defender at his position. Without that, offenses would go at every center just for being a center.

What 10 more points are worth, for one man who plays the whole game (points per 100 possessions the other team loses):

| | Guard | Wing | Big man |
|---|---|---|---|
| Perimeter Defense | 0.3 | 0.3 | 0.3 (0.4 when switching) |
| Interior Defense | 0.1 | 0.2 | 0.3 |
| Defensive IQ | 0.3 | 0.4 | 0.4 |
| *Defensive IQ today* | *0.7* | *0.6* | *0.8* |

## 5. What the tryout showed

**The league stays the same.** 348 games for every real team, per team and game:

| | Today | With the plan |
|---|---|---|
| Points | 117.4 | 117.7 |
| Shots at the rim | 24.7 | 24.8 |
| Made at the rim | 68.2% | 68.9% |
| Threes tried | 34.6 | 34.6 |
| Turnovers | 14.1 | 14.0 |
| Blocks | 3.9 | 3.8 |
| Fouls | 20.3 | 20.3 |

**How real the defenders are.** Tested on games the numbers hadn't seen. 1 means the same defenders stand out in the game as in real life, 0 means no connection:

| | Today | With the plan |
|---|---|---|
| All defense: guards | .80 | .80 |
| All defense: wings | .79 | .83 |
| All defense: big men | .79 | .80 |
| Keeping them from the rim: guards | .21 | .50 |
| Keeping them from the rim: wings | .09 | .47 |
| Keeping them from the rim: big men | .30 | .52 |
| Forcing turnovers: guards | .82 | .83 |
| Forcing turnovers: wings | .81 | .83 |
| Forcing turnovers: big men | .67 | .70 |
| Misses at the rim: wings | .72 | .78 |
| Misses at the rim: big men | .62 | .70 |

- **Defense as a whole is about as real as today,** and no position gets worse. The gain is in *how* players defend, above all who keeps men away from the rim.
- **I promised too much for big men.** The first version said keeping them from the rim goes from −.11 to .51. Most of that jump was my mistake: I had left arm length out of today's side.
- **Teams:** a team's strength moves by 0.7 points per 100 possessions on average, no more than luck alone moves it.
- **Scoring:** a player's points move by 0.4 a game on average.
- **Lineups:** small ball and two big men stay even. Neither is better by itself.
- **Speed:** no slower. A game takes 18.1 thousandths of a second both times.

**Not tried yet:** ten seasons of growing and aging, training, coaches who switch only when their big men can, and the screens. Steps 3, 7 and 8 below check those.

## 6. Overalls

1. **No rating changes to save an overall.** Not Defensive IQ, not shooting, not passing.
2. **The overall is whatever comes out.** One point more or less is fine, two need a reason, and at three I look at the player again.
3. **What stays is the league as a whole.** Each position keeps its average and its spread, so there are as many stars as today.

With the first numbers (584 real players rated 41 or better, draft prospects included):

| | |
|---|---|
| Same overall as today | 389 |
| One point more or less | 185 |
| Two points | 10 |
| Three points | nobody |
| 68 or better | 5, as today |
| 63 or better | 31, as today |

The 10 are Clingan, Diabaté, Mitchell Robinson, Coulibaly, Wiseman and Kleber (down), Turner, Porziņģis, Robert Williams and Capela (up). The biggest real move is Capela's: 1.9.

**How much defense counts.** These shares are only where I'd start:

| Share of the overall | Guards and wings | Big men |
|---|---|---|
| Perimeter Defense | 4% | 5% |
| Interior Defense | 1% | 7% |
| Defensive IQ | 6% | 10% |
| Together | 11% | 22% |
| *Defensive IQ today* | *11%* | *19%* |

- **Decided (2026-12-28, 542 whole players, 867,200 games): 14% for guards and wings (Defensive IQ 6.3, Perimeter 6.3, Interior 1.5) and 21% for big men (8.0, 6.4, 6.4).** Big men came out at 20.1% (±1.7), and 20 to 21% predicted players the fit hadn't seen best, so the 22% below was a little too high. Guards and wings came out at 14.4% (±1.1), more than the 11% I'd start with. Every reading is also stretched a little from 50 (1.02 and 1.09), so that a point of overall is worth as much in games as before. With these numbers 354 of 624 real players keep their overall, 241 move by one point, 28 by two and one by three; 68 or better stay 5, 63 or better go from 31 to 28. What follows is how the plan put it before that test.
- **22% isn't decided yet.** What decides it is a test that puts 534 whole players into the same teams and counts how much better the teams get, over about 850,000 games. It compares 19, 20, 21, 22 and 24%.
- **So far it points to 22% or a little more, not less.** For big men, 10 points more in all three ratings are worth .47 points per 100 possessions, against .34 for 10 points of today's Defensive IQ (104,000 games).
- **It has a price:** big men's other ratings count about 4% less than today.

## 7. Real players

How the ratings are made:

1. **What he did** in four seasons: turnovers forced, how often opponents got to the rim, how many went in, and whom he guards.
2. **His whole defense counts as evidence too:** how many points the other team scored with him on the floor (his teammates' part taken out), and how I judged his whole defense last time. With it, the numbers fit real defenders better on games they hadn't seen (.81 instead of .77).
3. **What size, quickness and arm length already give is taken out.** That's why Wembanyama's 49 outside plays like a 65, 9th best of all.
4. **The fewer possessions, the closer** to what's usual for his size.
5. **Defensive IQ, Blocks and Steals stay,** unless there's a reason I can say in one sentence.
6. **Then a look at every one of the 512 by hand,** like last time. **You see the list before anything is published.**

First numbers, not final. Per is Perimeter Defense, Int is Interior Defense and IQ is Defensive IQ, which is the same as today.

| Guards | Per | Int | IQ | Overall |
|---|---|---|---|---|
| Alex Caruso | 97 | 60 | 93 | 60 |
| Jalen Suggs | 81 | 48 | 85 | 61 |
| Derrick White | 76 | 53 | 82 | 63 |
| Kris Dunn | 75 | 37 | 86 | 59 → 58 |
| Marcus Smart | 75 | 48 | 64 | 50 → 51 |
| Jrue Holiday | 67 | 58 | 71 | 61 |
| Luguentz Dort | 62 | 39 | 54 | 50 |
| Shai Gilgeous-Alexander | 58 | 47 | 70 | 71 → 70 |
| Luka Dončić | 52 | 47 | 52 | 70 |
| Tyrese Maxey | 44 | 30 | 47 | 64 |
| Stephen Curry | 31 | 29 | 46 | 65 |
| Trae Young | 22 | 28 | 34 | 56 |

| Wings | Per | Int | IQ | Overall |
|---|---|---|---|---|
| Herbert Jones | 84 | 52 | 78 | 53 → 54 |
| OG Anunoby | 81 | 65 | 87 | 61 |
| Dyson Daniels | 79 | 49 | 94 | 65 |
| Ausar Thompson | 70 | 59 | 94 | 64 → 63 |
| Kawhi Leonard | 66 | 52 | 68 | 65 |
| Dillon Brooks | 65 | 51 | 68 | 54 |
| Jaden McDaniels | 64 | 56 | 89 | 62 |
| Scottie Barnes | 59 | 61 | 88 | 66 → 65 |
| LeBron James | 48 | 55 | 44 | 60 → 61 |
| Jaylen Brown | 42 | 32 | 47 | 58 |
| Kevin Durant | 39 | 46 | 39 | 59 |

| Big men | Per | Int | IQ | Overall |
|---|---|---|---|---|
| Victor Wembanyama | 49 | 92 | 83 | 72 → 73 |
| Chet Holmgren | 40 | 92 | 86 | 63 |
| Rudy Gobert | 32 | 85 | 89 | 60 → 59 |
| Walker Kessler | 27 | 84 | 82 | 61 → 60 |
| Brook Lopez | 31 | 79 | 54 | 49 → 50 |
| Anthony Davis | 45 | 76 | 92 | 66 → 65 |
| Jaren Jackson Jr. | 45 | 75 | 53 | 53 → 54 |
| Draymond Green | 60 | 73 | 87 | 57 |
| Evan Mobley | 49 | 62 | 89 | 63 → 62 |
| Bam Adebayo | 64 | 60 | 86 | 63 |
| Nikola Jokić | 48 | 59 | 72 | 71 → 72 |
| Giannis Antetokounmpo | 43 | 57 | 73 | 69 |
| Karl-Anthony Towns | 33 | 39 | 49 | 62 |

Some already look wrong to me, and I'd change them by hand:

- **Evan Mobley:** both numbers are too low for the Defensive Player of the Year of 2025, who guards inside and outside.
- **Luguentz Dort:** Perimeter is too low. He made the All-Defensive First Team in 2025, and few players are sent to guard the best scorers as often.
- **Ausar Thompson:** Perimeter is too low for a First Team defender in 2026.
- **LeBron James:** his Defensive IQ of 44 stood for his whole defense at 41. As reading the game it's far too low.

When I change one of these, his overall moves with it.

The real 2027 draft class gets the same treatment from size, college play and games. No rankings, as always.

## 8. Generated players, cards and old saves

- **Nothing a player has today changes,** whether you edited him or not. He only gets the two new ratings.
- **Generated players and prospects** get them from their size, quickness, strength, blocks, steals and Defensive IQ, plus a bit of their own. They're picked so that his overall stays. That's fair here: nobody has seen those two numbers yet, and his defense as a whole is known.

| Shows the same overall | |
|---|---|
| A new generated league | 560 of 591 |
| A generated league in its fourth season | 631 of 680 |
| A real-player league in its fourth season | 675 of 727 |

Everybody else moves by one.

- **Real-player leagues in their first two seasons** get the hand-made numbers, plus what each player has gained or lost since opening night. Their overalls move like in section 6. Later leagues get worked-out numbers.
- **Ready-made cards** (about 40): both ratings by hand.
- **Cards you exported:** both ratings are worked out when you load one, and the overall stays.
- **Opening a league** for the first time takes 0.2 seconds longer, once, and the save grows by about 4%.
- **Draft class files** need nothing new.
- **Old seasons** show "–" for the two ratings.

## 9. Growing and aging

- **Growth:** guards and wings grow more outside, big men more inside. The league's average stays level over the years.
- **When:** Perimeter comes early, Interior and Defensive IQ come with experience.
- **Ceilings:** outside they depend on quickness and arm length, inside on size and strength. A slow 7-footer can't become a stopper.
- **Aging:** Perimeter goes with the legs from about 29 on, Interior later, Defensive IQ last. So an old player can still be a smart defender. Real data over four seasons is too noisy to prove the exact ages, so I'd use the pace the game already has for such skills.
- **Training:** the Defense program covers all five defense ratings, and the growth goes where his size says. Coaches shouldn't start picking Defense for everybody just because it has more ratings, so that gets evened out.

## 10. Coaches, roles, badges and awards

| | Today | With the plan |
|---|---|---|
| Role: 3-and-D wing | threes 54, IQ 54 | threes 54, Perimeter 50 |
| Role: Point-of-attack defender | IQ 58, speed 60 | Perimeter 58, speed 60 |
| Role: Rim protector | size 62, IQ 52 | size 62, Interior 60 |
| Badge: Perimeter Lockdown | IQ and speed | Perimeter and quickness |
| Badge: Rim Protector | blocks, IQ, size | blocks, Interior, size |
| All-Defensive bonus in a contract | IQ 66 | a mix of the three |

The bars get counted out again on the final numbers, so that as many players clear them as today. *Who* clears them changes. The Defensive Anchor badge stays as it is.

**Switching and versatile big men.** You're right that the game doesn't reward them yet. A big man is never sent to guard the other team's star, switching looks only at his speed, and coaches don't ask whether their own big men can switch.

- **In this project:** switching goes by a big man's whole defense outside, and coaches only switch when their big men can do it.
- **Later, as its own step:** a big man like Adebayo takes the star guard, and somebody else has to protect the rim while he's away. That price has to be in the game, or switching everything would simply be the best defense. If both came at once, I couldn't tell which one changed what.
- **No bonus for being versatile.** Good at both is worth more because it helps in more places.

The rest:

- **Coaches:** dropping back needs good Interior, zones and blitzes need Defensive IQ.
- **Scouts:** their own sentences for both ratings. The searches for a rim protector, a 3-and-D wing and a defender look at them.
- **Awards** go by stats, so nothing changes.
- **Out of position:** whether a man can hold the middle goes by Interior.
- **Blocks and fouls** work exactly as today.

## 11. Screens

- **Profile:** the Skill group of eight becomes two groups of five.
  - **Playmaking and boards:** Offensive IQ, Dribbling, Passing, Rebounding, Boxing out.
  - **Defense:** Perimeter Defense, Interior Defense, Defensive IQ, Blocks, Steals.
- **What's usual:** each of the two says what's usual at his position ("usual for a center: 36"), so nobody thinks a 40 is bad.
- **Charts and comparisons:** the Defense corner is a mix of the three.
- **Everywhere else** ratings are listed (editor, card library, training, draft, scouting): both are added. Short names: PerD and IntD.

What players would read under "What's new":

> **Two new ratings: Perimeter Defense and Interior Defense.** Perimeter Defense is guarding the man with the ball: fewer drives to the basket, more turnovers. Interior Defense is guarding the basket and the post. Defensive IQ is now the help behind them. Nothing you've edited changes. In new leagues with real players, some overalls are a point or two higher or lower.

## 12. How I'd build it

Everything happens on the side branch. The live game changes once, at the end. After each step there's a check, and I only go on if it passes.

| Step | What | Go on only if |
|---|---|---|
| 1 | Both ratings exist, but equal Defensive IQ | every game comes out exactly as before (tried: it does) |
| 2 | New rules in games, one rule for the rim | the league's averages stay, no position's defense gets less like real life, no slower than today |
| 3 | Switching, and coaches who know when to | no defense and no lineup is best for everybody |
| 4 | How much defense counts in the overall | the test with whole players decides it |
| 5 | Real players by hand | **you've seen the list and it's fine with you** |
| 6 | Generated players, cards, old saves | four old saves open, nothing players had has changed, saves at most 4% bigger |
| 7 | Growth, aging, training | ten seasons without drift (averages within 2 points) |
| 8 | Roles, badges, scouts, contracts, screens | as many roles and badges as today |
| 9 | Long test, docs, changelog, publish | everything below holds and every test passes |

**How much gets tested:** at least 60,000 games for each new rating alone, 100,000 for specialists and switching, 850,000 for the overall, and ten leagues over ten seasons. Always with the same teams and the same luck on both sides, and checked on games that weren't used to set the numbers.

**What must hold before it goes live:**

- games no slower than today
- scoring within 1 point a game
- no change in shooting I can't explain
- no position's defense less like real life than today
- switching, small ball and two big men no better than the rest
- no rating you edited has changed
- no defenses that get better every season

## 13. What could go wrong

- **A famous player looks wrong.** The most likely problem. That's why every one gets a look and you see the list first.
- **Defense counts twice.** Defensive IQ gives up its share in the same step, there's one rule for the rim, and I measure what each rating is worth before and after.
- **Big men are hard to judge outside.** The evidence is thin, so their Perimeter stays close to what's usual unless there's a lot of it.
- **Interior says little about guards and wings.** Almost all of theirs follows from their other ratings. It matters when they defend the post or play bigger, and I won't pretend it's more.
- **Guards still differ less than in real life:** 1.3 against 1.8 points per 100 possessions. More would need stronger effects than the evidence supports.
- **A forgotten place still uses Defensive IQ.** All of them are listed below, and a new test fails if a rating has no name or no ceiling somewhere.
- **Defenders drift up or down over the years.** Step 7 checks ten seasons.

## 14. What I left out

- **Showing the two numbers without using them in games.** They'd be a lie.
- **Working them out from other ratings instead of real ones.** I tried it. You couldn't train or edit them, and it misses specialists.
- **Only Interior Defense.** Defensive IQ would keep the outside job, and Gobert would still be better there than Caruso.
- **Even more defense ratings** (help, screens, post). The play-by-play can't tell them apart.
- **Choosing who guards whom,** and big men on star guards. Good ideas, but each is its own project after this one.
- **Fewer threes against good perimeter defenders.** Real numbers say the opposite (section 3).

## 15. How the plan changed

**My first answer:** the two ratings share Defensive IQ's job.

**Refined once, by trying it on a copy**
- It starts with a step that changes nothing, so any later change can be traced.
- Interior needs a bigger job than the inside part Defensive IQ had, or it does almost nothing.

**Refined twice, by attacking it**
- Centers scored more, because offenses went at every center. Now a defender is compared with his own position.
- It's tested on games the numbers hadn't seen, and on old saves.

**Refined a third time, player by player**
- Davis, Gobert and Mobley needed hidden boosts. So big men's defense counts more.
- Role and badge bars are counted out instead of guessed.

**Refined a fourth time, after your review**
- **Defensive IQ no longer moves to save an overall.** You were right: that made up intelligence ratings. The overall now follows from the ratings.
- **Arm length was missing in my tables.** The table in section 2 and the test in section 5 are new, and the gain for big men is smaller than I had said.
- **Fouls:** I had written that Defensive IQ prevents silly fouls. It doesn't in NBA games, and it stays that way.
- **One rule for the rim** instead of a second one on top, and nobody starts taking shots he never takes.
- **A player's whole defense counts as evidence** for his two new numbers. Without it, big men's defense would have become less real.
- **Switching** looks at what a big man can really do outside.
- **No slowdown allowed.** The corrected copy has none.

**Where I still see it differently than your review**
- **Big men's defense at 19 to 21%:** my tests point to 22% or a little more. The final test decides.
- **Rewarding fewer open threes:** I'd like to, but real defenders who protect the basket allow more threes, and the data doesn't show which ones were open.
- **A big man on the star guard** right away: it's a good idea, but as its own step afterwards.

## 16. If you want it

Just say so, now or in a few months. Nothing happens until then.

---

# For building

## Formulas (corrected trial, 2026-12-28)

- **Outside number** (`sim.ts` `perimD`): .5 Perimeter + .125 speed + .125 acceleration + .25 size + .8 per inch of extra wingspan. Perimeter takes Defensive IQ's place, the rest is as today.
- **Inside number** (`interiorD`): .7 Interior + .15 size + .05 blocks + .10 strength + 1.5 per inch of extra wingspan. Today: .3 Defensive IQ, .35 size, .15 blocks, .1 jumping, .1 strength, 1.5 per inch.
- **Turnovers:** exp(gap ÷ 75) for the ball pressure (`TOV_K.press`, 110 today).
- **Shots at the rim, one system** (inside the shot-type part, with `rimOpening` and `rimDenial` as today):

  ```ts
  const own = action === 'drive' || action === 'perimeter',
    dP = C(marker).defense.perim - usualPerimAt(position), // delivered, arms counted
    dI = intD - n.interiorD,
    e = Math.exp(0.02925 * dI + (own ? 0.033 * dP : 0)), // the same look against a usual defense
    usual = (opening * e) / (1 - opening + opening * e),
    denied = zw.rim * rimDenial(usual, rimAttention, rimShare) * (assistedAction ? RIM_RUN.deny : 1); // redistributed as today
  // what this defense takes away becomes the shots he takes anyway, in proportion
  const away = zw.rim * (1 - clamp(Math.exp(-0.015 * (wingOrGuard || action === 'drive' ? dP : 0) - 0.005 * dI - 0.004 * diqD), 0.65, 1.35)),
    k = 1 + away / rest; // applied to above-the-break, corner and mid-range weights
  ```

- **Makes at the rim:** .0021 × inside gap and the block part as today.
- **Defensive IQ of the five:** .0015 a point on close shots, .0003 on mid-range, nothing on threes (today .0008 on every shot).
- **Contest outside:** mid-range .0006 (today .001), threes .0002 (today .0008).
- **Post-ups** (`marker` in the shot part): Interior instead of `defense.position`, as its own delivered value.
- **`blockSkill` stays as it is** (Defensive IQ).
- **Switching** (`tactics.ts`): rim part of `Switch` = .008 + .0008 × (50 − outside number of the big men) + .0004 × (inside number of the best of them − 66), instead of speed only. In 8,800 games each, 10 points of a big man's Perimeter are then worth .41 in a switching defense (.27 with today's rule, ±.05), his speed .23 (.31). The same change for `Hedge` and the small-ball line.
- **Averages:** the trial used fixed offsets (outside 2.2, inside 3, IQ 2.5). The real build should use on-the-floor averages in `norms.ts`, like `blkL`, plus the usual outside number per position. **Arm length has to be in them:** `refreshNorms` passes the ratings without it, games count it.
- **Tired defenders** (`defensiveExecution`): `perimEdge` and `interiorEdge` use the two new ratings with the new shares.
- **Overall** (`OVR_W`), where to start: guards and wings `pdef` 4.3, `idef` 1.2, `diq` 5.9; big men 5.5, 7.9, 11.1. Then set the level (`OVR_ADJ`) and the stretch of each group again, so its average and spread stay: with these numbers the stretch is 1.02 for guards, 1.04 for wings and 1.07 for big men. The final weights come from `scripts/ovrRefit/`.
- **What +10 is worth** in a group's rotation, net per 100 (44,000 games of the corrected copy, ±.025 to .03): guards .12 Perimeter, .02 Interior, .20 IQ; wings .11, .03, .19; big men .10, .15, .20. An earlier copy, 60,000 games: .09, .00, .16; .12, .04, .20; .13, .14, .21. Today's Defensive IQ alone: big men .34.

## The two numbers

**Real players**
1. A first number from what he did (guards and wings: shot mix and turnovers against his teams, whom he guards, steals; big men: how far out and against whom he defends, quickness, steals; inside: makes at the rim and in the paint, blocks, size, strength), pulled toward the usual the less he played.
2. Take out what arm length gives already: 1.6 points of Perimeter and 2.1 of Interior per inch more than usual.
3. Move both, 9 points at most and in proportion to weight × spread², halfway toward the points allowed with him on the floor and halfway toward his whole defense as rated today. Tested both ways round, half the games against the other half: all defense .77 without this step, .81 with it, .79 today.
4. The look by hand.

**Everybody else:** with h = (size − 50) ÷ 20 and every rating taken as its distance from 50:
- Perimeter = 45.5 + .46 IQ − .27 IQ·h + .32 steals + .16 quickness + .16 quickness·h − .02 strength − .18 size − .01 size²/20, ± 5 of his own.
- Interior = 44.7 + .36 IQ + .27 blocks + .24 blocks·h + .12 strength + .45 size − .06 size²/20 + .06 quickness·h, ± 2.5 of his own (big men 4.5).
- Then both move (9 points at most) until the overall is back. Nothing else moves.
- Fit both formulas again on the final hand-made numbers.

## Places in the code

- **Keys:** `pdef` and `idef`, appended to `RATING_KEYS` (`world.ts`) and to `REAL_RATINGS` (`realRoster.ts`, optional in the file).
- **Making players:** `Game.ts` `makePlayer` and `randomRatings` (after the loop over the ratings), `ratings.ts` `deriveDefense` and `deriveDefenseKeepOvr`, `Game.ts:2706` (athletes and shooters), `BIAS`.
- **Growth:** `development.ts` `GROUPS.def`, `SKILLS`, `LATE`, `SLIP`, `skillAging`, a fit by size within the group; `ratingCeilings.ts` `BASKETBALL`; `potential.ts`; `translation.ts` `GROUPS.def` and `SKILLS`; `progress.ts`.
- **Training:** `Game.ts` `FOCUS`; `coaches.ts` `FOCUS`, `NAME` and `coachFocus` (it divides by the root of the number of ratings); `tactics.ts` `REPS` and `fitsOf`.
- **Switching:** `tactics.ts:368` (small ball), `:379` (`Switch`), `:386` (`Hedge`); `coach.ts:248`, `:320` and `:334`, where coaches choose to switch by the other team's shooting only. `matchups` (`sim.ts:456`) leaves big men out as stoppers, and the two tallest always guard the rim: that's the later project.
- **Roles, badges, positions:** `world.ts` `roleDefs` and the closeness table below it; `ProfileExtras.tsx` `ROLE_REQ`; `ratings.ts` `DEFS` (lockdown .7 Perimeter + .3 quickness; rim .4 blocks + .4 Interior + .2 size); `jobs.ts` `insideSkill`.
- **Scouts, media, contracts:** `scoutBrief.ts` (names and the briefs `rim`, `wing3d`, `defender`), `scoutReport.ts` (`GOOD`, `BAD`, the Defense grade), `media.ts` `defense` and `dpB`, `frontOffice.ts` `allDef`, `tendencies.ts` `defAbility`.
- **Screens:** `viewModel.ts` rating groups and scouting words, `ProfileExtras.tsx` names and `AX`, `CardLibrary.tsx`, `DevelopmentScreen.tsx`.
- **Cards and rosters:** `playerCard.ts`, `cardBuilds.ts`, `public/cards/`, `realRoster.ts` (`realRatings`, `GIVE`, and a sync for leagues under way like `syncPassing`).
- **Stays on Defensive IQ:** blocks (`blockSkill`), three seconds, gambling, late-game sense (`sim.ts`), and fouls only where they use it today (`ccp.ts`, `amateurStats.ts`). CCP games use the outside and inside numbers, so they follow by themselves.
- **Tests that name Defensive IQ:** `defensiveWorkload`, `dunkBody`, `foulHabits`, `measureOvr`, `offensiveWorkload`, `ovrMigration`, `ovrRefit/specs`, `ratingValues.json`, `rimAttention`, `scorerHeadroom`, `unit`. New: `scripts/defenseRatings.mts`.
- **Docs:** `PLAYER_CARD_GUIDE.md`, `RATING_CEILINGS.md`, `REAL_ROSTER_FORMAT.md`, `DRAFT_CLASS_FORMAT.md`, `HANDOFF.md`, `FEATURE_MAP.md`.

## Traps

- **Overalls could move twice.** Each save stores the formula its overalls were made with (`db.ovrW`), and `migrateOverallWeights` acts when it changes. So: old overall with the stored formula first, then the two ratings, then store the new formula.
- **Arrows could jump.** Old snapshots (`p.rh`) don't have the two ratings. Fill them with the first numbers.
- **No ceiling means no growth** (`ratingLimit`). Both ratings need one, with the room his Defensive IQ has.
- **The same league should have the same players.** The loops over `RATING_KEYS` draw a random number for each rating, so the two new ones must come after the loop, from his id.
- **Similar-player searches break on a missing rating** (`Object.keys(q.r)` in `viewModel.ts` and `scoutReport.ts`). Everybody who isn't retired needs both, prospects and CCP players included.
- **Old seasons keep their own list of ratings** (`saveCodec.ts`), so old saves still open.
- **Measuring without arm length** gives wrong answers: `perimD(p.r)` leaves it out, games add it as `r.ape` (`simTeam`).
