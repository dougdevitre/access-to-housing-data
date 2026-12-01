import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLang } from '../i18n';
import { usePersistentState } from '../storage';
import { EMPTY_MANIFEST, MomentGate, SfxGate, allows, cueAt, findAudio, guideFor, parseManifest, type Cue, type Manifest, type ManifestEntry, type SoundMode } from './logic';

export interface NowPlaying {
  entry: ManifestEntry;
  time: number;
  paused: boolean;
  cue: Cue | null;
}

interface AudioApi {
  /** True once the manifest has loaded and holds at least one file. */
  available: boolean;
  mode: SoundMode;
  setMode: (m: SoundMode) => void;
  volume: number;
  setVolume: (v: number) => void;
  now: NowPlaying | null;
  guideEntry: (page: string) => ManifestEntry | null;
  playGuide: (page: string) => void;
  toggle: () => void;
  seek: (seconds: number) => void;
  stopAll: () => void;
  /** `asMode` lets a caller that just changed the mode play a sound before the new mode reaches state. */
  sfx: (event: string, asMode?: SoundMode) => void;
  moment: (id: string, asMode?: SoundMode) => void;
  blocked: boolean;
}

const noop = () => {};
const Ctx = createContext<AudioApi>({
  available: false,
  mode: 'off',
  setMode: noop,
  volume: 0.8,
  setVolume: noop,
  now: null,
  guideEntry: () => null,
  playGuide: noop,
  toggle: noop,
  seek: noop,
  stopAll: noop,
  sfx: noop,
  moment: noop,
  blocked: false,
});

export const useAudio = () => useContext(Ctx);

const MUSIC_DUCK = 0.3; // about -10 dB under the voice

/** Loads the audio manifest (a few KB) once the page is idle. Audio files load only when played. */
function useManifest(): Manifest {
  const [m, setM] = useState<Manifest>(EMPTY_MANIFEST);
  useEffect(() => {
    let live = true;
    const load = () =>
      fetch('/audio/manifest.json')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => live && setM(parseManifest(j)))
        .catch(() => undefined);
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(load);
    else setTimeout(load, 1500);
    return () => {
      live = false;
    };
  }, []);
  return m;
}

