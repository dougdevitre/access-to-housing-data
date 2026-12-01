import { useId, useState } from 'react';
import { ACCEPT, readTableFile, type LoadedTable } from './files';
import { useTr } from './i18n';
import { useAudio } from './audio/AudioProvider';

/** Drag-and-drop or click-to-choose for Excel, CSV and JSON. The file is read in the browser only. */
export function FileDrop({ onLoad, onError }: { onLoad: (t: LoadedTable) => void; onError: (msg: string) => void }) {
  const tr = useTr();
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const hint = useId();
  const audio = useAudio();

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onLoad(await readTableFile(file));
      audio.sfx('file-loaded');
    } catch (e) {
      onError(`${tr('Could not read', 'No se pudo leer')} ${file.name}: ${(e as Error).message}`);
      audio.sfx('file-error');
      audio.moment('file-error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <label
      className={dragging ? 'drop active' : 'drop'}
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragging) audio.sfx('file-hover');
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void handle(e.dataTransfer.files[0]);
      }}
    >
      <input type="file" accept={ACCEPT} aria-describedby={hint} onChange={(e) => void handle(e.target.files?.[0])} />
      <strong>{busy ? tr('Reading your file…', 'Leyendo su archivo…') : tr('Drag your file here', 'Arrastre su archivo aquí')}</strong>
      <span className="muted small" id={hint}>
        {tr('or click to choose an Excel, CSV or JSON file · it stays on your computer', 'o haga clic para elegir un archivo Excel, CSV o JSON · se queda en su computadora')}
      </span>
    </label>
  );
}
