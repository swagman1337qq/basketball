# What the league did in 2026-27

In a league with real players, the NBA's biggest decisions of the season happen on their real dates. Code:
`src/engine/realEvents.ts`. Test: `scripts/realEvents.mts`; `npm run test:league:real` plays on until the new teams join.
Facts as of December 24, 2026.

| Date | What | In the game |
| --- | --- | --- |
| September 2, 2026 | The Clippers are punished for Kawhi Leonard's pay from companies the team did business with | Waiting in the Mailbox on opening night; holds the sim |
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
