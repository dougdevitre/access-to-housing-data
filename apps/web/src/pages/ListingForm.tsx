import { useEffect, useMemo, useState } from 'react';
import {
  KEY_PROPERTY_FIELDS,
  PROPERTY_TYPE_CODES,
  checkFairHousing,
  costInputFromListing,
  fieldLabel,
  generateMockRecords,
  isActive,
  lookupLabel,
  scoreCompleteness,
  validateRecords,
  type DataRecord,
  type FieldDef,
  type Language,
  type SchemaIndex,
} from '@access-to-housing-data/core';
import { download } from '../util';
import { useTr } from '../i18n';
import { useAudio } from '../audio/AudioProvider';
import { readStored, usePersistentState, writeStored } from '../storage';
import { PUBLISH_KEY, type PublishWork } from './PublishWizard';
import { sendToCalculator } from './CostCalculator';

const INPUT_TYPES = new Set(['String', 'Number', 'Boolean', 'Date', 'Timestamp', 'String List, Single', 'String List, Multi']);

export function ListingForm({ index, lang }: { index: SchemaIndex; lang: Language }) {
  const types = index.lookup('PropertyType').filter((v) => PROPERTY_TYPE_CODES[v.value] && v.value !== 'Commercial Real Estate');
  const tr = useTr();
  const [record, setRecord, clearDraft] = usePersistentState<DataRecord>('listing-draft', { PropertyType: 'Residential' });
  const toPublish = /to=publish/.test(window.location.hash);
  const [added, setAdded] = useState<number | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [affordable, setAffordable] = useState(() => /affordable=1/.test(window.location.hash) || Object.keys(record).some((k) => k.startsWith('AH_')));
  const code = PROPERTY_TYPE_CODES[String(record.PropertyType ?? '')] ?? null;

  const applicable = useMemo(
    () =>
      index
        .fieldsFor('Property')
        .filter((f) => f.type && INPUT_TYPES.has(f.type) && (!code || !f.propertyTypes.length || f.propertyTypes.includes(code)))
        .filter((f) => affordable || !f.extension),
    [index, code, affordable],
  );
  const keyFields = applicable.filter((f) => (KEY_PROPERTY_FIELDS as readonly string[]).includes(f.name) && f.name !== 'PropertyType');
  const groups = useMemo(() => {
    const m = new Map<string, FieldDef[]>();
    for (const f of applicable) {
      if ((KEY_PROPERTY_FIELDS as readonly string[]).includes(f.name) || f.extension) continue;
      const g = f.groups[0] ?? 'Other';
      m.set(g, [...(m.get(g) ?? []), f]);
    }
    return [...m].sort((a, b) => a[0].localeCompare(b[0]));
  }, [applicable]);

  const affordabilityFields = applicable.filter((f) => f.extension);
  const issues = useMemo(() => validateRecords(index, 'Property', [record], { affordability: affordable }), [index, record, affordable]);
  const issuesByField = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const i of issues) m.set(i.field, [...(m.get(i.field) ?? []), `${i.message}${i.suggestion ? ` Try: ${i.suggestion}` : ''}`]);
    return m;
  }, [issues]);
  const score = scoreCompleteness(index, 'Property', record);
  const audio = useAudio();
  const good = score.score >= 80;
  useEffect(() => {
    if (good) audio.moment('listing-good');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [good]);
  const fh = checkFairHousing(String(record.PublicRemarks ?? ''));
  const filledCount = Object.values(record).filter((v) => v !== '' && v != null && !(Array.isArray(v) && !v.length)).length;

  const addToHomes = () => {
    const cur = readStored<PublishWork>(PUBLISH_KEY) ?? { step: 0, name: 'my-homes', records: [], textValues: false };
    const records = [...cur.records, record];
    writeStored<PublishWork>(PUBLISH_KEY, { ...cur, name: cur.name || 'my-homes', records });
    setAdded(records.length);
    clearDraft();
  };

  const set = (name: string, value: unknown) =>
    setRecord((r) => {
      const next = { ...r };
      if (value === '' || value === undefined || (Array.isArray(value) && !value.length)) delete next[name];
      else next[name] = value;
      return next;
    });

  const fill = () => {
    const [sample] = generateMockRecords(index, 'Property', { count: 1, seed: Date.now() % 100000, propertyType: String(record.PropertyType), fillRate: 0.15 });
    setRecord(sample!);
  };

  const field = (f: FieldDef) => (
    <FieldInput key={f.name} index={index} f={f} lang={lang} value={record[f.name]} onChange={(v) => set(f.name, v)} errors={issuesByField.get(f.name)} />
  );

  return (
    <div className="two-col form-layout">
      <section className="panel">
        <div className="output-head">
          <h2 style={{ margin: 0 }}>{tr('Your listing', 'Su anuncio')}</h2>
          <div className="row">
            <button type="button" className="btn" onClick={() => { audio.sfx('example'); fill(); }}>{tr('Try an example', 'Probar un ejemplo')}</button>
            <button type="button" className="btn ghost" onClick={() => setRecord({ PropertyType: record.PropertyType })}>{tr('Start over', 'Empezar de nuevo')}</button>
          </div>
        </div>
        <label className="field">
          {fieldLabel(index.field('Property', 'PropertyType')!, lang)}
          <select value={String(record.PropertyType ?? '')} onChange={(e) => setRecord({ PropertyType: e.target.value })}>
            {types.map((t) => <option key={t.value} value={t.value}>{lookupLabel(t, lang)}</option>)}
          </select>
        </label>
        <p className="muted small">
          Showing {applicable.length} fields that apply to this property type. Changing the type clears the form.
        </p>

        <label className="check switch">
          <input type="checkbox" checked={affordable} onChange={(e) => setAffordable(e.target.checked)} />
          <span>
            <strong>This is an affordable or income-restricted home</strong>
            <span className="muted small"> Adds income limits, program, vouchers, waitlist and how to apply.</span>
          </span>
        </label>

        <h3>Key fields</h3>
        <div className="form-grid">{keyFields.map(field)}</div>

        {affordable && (
          <>
            <h3>Affordability details</h3>
            <p className="muted small">
              These fields come from this project's affordability add-on, because the official standard doesn't include them yet.{' '}
              <a href="#/affordable">Learn more</a>
            </p>
            <div className="form-grid">{affordabilityFields.map(field)}</div>
          </>
        )}

        {fh.findings.length > 0 && (
          <div className="notice warn">
            <strong>Fair Housing review for Public Remarks:</strong>{' '}
            {fh.findings.map((f) => `“${f.match}” (${f.level === 'likely' ? 'likely issue' : 'review'})`).join(', ')}.{' '}
            <a href="#/fair-housing">Open the checker</a> for details. {fh.disclaimer}
          </div>
        )}

        <h3>More details (optional)</h3>
        {groups.map(([g, fs]) => (
          <details
            key={g}
            open={open.has(g)}
            onToggle={(e) => {
              const isOpen = (e.target as HTMLDetailsElement).open;
              setOpen((s) => {
                const n = new Set(s);
                if (isOpen) n.add(g);
                else n.delete(g);
                return n;
              });
            }}
          >
            <summary>
              {g} <span className="muted small">({fs.filter((f) => record[f.name] != null).length}/{fs.length})</span>
            </summary>
            {open.has(g) && <div className="form-grid">{fs.map(field)}</div>}
          </details>
        ))}
      </section>

      <aside className="panel controls side-right">
        <h2 className="panel-title">{tr('How your listing is doing', 'Cómo va su anuncio')}</h2>
        <div className="stats one">
          <div className={`stat ${score.score >= 80 ? 'good' : score.score >= 60 ? 'warn' : 'bad'}`}>
            <div className="stat-value">{score.score}/100</div>
            <div className="stat-label">Completeness ({score.keyFilled}/{score.keyTotal} key fields)</div>
          </div>
          <div className={`stat ${issues.some((i) => i.severity === 'error') ? 'bad' : 'good'}`}>
            <div className="stat-value">{issues.filter((i) => i.severity !== 'info').length}</div>
            <div className="stat-label">Mistakes to fix</div>
          </div>
        </div>
        {score.missingKeyFields.length > 0 && (
          <p className="small">
            <strong>Still missing:</strong> {score.missingKeyFields.join(', ')}
          </p>
        )}
        <button
          type="button"
          className="btn block"
          onClick={() => sendToCalculator(costInputFromListing(record))}
          disabled={typeof record.ListPrice !== 'number' && typeof record.AH_RestrictedRent !== 'number'}
        >
          {tr('Estimate the monthly cost', 'Calcular el costo mensual')}
        </button>
        {(toPublish || affordable) && (
          <button type="button" className="btn primary block" disabled={filledCount < 3} onClick={addToHomes}>
            {tr('Add to my homes list', 'Agregar a mi lista de viviendas')}
          </button>
        )}
        {added !== null && (
          <div className="notice good small" role="status">
            {tr(`Added. Your list has ${added} homes. Fill in the next one, or `, `Agregada. Su lista tiene ${added} viviendas. Llene la siguiente o `)}
            <a href="#/publish">{tr('go back to publishing', 'vuelva a publicar')}</a>.
          </div>
        )}
        <button type="button" className={toPublish ? 'btn block' : 'btn primary block'} disabled={filledCount < 2} onClick={() => download('listing.json', JSON.stringify(record, null, 2), 'application/json')}>
          {tr('Download listing', 'Descargar anuncio')}
        </button>
        <details>
          <summary>Preview the file</summary>
          <pre className="code small">{JSON.stringify(record, null, 2)}</pre>
        </details>
        <p className="muted small">{tr('Your draft is saved in this browser only. Nothing is sent anywhere.', 'Su borrador se guarda solo en este navegador. No se envía nada.')}</p>
      </aside>
    </div>
  );
}

