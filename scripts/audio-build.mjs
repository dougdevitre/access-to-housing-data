#!/usr/bin/env node
// Generates narration, sound effects and music with ElevenLabs, finishes them with ffmpeg,
// and updates apps/web/public/audio/manifest.json. Only changed or missing files are made.
//
//   ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID_EN=... npm run audio -- [options]
//   --only vo_home,vo_costs   limit to these ids
//   --lang en                 only this language (narration)
//   --kinds vo,sfx,mus        which kinds to make (default all)
//   --takes 3                 generate N takes into audio/takes/ (pick one in audio/picks.json, then re-run)
//   --dry-run                 list what would be generated and the estimated characters, spend nothing
//   --import audio/imports.json  finish takes already made in ElevenLabs (signed URLs + word timings) instead of calling the API
//
// Secrets: the API key comes from the environment only (local .env or a CI secret). It is never written anywhere.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MANIFEST, PUBLIC_AUDIO, ROOT, importTs, narrationHash, readJson, sha256, spokenText, unsafeText, writeJson } from './audio-lib.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const DRY = args.includes('--dry-run');
const ONLY = opt('only') ? new Set(opt('only').split(',')) : null;
const LANG = opt('lang');
const KINDS = new Set((opt('kinds', 'vo,sfx,mus') ?? '').split(','));
const TAKES = Math.max(1, Math.min(4, Number(opt('takes', '1'))));
const API = process.env.ELEVENLABS_API_BASE ?? 'https://api.elevenlabs.io';
const KEY = process.env.ELEVENLABS_API_KEY;
const TAKES_DIR = join(ROOT, 'audio/takes');
const PICKS = join(ROOT, 'audio/picks.json');
const PLANS = join(ROOT, 'audio/plans');

const doc = readJson(join(ROOT, 'audio/scripts.json'));
const prompts = readJson(join(ROOT, 'audio/prompts.json'));
const manifest = existsSync(MANIFEST) ? readJson(MANIFEST) : { version: 1, generated: null, files: [] };
const picks = existsSync(PICKS) ? readJson(PICKS) : {};
const { cuesFromAlignment, cuesFromWords } = await importTs('apps/web/src/audio/logic.ts');
const IMPORT = opt('import');

const TARGET = { vo: { lufs: -16, tp: -1.5, kbps: 64, ch: 1 }, mus: { lufs: -23, tp: -2, kbps: 128, ch: 2 }, sfx: { lufs: null, tp: -6, kbps: 96, ch: 1 } };

function need(cmd) {
  try {
    execFileSync(cmd, ['-version'], { stdio: 'ignore' });
  } catch {
    console.error(`${cmd} is required (install ffmpeg).`);
    process.exit(1);
  }
}

async function call(path, body, { json = false } = {}) {
  const res = await fetch(`${API}${path}`, { method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return json ? res.json() : Buffer.from(await res.arrayBuffer());
}

/** Post-production chain from the master plan, then a loudness check. */
function finish(kind, input, output, extraSeconds, gainDb = 0) {
  const t = TARGET[kind];
  const chains = {
    vo: [
      'silenceremove=start_periods=1:start_threshold=-50dB',
      'areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse',
      'highpass=f=80',
      'equalizer=f=300:t=q:w=1.2:g=-2',
      'equalizer=f=4000:t=q:w=1:g=1.5',
      'deesser=i=0.35',
      'acompressor=threshold=-20dB:ratio=3:attack=15:release=180:makeup=2',
      `loudnorm=I=${t.lufs}:TP=${t.tp}:LRA=6`,
      'adelay=50:all=1',
      'apad=pad_dur=0.3',
    ],
    mus: ['equalizer=f=2500:t=q:w=1:g=-2.5', 'acompressor=threshold=-24dB:ratio=1.5:attack=30:release=300', `loudnorm=I=${t.lufs}:TP=${t.tp}:LRA=11`, 'afade=t=in:d=1'],
    sfx: ['silenceremove=start_periods=1:start_threshold=-50dB', `atrim=0:${extraSeconds ?? 30}`, 'highpass=f=120', 'afade=t=in:d=0.005', 'areverse,afade=t=in:d=0.005,areverse', `alimiter=limit=${Math.pow(10, t.tp / 20).toFixed(3)}`],
  };
  const limiter = `alimiter=limit=${Math.pow(10, t.tp / 20).toFixed(3)}:level=false`;
  const chain = !gainDb ? chains[kind] : kind === 'sfx' ? [`volume=${gainDb.toFixed(2)}dB`, ...chains[kind]] : [...chains[kind], `volume=${gainDb.toFixed(2)}dB`, limiter];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', input, '-af', chain.join(','), '-ar', '44100', '-ac', String(t.ch), '-codec:a', 'libmp3lame', '-b:a', `${t.kbps}k`, output]);
}

function peakOf(file) {
  const r = (() => {
    try {
      return execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "${file}" -af volumedetect -f null - 2>&1`], { encoding: 'utf8' });
    } catch (e) {
      return String(e.stdout ?? '');
    }
  })();
  return Number(/max_volume: (-?[\d.]+) dB/.exec(r)?.[1]);
}

function ebur(file) {
  // ffmpeg prints the loudness summary on stderr.
  const r = (() => {
    try {
      return execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "${file}" -af ebur128=peak=true -f null - 2>&1`], { encoding: 'utf8' });
    } catch (e) {
      return String(e.stdout ?? '');
    }
  })();
  const summary = r.slice(r.lastIndexOf('Summary:'));
  return {
    lufs: Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1]),
    peak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(summary)?.[1]),
    durationMs: Math.round(Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim()) * 1000),
  };
}

