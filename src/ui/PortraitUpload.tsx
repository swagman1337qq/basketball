// Add portrait: your own picture of a player or coach, cropped to fit his frame and kept in this league's save.
import { useRef, useState } from 'react';
import { processImage } from './upload';

export function PortraitUpload({
  hasUpload,
  onChange,
  width = 240,
  height = 320,
  top,
  restores = 'Restore the default portrait',
}: {
  hasUpload: boolean;
  onChange: (url?: string) => void;
  width?: number;
  height?: number;
  top?: number; // where a picture too tall for the frame is cut (upload.ts)
  restores?: string; // what Remove upload brings back
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const upload = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const url = await processImage(file, width, height, 'image/jpeg', top);
      if (input.isConnected) onChange(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that image.');
    } finally {
      setBusy(false);
    }
  };
  const style = { fontSize: '11.5px', padding: '4px 5px' };
  return (
    <>
      <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => upload(e.currentTarget)} />
      <button
        type="button"
        className="btn btn-secondary"
        style={style}
        title="Choose a JPG, PNG or WebP. The photo is cropped to fit and saved in this league."
        disabled={busy}
        onClick={() => fileInput.current?.click()}
      >
        {busy ? 'Loading…' : hasUpload ? 'Replace portrait' : 'Add portrait'}
      </button>
      {hasUpload && (
        <button
          type="button"
          className="btn btn-ghost"
          style={style}
          disabled={busy}
          title={restores}
          onClick={() => {
            setError('');
            onChange();
          }}
        >
          Remove upload
        </button>
      )}
      {error && (
        <span role="alert" style={{ color: 'var(--gm-bad)', fontSize: '12px' }}>
          {error}
        </span>
      )}
    </>
  );
}
