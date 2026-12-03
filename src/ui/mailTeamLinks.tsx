import { cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Link } from './kit';

// Mail contains both plain text and formatted fragments. Visit only text, leaving
// existing profile/action links intact. Shared city names must not pick a club at random.
export function mailTeamLinks(teams: { tid: number; region: string; name: string; abbr: string }[], open: (tid: number) => void) {
  const aliases = new Map<string, number>();
  for (const t of teams) {
    for (const name of new Set([t.region + ' ' + t.name, t.region, t.name, t.abbr])) {
      if (!name.trim()) continue;
      aliases.set(name, !aliases.has(name) || aliases.get(name) === t.tid ? t.tid : -1);
    }
  }
  const names = [...aliases.keys()].filter(n => aliases.get(n)! >= 0).sort((a, b) => b.length - a.length);
  const re = names.length
    ? new RegExp(
        '(?<![\\p{L}\\p{N}_])(' + names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}\\p{N}_])',
        'gu',
      )
    : null;
  const visit = (node: ReactNode): ReactNode => {
    if (typeof node === 'string') {
      if (!re) return node;
      const out: ReactNode[] = [];
      let from = 0;
      for (const match of node.matchAll(re)) {
        out.push(node.slice(from, match.index));
        const tid = aliases.get(match[0])!;
        out.push(
          <span key={match.index} data-mail-team={tid}>
            <Link
              browse
              onClick={() => open(tid)}
              style={{ whiteSpace: 'normal', maxWidth: 'none', overflow: 'visible', textOverflow: 'clip' }}
            >
              {match[0]}
            </Link>
          </span>,
        );
        from = match.index + match[0].length;
      }
      return from ? [...out, node.slice(from)] : node;
    }
    if (Array.isArray(node)) return node.map((child, i) => <Fragment key={i}>{visit(child)}</Fragment>);
    if (!isValidElement(node)) return node;
    const el = node as ReactElement<{ children?: ReactNode; onClick?: unknown }>;
    if (el.type === Link || el.type === 'button' || el.type === 'a' || el.props.onClick || el.props.children == null) return node;
    return cloneElement(el, {}, visit(el.props.children));
  };
  return visit;
}