function publish(entry, kind, lang, master, extra = {}) {
  const folder = kind === 'vo' ? lang : 'shared';
  mkdirSync(join(PUBLIC_AUDIO, folder), { recursive: true });
  const tmp = join(TAKES_DIR, `${entry}-${lang ?? 'x'}.final.mp3`);
  finish(kind, master, tmp, extra.seconds);
  // Second pass: single-pass loudnorm can land 1-2 LU off on short speech, so measure and correct.
  const target = TARGET[kind].lufs;
  if (target !== null) {
    const first = ebur(tmp);
    const gain = target - first.lufs;
    if (Number.isFinite(gain) && Math.abs(gain) > 0.3) finish(kind, master, tmp, extra.seconds, gain);
  } else {
    // Effects: peak-normalize the master first (so silence trimming sees real levels),
    // aiming 1.5 dB under the limit because MP3 encoding overshoots peaks.
    const aim = TARGET[kind].tp - 1.5;
    const g1 = aim - peakOf(master);
    finish(kind, master, tmp, extra.seconds, Number.isFinite(g1) ? g1 : 0);
    const g2 = aim - peakOf(tmp);
    if (Number.isFinite(g1) && Number.isFinite(g2) && Math.abs(g2) > 0.5) finish(kind, master, tmp, extra.seconds, g1 + g2);
  }
  if (!existsSync(tmp) || statSync(tmp).size < 600) throw new Error(`${entry}: output is empty after trimming; check the source audio`);
  const bytes = readFileSync(tmp);
  const hash = sha256(bytes).slice(0, 6);
  const name = `${entry}${kind === 'vo' ? `_${lang}` : ''}.${hash}.mp3`;
  // Remove older versions of this file.
  for (const f of readdirSync(join(PUBLIC_AUDIO, folder))) if (f.startsWith(`${entry}${kind === 'vo' ? `_${lang}` : ''}.`)) rmSync(join(PUBLIC_AUDIO, folder, f));
  writeFileSync(join(PUBLIC_AUDIO, folder, name), bytes);
  const m = ebur(join(PUBLIC_AUDIO, folder, name));
  const t = TARGET[kind];
  const problems = [];
  if (t.lufs !== null && Math.abs(m.lufs - t.lufs) > 1) problems.push(`loudness ${m.lufs} LUFS (target ${t.lufs})`);
  if (m.peak > t.tp + 0.5) problems.push(`peak ${m.peak} dBFS (limit ${t.tp})`);
  const rec = {
    id: entry,
    type: kind,
    lang: kind === 'vo' ? lang : null,
    page: extra.page ?? null,
    trigger: extra.trigger ?? null,
    src: `/audio/${folder}/${name}`,
    durationMs: m.durationMs,
    bytes: bytes.length,
    ...extra.fields,
  };
  manifest.files = manifest.files.filter((f) => !(f.id === entry && (f.lang ?? null) === rec.lang));
  manifest.files.push(rec);
  console.log(`  ✓ ${rec.src}  ${(m.durationMs / 1000).toFixed(1)} s  ${(bytes.length / 1024).toFixed(0)} KB  ${Number.isFinite(m.lufs) ? m.lufs + ' LUFS' : ''}${problems.length ? '  ⚠ ' + problems.join('; ') : ''}`);
  return problems;
}

