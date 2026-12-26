# What the league did in 2026-27

In a league with real players, the NBA's biggest decisions of the season happen on their real dates. Code:
`src/engine/realEvents.ts`; the trades are in `src/engine/realTrades.ts` and `src/data/realTrades.ts`. Tests: `scripts/realEvents.mts`
and `scripts/realTrades.mts`; `npm run test:league:real` plays on until the new teams join. Facts as of December 26, 2026.

| Date | What | In the game |
| --- | --- | --- |
| September 2, 2026 | The Clippers are punished for Kawhi Leonard's pay from companies the team did business with | Waiting in the Mailbox on opening night; holds the sim |
| November 8, 2026 | Nique Clifford is traded to Oklahoma City | That day's Mailbox; holds the sim (so do the other trades) |
| December 3, 2026 | Dejounte Murray for Jalen Green (Phoenix, New Orleans) | The same |
| December 11, 2026 | Trey Murphy III for Michael Porter Jr. (Brooklyn, New Orleans) | The same |
| December 16, 2026 | Aaron Gordon to the Clippers (Denver) | The same |
| December 19, 2026 | The Bucks are punished for Gary Trent Jr.'s contract | That day's Mailbox; holds the sim |
| December 22, 2026 | The Bucks fire general manager Jon Horst | That day's Mailbox, unless you run the Bucks |
| December 22, 2026 | The owners approve a Las Vegas team | That day's Mailbox |
| February 2, 2027 (our guess) | The owners approve a Seattle team | That day's Mailbox |
| 2029-30 | Both teams start playing | They join when the league gets ready for that season |

## The Clippers (Inglewood Kings)

