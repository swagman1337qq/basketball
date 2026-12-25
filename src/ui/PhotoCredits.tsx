import { useEffect, useState } from 'react';

// Who took the photos of the real players, coaches, general managers and owners (data/photoCredits.json: photo → [person,
// photographer, license, license page, source page]). The licenses ask for this wherever a photo is used, so Settings lists them all.
type Credit = [name: string, by: string, license: string, licenseUrl: string, page: string];
let loaded: Record<string, Credit> | null = null;
function useCredits(on: boolean) {
  const [credits, setCredits] = useState(loaded);
  useEffect(() => {
    if (on && !loaded)
      import('../data/photoCredits.json').then(
        m => setCredits((loaded = m.default as unknown as Record<string, Credit>)),
        () => {}, // offline before it was ever kept: no credits to show yet
      );
  }, [on]);
  return credits ?? loaded;
}

const out = { target: '_blank', rel: 'noreferrer', style: { color: 'inherit', textDecoration: 'underline' } } as const;

const License = ({ c }: { c: Credit }) =>
  c[3] ? (
    <a href={c[3]} {...out}>
      {c[2]}
    </a>
  ) : (
    <>{c[2]}</>
  );

export function PhotoCreditList() {
  const [open, setOpen] = useState(false),
    all = useCredits(open),
    rows = Object.values(all || {}).sort((a, b) => a[0].localeCompare(b[0]));
  return (
    <>
      <p style={{ margin: '0 0 8px' }}>
        Official headshots come from NBA.com. Alternative portraits, and some coaches, general managers and owners, come from Wikimedia
        Commons. Each of those photos is cropped to fit and shared under its photographer’s own license.
      </p>
      <button className="btn btn-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide the credits' : 'Show the credits'}
      </button>
      {open && !all && <p>Loading…</p>}
      {open && !!all && (
        <ul style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', maxHeight: 360, overflowY: 'auto', fontSize: '13px' }}>
          {rows.map(c => (
            <li key={c[0]} style={{ padding: '3px 0' }}>
              <a href={c[4]} {...out}>
                {c[0]}
              </a>
              : {c[1]}, <License c={c} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
