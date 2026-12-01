/** Pure audio rules: no browser APIs here, so they can be unit-tested. */

export type SoundMode = 'off' | 'voice' | 'voice-sfx' | 'all';
export type AudioType = 'vo' | 'mus' | 'sfx';
export type AudioLang = 'en' | 'es';

/** One caption line: start/end in seconds, and the help step it belongs to (0-based), if any. */
export interface Cue {
  start: number;
  end: number;
  text: string;
  step?: number;
}

export interface ManifestEntry {
  id: string;
  type: AudioType;
  lang: AudioLang | null;
  /** Page or tool id for page guides; null for clips, music and effects. */
  page: string | null;
  trigger: string;
  src: string;
  durationMs: number;
  bytes: number;
  textHash?: string;
  model?: string;
  voiceRef?: string;
  seed?: number;
  cues?: Cue[];
}

export interface Manifest {
  version: 1;
  generated: string | null;
  files: ManifestEntry[];
}

export const EMPTY_MANIFEST: Manifest = { version: 1, generated: null, files: [] };

/** Which kinds of sound each mode allows. */
export function allows(mode: SoundMode, type: AudioType): boolean {
  if (mode === 'off') return false;
  if (type === 'vo') return true;
  if (type === 'sfx') return mode === 'voice-sfx' || mode === 'all';
  return mode === 'all';
}

/** Accepts only same-site paths under /audio/ with a safe file name. Anything else is dropped. */
export function safeSrc(src: unknown): string | null {
  if (typeof src !== 'string') return null;
  return /^\/audio\/(?:en|es|shared)\/[a-z0-9._-]+\.mp3$/.test(src) ? src : null;
}

/** Validates a fetched manifest and keeps only well-formed entries. */
export function parseManifest(json: unknown): Manifest {
  if (!json || typeof json !== 'object' || !Array.isArray((json as Manifest).files)) return EMPTY_MANIFEST;
  const files: ManifestEntry[] = [];
  for (const raw of (json as Manifest).files) {
    if (!raw || typeof raw !== 'object') continue;
    const src = safeSrc(raw.src);
    if (!src || typeof raw.id !== 'string' || !['vo', 'mus', 'sfx'].includes(raw.type)) continue;
    const cues = Array.isArray(raw.cues)
      ? raw.cues.filter((c) => c && typeof c.start === 'number' && typeof c.end === 'number' && typeof c.text === 'string')
      : undefined;
    files.push({ ...raw, src, cues });
  }
  return { version: 1, generated: typeof (json as Manifest).generated === 'string' ? (json as Manifest).generated : null, files };
}

/** Finds a file by id and language; Spanish falls back to nothing (never to English for Spanish readers), other languages to English. */
export function findAudio(m: Manifest, id: string, lang: string): ManifestEntry | null {
  const want: AudioLang = lang === 'es' ? 'es' : 'en';
  return m.files.find((f) => f.id === id && (f.lang === null || f.lang === want)) ?? null;
}

export function guideFor(m: Manifest, page: string, lang: string): ManifestEntry | null {
  return findAudio(m, `vo_${page}`, lang);
}

export function cueAt(cues: Cue[] | undefined, t: number): Cue | null {
  if (!cues) return null;
  return cues.find((c) => t >= c.start && t < c.end) ?? null;
}

/** "0:32" */
export function formatTime(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Builds sentence captions from ElevenLabs character-level alignment.
 * `stepStarts` are character offsets where each help step begins in the text (optional).
 */
export function cuesFromAlignment(
  alignment: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] },
  stepStarts: number[] = [],
): Cue[] {
  const { characters: ch, character_start_times_seconds: st, character_end_times_seconds: en } = alignment;
  const cues: Cue[] = [];
  let i = 0;
  while (i < ch.length) {
    while (i < ch.length && /\s/.test(ch[i]!)) i++;
    if (i >= ch.length) break;
    const from = i;
    // A sentence ends at . ! ? followed by space or end, or after ~110 characters at a comma.
    while (i < ch.length) {
      const c = ch[i]!;
      const next = ch[i + 1];
      i++;
      if (/[.!?…]/.test(c) && (next === undefined || /\s/.test(next))) break;
      if (c === ',' && i - from > 110) break;
    }
    const text = ch.slice(from, i).join('').trim();
    if (!text) continue;
    // The step that starts inside this sentence; otherwise the step already in progress.
    let step: number | undefined;
    for (let s = 0; s < stepStarts.length; s++) if (stepStarts[s]! < i) step = s;
    cues.push({ start: round(st[from]!), end: round(en[i - 1]!), text, ...(step === undefined ? {} : { step }) });
  }
  return cues;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Moment clips: once per visit, never during a guide, at least `gapMs` apart. */
export class MomentGate {
  private played = new Set<string>();
  private last = -Infinity;
  constructor(private gapMs = 20_000) {}
  shouldPlay(id: string, now: number, guidePlaying: boolean): boolean {
    if (guidePlaying || this.played.has(id) || now - this.last < this.gapMs) return false;
    this.played.add(id);
    this.last = now;
    return true;
  }
}

/** Effects: at most one every `minMs`, and never during narration. */
export class SfxGate {
  private last = -Infinity;
  constructor(private minMs = 300) {}
  shouldPlay(now: number, narrating: boolean): boolean {
    if (narrating || now - this.last < this.minMs) return false;
    this.last = now;
    return true;
  }
}

/** Builds sentence captions from per-word timings (speech-to-text output). Bracketed delivery tags are skipped. */
export function cuesFromWords(words: Array<{ text: string; start: number; end: number }>, stepAnchors: string[] = []): Cue[] {
  const real = words.filter((w) => !/^\[.*\]$/.test(w.text.trim()));
  const sentences: Array<{ words: typeof real }> = [];
  let cur: typeof real = [];
  for (const w of real) {
    cur.push(w);
    if (/[.!?…]["”']?$/.test(w.text) || (/,$/.test(w.text) && cur.map((x) => x.text).join(' ').length > 110)) {
      sentences.push({ words: cur });
      cur = [];
    }
  }
  if (cur.length) sentences.push({ words: cur });
  const texts = sentences.map((x) => x.words.map((w) => w.text).join(' '));
  const anchorAt = stepAnchors.map((a) => texts.findIndex((t) => t.toLowerCase().includes(a.toLowerCase())));
  return sentences.map((x, i) => {
    let step: number | undefined;
    anchorAt.forEach((at, s) => {
      if (at >= 0 && at <= i) step = s;
    });
    return { start: x.words[0]!.start, end: x.words[x.words.length - 1]!.end, text: texts[i]!, ...(step === undefined ? {} : { step }) };
  });
}
