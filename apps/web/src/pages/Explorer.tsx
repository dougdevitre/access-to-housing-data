import { useEffect, useMemo, useState } from 'react';
import { fieldLabel, isActive, lookupLabel, type FieldDef, type Language, type SchemaIndex } from '@access-to-housing-data/core';

function readHash(): { resource?: string; field?: string } {
  const [, resource, field] = window.location.hash.replace('#/', '').split('/');
  return { resource: resource ? decodeURIComponent(resource) : undefined, field: field ? decodeURIComponent(field) : undefined };
}

export function Explorer({ index, lang }: { index: SchemaIndex; lang: Language }) {
  const initial = readHash();
  const [resource, setResource] = useState(initial.resource && index.hasResource(initial.resource) ? initial.resource : 'Property');
  const [selected, setSelected] = useState<string | undefined>(initial.field);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [showInactive, setShowInactive] = useState(false);

  useEffect(() => {
    const path = `#/explore/${encodeURIComponent(resource)}${selected ? `/${encodeURIComponent(selected)}` : ''}`;
    if (window.location.hash !== path) window.history.replaceState(null, '', path);
  }, [resource, selected]);

  const all = index.fieldsFor(resource, { includeInactive: showInactive });
  const groups = useMemo(() => [...new Set(all.flatMap((f) => f.groups))].sort(), [all]);
  const fields = useMemo(() => {
    const base = query ? index.search(query, { resource }).filter((f) => showInactive || isActive(f.status)) : all;
    return group ? base.filter((f) => f.groups.includes(group)) : base;
  }, [index, query, resource, all, group, showInactive]);

  const field = selected ? index.field(resource, selected) : undefined;

  return (
    <div className="explorer">
      <aside className="panel resources" aria-label="Resources">
        <h2 className="panel-title">Categories</h2>
        <ul>
          {index.schema.resources.map((r) => (
            <li key={r.name}>
              <button
                className={r.name === resource ? 'res active' : 'res'}
                onClick={() => {
                  setResource(r.name);
                  setSelected(undefined);
                  setGroup('');
                }}
              >
                <span>{r.name}</span>
                <span className="count">{r.fieldCount}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="panel fields" aria-label={`${resource} fields`}>
        <div className="field-tools">
          <input
            type="search"
            placeholder={`Search ${resource} fields…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search fields"
          />
          <div className="row">
            <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Filter by group">
              <option value="">All groups</option>
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <label className="check">
              <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> Inactive
            </label>
          </div>
          <div className="muted small">{fields.length} fields</div>
        </div>
        <ul className="field-list">
          {fields.map((f) => (
            <li key={f.name}>
              <button className={f.name === selected ? 'fld active' : 'fld'} onClick={() => setSelected(f.name)}>
                <span className="fld-name">{f.name}</span>
                <span className="fld-meta">
                  {lang !== 'en' && <span className="fld-label">{fieldLabel(f, lang)}</span>}
                  {f.extension && <span className="type type-addon">Add-on</span>}
                  <span className={`type type-${(f.type ?? '').split(',')[0]?.replace(/\s/g, '')}`}>{f.type}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel detail" aria-label="Field detail">
        {field ? <FieldDetail index={index} field={field} lang={lang} /> : <Overview index={index} resource={resource} />}
      </section>
    </div>
  );
}

function Overview({ index, resource }: { index: SchemaIndex; resource: string }) {
  const fields = index.fieldsFor(resource, { includeInactive: true });
  const byType = new Map<string, number>();
  for (const f of fields) byType.set(f.type ?? 'Unknown', (byType.get(f.type ?? 'Unknown') ?? 0) + 1);
  const key = index.keyField(resource);
  const related = [...new Set(fields.filter((f) => f.sourceResource).map((f) => f.sourceResource!))];
  return (
    <div>
      <h1 className="detail-title">{resource}</h1>
      <p className="muted">Click any field in the middle column to see what it means and which choices are allowed.</p>
      <dl className="facts">
        <dt>Fields</dt>
        <dd>{fields.length}</dd>
        <dt>Primary key</dt>
        <dd>{key ? <code>{key.name}</code> : '—'}</dd>
        <dt>Related resources</dt>
        <dd>{related.length ? related.join(', ') : '—'}</dd>
      </dl>
      <h3>Fields by type</h3>
      <table className="table compact">
        <tbody>
          {[...byType].sort((a, b) => b[1] - a[1]).map(([t, n]) => (
            <tr key={t}>
              <td>{t}</td>
              <td className="num">{n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FieldDetail({ index, field: f, lang }: { index: SchemaIndex; field: FieldDef; lang: Language }) {
  const values = index.lookup(f.lookupName);
  const [filter, setFilter] = useState('');
  const shown = filter ? values.filter((v) => `${v.value} ${v.definition ?? ''}`.toLowerCase().includes(filter.toLowerCase())) : values;

  return (
    <div>
      <div className="eyebrow">{f.resource}</div>
      <h1 className="detail-title">{f.name}</h1>
      <div className="labels">
        <span title="English">{f.displayName}</span>
        {f.fr && <span title="Français (CA)">FR · {f.fr}</span>}
        {f.es && <span title="Español">ES · {f.es}</span>}
      </div>
      {f.definition && <p className="definition">{f.definition}</p>}
      {f.extension && (
        <div className="notice warn small">
          This field is part of this project's <a href="#/affordable">affordability add-on</a>, not the official RESO standard.
        </div>
      )}

      <dl className="facts">
        <dt>Type</dt>
        <dd>{f.type}</dd>
        {f.maxLength != null && (
          <>
            <dt>{f.type === 'Number' ? 'Suggested digits' : 'Suggested max length'}</dt>
            <dd>{f.maxLength}</dd>
          </>
        )}
        {f.precision != null && (
          <>
            <dt>Decimal places</dt>
            <dd>{f.precision}</dd>
          </>
        )}
        {f.lookupName && (
          <>
            <dt>Lookup</dt>
            <dd>
              <code>{f.lookupName}</code> · {f.lookupStatus ?? 'Open'}
            </dd>
          </>
        )}
        {f.sourceResource && (
          <>
            <dt>Related resource</dt>
            <dd>{f.sourceResource}</dd>
          </>
        )}
        {f.groups.length > 0 && (
          <>
            <dt>Groups</dt>
            <dd>{f.groups.join(', ')}</dd>
          </>
        )}
        {f.propertyTypes.length > 0 && (
          <>
            <dt>Property types</dt>
            <dd>{f.propertyTypes.join(', ')}</dd>
          </>
        )}
        {f.synonyms.length > 0 && (
          <>
            <dt>Synonyms</dt>
            <dd>{f.synonyms.join(', ')}</dd>
          </>
        )}
        <dt>Status</dt>
        <dd>
          {f.status}
          {f.addedInVersion ? ` · added in ${f.addedInVersion}` : ''}
          {f.revisedDate ? ` · revised ${f.revisedDate}` : ''}
        </dd>
      </dl>
      {f.wikiUrl && (
        <p>
          <a href={f.wikiUrl} target="_blank" rel="noreferrer">
            Official RESO page for this field ↗
          </a>
        </p>
      )}

      {values.length > 0 && (
        <>
          <div className="lookup-head">
            <h3>
              Allowed values <span className="muted">({values.length})</span>
            </h3>
            {values.length > 12 && (
              <input type="search" placeholder="Filter values…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter values" />
            )}
          </div>
          <table className="table wrap">
            <thead>
              <tr>
                <th>Value</th>
                {lang !== 'en' && <th>{lang === 'fr' ? 'Français' : 'Español'}</th>}
                <th>Definition</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((v) => (
                <tr key={v.value} className={isActive(v.status) ? '' : 'inactive'}>
                  <td>
                    <code>{v.value}</code>
                  </td>
                  {lang !== 'en' && <td>{lookupLabel(v, lang)}</td>}
                  <td className="small">{v.definition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
