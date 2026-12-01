import { useMemo, useState } from 'react';
import { generateQuiz, type QuestionKind, type SchemaIndex } from '@access-to-housing-data/core';

const KINDS: Array<{ id: QuestionKind; label: string }> = [
  { id: 'definition', label: 'Definitions' },
  { id: 'type', label: 'Data types' },
  { id: 'lookup', label: 'Lookup values' },
  { id: 'resource', label: 'Resources' },
];

export function Study({ index }: { index: SchemaIndex }) {
  const [resources, setResources] = useState<string[]>(['Property']);
  const [kinds, setKinds] = useState<QuestionKind[]>(KINDS.map((k) => k.id));
  const [count, setCount] = useState(10);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6));
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [current, setCurrent] = useState(0);

  const quiz = useMemo(() => generateQuiz(index, { count, seed, resources, kinds }), [index, count, seed, resources, kinds]);
  const done = Object.keys(answers).length;
  const correct = quiz.filter((q) => answers[q.id] === q.answer).length;
  const q = quiz[current];
  const restart = () => { setSeed(Math.floor(Math.random() * 1e6)); setAnswers({}); setCurrent(0); };
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div className="two-col">
      <aside className="panel controls">
        <h2 className="panel-title">Study settings</h2>
        <div className="field">Question types
          {KINDS.map((k) => (
            <label className="check" key={k.id}>
              <input type="checkbox" checked={kinds.includes(k.id)} onChange={() => { setKinds((c) => toggle(c, k.id)); setAnswers({}); setCurrent(0); }} /> {k.label}
            </label>
          ))}
        </div>
        <label className="field">Questions
          <select value={count} onChange={(e) => { setCount(Number(e.target.value)); setAnswers({}); setCurrent(0); }}>
            {[5, 10, 20, 30].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <div className="field">Resources
          <ul className="checklist short">
            {index.schema.resources.slice(0, 20).map((r) => (
              <li key={r.name}>
                <label className="check">
                  <input type="checkbox" checked={resources.includes(r.name)} onChange={() => { setResources((c) => toggle(c, r.name)); setAnswers({}); setCurrent(0); }} /> {r.name}
                </label>
              </li>
            ))}
          </ul>
        </div>
        <button className="btn primary block" onClick={restart}>New quiz</button>
        <p className="muted small">Questions are generated from the dictionary's definitions. This is a study aid, not an official RESO certification exam.</p>
      </aside>

      <section className="panel output">
        {!q ? (
          <div className="empty"><p className="muted">Pick at least one resource and question type.</p></div>
        ) : (
          <>
            <div className="output-head">
              <div className="quiz-progress" aria-label="Progress">
                {quiz.map((x, i) => (
                  <button
                    key={x.id}
                    className={`dot ${i === current ? 'current' : ''} ${x.id in answers ? (answers[x.id] === x.answer ? 'right' : 'wrong') : ''}`}
                    onClick={() => setCurrent(i)}
                    aria-label={`Question ${i + 1}`}
                  />
                ))}
              </div>
              <div><strong>{correct}/{done}</strong> <span className="muted small">correct so far</span></div>
            </div>

            <div className="question">
              <div className="eyebrow">Question {current + 1} of {quiz.length} · {KINDS.find((k) => k.id === q.kind)?.label}</div>
              <p className="prompt">{q.prompt}</p>
              <div className="answers">
                {q.options.map((o, i) => {
                  const picked = answers[q.id];
                  const state = picked === undefined ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
                  return (
                    <button key={o} className={`answer ${state}`} disabled={picked !== undefined} onClick={() => setAnswers((a) => ({ ...a, [q.id]: i }))}>
                      <span className="answer-letter">{String.fromCharCode(65 + i)}</span> {o}
                    </button>
                  );
                })}
              </div>
              {answers[q.id] !== undefined && (
                <div className={`notice ${answers[q.id] === q.answer ? 'good' : 'error'}`}>
                  <strong>{answers[q.id] === q.answer ? 'Correct.' : 'Not quite.'}</strong> {q.explanation}{' '}
                  <a href={`#/explore/${q.resource}/${q.field}`}>See field</a>
                </div>
              )}
              <div className="row">
                <button className="btn" disabled={current === 0} onClick={() => setCurrent((c) => c - 1)}>Back</button>
                {current < quiz.length - 1 ? (
                  <button className="btn primary" onClick={() => setCurrent((c) => c + 1)}>Next</button>
                ) : (
                  done === quiz.length && <span className="small"><strong>Done: {correct}/{quiz.length}.</strong> <button className="btn link" onClick={restart}>Try another</button></span>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
