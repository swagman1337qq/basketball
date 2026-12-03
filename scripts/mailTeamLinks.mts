import assert from 'node:assert/strict';
import { createElement, isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { mailTeamLinks } from '../src/ui/mailTeamLinks';
import { Link } from '../src/ui/kit';
import { Game } from '../src/engine/Game';
import { MailboxScreen } from '../src/ui/screens/MailboxScreen';

const teams = [
  { tid: 0, region: 'Shared', name: 'Falcons', abbr: 'FAL' },
  { tid: 1, region: 'Shared', name: 'Owls', abbr: 'OWL' },
  { tid: 2, region: 'São Vale', name: 'Aces', abbr: 'SVA' },
];
const opened: number[] = [],
  link = mailTeamLinks(teams, tid => opened.push(tid));
const content = link(createElement('b', null, 'Shared Falcons, Owls, São Vale (SVA). Shared. NotFAL or FAL2.'));
const html = renderToStaticMarkup(content);
assert.equal(
  (html.match(/data-mail-team=/g) || []).length,
  4,
  'full names, nicknames, regions and abbreviations, never shared cities or partial words',
);
const click = (n: any) => {
  if (Array.isArray(n)) return n.forEach(click);
  if (!isValidElement(n)) return;
  if (n.type === Link) (n.props as any).onClick();
  else click((n.props as any).children);
};
click(content);
assert.deepEqual(opened, [0, 1, 2, 2]);
const playerLink = createElement(Link, { pid: 777, onClick() {}, children: 'Shared Falcons' });
assert.equal(link(playerLink), playerLink, 'existing player and coach links keep their own destination');
assert.equal(renderToStaticMarkup(link(createElement('a', { href: '#existing' }, 'Owls'))).includes('data-mail-team'), false);

const g = Game.create(553, [0]),
  t = g.state.teams[1],
  name = t.region + ' ' + t.name;
g.setState({
  screen: 'mail',
  mail: [{ id: 'team-link-test', seq: 1, season: g.Y, date: 'Jul 14, ' + g.Y, title: name + ' news', lines: [name + ' (' + t.abbr + ')'] }],
});
const mailBefore = JSON.stringify(g.state.mail);
for (const dense of [true, false]) {
  const vm: any = { dense, ctx: { gm: g, s: g.state, T: g.state.teams, open() {}, openTeam() {} }, inOffersV: { has: () => false } };
  const mail = renderToStaticMarkup(createElement(MailboxScreen, { vm }));
  assert.equal((mail.match(/data-mail-team="1"/g) || []).length, dense ? 4 : 3, 'both mailbox layouts link title and body');
}
assert.equal(JSON.stringify(g.state.mail), mailBefore, 'linking changes no stored mail');
console.log(
  'PASS: Mailbox team links, unambiguous aliases, whole-word matches, formatted text, existing profile links, both layouts and unchanged mail.',
);
