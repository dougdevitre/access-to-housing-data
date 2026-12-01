import { useEffect, useRef, useState } from 'react';
import { useTr } from './i18n';
import { copyText } from './util';
import { useAudio } from './audio/AudioProvider';

const REPO_ISSUES = 'https://github.com/dougdevitre/access-to-housing-data/issues/new';

/** Feedback button. Nothing is sent from this site: the person chooses where their note goes. */
export function Feedback() {
  const tr = useTr();
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const audio = useAudio();

  useEffect(() => {
    const d = dialog.current;
    const onClose = () => setCopied(false);
    d?.addEventListener('close', onClose);
    return () => d?.removeEventListener('close', onClose);
  }, []);

  const page = window.location.hash || '#/home';
  const body = `${text.trim()}\n\n---\nPage: ${page}\nScreen: ${window.innerWidth}px`;
  const issueUrl = `${REPO_ISSUES}?${new URLSearchParams({ title: `Feedback: ${page}`, body, labels: 'feedback' }).toString()}`;

  return (
    <>
      <button className="btn ghost small-btn" type="button" onClick={() => {
          dialog.current?.showModal();
          audio.moment('feedback');
        }}>
        {tr('Feedback', 'Comentarios')}
      </button>
      <dialog ref={dialog} className="dialog" aria-labelledby="fb-title">
        <form method="dialog" className="dialog-body" onSubmit={(e) => e.preventDefault()}>
          <h2 id="fb-title">{tr('Tell us what was confusing', 'Díganos qué fue confuso')}</h2>
          <p className="small muted">
            {tr(
              'Please do not include names, addresses, incomes or other personal details. Nothing is sent until you choose an option below.',
              'No incluya nombres, direcciones, ingresos ni otros datos personales. No se envía nada hasta que elija una opción abajo.',
            )}
          </p>
          <label className="field">
            {tr('Your feedback', 'Sus comentarios')}
            <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <div className="row wrap">
            <button
              type="button"
              className="btn"
              disabled={!text.trim()}
              onClick={async () => {
                setCopied(await copyText(body));
              }}
            >
              {copied ? tr('Copied', 'Copiado') : tr('Copy to send privately', 'Copiar para enviar en privado')}
            </button>
            <a className={`btn ghost ${text.trim() ? '' : 'disabled'}`} aria-disabled={!text.trim()} href={text.trim() ? issueUrl : undefined} target="_blank" rel="noreferrer">
              {tr('Post publicly on GitHub', 'Publicar en GitHub (público)')}
            </a>
            <button type="button" className="btn link" onClick={() => dialog.current?.close()}>
              {tr('Close', 'Cerrar')}
            </button>
          </div>
          <p className="small muted">
            {tr('To send privately, paste your copied note into the contact form at ', 'Para enviar en privado, pegue su nota en el formulario de contacto de ')}
            <a href="https://dougdevitre.org" target="_blank" rel="noreferrer">
              dougdevitre.org
            </a>
            .
          </p>
        </form>
      </dialog>
    </>
  );
}
