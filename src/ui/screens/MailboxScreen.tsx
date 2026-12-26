// The Mailbox: everything that crossed your desk, newest first, so nothing is lost when several days
// are simmed at once. Every pop-up (s.mail, archived by Game.setState): trade offers (with whether each
// is still on the table), signings, offer outcomes, options and the rest; your owner's year-end letters;
// offer sheets on your restricted free agents (match or decline right here); every move made by players
// on your shortlists; players asking for a trade (shop him from here); GM moves (gmMoves.ts: you take a team over; another team
// lets its GM go, and you apply from here); and this season's and last season's retirements (the notable ones one by one).
// Any player's name in a message is a link to his profile (kit.ts linkNames).
import { useEffect, useState, type ReactNode } from 'react';
import type { VM } from '../vm';
import { Link, linkNames, muted } from '../kit';
import { answerAgentCall, answerOfferSheet, callFits } from '../../engine/cbaFlow';
import { fmtMoney } from '../../engine/capModel';
import { DAY } from '../../engine/cba';
import { applyForJob, reputation, resolveInbox } from '../../engine/frontOffice';
import { isOverseas } from '../../engine/overseas';
import { jobState, type JobState } from '../../engine/gmMoves';
import { mailTeamLinks } from '../mailTeamLinks';

type Kind = 'agent' | 'request' | 'trade' | 'owner' | 'job' | 'league' | 'sheet' | 'shortlist' | 'retire' | 'update';
interface Item {
  key: string;
  kind: Kind;
  tag?: string; // in place of its kind's
  ms: number;
  date: string;
  title: ReactNode;
  lines: ReactNode[];
  pids?: number[];
  actions?: { label: string; go: () => void; primary?: boolean }[];
  status?: [string, string];
  isNew?: boolean;
}
const KINDS: [Kind | 'all', string][] = [
  ['all', 'Everything'],
  ['agent', 'Agent calls'],
  ['request', 'Trade requests'],
  ['trade', 'Trade offers'],
  ['owner', 'Owner'],
  ['job', 'GM moves'],
  ['league', 'League office'],
  ['sheet', 'Offer sheets'],
  ['shortlist', 'Shortlist moves'],
  ['retire', 'Retirements'],
  ['update', 'Other updates'],
];
const TAG: Record<Kind, string> = {
  agent: 'Agent call',
  request: 'Trade request',
  trade: 'Trade offer',
  owner: 'Owner',
  job: 'GM move',
  league: 'League office',
  sheet: 'Offer sheet',
  shortlist: 'Shortlist',
  retire: 'Retirement',
  update: 'Update',
};
const tagOf = (x: { kind: Kind; tag?: string }) => x.tag || TAG[x.kind];
// Mail search: a message's words as plain text (its kind, date, title, lines, status and the players in it), with
// accents and case folded, so "garcia" finds "García".
const fold = (x: string) =>
  x
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const plain = (n: any): string =>
  n == null || typeof n === 'boolean'
    ? ''
    : typeof n === 'string' || typeof n === 'number'
      ? String(n)
      : Array.isArray(n)
        ? n.map(plain).join(' ')
        : n.props
          ? plain(n.props.children)
          : '';
export const textOfItem = (
  x: { kind: Kind; tag?: string; date: string; title: ReactNode; lines: ReactNode[]; status?: [string, string]; pids?: number[] },
  P: any,
) =>
  [tagOf(x), x.date, plain(x.title), ...x.lines.map(plain), x.status?.[0] || '', ...(x.pids || []).map(id => P[id]?.name || '')].join(
    ' \n ',
  );
