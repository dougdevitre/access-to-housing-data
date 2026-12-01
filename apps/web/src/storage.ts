import { useEffect, useRef, useState } from 'react';

const PREFIX = 'ahd:';

/** Like useState, but saved in this browser (localStorage) so a refresh doesn't lose work. */
export function usePersistentState<T>(key: string, initial: T | (() => T)): [T, (v: T | ((cur: T) => T)) => void, () => void] {
  const fullKey = PREFIX + key;
  const initialRef = useRef(initial);
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(fullKey);
      if (raw !== null) return JSON.parse(raw) as T;
    } catch {
      /* storage unavailable or bad data */
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial;
  });

  useEffect(() => {
    try {
      localStorage.setItem(fullKey, JSON.stringify(value));
    } catch {
      /* quota or private mode: work continues, it just isn't saved */
    }
  }, [fullKey, value]);

  const reset = () => {
    try {
      localStorage.removeItem(fullKey);
    } catch {
      /* ignore */
    }
    const init = initialRef.current;
    setValue(typeof init === 'function' ? (init as () => T)() : init);
  };

  return [value, setValue, reset];
}

export function readStored<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

export function writeStored<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}
