// English captions switch. Off by default so the screen stays Hindi-only and uncluttered for an ASHA;
// a reviewer who does not read Hindi taps EN once. The choice is kept in localStorage on this device.
import { useSyncExternalStore, type ReactNode } from 'react';

const KEY = 'bolo.captions';
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

let current = read();

export function setCaptions(on: boolean) {
  current = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* private mode: keep it for this session only */
  }
  listeners.forEach((l) => l());
}

export function useCaptions(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}

/** A small English line under Hindi text, shown only when captions are on. */
export function En({ children, block = false }: { children?: ReactNode; block?: boolean }) {
  const on = useCaptions();
  if (!on || children == null || children === '') return null;
  return (
    <span className={`en ${block ? 'en-block' : ''}`} lang="en">
      {children}
    </span>
  );
}

/** Hindi label with its English caption from a [hi, en] pair. */
export function Bi({ pair, block = false }: { pair: readonly [string, string]; block?: boolean }) {
  return (
    <>
      <span lang="hi">{pair[0]}</span> <En block={block}>{pair[1]}</En>
    </>
  );
}
