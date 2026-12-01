import { describe, expect, it } from 'vitest';
import { cuesFromWords, MomentGate, SfxGate, allows, cueAt, cuesFromAlignment, findAudio, formatTime, parseManifest, safeSrc } from '../src/audio/logic';

const align = (text: string, perChar = 0.05) => ({
  characters: [...text],
  character_start_times_seconds: [...text].map((_, i) => i * perChar),
  character_end_times_seconds: [...text].map((_, i) => (i + 1) * perChar),
});

describe('audio rules', () => {
  it('lets each mode play only what it allows', () => {
    expect(allows('off', 'vo')).toBe(false);
    expect(allows('voice', 'vo')).toBe(true);
    expect(allows('voice', 'sfx')).toBe(false);
    expect(allows('voice-sfx', 'sfx')).toBe(true);
    expect(allows('voice-sfx', 'mus')).toBe(false);
    expect(allows('all', 'mus')).toBe(true);
  });

  it('accepts only safe same-site audio paths', () => {
    expect(safeSrc('/audio/en/vo_home_en.3f9a1c.mp3')).toBe('/audio/en/vo_home_en.3f9a1c.mp3');
    expect(safeSrc('https://evil.example/x.mp3')).toBeNull();
    expect(safeSrc('/audio/../secret.mp3')).toBeNull();
    expect(safeSrc('/audio/en/x.js')).toBeNull();
  });

  it('drops malformed manifest entries and picks the right language', () => {
    const m = parseManifest({
      version: 1,
      files: [
        { id: 'vo_costs', type: 'vo', lang: 'en', page: 'costs', src: '/audio/en/vo_costs_en.mp3', durationMs: 1000 },
        { id: 'vo_costs', type: 'vo', lang: 'es', page: 'costs', src: '/audio/es/vo_costs_es.mp3', durationMs: 1000 },
        { id: 'sfx_copy', type: 'sfx', lang: null, src: '/audio/shared/sfx_copy.mp3', durationMs: 200 },
        { id: 'bad', type: 'vo', src: 'javascript:alert(1)' },
      ],
    });
    expect(m.files).toHaveLength(3);
    expect(findAudio(m, 'vo_costs', 'es')!.src).toContain('/es/');
    expect(findAudio(m, 'vo_costs', 'fr')!.src).toContain('/en/');
    expect(findAudio(m, 'sfx_copy', 'es')).not.toBeNull();
    expect(parseManifest(null).files).toHaveLength(0);
  });

  it('turns character timings into sentence captions with step numbers', () => {
    const text = 'Step one: add homes. Step two: fix problems! Done.';
    const cues = cuesFromAlignment(align(text), [0, text.indexOf('Step two')]);
    expect(cues.map((c) => c.text)).toEqual(['Step one: add homes.', 'Step two: fix problems!', 'Done.']);
    expect(cues.map((c) => c.step)).toEqual([0, 1, 1]);
    expect(cueAt(cues, cues[1]!.start + 0.01)!.text).toMatch(/fix problems/);
    expect(formatTime(32_400)).toBe('0:32');
  });

  it('limits moment clips and effects', () => {
    const g = new MomentGate(20_000);
    expect(g.shouldPlay('a', 0, false)).toBe(true);
    expect(g.shouldPlay('a', 60_000, false)).toBe(false); // once per visit
    expect(g.shouldPlay('b', 5_000, false)).toBe(false); // too soon
    expect(g.shouldPlay('b', 30_000, true)).toBe(false); // guide playing
    expect(g.shouldPlay('b', 30_000, false)).toBe(true);
    const s = new SfxGate(300);
    expect(s.shouldPlay(0, false)).toBe(true);
    expect(s.shouldPlay(100, false)).toBe(false);
    expect(s.shouldPlay(500, true)).toBe(false);
    expect(s.shouldPlay(500, false)).toBe(true);
  });

  it('builds captions from word timings and skips delivery tags', () => {
    const w = (text: string, start: number) => ({ text, start, end: start + 0.3 });
    const cues = cuesFromWords([w('[gently]', 0), w('Choose', 0.5), w('one.', 1), w('Enter', 2), w('rent.', 2.5)], ['Choose', 'Enter']);
    expect(cues).toEqual([
      { start: 0.5, end: 1.3, text: 'Choose one.', step: 0 },
      { start: 2, end: 2.8, text: 'Enter rent.', step: 1 },
    ]);
  });
});
