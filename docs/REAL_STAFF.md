# Real coaches, general managers and owners

New leagues with real players start with the people who really run the NBA's teams in 2026-27: 30 head coaches, 150 assistants, 30
general managers (or whoever runs basketball operations) and 30 owners, plus 26 well-known coaches without a job. Code:
`src/engine/realStaff.ts`. Data: `src/data/nba-staff-2026-27.json`, loaded with the rosters (`src/data/openingRoster2026.ts`). Test:
`scripts/realStaff.mts`. Facts as of December 24, 2026, but everyone has the job he had on opening night.

## Rules

- **Documented facts only.** Names, jobs, seasons, records, stats, ages, countries, and for owners how they got the team and where their
  money comes from. No quotes, personality traits, scandals or life stories.
- **What isn't known stays empty.** 48 coaches have no published birth date (their age reads "—") and 40 no published birthplace (no
  flag). For 36, no source says "he" or "she", so every text says "they" (`Coach.they`, `coachWording`).
- **Nobody real is quoted.** Statements come from "the owner's office" or "the front office", in the "we" form (`ownerSays`, `gmSays`,
  `asOffice`). A real coach's answer to an offer is told, not quoted.
- **No rankings or awards in the ratings** (the user's rule for players too).
- The moment someone else has the job, or God Mode renames him, the made-up texts are back (`realOwner`, `realGm` compare the names).

## What is real, what is the game's

| | Real | The game's own |
| --- | --- | --- |
| Head coaches | Every season with record and playoff finish, Coach of the Year awards (shown only), NBA playing career, pace and rotation, reputation, part of the ratings | Contract, the other ratings |
| Assistants | Every NBA season on record, the head coach they worked under, titles, playing career | Ratings, contract |
| General managers | Name, title | Everything they do |
| Owners | Name, when and how they got the team, price, fortune, business | Everything they ask of you |
| Free coaches | 26 real ones (and the head coach whose job you take) | The rest of the 120 |

The NBA doesn't publish assistants' ratings and coaches' salaries, so the game makes its own, around the same average as in a league with
made-up coaches. An AI team in the game has a head coach, a lead assistant, two assistants and a head of player development. Real staffs
are bigger, so not everybody is in the game. Your team starts with a third assistant, because you are its head coach yourself.

## Head coaches' ratings

Measured from 1984-85 to 2025-26 for everyone with at least a season and a half, each against what an average coach would have got:

- **Offense and defense:** points per 100 possessions scored and allowed, compared with what the same team did the year before (teams
  drift toward average, and that is taken into account).
- **Game management:** wins compared with the team's point difference, and playoff wins compared with its regular season.

A short career counts less: the measure is pulled toward average until there are enough seasons (as many as the spread between coaches
calls for). An average coach gets 52, and one standard deviation is 16 points, between 40 and 85. The other four ratings (development,
motivation, teaching, scouting eye) can't be measured, so each league draws them, leaning the way his results do.

Reputation: seasons as a head coach, winning percentage, titles, Finals, and an All-Star career as a player. Pace and rotation (`way`): his
teams' last three seasons, possessions a game against the league and how much his top players play.

## Owners' goals

The AI runs a team by its owner's type. A real owner gets one of four goals from what his team does this season, not from what anyone says
about him:

- **Win now** (deep in the luxury tax or built to contend): Boston, Cleveland, Denver, Golden State, Houston, Indiana, Miami, Minnesota,
  New York, Oklahoma City, Orlando, Philadelphia.
- **Stars and full seats:** the Clippers, the Lakers, Phoenix, Sacramento, Toronto, Washington.
- **Build for later** (young players, extra picks): Brooklyn, Charlotte, Dallas, Detroit, Memphis, Milwaukee, San Antonio, Utah.
- **Stay out of the tax:** Atlanta, Chicago, New Orleans, Portland.

The fifth type, the owner who meddles, is never used for a real person. God Mode can change any of this.

## After opening night

- Coaches are hired and fired like everyone else's. A fired real coach goes to the market and can come back.
- A general manager who is fired leaves his team, and the new one is made up. Milwaukee's front office runs the team together from December
  22, when it fired Jon Horst, until the next opening night (`docs/REAL_EVENTS.md`).
- When you take over a team, its general manager is gone for good: the first mail says so (`gmMoves.ts`, 2026-12-25). If you leave, the
  front office runs the team until the next opening night, when it hires a made-up one. In leagues started before that, a real general
  manager is back if you leave in your first season (`gmAfterYou`).
- Real owners sell their teams as often as made-up ones, and buyers are made up. Las Vegas and Seattle come with their real owners.

## Photos

133 of the 206 coaches and two general managers have an official NBA headshot, shown the way players' are (`headshotById`: the save holds
only a number, never an address). 62 more people have a free photo from Wikimedia Commons (2026-12-25): 34 coaches, 11 general managers and
17 owners. Each was picked by its title, caption and jersey number, cropped to 3:4 around the face and not changed otherwise. `ph` in the
data names the picture in `public/faces`; its author and license are in `src/data/photoCredits.json`. Everyone else has the plain grey
portrait: Commons has no photo of them, or only one we can't be sure about (Kevin Pritchard's shows two people and doesn't say who is who;
the only Elston Turner there is the coach's son). `syncStaffPhotos` gives the photos to leagues already under way.