The NBA's decision: no first-round picks in 2029, 2030, 2031, 2032 and 2033; a $30M fine; owner Steve Ballmer suspended for a year
from all league and team activities; business president Gillian Zucker for a year without pay; basketball president Lawrence Frank
for six months without pay; five years of compliance checks. Leonard, now in Toronto, pays $700,000 (not in the game).
[NBA release](https://www.nba.com/news/nba-investigation-findings-la-clippers)

The 2029 pick is Indiana's: the Clippers had traded for it, and their own is in a swap with Philadelphia, which gets the better of the
two. So Indiana has no pick in that first round, and the Clippers still have the worse of their own and Philadelphia's. Mail, the draft
pages and Indiana's and the Clippers' lists of picks say so. (Leagues started before December 25, 2026 don't have the real traded picks:
there the Clippers lose their own.)
[CBS Sports](https://cbssports.com/nba/news/whats-next-kawhi-leonard-clippers-five-lingering-questions)

## The Bucks (Milwaukee Brewmasters)

The NBA's decision: in June 2025 the team and Gary Trent Jr. agreed on a cheap 2025-26 contract in exchange for a bigger one later,
the four years and $64M he signed in July 2026. No first-round picks in 2031 and 2032; a $15M fine; the contract ends after 2026-27
and he isn't paid for the other three seasons, but they still count on the team's cap; the team may not trade it, sign him again or
get him back. General manager Jon Horst is suspended without pay through August 31, 2027. (His agent and the agency were punished too;
not in the game.) [NBA release](https://www.nba.com/news/nba-announces-penalties-milwaukee-bucks),
[NBC Sports](https://www.nbcsports.com/nba/news/nba-strips-milwaukee-of-two-first-round-picks-fines-it-15-million-for-cap-circumvention-with-gary-trent-jr)

How the game applies it:

- **Picks** that are gone are never created (`s.lostFirsts`, `pickRules.ts` `lostPick`): not in trades, no balls in the lottery, and the
  first round is one pick shorter that year. If the team's own first is traded away or shared with other teams (`docs/REAL_PICKS.md`), it
  gives up one it had traded for (`s.lostBy`), as the Clippers do in 2029. If it has neither, it gives up its next one instead: a pick it
  had already sold stays with its new owner.
- **The fine** is in the books of 2026-27 (Finances: League fine). The owner judges you without it, and counts the lost firsts as if you
  still had them: it was the last GM's doing. That goes for his demands, his year-end letter and what gets you fired.
- **Trent** (`p.barred`): from opening night until December 19 the team can't trade or extend him, because the league is looking into his
  contract. After that it can't trade him, sign him or get him back. The three lost seasons are dead money on the Cap sheet
  (`mode: 'league'`: on the cap, but not paid, so not in Finances). Any other team can sign him in the summer of 2027.
- **Horst** (`horst`): the Bucks fired him on December 22 and named nobody in his place; the front office decides together. In the game
  "Front office committee" runs the team until the next opening night, when it hires a made-up GM (`frontOffice.ts` `newGms`). Until then
  the job is open, and you can apply from the mail (`gmMoves.ts`, 2026-12-25). If you run the Bucks, you already have it, so nothing
  happens.
  [Yahoo Sports](https://sports.yahoo.com/nba/articles/milwaukee-bucks-not-name-interim-003627148.html)
- God Mode skips the trade ban. Spectator Mode gets everything except the mail.
- A league started before this update gets what's still ahead of it, plus what it has already passed in 2026-27, on its next
  simulated day.

## Trades

Every trade NBA teams made between opening night and December 26, 2026 (the
[NBA's list](https://www.nba.com/news/2026-27-nba-trade-tracker)):

| Date | Teams | Trade |
| --- | --- | --- |
| [November 8](https://www.nba.com/news/kings-trade-nique-clifford-thunder) | Oklahoma City, Sacramento | Nique Clifford to Oklahoma City for two seconds: Utah's of 2028 and Minnesota's of 2030 |
| [December 3](https://www.nba.com/news/suns-pelicans-jalen-green-dejounte-murray-trade) | Phoenix, New Orleans | Dejounte Murray and New Orleans's 2033 second to Phoenix for Jalen Green. Left out: Phoenix may swap 2032 seconds, New Orleans got [$3M in cash](https://ny1.com/nyc/all-boroughs/ap-top-news/2026/12/03/suns-acquire-veteran-guard-dejounte-murray-from-pelicans-in-exchange-for-jalen-green-ap-source-says) |
| [December 11](https://www.nba.com/news/nets-pelicans-michael-porter-jr-trey-murphy-trade) | Brooklyn, New Orleans | Trey Murphy III and Jordan Poole to Brooklyn for Michael Porter Jr., Terance Mann, New York's 2027 first (Brooklyn keeps it in the top 16), the worst of the 2029 firsts of Houston, Dallas and Phoenix, the Lakers' 2027 second and Brooklyn's 2028 second |
| [December 16](https://www.nba.com/news/nuggets-clippers-aaron-gordon-trade) | Denver, the Clippers | Aaron Gordon, Zeke Nnaji, Cleveland's 2031 first and Sacramento's 2032 second to the Clippers for Rui Hachimura, Derrick Jones Jr. and Kris Dunn |

How the game applies them:

- **Between other teams only.** If you run one of the two teams nothing changes: a mail says what they did in real life, and the sim
  goes on. The same goes for a trade with a player who isn't with his real team anymore.
- **Until its date** computer teams keep what a trade needs (`heldForTrade`): they don't trade or waive the players, nor offer the picks
  that go with them. You can still trade for any of them.
- **It's a trade like any other:** it's in the records and the league log, the players can't be traded again for 20 days, and the payrolls
  and trade exceptions follow. All four are legal under the game's own rules. A team left with more than 15 players waives the one it
  needs least, never one it just got.
- **The mail** has every player with his contract, every pick by whose it is, both payrolls, and what the game leaves out.
- **Picks.** A team that has given one away since sends its own of the same draft and round instead, or else its nearest of that round,
  and the mail says so. In leagues without the real picks (started before December 25) that goes for every pick that was somebody
  else's. A pick of a draft the league hasn't got to yet is in `s.movedPicks` until that draft joins (`realPicks.ts` `newPicks`).
- **After the trade deadline** (a league already that far) nothing happens. In Spectator Mode the trades happen without the mail.
- **A new trade** is one more entry in `REAL_TRADES`; the test checks its names and teams.

## Las Vegas and Seattle

- The Board of Governors voted unanimously for Las Vegas on December 22, 2026: a group led by Nancy and Bill Laurie, a $10.5B fee,
  first season 2029-30, expansion draft in the summer of 2029.
  [Yahoo Sports](https://sports.yahoo.com/nba/breaking-news/article/nba-governors-unanimously-approve-las-vegas-expansion-team-led-by-nancy-and-bill-laurie-ownership-group-220956613.html)
- Seattle had no vote yet; it was expected in January or February 2027, for a group led by Samantha Holloway and about $8B, also for
  2029-30. **The game's date, February 2, 2027, is the middle of that window, not an official date.** Change `at` in `EVENTS` when the
  real vote happens. [KUOW](https://www.kuow.org/sports/2026-12-16/nbas-return-to-seattle-inches-closer-but-still-isnt-final),
  [KOMO](https://komonews.com/sports/sports-newsletter/nba-officially-approves-las-vegas-expansion-shifts-focus-to-seattle-next-supersonics-adam-silver-samantha-holloway-one-roof-sports-and-entertainment),
  [ESPN](https://www.espn.com/nba/story/_/id/50801947/expansion-las-vegas-seattle-ownership-updates)

In the game they are its own teams in those cities, the Las Vegas Neon and the Seattle Scorpions. They join in `Game.startPreseason` for
2029-30 with the expansion draft every expansion uses (each team you don't run loses one player from outside its best eight). The
conferences are evened out by geography, which moves Memphis to the East. Their owners are Nancy Walton Laurie and Samantha Holloway
(`NEW_OWNERS`). If a league already has a team in one of the cities, the biggest
city without a team joins with the other one, because the schedule needs an even number of teams.
