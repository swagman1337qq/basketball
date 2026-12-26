# Feature review, December 25, 2026

The question: are tactics needed, how useful are the CCP and the overseas players, and does the game have too many features,
overlapping ones, or too few? **Tested and planned only: nothing here has been changed in the game.**

**Decided since (2026-12-26):** the CCP stays as it is, and the Overseas page is gone: players still leave and come back, but the
game only says "Overseas". The Tactics page is gone too. In its place a small box on the Roster page, **How we play**, has pace,
offense, lineup and focus, each the coaches' call until you pick an option. The offenses were evened out, so the best one depends
on the players. Picking the best offense and lineup for a roster now wins about 1.5 games a season more than the coaches do, and the
worst ones 6.2 (±.5) fewer (9,124 games with each). Details in `docs/FEATURE_MAP.md`. The rest of the plan is open.

## The short answer

| | Verdict |
| --- | --- |
| Tactics | Keep, but rebuild. The best settings win about 7 games a season more than your coaches would, but you choose them once and never again. The opponent and the matchups hardly count. |
| CCP | Keep, on a smaller page. It gives you bench players, and a young player grows a little faster there. |
| Overseas | In real-player leagues it does almost nothing. In made-up leagues it is too good a bargain, because computer teams hardly look there. A tab in Free agency is enough. |
| Number of features | Too many pages (40), not too many features. They fit on 20 without losing anything. |
| Missing | Matchup tactics, coaching during a live game, a layout for phones, computer teams that use their CCP teams and the players abroad. |

## Tactics

Measured in about 34,000 games between the 30 real teams with random settings, then 2,994 games for each whole set-up. Points are
per 100 possessions, attack and defense together; one point is about 2.6 wins a season.

**They matter.** Compared with leaving everything to your coaches:

| Set-up | Points | Wins a season |
| --- | ---: | ---: |
| Best settings for each roster | +2.3 | +6.6 |
| One fixed best set for everybody | +1.7 | +3.2 |
| What the game itself says fits best | +0.9 | +3.5 |
| Your coaches (the comparison) | 0 | 0 |
| Your coaches without opponent plans and live changes | −0.2 | −1.0 |
| Everything on neutral | −1.4 | −3.3 |
| The worst set | −6.0 | −15.7 |

**But they aren't about the opponent.**

- The same choice is best for nearly every team: Hedge, Full-court man and Crash the glass for all 30, the Motion offense for 26
  of 30. Only the lineup size and the focus depend on your roster.
- Which offense works doesn't depend on the other team's defense, and hardly on the other team at all.
- The game does pick a defender for every player on every possession. A star scores 26 points against the best defender and 28
  against the worst, but his team scores just as much: 0.1 points more per 100 possessions.
- Some options are traps: Box-and-one −1.9, Wall −1.0, Isolation −1.0, Triangle-and-two −0.8. Some hardly do anything: the
  options for the end of a game and Hack-a-Shaq. The pace changes the number of possessions, not who wins.
- The game you watch is decided before you see it, so you can't change anything while it runs.

## The CCP

Four leagues, four seasons each (two with real players, two made up).

- From the second season on, 20 to 40 players a season are called up. They are about as good as a team's 9th to 12th
  man (45 to 48 overall) and play 8 to 14 minutes a game.
- After a few seasons 15 to 25 of the 250 players with 15 or more minutes a game have played in the CCP. Almost nobody becomes a
  30-minute player.
- A young player you send down grows 0.2 to 0.3 overall points more in a season than on your bench, as much as with real NBA
  minutes.
- Only your teams send players down. Computer teams never do.
- It costs 0.6 seconds a season and almost no space in a save.

## Overseas

- Real-player leagues: computer teams signed one player from abroad in eight seasons. The best ones there (46 to 50 overall) are
  about as good as an 8th to 11th man, and no better than the free agents here.
- Made-up leagues: the best two or three abroad (55 to 57) are as good as a team's 3rd or 4th man and ask for less than half the
  usual price ($5M to $15M), while the best free agent here is a 46 to 50 from the second season on. Computer teams sign only
  about two players a season from there, so the bargains are left for you.

## Too many pages: 40 to 20

Every feature stays. Pages about the same thing become tabs of one page.

| New page | Made from |
| --- | --- |
| Dashboard | Dashboard |
| Roster | Roster, Depth chart, the minutes from Tactics |
| Tactics | Tactics |
| Development | Development, Hierarchy, CCP, Summer League, the training from Tactics |
| Staff | Staff, Analytics |
| Money | Finances, Cap sheet, Contracts |
| Schedule | Team schedule, Daily schedule |
| Team history | Team history |
| Mailbox | Mailbox, Press room |
| Trade | Trade |
| Free agency | Free agency, Pre-Free Agency, Overseas |
| Draft | Draft, Scouting, Shortlist |
| Career | Career, Owner |
| Standings | Standings |
| Playoffs | Playoffs |
| Stats | Stats, League leaders |
| Awards | Awards, Predictions, Hall of Fame |
| Transactions | Transactions |
| League money | League finances, Cap outlook |
| Settings | Settings, Tutorial, What's new |

The clearest overlaps today:

- Every player's salary: Finances and Contracts.
- The payroll against the cap: Finances and Cap sheet.
- Cap holds and contract decisions: Cap sheet and Contracts.
- Minutes: Roster and Tactics.
- Training: Development and Tactics.

## What is missing

1. **Tactics that depend on the matchup** (above).
2. **Coaching a live game**: timeouts, substitutions and changes while you watch.
3. **A layout for phones.** The tables and the month calendar are made for a wide screen.
4. **Computer teams that use their CCP teams and the overseas players** the way you can.
5. **Small absences.** About 60 to 70 players a season play all 82 games (NBA: 5 to 18). Missing a game or two with a knock, an
   illness or for a rest hardly exists.

## The plan, in the order I'd do it

1. **Matchup tactics.** Before each game your coaches propose a plan for that opponent, and you can change it: who guards their
   star, whether to double him, which weak defender to hide, how to defend their pick and roll. What it's worth depends on the
   players involved: a big man who drops back gives a good shooter open threes, a switch leaves a slow big man on a guard, a
   trap helps a big man who can pass. The options that never pay go away, so no setting is best for everybody. Target: a good plan is
   worth 3 to 4 wins a season, a bad one costs as much, and leaving it to the coaches is always fine.
2. **40 pages to 20,** as in the table. Nothing is lost, and the menu fits on a phone.
3. **CCP and overseas for everybody.** Computer teams send young players down and sign the good ones from abroad, so those
   bargains don't last. Both become tabs.
4. **Coaching a live game.** The game is played while you watch, with timeouts, substitutions and new plans.
5. **Small absences**, so players miss as many games as in the NBA.
