import { useState } from 'react';
import type { ToolId } from './guides';
import { guideFor } from './guides-es';
import { useTr, useUi } from './i18n';
import { readStored, writeStored } from './storage';
import { useAudio } from './audio/AudioProvider';
import { ListenButton, useSpokenStep } from './audio/SoundControls';

const KEY = 'guide-collapsed';

/** "How to use this" box at the top of every tool. Remembers if the person hid it. */
export function Guide({ id }: { id: ToolId }) {
  const ui = useUi();
  const tr = useTr();
  const g = guideFor(id, ui);
  const audio = useAudio();
  const spoken = useSpokenStep(id);
  const entry = audio.guideEntry(id);
  const playingThis = !!entry && audio.now?.entry.id === entry.id;
  const jump = (i: number) => {
    const cue = entry?.cues?.find((c) => c.step === i);
    if (cue) audio.seek(cue.start);
  };
  const [open, setOpen] = useState(() => !(readStored<string[]>(KEY) ?? []).includes(id));
  const narrow = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 1000px)').matches;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    const set = new Set(readStored<string[]>(KEY) ?? []);
    if (next) set.delete(id);
    else set.add(id);
    writeStored(KEY, [...set]);
  };

  return (
    <section className={`guide ${open ? 'open' : ''}`} aria-labelledby="page-title">
      <div className="guide-head">
        <div>
          <h1 className="guide-title" id="page-title">
            {g.title}
          </h1>
          <p className="guide-lead">{g.oneLiner}</p>
          <ListenButton page={id} />
        </div>
        <div className="row no-print">
          <button type="button" className="btn link" onClick={() => window.print()}>
            {tr('Print', 'Imprimir')}
          </button>
          <button type="button" className="btn link" onClick={toggle} aria-expanded={open}>
            {open ? tr('Hide instructions', 'Ocultar instrucciones') : tr('How to use this', 'Cómo usar esto')}
          </button>
        </div>
      </div>
      {open && (
        <div className="guide-body no-print">
          <div>
            <h2 className="guide-sub">{tr('How to use it', 'Cómo usarlo')}</h2>
            <ol className="steps">
              {g.steps.map((s, i) => (
                <li key={i} className={spoken === i ? 'spoken' : undefined} aria-current={spoken === i ? 'step' : undefined}>
                  {s}
                  {playingThis && entry?.cues?.some((c) => c.step === i) && (
                    <button type="button" className="btn link step-jump" onClick={() => jump(i)} aria-label={`${tr('Play from step', 'Reproducir desde el paso')} ${i + 1}`}>
                      ▶
                    </button>
                  )}
                </li>
              ))}
            </ol>
            {g.example && <p className="small muted">{g.example}</p>}
          </div>
          <details className="guide-extra" open={!narrow}>
            <summary>{tr('More about this tool', 'Más sobre esta herramienta')}</summary>
            <h2 className="guide-sub">{tr("Who it's for", 'Para quién es')}</h2>
            <p className="small">{g.who}</p>
            <h2 className="guide-sub">{tr('What you get', 'Qué obtiene')}</h2>
            <p className="small">{g.youGet}</p>
            {g.words && (
              <>
                <h2 className="guide-sub">{tr('Words to know', 'Palabras clave')}</h2>
                <dl className="glossary compact">
                  {g.words.map(([t, d]) => (
                    <div key={t}>
                      <dt>{t}</dt>
                      <dd>{d}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </details>
        </div>
      )}
    </section>
  );
}
