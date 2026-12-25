// A player's years with a team go on as long as he plays for nobody else, whatever contract he signs, and even if the team had
// given up its rights to him in between (2026-12-25: a mid-level deal or a renounced player started again at one year, and the
// team had no full Bird rights the next summer). Leaving, or a season without a team, starts them again.
import assert from 'node:assert/strict';
import { birdOf } from '../src/engine/cba';
import { applySigning } from '../src/engine/contracts';
import { preFAAcceptRecs, preFAChoose, startPreFA } from '../src/engine/preFA';
import { yearsWithTeam } from '../src/engine/txlog';
import { newLeague } from './lib/headless.mts';

const g: any = newLeague(44),
  P = g.db.P,
  mine = g.state.rosters[0].slice(0, 4) as number[];
mine.forEach(id => {
  Object.assign(P[id], { exp: g.Y, yrsWith: 4, rookieScale: false, tx: [] });
  delete P[id].opt;
  delete P[id].ext;
});
g.setState({ phase: 'draft', picks: [], pi: 0, preFA: null });
startPreFA(g);
const [kept, back, left, away] = mine;
preFAChoose(g, kept, 'resignFA');
[back, left, away].forEach(id => preFAChoose(g, id, 'let'));
preFAAcceptRecs(g, 0);
g.startFA();
[kept, back, left, away].forEach(id => assert(g.state.fa.includes(id), P[id].name + ' is a free agent'));
assert.equal(P[kept].birdTid, 0, 'his team kept its rights');
assert.equal(P[back].birdTid, null, 'his team gave up its rights');

const years = P[kept].yrsWith,
  sign = (id: number, tid: number, method: any) => {
    const s = g.state,
      box = { rosters: { ...s.rosters }, fa: s.fa.slice(), overseas: (s.overseas || []).slice(), cap: { ...s.cap } };
    applySigning(g, g.state, box, tid, P[id], { method, amt: 8, years: 1 } as any);
    g.setState({ rosters: box.rosters, fa: box.fa, cap: box.cap });
    return P[id].tx.at(-1).text as string;
  };
// He stays: on the mid-level, and after his team had given up its rights.
for (const [id, method] of [
  [kept, 'ntmle'],
  [back, 'cap'],
] as [number, string][]) {
  assert.match(sign(id, 0, method), /^Re-signed/, `${method}: signed by the team he played for`);
  assert.equal(P[id].yrsWith, years, `${method}: his years go on`);
  assert.equal(birdOf({ ...P[id], birdTid: 0 }, 0), 'full', `${method}: full Bird rights the next summer`);
  assert(yearsWithTeam(g, P[id], 0) > 0 && !P[id].leftAsFA);
}
// He leaves: a new start.
assert.match(sign(left, 1, 'cap'), /^Signed/);
assert.equal(P[left].yrsWith, 0, 'a new team, a new count');
assert.equal(P[left].leftAsFA, true);
// He sits out a season first: a new start with his old team too.
if (P[away].prior) P[away].prior.season -= 1;
assert.match(sign(away, 0, 'cap'), /^Signed/);
assert.equal(P[away].yrsWith, 0, 'a season without a team, a new count');
assert(
  mine.every(id => !P[id].prior),
  'a signing settles it',
);
console.log(
  `same team: ok (${years} years go on after a mid-level deal and after his rights were given up; leaving or a year out starts again)`,
);
