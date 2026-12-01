#!/usr/bin/env node
// Checks the audio manifest and keeps narration in sync with page guides.
//   npm run audio:check             -> fail on problems (used in CI)
//   npm run audio:check -- --stamp  -> after re-reading scripts against their guides, record the current guide hashes
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MANIFEST, PUBLIC_AUDIO, ROOT, guideHashes, narrationHash, readJson, unsafeText, writeJson } from './audio-lib.mjs';

const stamp = process.argv.includes('--stamp');
const scriptsPath = join(ROOT, 'audio/scripts.json');
const doc = readJson(scriptsPath);
const manifest = readJson(MANIFEST);
const hashOf = await guideHashes();
const errors = [];
const warnings = [];

// 1. Scripts vs page guides
for (const s of doc.scripts) {
  const bad = unsafeText(s.text) ?? (s.performance ? unsafeText(s.performance) : null);
  if (bad) errors.push(`${s.id} (${s.lang}) ${bad}`);
  if (!s.guide) continue;
  const now = hashOf(s.guide, s.lang);
  if (now === null) continue; // e.g. Home has no help box; its script is reviewed by hand
  if (stamp) s.guideHash = now;
  else if (!s.guideHash) warnings.push(`${s.id} (${s.lang}) has no guide hash yet; run audio:check -- --stamp after reviewing it`);
  else if (s.guideHash !== now) errors.push(`${s.id} (${s.lang}): the "${s.guide}" page guide changed since this script was written. Update the script, then run audio:check -- --stamp and regenerate.`);
}
if (stamp) {
  writeJson(scriptsPath, doc);
  console.log('Stamped guide hashes in audio/scripts.json');
}

// 2. Manifest entries
const ids = new Set();
for (const f of manifest.files ?? []) {
  const key = `${f.id}:${f.lang}`;
  if (ids.has(key)) errors.push(`duplicate manifest entry ${key}`);
  ids.add(key);
  if (!/^\/audio\/(?:en|es|shared)\/[a-z0-9._-]+\.mp3$/.test(f.src ?? '')) errors.push(`${key}: bad src ${f.src}`);
  const path = join(PUBLIC_AUDIO, (f.src ?? '').replace(/^\/audio\//, ''));
  if (!existsSync(path)) errors.push(`${key}: file missing ${f.src}`);
  else if (f.bytes && statSync(path).size !== f.bytes) errors.push(`${key}: size differs from manifest`);
  const max = f.type === 'mus' ? 1_100_000 : f.type === 'sfx' ? 30_000 : 400_000;
  if (f.bytes > max) errors.push(`${key}: ${f.bytes} bytes is over the ${max}-byte budget`);
  if (f.type === 'vo') {
    const s = doc.scripts.find((x) => x.id === f.id && x.lang === f.lang);
    if (!s) errors.push(`${key}: no script for this narration`);
    else if (f.textHash !== narrationHash(s, f.settingsRef ?? doc.settings)) errors.push(`${key}: script or voice settings changed since this audio was made; regenerate it`);
    else if (!s.approved) errors.push(`${key}: audio exists for a script that is not approved`);
  }
}

for (const w of warnings) console.warn(`warn: ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`error: ${e}`);
  process.exit(1);
}
console.log(`Audio check passed: ${manifest.files?.length ?? 0} files, ${doc.scripts.length} scripts.`);
