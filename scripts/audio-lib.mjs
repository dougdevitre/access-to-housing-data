// Shared helpers for the audio pipeline (build + check). Node 22, no dependencies beyond esbuild.
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildSync } from 'esbuild';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PUBLIC_AUDIO = join(ROOT, 'apps/web/public/audio');
export const MANIFEST = join(PUBLIC_AUDIO, 'manifest.json');

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
export const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n');

/** Bundles a TypeScript module from the web app so Node can import it (guides, audio logic). */
export async function importTs(rel) {
  const dir = mkdtempSync(join(tmpdir(), 'ahd-audio-'));
  const out = join(dir, 'mod.mjs');
  buildSync({ entryPoints: [join(ROOT, rel)], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent' });
  return import(pathToFileURL(out).href);
}

/** Hash of what a page guide says, so audio can be flagged when the guide changes. */
export async function guideHashes() {
  const { guideFor } = await importTs('apps/web/src/guides-es.ts');
  return (id, lang) => {
    const g = guideFor(id, lang === 'es' ? 'es' : 'en');
    if (!g) return null;
    return sha256(JSON.stringify([g.title, g.oneLiner, g.steps])).slice(0, 16);
  };
}

/** What is actually sent to ElevenLabs: the performance text, or the transcript with acronyms spelled out. */
export function spokenText(s) {
  if (s.performance) return s.performance;
  if (s.lang !== 'en') return s.text;
  return s.text.replace(/\bHUD\b/g, 'H-U-D').replace(/\bCSV\b/g, 'C-S-V').replace(/\bAMI\b/g, 'A-M-I').replace(/\bLIHTC\b/g, 'L-I-H-T-C');
}

/** Identity of a narration: if any of these change, the audio must be regenerated. */
export const narrationHash = (s, settings) => sha256(JSON.stringify([spokenText(s), settings])).slice(0, 16);

/** Refuses scripts that would speak personal details. */
export function unsafeText(text) {
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) return 'contains an email address';
  if (/\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/.test(text)) return 'contains a phone number';
  if (/https?:\/\/\S+\?/.test(text)) return 'contains a URL with a query string';
  return null;
}