// A mail about a GM's job: where it stands (gmMoves.ts jobState), what you can do, and the answer if you applied.
const JOB: Record<JobState, { status: [string, string]; line: string }> = {
  open: { status: ['Job open', 'var(--accent-ink)'], line: 'You can apply until opening night.' },
  offer: {
    status: ['They want you', 'var(--gm-good)'],
    line: 'Their offer is on your Career page until opening night: pick the years and the pay there.',
  },
  declined: { status: ['Turned you down', 'var(--gm-bad)'], line: 'You applied, and they decided to go in another direction.' },
  yours: { status: ['Your team', 'var(--gm-good)'], line: 'You run this team now.' },
  closed: { status: ['Closed', 'var(--color-neutral-600)'], line: 'The job isn’t open anymore.' },
};
// "Experience: General manager, 16 years in front offices", the label (one or two words) in bold.
const labeled = (l: string): ReactNode => {
  const [, k, v] = /^([A-Z][a-z]+(?: [a-z]+)?): (.+)$/.exec(l) || [];
  return k ? (
    <>
      <b>{k}:</b> {v}
    </>
  ) : (
    l
  );
};
// A message's lines. "• …" is an item of a list, "Denver gets:" the heading of one.
const isItem = (l: ReactNode): l is string => typeof l === 'string' && l.startsWith('• '),
  isHead = (l: ReactNode) => typeof l === 'string' && l.endsWith(' gets:');
const lineRows = (lines: ReactNode[], lk: (l: ReactNode) => ReactNode) => (
  <div style={{ fontSize: '13px', lineHeight: 1.5 }}>
    {lines.map((l, i) =>
      isItem(l) ? (
        <div key={i} style={{ display: 'flex', gap: 7 }}>
          <span aria-hidden="true">•</span>
          <div style={{ minWidth: 0 }}>{lk(l.slice(2))}</div>
        </div>
      ) : (
        <div key={i} style={{ fontWeight: isHead(l) ? 600 : undefined, marginTop: isHead(l) || (i && isItem(lines[i - 1])) ? 6 : 0 }}>
          {lk(l)}
        </div>
      ),
    )}
  </div>
);
const when = (d: string, season: number) => {
  const t = Date.parse(d);
  return isFinite(t) ? t : Date.parse('Jul 1, ' + season);
};

