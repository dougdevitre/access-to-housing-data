import { useEffect, useState } from 'react';
import { SchemaIndex, withAffordabilityAddOn, type Schema } from '@access-to-housing-data/core';

let cached: Promise<SchemaIndex> | null = null;

/** Loads the 2.9 MB dictionary once, and only when a page asks for it. */
export function loadIndex(): Promise<SchemaIndex> {
  cached ??= fetch('/schema.json')
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Schema>;
    })
    .then((s) => new SchemaIndex(withAffordabilityAddOn(s)))
    .catch((e: unknown) => {
      cached = null;
      throw e;
    });
  return cached;
}

export function useSchemaIndex(needed: boolean): { index: SchemaIndex | null; error: string | null } {
  const [index, setIndex] = useState<SchemaIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!needed || index) return;
    let live = true;
    loadIndex()
      .then((i) => live && setIndex(i))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [needed, index]);
  return { index, error };
}
