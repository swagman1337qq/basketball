// Mail stops the sim (2026-12-05, Game.mailWaiting): by default only mail that needs an answer holds the game;
// Settings can make every message stop it, or none.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { mulberry32 } from '../src/engine/rng';

Math.random = mulberry32(77);
const g: any = Game.create(77, [0]);
g.setState({ gmSetup: false, mailRead: g.state.mailSeq || 0, letterUnread: null, notices: [] });
const seq0 = g.state.mailSeq || 0;
const news = { id: 'n1', title: 'Coach fired mid-season: somewhere', lines: [], tone: 'info', seq: seq0 + 1 },
  offer = { id: 'n2', title: 'Trade offer', lines: [], tone: 'info', offerId: 'o1', seq: seq0 + 2 };
const at = (mailStop: any, mail: any[], extra: any = {}) =>
  g.mailWaiting({ ...g.state, mailStop, mail, mailSeq: seq0 + mail.length, ...extra });
// News alone: holds only with "All mail".
assert.equal(at(undefined, [news]), 0, 'news does not stop the sim by default');
assert.equal(at('all', [news]), 1, 'news stops it with All mail');
assert.equal(at('none', [news]), 0);
// A live trade offer holds by default; one that has expired does not.
const live = { inOffers: [{ id: 'o1' }] };
assert.equal(at(undefined, [offer, news], live), 1, 'a live trade offer stops the sim');
assert.equal(at(undefined, [offer, news], { inOffers: [] }), 0, 'an expired offer does not');
assert.equal(at('all', [offer, news], live), 2);
assert.equal(at('none', [offer, news], live), 0, 'Nothing: no mail stops the sim');
// The owner's letter stops it unless the setting is Nothing.
assert.equal(at(undefined, [], { letterUnread: g.Y }), 1);
assert.equal(at('none', [], { letterUnread: g.Y }), 0);
// Read mail never holds.
assert.equal(at('all', [offer, news], { ...live, mailRead: seq0 + 2 }), 0);
// A sim with only news waiting runs on.
g.setState({ notices: [{ id: 'x1', title: 'League news', lines: [], tone: 'info' }] });
assert.ok((g.state.mailSeq || 0) > (g.state.mailRead || 0), 'the news is unread');
const d0 = g.state.day;
await g.sim(2);
assert.ok(g.state.day > d0, 'the sim ran past unread news');
console.log('mailStops: ok');
