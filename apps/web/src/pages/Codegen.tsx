import { useMemo, useState } from 'react';
import { CODEGEN_TARGETS, generateCode, type CodegenTarget, type SchemaIndex } from '@access-to-housing-data/core';
import { copyText, download } from '../util';

export function Codegen({ index }: { index: SchemaIndex }) {
  const [resources, setResources] = useState<string[]>(['Property']);
  const [target, setTarget] = useState<CodegenTarget>('typescript');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [includeExtensions, setIncludeExtensions] = useState(false);
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => {
    if (!resources.length) return { code: '', error: 'Choose at least one resource.' };
    try {
      return { code: generateCode(index, target, { resources, includeInactive, includeExtensions }), error: null };
    } catch (e) {
      return { code: '', error: (e as Error).message };
    }
  }, [index, resources, target, includeInactive, includeExtensions]);

  const meta = CODEGEN_TARGETS.find((t) => t.id === target)!;
  const filename = `${resources.length === 1 ? resources[0]!.toLowerCase() : 'housing-data'}.${target === 'zod' ? 'schema.ts' : target === 'dynamodb-cdk' ? 'tables.ts' : meta.extension}`;
  const toggle = (r: string) => setResources((cur) => (cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r]));
  const lines = result.code ? result.code.split('\n').length : 0;

  return (
    <div className="two-col">
      <aside className="panel controls">
        <h2 className="panel-title">Output</h2>
        <div className="seg" role="radiogroup" aria-label="Output format">
          {CODEGEN_TARGETS.map((t) => (
            <label key={t.id} className={t.id === target ? 'seg-item active' : 'seg-item'}>
              <input type="radio" name="target" value={t.id} checked={t.id === target} onChange={() => setTarget(t.id)} />
              {t.label}
            </label>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" checked={includeInactive} onChange={(e) => setIncludeInactive(e.target.checked)} /> Include inactive fields
        </label>
        <label className="check">
          <input type="checkbox" checked={includeExtensions} onChange={(e) => setIncludeExtensions(e.target.checked)} /> Include affordability add-on
        </label>

        <h2 className="panel-title">Resources ({resources.length})</h2>
        <div className="row">
          <button className="link" onClick={() => setResources(['Property'])}>Property only</button>
          <button className="link" onClick={() => setResources(['Property', 'Member', 'Office', 'Media', 'OpenHouse'])}>Core set</button>
          <button className="link" onClick={() => setResources([])}>Clear</button>
        </div>
        <ul className="checklist">
          {index.schema.resources.map((r) => (
            <li key={r.name}>
              <label className="check">
                <input type="checkbox" checked={resources.includes(r.name)} onChange={() => toggle(r.name)} />
                {r.name} <span className="muted small">{r.fieldCount}</span>
              </label>
            </li>
          ))}
        </ul>
      </aside>

      <section className="panel output">
        <div className="output-head">
          <div>
            <strong>{filename}</strong> <span className="muted small">{lines.toLocaleString()} lines</span>
          </div>
          <div className="row">
            <button
              className="btn"
              disabled={!result.code}
              onClick={async () => {
                setCopied(await copyText(result.code));
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button className="btn primary" disabled={!result.code} onClick={() => download(filename, result.code)}>
              Download
            </button>
          </div>
        </div>
        {result.error ? <div className="notice">{result.error}</div> : <pre className="code">{result.code}</pre>}
      </section>
    </div>
  );
}
