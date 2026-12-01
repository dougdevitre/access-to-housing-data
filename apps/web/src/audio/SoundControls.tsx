import { useEffect, useId, useRef, useState } from 'react';
import { useTr } from '../i18n';
import { useAudio } from './AudioProvider';
import { formatTime, type SoundMode } from './logic';

/** Header speaker button: sound mode, volume and Stop all. Hidden until audio files exist. */
export function SoundMenu() {
  const tr = useTr();
  const a = useAudio();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!a.available) return null;

  const MODES: Array<[SoundMode, string]> = [
    ['off', tr('Off', 'Apagado')],
    ['voice', tr('Voice guide only', 'Solo guía de voz')],
    ['voice-sfx', tr('Voice + sound effects', 'Voz + efectos')],
    ...(reduceMotion ? [] : ([['all', tr('Everything, with music', 'Todo, con música')]] as Array<[SoundMode, string]>)),
  ];

  return (
    <div className="sound-menu" ref={ref}>
      <button
        type="button"
        className="btn ghost small-btn"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        aria-label={tr(`Sound: ${a.mode === 'off' ? 'off' : 'on'}`, `Sonido: ${a.mode === 'off' ? 'apagado' : 'encendido'}`)}
      >
        <span aria-hidden="true">{a.mode === 'off' ? '🔇' : '🔊'}</span> {tr('Sound', 'Sonido')}
      </button>
      {open && (
        <div className="sound-panel" id={panelId} role="group" aria-label={tr('Sound settings', 'Ajustes de sonido')}>
          <fieldset>
            <legend>{tr('Sound', 'Sonido')}</legend>
            {MODES.map(([m, label]) => (
              <label key={m} className="check">
                <input
                  type="radio"
                  name="sound-mode"
                  checked={a.mode === m}
                  onChange={() => {
                    const wasOff = a.mode === 'off';
                    if (m === 'off') {
                      if (!wasOff) a.sfx('sound-off', 'voice-sfx');
                      a.setMode(m);
                      return;
                    }
                    a.setMode(m);
                    a.sfx('sound-on', m);
                    if (wasOff) a.moment('sound-on', m);
                  }}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="field">
            {tr('Volume', 'Volumen')}
            <input type="range" min={0} max={1} step={0.05} value={a.volume} onChange={(e) => a.setVolume(Number(e.target.value))} />
          </label>
          <button type="button" className="btn small-btn" onClick={a.stopAll} disabled={!a.now}>
            {tr('Stop all sound', 'Detener todo el sonido')}
          </button>
          <p className="small muted">{tr('Audio never plays until you tap Listen.', 'El audio nunca suena hasta que toque Escuchar.')}</p>
        </div>
      )}
    </div>
  );
}

/** "Listen to this guide" with play/pause, time, live captions and the AI-voice label. */
export function ListenButton({ page }: { page: string }) {
  const tr = useTr();
  const a = useAudio();
  const entry = a.guideEntry(page);
  if (!entry) return null;
  const mine = a.now?.entry.id === entry.id ? a.now : null;
  const playing = !!mine && !mine.paused;

  return (
    <div className="listen no-print">
      <div className="row wrap">
        <button
          type="button"
          className="btn small-btn"
          aria-label={
            playing
              ? tr('Pause the audio guide', 'Pausar la guía de audio')
              : tr(`Listen to this guide, plays audio, ${formatTime(entry.durationMs)}`, `Escuchar esta guía, reproduce audio, ${formatTime(entry.durationMs)}`)
          }
          onClick={() => {
            if (a.mode === 'off') a.setMode('voice');
            if (mine) a.toggle();
            else a.playGuide(page);
          }}
        >
          <span aria-hidden="true">{playing ? '❚❚' : '▶'}</span> {playing ? tr('Pause', 'Pausar') : tr('Listen', 'Escuchar')}{' '}
          <span className="muted">
            {mine ? `${formatTime(mine.time * 1000)} / ` : ''}
            {formatTime(entry.durationMs)}
          </span>
        </button>
        {mine && (
          <button type="button" className="btn link" onClick={a.stopAll}>
            {tr('Stop', 'Detener')}
          </button>
        )}
      </div>
      {a.blocked && mine && <p className="small">{tr('Tap Listen again to play.', 'Toque Escuchar otra vez para reproducir.')}</p>}
      {mine && (
        <p className="caption-strip" aria-live="off">
          {mine.cue?.text ?? ' '}
        </p>
      )}
      <p className="small muted ai-voice-note">
        {tr("This guide uses an AI version of Doug Devitre's voice, made with his permission.", 'Esta guía usa una versión de la voz de Doug Devitre hecha con IA, con su permiso.')}
      </p>
    </div>
  );
}

/** The help step currently being spoken, so the guide can highlight it. */
export function useSpokenStep(page: string): number | null {
  const a = useAudio();
  const entry = a.guideEntry(page);
  if (!entry || a.now?.entry.id !== entry.id) return null;
  return a.now.cue?.step ?? null;
}
