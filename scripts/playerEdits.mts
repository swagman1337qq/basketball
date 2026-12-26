// What you can change about how somebody looks and whom he plays for. A generated face can be shuffled, edited or replaced by your
// own picture, in every league; a real player or coach keeps his photo or gets your picture, never a drawn face. Edit player →
// Represents changes the country he plays for and nothing else about him.
// Run: npx tsx scripts/playerEdits.mts
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/edits-'));
try {
  await build({
    stdin: {
      contents: `
      export {Game} from './src/engine/Game'; export {loadRealRoster} from './src/engine/realRoster';
      export {mulberry32} from './src/engine/rng'; export {rerollPersonFace} from './src/engine/illustratedPortraits';
      export {buildView} from './src/ui/viewModel'; export {ProfileHeader} from './src/ui/modals/ProfileMain';
      export {GodPlayerEditor} from './src/ui/modals/GodPlayerEditor'; export {CoachProfile} from './src/ui/modals/CoachProfile';
      export {CoachFace} from './src/ui/CoachFace'; export * as edit from './src/ui/coachEditing';
      export {renderToString} from 'react-dom/server'; export {createElement} from 'react';
    `,
      resolveDir: process.cwd(),
      loader: 'tsx',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    jsx: 'automatic',
    loader: { '.css': 'empty', '.png': 'dataurl', '.webp': 'dataurl' },
    outfile: dir + '/bundle.mjs',
  });
  (globalThis as any).localStorage = { getItem: () => null, setItem() {} };
  const m: any = await import(pathToFileURL(dir + '/bundle.mjs').href),
    PIC = 'data:image/jpeg;base64,cGlj',
    FACE = ['Shuffle face', 'Edit face'];
  const league = (seed: number, real?: any) => {
      Math.random = m.mulberry32(seed);
      const g = m.Game.create(seed, [0], real ? { real } : {});
      g.setState({ gmSetup: false });
      return g;
    },
    view = (g: any) =>
      m.buildView(g, { current: null }, { saveId: 't', saveName: 't', saveStatus: 'Saved', onExit() {}, onSwitch() {}, onExport() {} }),
    draw = (type: any, props: any): string => m.renderToString(m.createElement(type, props)).replace(/<!--[\s\S]*?-->/g, ''),
    // The buttons about his looks, as they read on the page.
    looks = (html: string) =>
      [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)]
        .map(x => x[1].replace('🎲 ', ''))
        .filter(t => /face|portrait|upload|photo/i.test(t)),
    page = (g: any, p: any, type = m.ProfileHeader, god = false) => {
      g.setState({ modal: true, pid: p.id, ptab: 'overview', teamModal: null, listModal: null, god });
      return draw(type, { vm: view(g) });
    },
    coachPage = (g: any, c: any, god: boolean) => {
      g.setState({ modal: false, coachPid: c.id, coachTab: 'ov', god });
      return draw(m.CoachProfile, { vm: view(g) });
    },
    coachFace = (g: any, c: any) => draw(m.CoachFace, { gm: g, c, age: 50, size: 84 });

  const gen = league(7),
    real = league(3, await m.loadRealRoster()),
    all = (g: any): any[] => Object.values(g.db.P).filter((p: any) => p.r),
    one = (g: any, what: string, f: (p: any) => boolean) => {
      const p = all(g).find(f);
      assert.ok(p, 'the league has ' + what);
      return p;
    },
    on = (g: any) => new Set((Object.values(g.state.rosters) as number[][]).flat()),
    onReal = on(real),
    onGen = on(gen);

  // ── Players ──
  const made: [string, any, any][] = [
      ['a generated league’s player', gen, one(gen, 'players', p => onGen.has(p.id))],
      ['a generated league’s prospect', gen, one(gen, 'prospects', p => p.cls > gen.Y)],
      [
        'a generated free agent among real players',
        real,
        one(real, 'generated free agents', p => !p.rl && !p.cls && !p.retired && !onReal.has(p.id)),
      ],
      ['a generated prospect of the next class', real, one(real, 'a 2028 class', p => !p.rl && p.cls === real.Y + 1)],
      ['a generated retired player', real, one(real, 'retired players', p => !p.rl && p.retired)],
    ],
    true_: [string, any][] = [
      ['a real player', one(real, 'real players', p => p.rl && onReal.has(p.id))],
      ['a real free agent', one(real, 'real free agents', p => p.rl && !p.cls && !onReal.has(p.id))],
      ['a real prospect', one(real, 'real prospects', p => p.rl && p.cls === real.Y)],
    ];
  for (const [what, g, p] of made) {
    assert.deepEqual(looks(page(g, p)), [...FACE, 'Add portrait'], what);
    const god = page(g, p, m.GodPlayerEditor, true);
    assert.ok(looks(god).includes('Shuffle face') && god.includes('Upload JPG/PNG'), what + ', in God Mode');
    // Shuffling draws somebody else, and only that.
    const before = JSON.stringify(g.face(p.id)),
      him = structuredClone({ ...p, faceSeed: 0, faceX: 0 });
    m.rerollPersonFace(p, 12345);
    g.resetFace(p.id);
    assert.notEqual(JSON.stringify(g.face(p.id)), before, what + ': a new face');
    assert.deepEqual({ ...p, faceSeed: 0, faceX: 0 }, him, what + ': nothing else about him');
    assert.ok(!draw('div', { children: g.faceEl(p.id, -1) }).includes('<img'), what + ' is drawn, not a photo');
    // Your own picture shows, keeps the buttons, and goes with the save.
    p.faceImg = PIC;
    const html = page(g, p);
    assert.deepEqual(looks(html), [...FACE, 'Replace portrait', 'Remove upload'], what + ' with a picture');
    assert.ok(html.includes(PIC), what + ': the picture shows');
    delete p.faceImg;
  }
  for (const [what, p] of true_) {
    assert.deepEqual(looks(page(real, p)), ['Add portrait'], what + ' keeps his photo');
    assert.deepEqual(looks(page(real, p, m.GodPlayerEditor, true)), [], what + ', in God Mode');
    p.faceImg = PIC;
    assert.deepEqual(looks(page(real, p)), ['Replace portrait', 'Remove upload'], what + ' with a picture');
    delete p.faceImg;
  }

  // ── Coaches ──
  const coaches: any[] = Object.values(real.db.coaches),
    his = coaches.find(c => c.rl && c.nba),
    other = coaches.find(c => !c.rl && c.pid == null),
    { coachBioDraft, saveCoachBio, dropDrawnFace } = m.edit;
  assert.ok(his && other, 'the real league has real and generated coaches');
  for (const god of [false, true]) {
    assert.deepEqual(looks(coachPage(real, his, god)), ['Add portrait'], 'a real coach: God Mode ' + god);
    assert.deepEqual(
      looks(coachPage(real, other, god)),
      god ? ['Add portrait', 'Edit face', 'Shuffle face'] : ['Add portrait'],
      'a generated coach: God Mode ' + god,
    );
  }
  const photo = coachFace(real, his);
  assert.ok(photo.includes('/' + his.nba + '.png'), 'a real coach has his photo');
  assert.equal(saveCoachBio(real, his.id, { ...coachBioDraft(real, his), race: 'white', fem: true, they: undefined }), '');
  assert.equal(coachFace(real, his), photo, 'editing his page leaves it');
  his.faceImg = PIC;
  assert.ok(coachFace(real, his).includes(PIC), 'your picture comes first');
  assert.deepEqual(looks(coachPage(real, his, true)), ['Replace portrait', 'Remove upload']);
  const again = m.Game.load(JSON.parse(JSON.stringify(real.toSave())));
  assert.ok(coachFace(again, again.db.coaches[his.id]).includes(PIC), 'and it is saved');
  delete his.faceImg;
  // One who was given a drawn face before keeps it until you ask for the photo.
  m.rerollPersonFace(his, 77, 'staff');
  assert.notEqual(coachFace(real, his), photo);
  assert.deepEqual(looks(coachPage(real, his, true)), ['Add portrait', 'Back to the photo']);
  const opened = coachBioDraft(real, his); // the editor was open all along
  dropDrawnFace(his);
  assert.equal(coachFace(real, his), photo);
  assert.equal(saveCoachBio(real, his.id, { ...opened, amt: 9 }), '');
  assert.equal(coachFace(real, his), photo, 'saving something else doesn’t bring the drawn face back');
  // A generated coach: the face you make takes a picture's place; anything else you edit leaves the picture.
  other.faceImg = PIC;
  assert.equal(saveCoachBio(real, other.id, { ...coachBioDraft(real, other), rep: 60 }), '');
  assert.ok(coachFace(real, other).includes(PIC));
  assert.equal(saveCoachBio(real, other.id, { ...coachBioDraft(real, other), faceSeed: 4321 }), '');
  assert.ok(!other.faceImg && !coachFace(real, other).includes(PIC), 'his new face shows');
  // A player keeps the picture you gave him when he becomes a coach.
  const old = made[0][2];
  old.faceImg = PIC;
  const him2 = { id: 1, pid: old.id, fem: false, race: old.race };
  assert.ok(coachFace(gen, him2).includes(PIC));
  assert.ok(coachFace(gen, { ...him2, bioFace: true }).includes(PIC), 'also after an edit of his age');
  assert.ok(!coachFace(gen, { ...him2, bioFace: true, faceSeed: 9 }).includes(PIC), 'until he gets a face of his own');
  delete old.faceImg;

  // ── Represents ──
  const rest = ({ rep, elig, ...x }: any) => structuredClone(x),
    codes = (p: any) => p.elig.map((e: any) => e.c);
  for (const [what, g, p] of [
    ...made,
    ...true_.map(([w, q]): [string, any, any] => [w, real, q]),
    ['a college player', gen, one(gen, 'college players', q => q.from?.lg === 'NCAA' && q.born === 'US' && q.rep === 'US')],
  ] as [string, any, any][]) {
    g.setState({ modal: true, pid: p.id, ptab: 'edit', god: true });
    const pick = (code: string) => view(g).pl.ed.setRep({ target: { value: code } }),
      him = rest(p),
      rep = p.rep,
      elig = structuredClone(p.elig),
      two = ['CN', 'BR', 'SE'].filter(c => !codes(p).includes(c));
    pick(two[0]);
    assert.equal(p.rep, two[0], what + ' plays for the country you pick');
    assert.deepEqual(rest(p), him, what + ' keeps his name, look, heritage, hometown, college and everything else');
    assert.deepEqual(codes(p), [two[0], ...elig.map((e: any) => e.c)], what + ' is eligible for it, and still for the others');
    pick(two[1]);
    assert.ok(p.rep === two[1] && !codes(p).includes(two[0]), what + ': a country he only got from this list goes with it');
    pick(rep);
    assert.deepEqual([p.rep, p.elig], [rep, elig], what + ' is back where he was');
    assert.deepEqual(rest(p), him);
    // One you gave him yourself under Eligible for stays, whoever he plays for.
    p.elig = [...elig, { c: two[0], why: 'naturalized', manual: true }];
    pick(two[0]);
    pick(rep);
    assert.ok(codes(p).includes(two[0]), what + ': the country you added yourself stays');
    p.elig = elig;
  }
  const p = made[0][2],
    ed = () => view(gen).pl.ed;
  gen.setState({ modal: true, pid: p.id, ptab: 'edit', god: true });
  assert.deepEqual(ed().repSkip, ['XN'], 'the tribal nations have no team of their own: not on the list');
  for (let i = 0; i < 300; i++) ed().randRep();
  assert.ok(p.rep !== 'XN' && codes(p).includes(p.rep) && p.elig.filter((e: any) => e.viaRep).length <= 1, 'the dice');
  const back = m.Game.load(JSON.parse(JSON.stringify(gen.toSave())));
  assert.deepEqual([back.db.P[p.id].rep, back.db.P[p.id].elig, back.db.P[p.id].city], [p.rep, p.elig, p.city], 'and it is saved');
  console.log('ok: face buttons for ' + made.length + ' generated and ' + true_.length + ' real kinds of players, coaches, Represents');
} finally {
  await rm(dir, { recursive: true, force: true });
}
