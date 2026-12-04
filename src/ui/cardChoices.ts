import type { CardRow } from '../db/cards';
import { PRESET_CARDS } from '../engine/playerCard';
import { lastOf } from './sortable';

const compare = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const text = (value: unknown) => String(value ?? '').trim();
const surname = (card: any) => text(card.last) || lastOf({ name: text(card.name), familyFirst: card.familyFirst });

// Display names only. Stored identities, custom labels and stable preset IDs
// remain intact; the editor can still save or export its original card.
export function cardTitle(card: any): string {
  const name = text(card.name) || [text(card.first), text(card.last)].filter(Boolean).join(' '),
    label = text(card.label) || name || 'Untitled card',
    last = surname({ ...card, name });
  if (!name || !last) return label;
  let other = text(card.first);
  if (name === last) other = '';
  else if (name.endsWith(' ' + last)) other = name.slice(0, -(last.length + 1));
  else if (name.startsWith(last + ' ')) other = name.slice(last.length + 1);
  else {
    const at = name.lastIndexOf(' ' + last + ' ');
    if (at >= 0) other = (name.slice(0, at) + name.slice(at + last.length + 1)).trim();
  }
  const reversed = last + (other ? ', ' + other : '');
  if (label.startsWith(reversed)) return label;
  return label.startsWith(name) ? reversed + label.slice(name.length) : reversed + ' — ' + label;
}

export type CardChoice = {
  key: string;
  savedId?: string;
  card: any;
  title: string;
};

const presets = PRESET_CARDS.map(({ label, card }, index) => ({
  id: 'preset' + index,
  key: 'ready:' + index,
  card: { ...card, label },
}));
const originals = new Map(presets.map(row => [row.id, JSON.stringify(row.card)]));
const order = (a: CardChoice, b: CardChoice) =>
  compare.compare(surname(a.card), surname(b.card)) ||
  compare.compare(text(a.card.first) || text(a.card.name), text(b.card.first) || text(b.card.name)) ||
  compare.compare(a.title, b.title) ||
  compare.compare(a.key, b.key);

export function cardChoices(saved: CardRow[]) {
  const unchanged = new Set(saved.filter(row => originals.get(row.id) === JSON.stringify(row.card)).map(row => row.id));
  return {
    ready: presets
      .map(row => ({ key: row.key, savedId: unchanged.has(row.id) ? row.id : undefined, card: row.card, title: cardTitle(row.card) }))
      .sort(order),
    saved: saved
      .filter(row => !unchanged.has(row.id))
      .map(row => ({ key: 'saved:' + row.id, savedId: row.id, card: row.card, title: cardTitle(row.card) }))
      .sort(order),
  };
}
