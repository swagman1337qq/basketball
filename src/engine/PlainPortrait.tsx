import { useState } from 'react';
import nbaIds from '../data/nbaPortraitIds.json';

// The snapshot uses names as its photo keys. Never build an external URL from text in a save.
const ids = new Map(Object.entries(nbaIds));
// NBA.com returned the same generic image for all three. Keep their individual local photos.
const placeholders = new Set([1643022, 1643563, 1643539]);
export function officialHeadshot(name: string) {
  const id = ids.get(name);
  return id && !placeholders.has(id) ? 'https://cdn.nba.com/headshots/nba/latest/260x190/' + id + '.png' : undefined;
}

// The key in Game.faceEl changes with the player, so one failed URL never hides the next player's headshot.
export function OfficialPortrait({ url, ph }: { url: string; ph?: string }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  // A slow connection can leave a request pending for a long time. Keep the local face visible until the swap.
  return (
    <span style={{ position: 'relative', display: 'block', width: '100%', height: '100%' }}>
      {status !== 'ready' && (ph ? <RealPortrait ph={ph} /> : <PlainPortrait />)}
      {status !== 'failed' && (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('failed')}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: status === 'ready' ? 1 : 0,
            display: 'block',
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: '50% 50%',
            background: 'radial-gradient(ellipse at 50% 96%, #46596a, #232d38)',
            paddingTop: '4%',
            boxSizing: 'border-box',
          }}
        />
      )}
    </span>
  );
}

// The portrait of a real player (p.rl, engine/realRoster.ts): his photo (public/faces, p.photo) when there is one free to use,
// otherwise a plain grey figure, bald and with no face, so the game never guesses what a real person looks like. An image
// you add in the editor takes its place.
export function RealPortrait({ ph }: { ph: string }) {
  const [failed, setFailed] = useState(false); // offline and not seen before
  if (failed) return <PlainPortrait />;
  return (
    <img
      src={'faces/' + ph + '.webp'}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 0', display: 'block' }}
    />
  );
}

// The plain figure.
export function PlainPortrait() {
  return (
    <svg
      viewBox="0 0 200 200"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMin slice"
      style={{ display: 'block' }}
      aria-hidden="true"
    >
      <rect width="200" height="200" fill="#c3c5c8" />
      <path d="M0 200C10 170 38 164 68 154Q82 149 100 149Q118 149 132 154C162 164 190 170 200 200Z" fill="#85888d" />
      <path d="M79 116V141Q78 151 68 154.500Q82 178 100 178Q118 178 132 154.500Q122 151 121 141V116Z" fill="#dfe0e2" />
      <path d="M79 126Q88 143 100 143Q112 143 121 126V133Q112 149 100 149Q88 149 79 133Z" fill="#c6c8cb" />
      <ellipse cx="66.500" cy="91" rx="6.500" ry="11.500" fill="#e6e7e9" />
      <ellipse cx="133.500" cy="91" rx="6.500" ry="11.500" fill="#e6e7e9" />
      <path
        d="M100 32C78 32 66.500 49 66.500 74C66.500 97 71 113 82 128Q91 140 100 140Q109 140 118 128C129 113 133.500 97 133.500 74C133.500 49 122 32 100 32Z"
        fill="#f1f1f2"
      />
    </svg>
  );
}