const r3 = (n) => Math.round(n * 1000) / 1000;

// ---------- narration ----------
async function narration() {
  const settings = doc.settings;
  const todo = doc.scripts.filter((s) => s.approved && (!ONLY || ONLY.has(s.id)) && (!LANG || s.lang === LANG));
  let chars = 0;
  const problems = [];
  for (const s of todo) {
    const hash = narrationHash(s, settings);
    const existing = manifest.files.find((f) => f.id === s.id && f.lang === s.lang);
    if (existing?.textHash === hash && TAKES === 1) continue;
    const bad = unsafeText(spokenText(s));
    if (bad) throw new Error(`${s.id} (${s.lang}) ${bad}`);
    const voice = process.env[doc.voices[s.lang]] || doc.voiceDefaults?.[s.lang];
    if (!voice && !DRY) {
      console.warn(`  skip ${s.id} (${s.lang}): no voice set (${doc.voices[s.lang]} or voiceDefaults.${s.lang})`);
      continue;
    }
    const text = spokenText(s);
    chars += text.length * TAKES;
    console.log(`vo  ${s.id} (${s.lang})  ${text.length} chars`);
    if (DRY) continue;

    const dir = join(TAKES_DIR, `${s.id}_${s.lang}`);
    mkdirSync(dir, { recursive: true });
    const pick = picks[`${s.id}:${s.lang}`] ?? 1;
    let chosen = null;
    for (let k = 1; k <= TAKES; k++) {
      const seed = 1000 + k;
      const body = {
        text,
        model_id: settings.model,
        seed,
        voice_settings: { stability: settings.stability, similarity_boost: settings.similarity_boost, style: settings.style, speed: settings.speed },
      };
      let audio;
      let alignment = null;
      try {
        const r = await call(`/v1/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_192`, body, { json: true });
        audio = Buffer.from(r.audio_base64, 'base64');
        alignment = r.alignment;
      } catch (e) {
        console.warn(`  timestamps unavailable (${e.message.slice(0, 80)}); generating without captions`);
        audio = await call(`/v1/text-to-speech/${voice}?output_format=mp3_44100_192`, body);
      }
      const file = join(dir, `take-${k}.mp3`);
      writeFileSync(file, audio);
      if (alignment) writeJson(join(dir, `take-${k}.alignment.json`), alignment);
      if (k === pick) chosen = { file, alignment, seed };
    }
    if (TAKES > 1) console.log(`  ${TAKES} takes in ${dir}. Using take ${pick}; set "${s.id}:${s.lang}": N in audio/picks.json to choose another.`);
    if (!chosen) chosen = { file: join(dir, 'take-1.mp3'), alignment: null, seed: 1001 };

    let cues;
    if (chosen.alignment) {
      const starts = (s.stepAnchors ?? []).map((a) => text.indexOf(a)).filter((i) => i >= 0);
      const t0 = chosen.alignment.character_start_times_seconds.find((_, i) => /[\p{L}\p{N}]/u.test(chosen.alignment.characters[i])) ?? 0;
      cues = cuesFromAlignment(chosen.alignment, starts)
        .map((c) => ({ ...c, text: c.text.replace(/\[[^\]]*\]\s*/g, '').trim(), start: r3(Math.max(0, c.start - t0 + 0.05)), end: r3(Math.max(0, c.end - t0 + 0.05)) }))
        .filter((c) => c.text);
    }
    problems.push(
      ...publish(s.id, 'vo', s.lang, chosen.file, {
        page: s.guide,
        trigger: s.trigger,
        fields: { textHash: hash, model: settings.model, voiceRef: s.lang.toUpperCase(), seed: chosen.seed, ...(cues ? { cues } : {}) },
      }),
    );
  }
  console.log(`narration: ~${chars} characters${DRY ? ' (dry run, nothing spent)' : ''}`);
  return problems;
}

