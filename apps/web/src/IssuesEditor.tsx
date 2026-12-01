import { useEffect, useMemo, useRef, useState } from 'react';
import { useAudio } from './audio/AudioProvider';
import {
  applySafeFixes,
  coerce,
  coerceRecord,
  planFix,
  scoreCompleteness,
  toCsv,
  validateRecords,
  type DataRecord,
  type Issue,
  type SchemaIndex,
  type Severity,
} from '@access-to-housing-data/core';
import { downloadTable, type FileKind } from './files';
import { useTr } from './i18n';
import { download } from './util';

export interface IssuesEditorProps {
  index: SchemaIndex;
  resource: string;
  records: DataRecord[];
  onChange: (records: DataRecord[]) => void;
  /** Values arrived as text (CSV/Excel) and should be converted to each field's type. */
  textValues: boolean;
  affordability?: boolean;
  fileBase: string;
  /** Show the per-listing score table. */
  showScores?: boolean;
}

export function useIssues(index: SchemaIndex, resource: string, records: DataRecord[], textValues: boolean, affordability?: boolean) {
  const aff = affordability ?? records.some((r) => Object.keys(r).some((k) => k.startsWith('AH_')));
  return useMemo<Issue[]>(() => validateRecords(index, resource, records, { coerceStrings: textValues, affordability: aff }), [index, resource, records, textValues, aff]);
}

