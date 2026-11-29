// English captions switch. On by default so reviewers who do not read Hindi can follow;
// an ASHA can turn it off. The choice is kept in localStorage on this device.
import { useSyncExternalStore, type ReactNode } from 'react';

const KEY = 'bolo.captions';
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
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