// ---------- sound effects ----------
async function effects() {
  const problems = [];
  for (const e of prompts.sfx) {
    if (ONLY && !ONLY.has(e.id)) continue;
    const hash = sha256(JSON.stringify([e.prompt, e.seconds, prompts.sfxModel])).slice(0, 16);
    if (manifest.files.find((f) => f.id === e.id)?.textHash === hash) continue;
    console.log(`sfx ${e.id}  ${e.seconds}s`);
    if (DRY) continue;
    mkdirSync(TAKES_DIR, { recursive: true });
    const master = join(TAKES_DIR, `${e.id}.mp3`);
    writeFileSync(master, await call(`/v1/sound-generation?output_format=mp3_44100_192`, { text: e.prompt, duration_seconds: Math.max(0.1, e.seconds), prompt_influence: 0.7, model_id: prompts.sfxModel }));
    problems.push(...publish(e.id, 'sfx', null, master, { seconds: e.seconds, trigger: e.id.replace(/^sfx_/, ''), fields: { textHash: hash, model: prompts.sfxModel } }));
  }
  return problems;
}

// ---------- music ----------
async function music() {
  const problems = [];
  mkdirSync(PLANS, { recursive: true });
  for (const m of prompts.music) {
    if (ONLY && !ONLY.has(m.id)) continue;
    const planFile = join(PLANS, `${m.id}.json`);
    const hash = sha256(JSON.stringify([m.prompt, m.lengthMs, prompts.musicModel, existsSync(planFile) ? readFileSync(planFile, 'utf8') : ''])).slice(0, 16);
    if (manifest.files.find((f) => f.id === m.id)?.textHash === hash) continue;
    console.log(`mus ${m.id}  ${m.lengthMs / 1000}s`);
    if (DRY) continue;
    // A composition plan is free to create; it is saved so it can be edited and re-scored.
    const plan = existsSync(planFile)
      ? readJson(planFile)
      : await call('/v1/music/plan', { prompt: m.prompt, music_length_ms: m.lengthMs, model_id: prompts.musicModel }, { json: true });
    writeJson(planFile, plan);
    mkdirSync(TAKES_DIR, { recursive: true });
    const master = join(TAKES_DIR, `${m.id}.mp3`);
    writeFileSync(master, await call(`/v1/music?output_format=mp3_44100_192`, { composition_plan: plan, model_id: prompts.musicModel }));
    problems.push(...publish(m.id, 'mus', null, master, { page: m.id.replace(/^mus_|-bed$|-done$/g, ''), trigger: 'listen', fields: { textHash: hash, model: prompts.musicModel } }));
  }
  return problems;
}

/**
 * Caption timing without word timestamps: split the transcript into sentences, place sentence
 * boundaries by length, then snap each boundary to the nearest pause ffmpeg finds in the audio.
 */
