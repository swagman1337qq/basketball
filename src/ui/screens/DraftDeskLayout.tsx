import { useLayoutEffect, useRef, type ReactNode } from 'react';

// Align only the controls above the tables. Each table keeps its own natural height and scroll area.
export function alignDraftControls(root: HTMLElement) {
  const controls = [...root.querySelectorAll<HTMLElement>('.draft-controls-slot > .draft-table-controls')];
  const key = '--draft-controls-height';
  if (controls.length !== 2) {
    root.style.removeProperty(key);
    return;
  }
  const height = Math.ceil(Math.max(...controls.map(c => c.getBoundingClientRect().height)));
  const value = height > 0 ? height + 'px' : '';
  if (root.style.getPropertyValue(key) !== value) {
    if (value) root.style.setProperty(key, value);
    else root.style.removeProperty(key);
  }
}

export function DraftDeskLayout({ children, layoutKey }: { children: ReactNode; layoutKey: string }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const align = () => alignDraftControls(node);
    align();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(align);
    node.querySelectorAll('.draft-controls-slot > .draft-table-controls').forEach(c => observer.observe(c));
    return () => observer.disconnect();
  }, [layoutKey]);
  return (
    <div ref={root} className="draft-strip-layout">
      {children}
    </div>
  );
}