function FieldInput({
  index,
  f,
  lang,
  value,
  onChange,
  errors,
}: {
  index: SchemaIndex;
  f: FieldDef;
  lang: Language;
  value: unknown;
  onChange: (v: unknown) => void;
  errors?: string[];
}) {
  const label = fieldLabel(f, lang);
  const options = index.lookup(f.lookupName).filter((v) => isActive(v.status));
  const id = `f-${f.name}`;
  let input: JSX.Element;

  switch (f.type) {
    case 'Number':
      input = (
        <input id={id} type="number" step={f.precision ? 1 / 10 ** f.precision : 1} value={value == null ? '' : String(value)} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
      );
      break;
    case 'Boolean':
      input = (
        <select id={id} value={value == null ? '' : String(value)} onChange={(e) => onChange(e.target.value === '' ? '' : e.target.value === 'true')}>
          <option value="">—</option><option value="true">Yes</option><option value="false">No</option>
        </select>
      );
      break;
    case 'Date':
      input = <input id={id} type="date" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />;
      break;
    case 'Timestamp':
      input = (
        <input
          id={id}
          type="datetime-local"
          value={value ? toLocalInput(String(value)) : ''}
          onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString().replace('.000Z', 'Z') : '')}
        />
      );
      break;
    case 'String List, Single':
      input = options.length ? (
        <select id={id} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {options.map((o) => <option key={o.value} value={o.value}>{lookupLabel(o, lang)}</option>)}
        </select>
      ) : (
        <input id={id} type="text" maxLength={f.maxLength ?? undefined} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
      );
      break;
    case 'String List, Multi': {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      input = (
        <select id={id} multiple size={Math.min(6, Math.max(3, options.length))} value={selected} onChange={(e) => onChange([...e.target.selectedOptions].map((o) => o.value))}>
          {options.map((o) => <option key={o.value} value={o.value}>{lookupLabel(o, lang)}</option>)}
        </select>
      );
      break;
    }
    default:
      input =
        (f.maxLength ?? 0) > 255 ? (
          <textarea id={id} rows={4} maxLength={f.maxLength ?? undefined} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input id={id} type="text" maxLength={f.maxLength ?? undefined} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
        );
  }

  return (
    <div className={`form-field ${errors ? 'has-error' : ''} ${(f.maxLength ?? 0) > 255 || f.type === 'String List, Multi' ? 'wide' : ''}`}>
      <label htmlFor={id} title={f.definition ?? undefined}>
        {label} <span className="muted small">{f.name !== label ? f.name : ''}</span>
      </label>
      {input}
      {errors?.map((e, i) => <div key={i} className="field-error">{e}</div>)}
    </div>
  );
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
