# Basketball Manager

A browser basketball GM game (React + TypeScript + Vite). Live at https://swagman1337qq.github.io/basketball/.

- Develop on the branch `claude/basketball-gm-website-2h8gs7`; commit and push after each change. Every push publishes the site automatically (GitHub Actions, `.github/workflows/deploy.yml`, runs `npm run deploy`); run `npm run deploy` by hand only if the workflow can't.
- **Keep CHANGELOG.md up to date.** Every user-facing change gets a line under the current date (Added / Changed / Fixed), newest first, in plain words a player understands. The game shows this file under "What's new", so update it in the same commit as the change.
- Owners, GMs, coaches and media are fictional: always use made-up names. The exception is leagues with real players (`db.real`), where the user asked for real people (2026-12-24): players, coaches, GMs, owners and the league's real decisions. For them use only documented facts: no invented quotes, traits, scandals or life stories. Their personalities (`src/data/nba-personalities.json`, 2026-12-31) follow the same rule: a trait or motive only with the fact behind it, otherwise neutral.
- Typecheck with `npx tsc --noEmit -p .` (strict mode; implicit `any` is still allowed).
- Format with `npm run format` before committing (Prettier, `.prettierrc.json`; `src/data/` tables and the logo art are left compact, `.prettierignore`). The 2026-11-08 reformat commit is in `.git-blame-ignore-revs`.
- Before every push: `npm test` (unit tests and every regression script, four at a time, about 2.5 minutes). While working, `npm run test:quick` skips the slowest scripts (about a minute). After engine or contract changes also `npm run test:league` (realism + contract outcomes over 3 seasons); after engine changes `npm run test:ratings` (each rating's value in games; ~8 minutes; after a deliberate engine change re-record its baseline with `npx tsx scripts/measureOvr.mts baseline`).
- **`docs/FEATURE_MAP.md` is the map of every feature and where it lives.** Read it before building on a feature; update it (and its "Known issues to address" checklist) when features are added, moved or fixed.