## Sources

- Staffs: [Basketball Reference](https://www.basketball-reference.com/leagues/NBA_2027_coaches.html),
  [Behind the Coaching](https://behindthecoaching.com/2026-2027-nba-coaching-carousel-the-assistants-staff-tracker/) and the teams'
  announcements, which win when they disagree
  ([Atlanta](https://www.nba.com/news/atlanta-hawks-finalize-coaching-staff-2026-27),
  [Chicago](https://www.nba.com/bulls/news/chicago-bulls-head-coach-tiago-splitter-finalizes-coaching-staff-for-2026-27-season),
  [Dallas](https://www.nba.com/mavs/news/mavericks-announce-coaching-staff-for-2026-2027-season),
  [Denver](https://www.nba.com/nuggets/news/denver-nuggets-add-dave-joerger-coaching-staff),
  [Milwaukee](https://www.nba.com/news/milwaukee-bucks-finalize-coaching-staff-2026-27),
  [Orlando](https://www.nba.com/magic/news/orlando-magic-name-assistant-coaches-staff-20260706),
  [Philadelphia](https://www.nba.com/sixers/team/staff-directory),
  [Phoenix](https://www.nba.com/suns/news/phoenix-suns-announce-head-coach-jordan-otts-coaching-staff),
  [Portland](https://www.nba.com/news/portland-trail-blazers-coaching-staff-2026-27),
  [Sacramento](https://www.nba.com/news/sacramento-kings-basketball-operations-2026-27),
  [Toronto](https://www.nba.com/news/toronto-raptors-finalize-coaching-staff-2026-27),
  [Washington](https://www.nba.com/wizards/news/wizards-announce-coaching-staff-updates)).
- Careers, records, playing stats and [Coach of the Year](https://www.basketball-reference.com/awards/coy.html): Basketball Reference's
  coach, player and season pages; jobs outside the NBA from Wikipedia.
- General managers: [Wikipedia's list](https://en.wikipedia.org/wiki/List_of_NBA_general_managers), checked with the teams' announcements.
- Owners: [Wikipedia's list](https://en.wikipedia.org/wiki/List_of_NBA_team_owners) and each owner's page; news for the changes in
  [Los Angeles](https://www.nba.com/news/nba-approves-sale-majority-interest-lakers-mark-walter),
  [Toronto](https://globalnews.ca/news/12084549/rogers-completes-purchase-of-kilmers-mlse-stake/) and
  [Boston](https://sports.yahoo.com/nba/article/celtics-to-be-sold-to-private-equity-firm-co-founder-bill-chisholm-for-record-61-billion-140351739.html).