function estimateCues(file, text, anchors) {
  const out = (() => {
    try {
      return execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "${file}" -af silencedetect=noise=-38dB:d=0.18 -f null - 2>&1`], { encoding: 'utf8' });
    } catch (e) {
      return String(e.stdout ?? '');
    }
  })();
  const starts = [...out.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...out.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  const pauses = starts.map((st, i) => ({ st, en: ends[i] ?? st })).filter((p) => p.st > 0.2);
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());
  const speechStart = 0.05;
  const speechEnd = Math.max(speechStart + 0.5, dur - 0.3);
  const sentences = text.split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean);
  const total = sentences.reduce((a, x) => a + x.length, 0) || 1;
  const bounds = [];
  let acc = 0;
  for (let i = 0; i < sentences.length - 1; i++) {
    acc += sentences[i].length;
    const guess = speechStart + (acc / total) * (speechEnd - speechStart);
    const prev = bounds.at(-1)?.en ?? speechStart;
    const near = pauses.filter((p) => p.st > prev + 0.3 && Math.abs((p.st + p.en) / 2 - guess) < 1.6).sort((a, b) => Math.abs((a.st + a.en) / 2 - guess) - Math.abs((b.st + b.en) / 2 - guess))[0];
    bounds.push(near ? { st: near.st, en: near.en } : { st: guess, en: guess });
  }
  const anchorAt = anchors.map((a) => sentences.findIndex((t) => t.toLowerCase().includes(a.toLowerCase())));
  return sentences.map((t, i) => {
    let step;
    anchorAt.forEach((at, k) => {
      if (at >= 0 && at <= i) step = k;
    });
    return { start: r3(i === 0 ? speechStart : bounds[i - 1].en), end: r3(i === sentences.length - 1 ? speechEnd : bounds[i].st), text: t, ...(step === undefined ? {} : { step }) };
  });
}

// ---------- import takes made in ElevenLabs (for example through the ElevenLabs connector) ----------
async function importTakes(file) {
  const list = readJson(join(ROOT, file));
  const problems = [];
  mkdirSync(TAKES_DIR, { recursive: true });
  for (const it of list.items) {
    if (it.type === 'sfx') {
      const e = prompts.sfx.find((x) => x.id === it.id);
      if (!e) throw new Error(`${it.id}: no prompt in audio/prompts.json`);
      const res = await fetch(it.url);
      if (!res.ok) throw new Error(`${it.id}: download failed (HTTP ${res.status})`);
      const master = join(TAKES_DIR, `${it.id}.import.mp3`);
      writeFileSync(master, Buffer.from(await res.arrayBuffer()));
      console.log(`import ${it.id}`);
      const hash = sha256(JSON.stringify([e.prompt, e.seconds, prompts.sfxModel])).slice(0, 16);
      problems.push(...publish(it.id, 'sfx', null, master, { seconds: e.seconds, trigger: it.id.replace(/^sfx_/, ''), fields: { textHash: hash, model: it.model, source: 'elevenlabs-flow' } }));
      continue;
    }
    const s = doc.scripts.find((x) => x.id === it.id && x.lang === it.lang);
    if (!s) throw new Error(`${it.id} (${it.lang}): no script`);
    if (!s.approved) throw new Error(`${it.id} (${it.lang}): script not approved`);
    if (it.spoken !== spokenText(s)) throw new Error(`${it.id} (${it.lang}): the take was made from different text than the script`);
    const res = await fetch(it.url);
    if (!res.ok) throw new Error(`${it.id}: download failed (HTTP ${res.status}); signed links expire, so make a fresh import`);
    const master = join(TAKES_DIR, `${it.id}_${it.lang}.import.mp3`);
    writeFileSync(master, Buffer.from(await res.arrayBuffer()));
    let cues = null;
    if (it.words?.length) {
      const realWords = it.words.filter((w) => !/^\[.*\]$/.test(w.text.trim()));
      const t0 = realWords[0]?.start ?? 0;
      cues = cuesFromWords(it.words, s.stepAnchors ?? []).map((c) => ({ ...c, start: r3(Math.max(0, c.start - t0 + 0.05)), end: r3(Math.max(0, c.end - t0 + 0.05)) }));
    }
    console.log(`import ${it.id} (${it.lang})${cues ? '' : '  (captions timed from pauses)'}`);
    problems.push(
      ...publish(it.id, 'vo', it.lang, master, {
        page: s.guide,
        trigger: s.trigger,
        fields: { textHash: narrationHash(s, it.settingsRef), settingsRef: it.settingsRef, model: it.model, voiceRef: it.lang.toUpperCase(), source: 'elevenlabs-flow', ...(cues ? { cues } : {}) },
      }),
    );
    if (!cues) {
      const rec = manifest.files.find((f) => f.id === it.id && f.lang === it.lang);
      rec.cues = estimateCues(join(PUBLIC_AUDIO, rec.src.replace(/^\/audio\//, '')), s.text, s.stepAnchors ?? []);
      rec.cueTiming = 'estimated';
    }
  }
  return problems;
}

// ---------- run ----------
if (!DRY && !IMPORT) {
  if (!KEY) {
    console.error('Set ELEVENLABS_API_KEY (in .env or the environment). Use --dry-run to preview without a key.');
    process.exit(1);
  }
}
if (!DRY) need('ffmpeg');
const problems = [];
if (IMPORT) problems.push(...(await importTakes(IMPORT)));
else {
  if (KINDS.has('vo')) problems.push(...(await narration()));
  if (KINDS.has('sfx')) problems.push(...(await effects()));
  if (KINDS.has('mus')) problems.push(...(await music()));
}
if (!DRY) {
  manifest.version = 1;
  manifest.generated = new Date().toISOString().slice(0, 10);
  manifest.files.sort((a, b) => a.type.localeCompare(b.type) || a.id.localeCompare(b.id) || String(a.lang).localeCompare(String(b.lang)));
  writeJson(MANIFEST, manifest);
  console.log(`manifest: ${manifest.files.length} files`);
}
if (problems.length) {
  console.error(`${problems.length} files are outside the loudness spec; listen to them before committing.`);
  process.exitCode = 2;
}