/** Problem list with one-click fixes, inline editing and a corrected-file download. */
export function IssuesEditor({ index, resource, records, onChange, textValues, affordability, fileBase, showScores = true }: IssuesEditorProps) {
  const tr = useTr();
  const SEV: Record<Severity, string> = { error: tr('Must fix', 'Debe corregirse'), warning: tr('Should fix', 'Conviene corregir'), info: tr('FYI', 'Aviso') };
  const [severity, setSeverity] = useState<Severity | 'all'>('all');
  const [format, setFormat] = useState<FileKind>('xlsx');
  const [note, setNote] = useState<string | null>(null);
  const [history, setHistory] = useState<DataRecord[][]>([]);

  const issues = useIssues(index, resource, records, textValues, affordability);
  const audio = useAudio();
  const hadIssues = useRef(false);
  const scores = useMemo(() => records.map((r) => scoreCompleteness(index, resource, r)), [index, resource, records]);

  const counts = { error: 0, warning: 0, info: 0 };
  for (const i of issues) counts[i.severity]++;
  const shown = severity === 'all' ? issues : issues.filter((i) => i.severity === severity);
  const avg = scores.length ? Math.round(scores.reduce((a, s) => a + s.score, 0) / scores.length) : null;
  const safeCount = issues.filter((i) => records[i.recordIndex] && planFix(index, resource, records[i.recordIndex]!, i)?.safe).length;

  useEffect(() => {
    const errors = issues.filter((i) => i.severity === 'error').length;
    if (issues.length) hadIssues.current = true;
    if (errors) audio.moment('must-fix');
    else if (!issues.length && hadIssues.current) {
      audio.sfx('all-clear');
      audio.moment('all-clear');
    }
    if (issues.some((i) => records[i.recordIndex] && planFix(index, resource, records[i.recordIndex]!, i)?.safe === false)) audio.moment('spelling');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issues]);

  const commit = (next: DataRecord[], message: string) => {
    setHistory((h) => [...h.slice(-19), records]);
    onChange(next);
    setNote(message);
  };

  const applyAll = () => {
    const { records: next, applied } = applySafeFixes(index, resource, records, issues);
    audio.sfx('fix-all');
    audio.moment('validate-fixed');
    commit(next, tr(`Applied ${applied} fixes. Check the list again for anything left.`, `Se aplicaron ${applied} correcciones. Revise la lista por si queda algo.`));
  };

  const applyOne = (i: Issue) => {
    const rec = records[i.recordIndex];
    const plan = rec && planFix(index, resource, rec, i);
    if (!plan) return;
    const next = records.slice();
    next[i.recordIndex] = plan.apply(rec);
    audio.sfx('fix-one');
    commit(next, `${tr('Row', 'Fila')} ${i.recordIndex + 1}: ${plan.label}.`);
  };

  const editValue = (i: Issue, raw: string) => {
    const rec = records[i.recordIndex];
    if (!rec) return;
    const def = index.field(resource, i.field) ?? index.fieldLoose(resource, i.field);
    const value = raw.trim() === '' ? undefined : !textValues && def ? coerce(def, raw) : raw;
    const next = records.slice();
    const copy = { ...rec };
    if (value === undefined) delete copy[i.field];
    else copy[i.field] = value;
    next[i.recordIndex] = copy;
    audio.sfx('save');
    commit(next, `${tr('Row', 'Fila')} ${i.recordIndex + 1}: ${tr('updated', 'actualizado')} ${i.field}.`);
  };

  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    audio.sfx('undo');
    onChange(prev);
    setNote(tr('Undid the last change.', 'Se deshizo el último cambio.'));
  };

  const exportRecords = () => records.map((r) => coerceRecord(index, resource, r));

  return (
    <div className="issues-editor">
      <div className="stats">
        <Stat label={tr('Rows checked', 'Filas revisadas')} value={records.length} />
        <Stat label={SEV.error} value={counts.error} tone={counts.error ? 'bad' : 'good'} />
        <Stat label={SEV.warning} value={counts.warning} tone={counts.warning ? 'warn' : 'good'} />
        <Stat label={SEV.info} value={counts.info} />
        {showScores && avg !== null && <Stat label={tr('Average score', 'Puntuación promedio')} value={`${avg}/100`} tone={avg >= 80 ? 'good' : avg >= 60 ? 'warn' : 'bad'} />}
      </div>

      <div className="fixbar">
        <button type="button" className="btn primary" disabled={!safeCount} onClick={applyAll}>
          {tr(`Apply ${safeCount} safe fixes`, `Aplicar ${safeCount} correcciones seguras`)}
        </button>
        <button type="button" className="btn ghost" disabled={!history.length} onClick={undo}>
          {tr('Undo', 'Deshacer')}
        </button>
        <span className="small muted">
          {tr(
            'Safe fixes only change capital letters, number formats and column names. Spelling guesses need your OK one at a time.',
            'Las correcciones seguras solo cambian mayúsculas, formatos de números y nombres de columnas. Las correcciones de ortografía necesitan su aprobación una por una.',
          )}
        </span>
      </div>
      <p className="small" role="status" aria-live="polite">
        {note}
      </p>

      <div className="output-head">
        <div className="seg compact" role="radiogroup" aria-label={tr('Filter by type', 'Filtrar por tipo')}>
          {(['all', 'error', 'warning', 'info'] as const).map((s) => (
            <label key={s} className={severity === s ? 'seg-item active' : 'seg-item'}>
              <input type="radio" name="sev" checked={severity === s} onChange={() => setSeverity(s)} />
              {s === 'all' ? `${tr('All', 'Todos')} (${issues.length})` : `${SEV[s]} (${counts[s]})`}
            </label>
          ))}
        </div>
        <div className="row wrap">
          <label className="inline-field">
            <span className="sr-only">{tr('File format', 'Formato de archivo')}</span>
            <select value={format} onChange={(e) => setFormat(e.target.value as FileKind)}>
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
            </select>
          </label>
          <button type="button" className="btn" onClick={() => {
              audio.sfx('download');
              void downloadTable(`${fileBase}-corrected`, exportRecords(), format);
            }}>
            {tr('Download corrected file', 'Descargar archivo corregido')}
          </button>
          <button
            type="button"
            className="btn ghost"
            disabled={!issues.length}
            onClick={() => download(`${fileBase}-problems.csv`, toCsv(issues.map((i) => ({ row: i.recordIndex + 1, type: SEV[i.severity], field: i.field, problem: i.message, suggestion: i.suggestion ?? '' }))), 'text/csv')}
          >
            {tr('Download problem list', 'Descargar lista de problemas')}
          </button>
        </div>
      </div>

      {shown.length ? (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">{tr('Problems found', 'Problemas encontrados')}</caption>
            <thead>
              <tr>
                <th scope="col">{tr('Row', 'Fila')}</th>
                <th scope="col">{tr('Type', 'Tipo')}</th>
                <th scope="col">{tr('Column', 'Columna')}</th>
                <th scope="col">{tr("What's wrong", 'Qué está mal')}</th>
                <th scope="col">{tr('Fix it', 'Corregir')}</th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, 500).map((i, n) => {
                const rec = records[i.recordIndex];
                const plan = rec ? planFix(index, resource, rec, i) : null;
                const current = rec?.[i.field];
                const editable = rec && i.code !== 'UNKNOWN_FIELD' && i.code !== 'FIELD_NAME_CASE' && i.field;
                return (
                  <tr key={`${i.recordIndex}-${i.field}-${i.code}-${n}`}>
                    <td className="num">{i.recordIndex >= 0 ? i.recordIndex + 1 : '—'}</td>
                    <td>
                      <span className={`pill ${i.severity}`}>{SEV[i.severity]}</span>
                    </td>
                    <td>
                      <code>{i.field}</code>
                    </td>
                    <td className="small">{i.message}</td>
                    <td className="fix-cell">
                      {plan && (
                        <button type="button" className={plan.safe ? 'btn small-btn' : 'btn ghost small-btn'} onClick={() => applyOne(i)}>
                          {plan.label}
                        </button>
                      )}
                      {editable && (
                        <EditCell
                          key={String(current)}
                          label={`${tr('New value for', 'Nuevo valor para')} ${i.field}, ${tr('row', 'fila')} ${i.recordIndex + 1}`}
                          value={Array.isArray(current) ? current.join(', ') : current == null ? '' : typeof current === 'object' ? JSON.stringify(current) : String(current)}
                          onCommit={(v) => editValue(i, v)}
                        />
                      )}
                      {!plan && !editable && i.suggestion && <code>{i.suggestion}</code>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {shown.length > 500 && <p className="muted small">{tr('Showing the first 500. Download the problem list for all of them.', 'Se muestran los primeros 500. Descargue la lista para verlos todos.')}</p>}
        </div>
      ) : (
        <div className="notice good">{tr('Nothing to fix here.', 'No hay nada que corregir.')}</div>
      )}

      {showScores && (
        <details className="scores">
          <summary>{tr('Score for each row', 'Puntuación por fila')}</summary>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">{tr('Score', 'Puntuación')}</th>
                  <th scope="col" className="num">
                    {tr('Key details filled', 'Datos clave llenos')}
                  </th>
                  <th scope="col">{tr('Still missing', 'Falta')}</th>
                </tr>
              </thead>
              <tbody>
                {scores.slice(0, 200).map((s, n) => (
                  <tr key={n}>
                    <td className="num">{n + 1}</td>
                    <td>
                      <span className={`pill grade-${s.grade}`}>
                        {s.score} · {s.grade}
                      </span>
                    </td>
                    <td className="num">{`${s.keyFilled}/${s.keyTotal}`}</td>
                    <td className="small">{s.missingKeyFields.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}

function EditCell({ value, label, onCommit }: { value: string; label: string; onCommit: (v: string) => void }) {
  const [v, setV] = useState(value);
  const tr = useTr();
  return (
    <form
      className="edit-cell"
      onSubmit={(e) => {
        e.preventDefault();
        if (v !== value) onCommit(v);
      }}
    >
      <input aria-label={label} value={v} onChange={(e) => setV(e.target.value)} />
      <button type="submit" className="btn ghost small-btn" disabled={v === value}>
        {tr('Save', 'Guardar')}
      </button>
    </form>
  );
}

export function Stat({ label, value, tone }: { label: string; value: number | string; tone?: 'good' | 'warn' | 'bad' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <div className="stat-value">{typeof value === 'number' ? value.toLocaleString() : value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