export function AudioProvider({ children, page }: { children: ReactNode; page: string }) {
  const lang = useLang();
  const manifest = useManifest();
  const [mode, setModeRaw] = usePersistentState<SoundMode>('sound-mode', 'off');
  const [volume, setVolume] = usePersistentState('sound-volume', 0.8);
  const [now, setNow] = useState<NowPlaying | null>(null);
  const [blocked, setBlocked] = useState(false);
  const voice = useRef<HTMLAudioElement | null>(null);
  const music = useRef<HTMLAudioElement | null>(null);
  const moments = useRef(new MomentGate());
  const sfxGate = useRef(new SfxGate());
  const sfxCache = useRef(new Map<string, HTMLAudioElement>());
  const nowRef = useRef<NowPlaying | null>(null);
  nowRef.current = now;

  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const effectiveMode: SoundMode = reduceMotion && mode === 'all' ? 'voice-sfx' : mode;
  // Delayed callbacks (timers on pages) hold an older copy of this API; they read the live mode from here,
  // so nothing plays after the visitor turns sound off.
  const modeRef = useRef(effectiveMode);
  modeRef.current = effectiveMode;

  // When sound effects are on, preload them (about 200 KB) so the first click is not delayed.
  useEffect(() => {
    if (!allows(effectiveMode, 'sfx')) return;
    for (const f of manifest.files) {
      if (f.type !== 'sfx' || sfxCache.current.has(f.src)) continue;
      const a = new Audio();
      a.preload = 'auto';
      a.src = f.src;
      sfxCache.current.set(f.src, a);
    }
  }, [manifest, effectiveMode]);

  const stopAll = useCallback(() => {
    for (const a of [voice.current, music.current]) {
      if (a) {
        a.pause();
        a.removeAttribute('src');
        a.load();
      }
    }
    voice.current = null;
    music.current = null;
    setNow(null);
  }, []);

  const setMode = useCallback(
    (m: SoundMode) => {
      setModeRaw(m);
      if (m === 'off') stopAll();
    },
    [setModeRaw, stopAll],
  );

  // Stop everything when the page or language changes.
  useEffect(() => stopAll, [page, lang, stopAll]);

  // Pause when the tab is hidden; resume only on a tap.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) {
        voice.current?.pause();
        music.current?.pause();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  useEffect(() => {
    if (voice.current) voice.current.volume = volume;
    if (music.current) music.current.volume = volume * (voice.current && !voice.current.paused ? MUSIC_DUCK : 1) * 0.6;
  }, [volume]);

  const startVoice = useCallback(
    (entry: ManifestEntry, withMusic: ManifestEntry | null) => {
      stopAll();
      const a = new Audio(entry.src);
      a.preload = 'auto';
      a.volume = volume;
      voice.current = a;
      const update = () => {
        const t = a.currentTime;
        setNow({ entry, time: t, paused: a.paused, cue: cueAt(entry.cues, t) });
      };
      a.addEventListener('timeupdate', update);
      a.addEventListener('play', () => {
        update();
        ramp(music.current, volume * 0.6 * MUSIC_DUCK, 150);
      });
      a.addEventListener('pause', () => {
        update();
        ramp(music.current, volume * 0.6, 800);
      });
      a.addEventListener('ended', () => {
        setNow(null);
        voice.current = null;
        ramp(music.current, 0, 2000, () => music.current?.pause());
      });
      a.addEventListener('error', () => setNow(null));
      if (withMusic) {
        const mu = new Audio(withMusic.src);
        mu.volume = 0;
        music.current = mu;
        mu.play().then(() => ramp(mu, volume * 0.6 * MUSIC_DUCK, 1000)).catch(() => undefined);
      }
      setNow({ entry, time: 0, paused: false, cue: null });
      a.play()
        .then(() => setBlocked(false))
        .catch(() => {
          setBlocked(true);
          setNow({ entry, time: 0, paused: true, cue: null });
        });
    },
    [stopAll, volume],
  );

  const api = useMemo<AudioApi>(() => {
    const available = manifest.files.length > 0;
    return {
      available,
      mode: effectiveMode,
      setMode,
      volume,
      setVolume,
      now,
      blocked,
      guideEntry: (p) => (available ? guideFor(manifest, p, lang) : null),
      playGuide: (p) => {
        const entry = guideFor(manifest, p, lang);
        if (!entry) return;
        const bed = allows(effectiveMode, 'mus') ? findAudio(manifest, `mus_${p}-bed`, lang) : null;
        startVoice(entry, bed);
      },
      toggle: () => {
        const a = voice.current;
        if (!a) return;
        if (a.paused) a.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
        else a.pause();
      },
      seek: (s) => {
        if (voice.current) voice.current.currentTime = Math.max(0, s);
      },
      stopAll,
      sfx: (event, asMode) => {
        if (!allows(asMode ?? modeRef.current, 'sfx')) return;
        const e = findAudio(manifest, `sfx_${event}`, lang);
        if (!e || !sfxGate.current.shouldPlay(performance.now(), !!nowRef.current && !nowRef.current.paused)) return;
        // Reuse a preloaded element; clone it if it is still playing so quick repeats overlap cleanly.
        const base = sfxCache.current.get(e.src) ?? new Audio(e.src);
        sfxCache.current.set(e.src, base);
        const a = base.paused || base.ended ? base : (base.cloneNode() as HTMLAudioElement);
        a.currentTime = 0;
        a.volume = volume * 0.7;
        a.play().catch(() => undefined);
      },
      moment: (id, asMode) => {
        if (!allows(asMode ?? modeRef.current, 'vo')) return;
        const e = findAudio(manifest, `vo_m-${id}`, lang) ?? findAudio(manifest, `vo_${id}`, lang);
        if (!e || !moments.current.shouldPlay(id, performance.now(), !!nowRef.current && !nowRef.current.paused)) return;
        startVoice(e, null);
      },
    };
  }, [manifest, effectiveMode, setMode, volume, setVolume, now, blocked, lang, startVoice, stopAll]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

/** Smooth volume change (a simple broadcast-style duck). */
function ramp(el: HTMLAudioElement | null, target: number, ms: number, done?: () => void) {
  if (!el) return;
  const from = el.volume;
  const t0 = performance.now();
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / ms);
    el.volume = Math.max(0, Math.min(1, from + (target - from) * k));
    if (k < 1) requestAnimationFrame(step);
    else done?.();
  };
  requestAnimationFrame(step);
}
