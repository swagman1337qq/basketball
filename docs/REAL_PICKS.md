# Real draft picks

In a new league with real players, every team starts with the draft picks it really owned on opening night of 2026-27, for the
drafts of 2027 to 2033: picks traded away, swaps, swaps on top of swaps, protections, and what a team gets when a pick doesn't
come. From 2034 on every team has its own again. Leagues started before December 25, 2026 keep the picks they have.

Code: `src/data/realPicks.ts` (the table), `src/engine/realPicks.ts` (into a league), `src/engine/pickPools.ts` (shared and promised
picks), `src/engine/pickRules.ts` (lottery night). Test: `scripts/realPicks.mts`.

## Where it came from

The `picks` list of `src/data/nba-2026-27.json`: 460 rows from the public GitHub project diabetepanda/basketball-team-architect
(December 9, 2026), one for each pick a team has, may get or may lose, with the terms in words. `realPicks.ts` is that list written
as rules, checked twice against it, team by team and draft by draft. Changed or added:

- Trades made after opening night are undone, as for the players: the two seconds Sacramento got for Nique Clifford on November 8
  (Utah's of 2028, Minnesota's of 2030) are Oklahoma City's again, and the 2033 second New Orleans gave Phoenix on December 3 is its own.
  They change hands on those days (`docs/REAL_EVENTS.md`, Trades).
- Toronto's 2031 and 2033 firsts belong to the Clippers (the Kawhi Leonard trade,
  [ESPN](https://www.espn.com/nba/story/_/id/49228663/sources-raptors-nearing-deal-acquire-leonard-clippers)); the list had no row for them.
- What Minnesota gave for LaMelo Ball was checked against [theScore](https://www.thescore.com/nba/news/3558211).
- What the league took from the Clippers and the Bucks is not in the table but in `docs/REAL_EVENTS.md`.

## How it works in the game

- **A pick of one team** (`PICKS_TRADED`): another team owns it, sometimes under a condition (`PICK_CONDS`): `top` N, it stays with the
  team that owes it if it lands in the first N; `over` N, it goes somewhere else if it lands after No. N. `alt` is what the other team
  gets instead. A pick can stay with a team that isn't the one it came from: San Antonio's 2027 first goes to Oklahoma City from No. 17
  on and to Sacramento before that.
- **A pool** (`PICK_POOLS`): several teams' picks shared out by where they land, best first. `'BKN HOU: HOU BKN'` means Houston gets the
  better of the two and Brooklyn the worse. Steps feed each other: `'OKC DEN LAC: OKC OKC x; x TOR: LAC TOR'` gives Oklahoma City the two
  best of three, and the Clippers may swap the third one for Toronto's.
- **Each share is one pick you can trade.** It's named by what it is ("2027 1st (better of BKN and HOU)"). Until the lottery it counts
  as the pick it would be if the season ended today, on every screen and for every AI team; its trade value is averaged over 40 ways the
  picks can land.
- **A promised pick can't be traded.** If Denver's 2027 first lands in the top 5, Oklahoma City gets the 2028 one instead, so Denver
  can't trade that one until then, as in the NBA. The trade page says why.
- **Lottery night** settles pools first, then late picks, then protections (with what comes instead), then swaps agreed in this league.
  Every result is a line in the league's log.
- **Roster → Draft picks** (`src/ui/screens/TeamPicks.tsx`) lists the picks of any team, one line each.
- **Draft → Your picks** (`src/ui/pickLedger.ts`, `src/ui/screens/MyPicks.tsx`) lists all of a team's picks, the terms in words, and what
  became of its own. It's there in every league.

## Simplified

The NBA's terms are longer than the game's in a few places:

- **Denver's second debt to Oklahoma City** can move from 2029 to 2030, or fall away, as the first one rolls over. The last fallback, a
  2030 second-rounder, is left out: that pick is part of a swap.
- **2028, Boston:** the Clippers' first is Boston's if it lands after No. 16. If not, Boston may swap for the better of the Clippers' and
  Philadelphia's picks; here only for the Clippers'.
- **2028, the pool of Brooklyn, Philadelphia, Phoenix and New York:** Brooklyn gets the two best. New York gets the better of the two left;
  in the real deal it depends on whose they are.
- **2029, Minnesota:** if its first lands in the top 5, Charlotte may swap for it, and Phoenix has a claim on that too. Here Minnesota just
  keeps it, and Utah gets Minnesota's second.
- **2030, Charlotte and Minnesota** is a plain swap; the real one has more conditions.
- Nobody has to choose: whoever holds a swap always gets the better pick.

## The league's punishments

A pick the league takes away is never made. A team whose own first is traded or shared gives up one it had traded for: the Clippers'
2029 is Indiana's (their own is in a swap with Philadelphia), as the NBA ruled. If it has neither, it gives up the next year's.
`s.lostFirsts` has the draft under the team whose pick it was, `s.lostBy` who had it.

## Picks in the save

`s.assets` has every pick through the trading horizon, `s.pools` the pools of drafts still to come, `s.realPicks` marks a league made with
the real picks. `db.pickAs` tells which pick a share became, so trades and past drafts can name the player.