export function MailboxScreen({ vm }: { vm: VM }) {
  const { gm, s, T, open, openTeam } = vm.ctx,
    P = gm.db.P,
    Y = gm.Y;
  const [kind, setKind] = useState<Kind | 'all'>(() => s.mailKind || 'all');
  // Opened for one kind of message (the phase bar's Answer offer sheets / Answer agent calls, 2026-12-05): show that
  // kind, its newest message open, then forget the request so a later visit starts on Everything.
  useEffect(() => {
    if (!s.mailKind) return;
    setKind(s.mailKind);
    setSel(null);
    gm.setState({ mailKind: null });
  }, [s.mailKind]);
  const [q, setQ] = useState(''); // search: any message whose words contain these letters (2026-11-28)
  const [readTo] = useState<number>(() => s.mailRead || 0); // what was new when you opened the Mailbox stays marked
  const [sel, setSel] = useState<string | null>(null); // Hadrian's Lover: the message open in the right-hand pane
  useEffect(() => {
    if ((s.mailSeq || 0) > (s.mailRead || 0)) gm.setState({ mailRead: s.mailSeq || 0 });
  }, [s.mailSeq]);
  const abbr = (tid?: number) => (tid != null && T[tid] ? T[tid].abbr : '—'),
    items: Item[] = [];

  // Pop-ups, archived.
  for (const m of s.mail || []) {
    if (m.inboxItem) {
      const tid = m.inboxTid,
        club = gm.clubOf(s, tid),
        live = club?.inbox?.find((x: any) => x.mailId === m.id),
        x = live || m.inboxItem,
        owner = ['sale', 'mandate', 'firesale'].includes(x.kind),
        pending = !x.done && !!live,
        choice = x.options?.find((o: any) => o.k === x.choice)?.label,
        resolved = { met: 'Payroll target met', failed: 'Payroll target missed', expired: 'Expired', void: 'Voided' }[x.resolved as string];
      items.push({
        key: 'm' + m.id,
        kind: owner ? 'owner' : 'update',
        ms: when(m.date, m.season),
        date: m.date,
        title: m.title,
        lines: [
          ...(s.managed.length > 1 ? [T[tid] ? T[tid].region + ' ' + T[tid].name : abbr(tid)] : []),
          ...(m.lines || []),
          ...(x.kind === 'mandate'
            ? [
                'Deadline ' +
                  (x.deadline === 'opening' ? 'opening night' : gm.fmtS(x.deadline)) +
                  ' · payroll must be under ' +
                  fmtMoney(x.target),
              ]
            : []),
        ],
        pids: m.pids,
        isNew: (m.seq || 0) > readTo,
        status: resolved
          ? [resolved, 'var(--color-neutral-600)']
          : pending
            ? ['Waiting on you', 'var(--accent-ink)']
            : x.kind === 'mandate' && !x.resolved
              ? ['Active mandate', 'var(--accent-ink)']
              : [choice ? 'Answered — ' + choice : 'Update', 'var(--color-neutral-600)'],
        actions: pending
          ? (x.options || []).map((o: any) => ({
              label: o.label,
              primary: o.k === 'yes' || o.k === 'ok',
              go: () => resolveInbox(gm, x.id, o.k, tid, m.id),
            }))
          : owner && club
            ? [
                {
                  label: 'View owner',
                  go: () => {
                    gm.switchTeam(tid);
                    gm.setState({ screen: 'owner' });
                  },
                },
              ]
            : [],
      });
      continue;
    }
    if (m.callId) {
      // an agent's last call on one of your free agents: answer it here while it's open
      const c = (s.agentCalls || []).find((x: any) => x.id === m.callId),
        p = c ? P[c.pid] : null;
      items.push({
        key: 'm' + m.id,
        kind: 'agent',
        ms: when(m.date, m.season),
        date: m.date,
        title: m.title,
        lines: m.lines || [],
        pids: m.pids,
        isNew: (m.seq || 0) > readTo || !!c,
        status: c ? ['Waiting on you', 'var(--accent-ink)'] : ['Answered', 'var(--color-neutral-600)'],
        actions:
          c && p
            ? [
                {
                  label: 'Keep him: ' + fmtMoney(c.ask.amt) + ' × ' + c.ask.years + (callFits(gm, s, c) ? '' : ' (doesn’t fit your cap)'),
                  primary: true,
                  go: () => answerAgentCall(gm, c.id, true),
                },
                { label: 'Let him go', go: () => answerAgentCall(gm, c.id, false) },
              ]
            : [],
      });
      continue;
    }
    if (m.reqPid != null) {
      // a player asking out (tradeRequests.ts): shop him to the teams he named, or meet his price
      const p = P[m.reqPid],
        r = p?.treq,
        open1 = r?.status === 'open' && r.season === m.season,
        mineNow = open1 && r.tid === s.me && (s.rosters[s.me] || []).includes(p.id);
      const st: [string, string] | undefined =
        !r || r.season !== m.season
          ? undefined
          : r.status === 'open'
            ? ['Waiting on you', 'var(--accent-ink)']
            : r.status === 'traded'
              ? ['Traded' + (r.by != null && r.by >= 0 ? ' to ' + abbr(r.by) : ''), 'var(--color-neutral-600)']
              : r.status === 'extended'
                ? ['Extended', 'var(--gm-good)']
                : ['You kept him', 'var(--gm-bad)'];
      items.push({
        key: 'm' + m.id,
        kind: 'request',
        ms: when(m.date, m.season),
        date: m.date,
        title: m.title,
        lines: m.lines || [],
        pids: m.pids,
        isNew: (m.seq || 0) > readTo,
        status: st,
        actions: !mineNow
          ? []
          : [
              ...(r.cause === 'ext'
                ? [
                    {
                      label: 'Open his contract',
                      primary: true,
                      go: () => {
                        open(p.id);
                        gm.setState({ ptab: 'contract' });
                      },
                    },
                  ]
                : []),
              ...(gm.state.day < gm.ruleSlot(DAY.TRADE_DEADLINE)
                ? r.teams.map((t: number, i: number) => ({
                    label: 'Shop him to ' + abbr(t),
                    primary: i === 0 && r.cause !== 'ext',
                    go: () =>
                      gm.setState({
                        modal: false,
                        teamModal: null,
                        screen: 'trade',
                        tTid: t,
                        tMine: [p.id],
                        tTheirs: [],
                        tkMine: [],
                        tkTheirs: [],
                        tMsg: null,
                      }),
                  }))
                : []),
            ],
      });
      continue;
    }
    if (m.jobTid != null) {
      const at = jobState(gm, s, m);
      items.push({
        key: 'm' + m.id,
        kind: 'job',
        ms: when(m.date, m.season),
        date: m.date,
        title: m.title,
        lines: [
          ...(m.lines || []).map(labeled),
          JOB[at].line + (at === 'open' ? ' Your reputation is ' + reputation(s) + ' out of 100.' : ''),
        ],
        pids: m.pids,
        isNew: (m.seq || 0) > readTo,
        status: JOB[at].status,
        actions:
          at === 'open'
            ? [{ label: 'Apply for the job', primary: true, go: () => applyForJob(gm, m.jobTid) }]
            : at === 'offer'
              ? [{ label: 'See their offer', primary: true, go: () => gm.setState({ screen: 'career' }) }]
              : [],
      });
      continue;
    }
    const live = m.offerId ? vm.inOffersV.has(m.offerId) : false;
    items.push({
      key: 'm' + m.id,
      kind: m.offerId ? 'trade' : m.league ? 'league' : m.move ? 'job' : 'update',
      tag: m.tag,
      ms: when(m.date, m.season),
      date: m.date,
      title: m.title,
      lines: m.move ? (m.lines || []).map(labeled) : m.lines || [],
      pids: m.pids,
      isNew: (m.seq || 0) > readTo,
      ...(m.offerId
        ? {
            status: live
              ? (['On the table', 'var(--gm-good)'] as [string, string])
              : (['No longer on the table', 'var(--color-neutral-600)'] as [string, string]),
            actions: live ? [{ label: 'View trade offer', go: () => vm.inOffersV.openId(m.offerId), primary: true }] : [],
          }
        : {}),
    });
  }
  // The owner's year-end letters.
  Object.keys(s.letters || {})
    .map(Number)
    .forEach(y =>
      items.push({
        key: 'l' + y,
        kind: 'owner',
        ms: Date.parse('Jun 20, ' + y),
        date: 'Jun ' + y,
        title: 'Your owner’s letter on the ' + (y - 1) + '–' + String(y).slice(2) + ' season',
        lines: ['The year-end review: how the season went, what the owner thinks of your work, and what comes next.'],
        isNew: s.letterUnread === y,
        status: s.letterUnread === y ? ['Unread', 'var(--accent-ink)'] : undefined,
        actions: [
          {
            label: 'Read the letter',
            primary: s.letterUnread === y,
            go: () => gm.setState((st: any) => ({ letterOpen: y, letterUnread: st.letterUnread === y ? null : st.letterUnread })),
          },
        ],
      }),
    );
  // Offer sheets on your restricted free agents.
  (s.offerSheets || [])
    .filter((o: any) => s.managed.includes(o.to) && P[o.pid])
    .forEach((o: any) => {
      const p = P[o.pid];
      items.push({
        key: 's' + o.id,
        kind: 'sheet',
        ms: Number.MAX_SAFE_INTEGER,
        date: 'Now',
        /* waiting on you: always on top (Date.now() was the real clock, below every in-game date from 2027 on) */ isNew: true,
        pids: [p.id],
        title: p.name + ' signed an offer sheet with the ' + T[o.from].region + ' ' + T[o.from].name,
        lines: [
          fmtMoney(o.terms.amt) +
            ' × ' +
            o.terms.years +
            ' years' +
            (o.terms.opt ? ', ' + o.terms.opt + ' option' : '') +
            '. Match with Bird rights and he stays on those exact terms; decline and he leaves.',
          ...(s.offerMsg
            ? [
                <span key="e" style={{ color: 'var(--gm-bad)' }}>
                  {s.offerMsg}
                </span>,
              ]
            : []),
        ],
        status: ['Waiting on you', 'var(--accent-ink)'],
        actions: [
          { label: 'Match', primary: true, go: () => answerOfferSheet(gm, o.id, true) },
          { label: 'Decline', go: () => answerOfferSheet(gm, o.id, false) },
        ],
      });
    });
  // Moves by players on your shortlists (this season and last).
  const listed = new Map<number, string[]>();
  (s.lists || []).forEach((l: any) => l.ids.forEach((id: number) => listed.set(id, [...(listed.get(id) || []), l.name])));
  const txText = (e: any) =>
    e.text ||
    (e.k === 'trade'
      ? 'Traded from ' + abbr(e.from) + ' to ' + abbr(e.to)
      : e.k === 'expansion'
        ? 'Taken by ' + abbr(e.to) + ' in the expansion draft'
        : e.k === 'draft'
          ? 'Drafted No. ' + e.n + ' by ' + abbr(e.tid)
          : e.k);
  listed.forEach((lists, id) => {
    const p = P[id];
    if (!p) return;
    (p.tx || []).forEach((e: any, i: number) => {
      if (e.season < Y - 1 || e.k === 'god') return;
      items.push({
        key: 'x' + id + '-' + i,
        kind: 'shortlist',
        ms: when(e.date, e.season) + i,
        date: e.date,
        pids: [id],
        title: (
          <>
            <Link pid={id} onClick={() => open(id)}>
              {p.name}
            </Link>
            : {txText(e)}
          </>
        ),
        lines: [
          <span key="l" style={muted}>
            On your shortlist{lists.length > 1 ? 's' : ''}: {lists.join(', ')}
          </span>,
        ],
      });
    });
  });
  // Retirements: this season's and last season's; the notable ones (55+, yours, shortlisted) one by one, the rest together.
  const recent = (Object.values(P) as any[]).filter(p => p.retired && !p.retired.legacy && p.retired.season >= Y - 1);
  const mine = (p: any) =>
    s.managed.includes(p.retired.tid) || (p.stats || []).some((r: any) => s.managed.includes(r.tid) && r.season === p.retired.season);
  const notable = (p: any) => p.ovr >= 55 || listed.has(p.id) || mine(p) || (s.hof || []).some((h: any) => h.pid === p.id);
  const rDate = (p: any) =>
    (p.tx || [])
      .slice()
      .reverse()
      .find((e: any) => e.k === 'retire' || e.k === 'abroad')?.date || 'Jun ' + p.retired.season;
  recent.filter(notable).forEach(p => {
    const yrs = new Set((p.stats || []).filter((r: any) => !r.po).map((r: any) => r.season)).size;
    items.push({
      key: 'r' + p.id,
      kind: 'retire',
      tag: isOverseas(p) ? 'Overseas' : undefined,
      ms: when(rDate(p), p.retired.season),
      date: rDate(p),
      pids: [p.id],
      title: (
        <>
          <Link pid={p.id} onClick={() => open(p.id)}>
            {p.name}
          </Link>{' '}
          {p.retired.why === 'Retired' ? 'retired' : isOverseas(p) ? 'went overseas' : p.retired.why.toLowerCase()} at {p.retired.age}
        </>
      ),
      lines: [
        p.pos +
          ' · ' +
          p.ovr +
          ' overall' +
          (yrs ? ' · ' + yrs + ' season' + (yrs === 1 ? '' : 's') + ' in the league' : '') +
          (mine(p) ? ' · on your team' : listed.has(p.id) ? ' · on your shortlist' : ''),
      ],
    });
  });
  [Y, Y - 1].forEach(y => {
    const rest = recent.filter(p => p.retired.season === y && !notable(p)).sort((a, b) => b.ovr - a.ovr);
    if (!rest.length) return;
    items.push({
      key: 'rr' + y,
      kind: 'retire',
      ms: Date.parse('Jun 30, ' + y),
      date: 'Summer ' + y,
      title: rest.length + ' more player' + (rest.length === 1 ? '' : 's') + ' left the league in ' + y,
      lines: [
        <span key="n">
          {rest.slice(0, 25).map((p, i) => (
            <span key={p.id}>
              {i ? ', ' : ''}
              <Link pid={p.id} onClick={() => open(p.id)}>
                {p.name}
              </Link>{' '}
              <span style={muted}>
                ({p.ovr}, {p.retired.age})
              </span>
            </span>
          ))}
          {rest.length > 25 ? <span style={muted}> and {rest.length - 25} more</span> : null}
        </span>,
      ],
    });
  });

  items.sort((a, b) => b.ms - a.ms);
  // Coach names open coach profiles, without the player-only hover/identity attributes.
  const coaches = Object.values(gm.db.coaches || {}) as { id: number; name: string }[];
  const coachNames = new Map<string, number>();
  for (const c of coaches) {
    if (!c.name) continue;
    coachNames.set(c.name, coachNames.has(c.name) ? -1 : c.id);
  }
  const names = [...coachNames.keys()].filter(name => coachNames.get(name)! >= 0).sort((a, b) => b.length - a.length);
  const escCoach = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const coachPattern = names.length ? new RegExp('(' + names.map(escCoach).join('|') + ')', 'g') : null;
  const linkPeople = (n: ReactNode): ReactNode => {
    if (typeof n !== 'string') return n;
    if (!coachPattern) return linkNames(n, open, { P, revision: gm.saveVersion });
    return n.split(coachPattern).map((part, i) =>
      i % 2 ? (
        <Link
          key={i}
          onClick={() => gm.setState({ coachPid: coachNames.get(part)! })}
          style={{ textDecoration: 'underline', textDecorationColor: 'var(--color-divider)', textUnderlineOffset: '2px' }}
        >
          {part}
        </Link>
      ) : (
        <span key={i}>{linkNames(part, open, { P, revision: gm.saveVersion })}</span>
      ),
    );
  };
  const teamsInMail = mailTeamLinks(T, openTeam);
  const lk = (n: ReactNode): ReactNode => teamsInMail(linkPeople(n));
  const fq = fold(q.trim()),
    hits = fq ? items.filter(x => fold(textOfItem(x, P)).includes(fq)) : items;
  const shown = kind === 'all' ? hits : hits.filter(x => x.kind === kind),
    count = (k: Kind | 'all') => (k === 'all' ? hits.length : hits.filter(x => x.kind === k).length);
  const searchBox = (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
      <input
        className="input"
        type="search"
        value={q}
        onChange={e => {
          setQ(e.target.value);
          setSel(null);
        }}
        placeholder="Search your mail (a name, a team, any word)…"
        aria-label="Search your mail"
        data-mail-search
        style={{ width: 320, maxWidth: '100%', fontSize: '13px' }}
      />
      {fq && (
        <span style={{ ...muted, fontSize: '12.5px' }}>
          {hits.length} message{hits.length === 1 ? '' : 's'} with “{q.trim()}” <Link onClick={() => setQ('')}>Clear</Link>
        </span>
      )}
    </div>
  );
  const profiles = (x: Item) =>
    ['trade', 'update', 'league', 'agent', 'request'].includes(x.kind) &&
    (x.pids || []).some(id => P[id] && !P[id].gone) && (
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: '12px' }}>
        <span style={muted}>Profile:</span>
        {(x.pids || [])
          .filter(id => P[id] && !P[id].gone)
          .map(id => (
            <Link pid={id} key={id} onClick={() => open(id)}>
              {P[id].name}
            </Link>
          ))}
      </div>
    );
  const actionRow = (x: Item, size = '12px') =>
    !!x.actions?.length && (
      <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
        {x.actions.map(a => (
          <button
            key={a.label}
            className={a.primary ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ fontSize: size, padding: '3px 10px' }}
            onClick={a.go}
          >
            {a.label}
          </button>
        ))}
      </div>
    );
  if (vm.dense) {
    // Hadrian's Lover (Settings → Screen design): one line per message on the left, the open one in full on the right.
    const list = shown.slice(0, 300),
      cur = list.find(x => x.key === sel) || list[0],
      at = cur ? list.indexOf(cur) : -1,
      fresh = items.filter(x => x.isNew).length,
      yr = (String(gm.fmtS(s.day)).match(/\d{4}/) || [''])[0],
      shortDate = (d: string) => d.replace(/,? (\d{4})$/, (_m, y) => (y === yr ? '' : ' ’' + y.slice(2)));
    return (
      <>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 10, fontSize: '13px' }}>
          <span style={muted}>
            {fresh ? <b style={{ color: 'var(--accent-ink)' }}>{fresh} new</b> : 'Nothing new'} · {items.length} in all
          </span>
        </div>
        {searchBox}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {KINDS.filter(([k]) => k === 'all' || k === kind || count(k) > 0).map(([k, label]) => (
            <button
              key={k}
              onClick={() => {
                setKind(k);
                setSel(null);
              }}
              style={{
                all: 'unset',
                cursor: 'pointer',
                fontSize: '12.5px',
                padding: '3px 10px',
                borderRadius: 999,
                border: '1px solid ' + (kind === k ? 'var(--color-accent)' : 'var(--color-divider)'),
                background: kind === k ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : undefined,
                color: kind === k ? 'var(--color-accent-700)' : 'var(--color-text)',
                fontWeight: kind === k ? 600 : 400,
              }}
            >
              {label} <span style={{ opacity: 0.65, marginLeft: 3 }}>{count(k)}</span>
            </button>
          ))}
        </div>
        {!!s.offerMsg && <p style={{ color: 'var(--gm-bad)', margin: '0 0 10px' }}>{s.offerMsg}</p>}
        {!shown.length ? (
          <p style={{ ...muted, fontStyle: 'italic' }}>{fq ? 'No message has “' + q.trim() + '” in it.' : 'Nothing here yet.'}</p>
        ) : (
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div
              style={{
                flex: '1 1 440px',
                minWidth: 0,
                border: '1px solid var(--color-divider)',
                borderRadius: 'var(--radius-md)',
                maxHeight: '72vh',
                overflowY: 'auto',
              }}
            >
              {list.map((x, i) => {
                const on = x === cur;
                return (
                  <div
                    key={x.key}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSel(x.key)}
                    onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel(x.key))}
                    style={{
                      boxSizing: 'border-box',
                      width: '100%',
                      cursor: 'pointer',
                      display: 'flex',
                      flexWrap: 'wrap', // on a phone the title gets its own line
                      gap: '2px 8px',
                      alignItems: 'center',
                      padding: '6px 10px',
                      fontSize: '13px',
                      borderTop: i ? '1px solid var(--color-divider)' : undefined,
                      background: on
                        ? 'color-mix(in srgb, var(--color-accent) 12%, transparent)'
                        : i % 2
                          ? 'color-mix(in srgb, var(--color-text) 3%, transparent)'
                          : undefined,
                      boxShadow: on ? 'inset 3px 0 0 var(--color-accent)' : undefined,
                    }}
                  >
                    <span
                      style={{
                        flex: '0 0 7px',
                        height: 7,
                        marginRight: 1,
                        borderRadius: 99,
                        background: x.isNew ? 'var(--color-accent)' : 'transparent',
                      }}
                    />
                    <span style={{ ...muted, flex: '0 0 64px', fontSize: '12px', whiteSpace: 'nowrap', overflow: 'hidden' }} title={x.date}>
                      {shortDate(x.date)}
                    </span>
                    <span style={{ ...muted, flex: '0 0 92px', fontSize: '11.5px', whiteSpace: 'nowrap' }}>{tagOf(x)}</span>
                    <span
                      style={{
                        flex: '1 1 150px',
                        minWidth: 0,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        fontWeight: x.isNew ? 600 : 400,
                      }}
                    >
                      {lk(x.title)}
                    </span>
                    {x.status && (
                      <span style={{ marginLeft: 'auto', fontSize: '11.5px', fontWeight: 600, color: x.status[1], whiteSpace: 'nowrap' }}>
                        {x.status[0]}
                      </span>
                    )}
                  </div>
                );
              })}
              {shown.length > 300 && (
                <div style={{ ...muted, fontSize: '12px', padding: '6px 10px' }}>Showing the newest 300 of {shown.length}.</div>
              )}
            </div>
            {cur && (
              <div className="card" style={{ flex: '1 1 380px', minWidth: 0, padding: '14px 16px', gap: 6, position: 'sticky', top: 12 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap', fontSize: '11.5px', ...muted }}>
                  <span style={{ letterSpacing: '.06em', textTransform: 'uppercase', fontWeight: 600 }}>{tagOf(cur)}</span>
                  <span>{cur.date}</span>
                  {cur.isNew && <b style={{ color: 'var(--accent-ink)' }}>New</b>}
                  {cur.status && <b style={{ marginLeft: 'auto', color: cur.status[1] }}>{cur.status[0]}</b>}
                </div>
                <div style={{ fontWeight: 600, fontSize: '15px' }}>{lk(cur.title)}</div>
                {cur.lines.length > 0 && lineRows(cur.lines, lk)}
                {profiles(cur)}
                {actionRow(cur, '12.5px')}
                {at < list.length - 1 && (
                  <button
                    className="btn btn-ghost"
                    onClick={() => setSel(list[at + 1].key)}
                    style={{ alignSelf: 'flex-end', fontSize: '12.5px', marginTop: 6 }}
                  >
                    Next message →
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        <p style={{ ...muted, fontSize: '12px', marginTop: 12 }}>
          Every pop-up lands here (the last 250). Add players to a shortlist (on their profile) to follow their moves here.
        </p>
      </>
    );
  }
  return (
    <>
      {searchBox}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {KINDS.map(([k, label]) => (
          <button
            key={k}
            className={kind === k ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ fontSize: '12.5px' }}
            onClick={() => setKind(k)}
          >
            {label} · {count(k)}
          </button>
        ))}
      </div>
      {!!s.offerMsg && <p style={{ color: 'var(--gm-bad)', margin: '0 0 10px' }}>{s.offerMsg}</p>}
      {!shown.length && (
        <p style={{ ...muted, fontStyle: 'italic' }}>{fq ? 'No message has “' + q.trim() + '” in it.' : 'Nothing here yet.'}</p>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {shown.slice(0, 200).map(x => (
          <div
            key={x.key}
            className="card"
            style={{ padding: '10px 14px', gap: 4, borderLeft: '3px solid ' + (x.isNew ? 'var(--color-accent)' : 'var(--color-divider)') }}
          >
            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap', fontSize: '11.5px', ...muted }}>
              <span style={{ letterSpacing: '.06em', textTransform: 'uppercase', fontWeight: 600 }}>{tagOf(x)}</span>
              <span>{x.date}</span>
              {x.isNew && <b style={{ color: 'var(--accent-ink)' }}>New</b>}
              {x.status && <b style={{ marginLeft: 'auto', color: x.status[1] }}>{x.status[0]}</b>}
            </div>
            <div style={{ fontWeight: 600 }}>{lk(x.title)}</div>
            {x.lines.length > 0 && lineRows(x.lines, lk)}
            {profiles(x)}
            {actionRow(x)}
          </div>
        ))}
      </div>
      {shown.length > 200 && <p style={{ ...muted, fontSize: '12px' }}>Showing the newest 200 of {shown.length}.</p>}
      <p style={{ ...muted, fontSize: '12px', marginTop: 12 }}>
        Every pop-up lands here too (the last 250), with trade offers marked as still on the table or not. Add players to a shortlist (on
        their profile) to follow their moves here.
      </p>
    </>
  );
}
