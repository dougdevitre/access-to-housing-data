import { SchemaIndex, isActive } from './schema-index.js';
import type { FieldDef } from './types.js';

export type QuestionKind = 'definition' | 'type' | 'lookup' | 'resource';

export interface QuizQuestion {
  id: string;
  kind: QuestionKind;
  prompt: string;
  options: string[];
  /** Index into options. */
  answer: number;
  explanation: string;
  field: string;
  resource: string;
}

export interface QuizOptions {
  count?: number;
  seed?: number;
  resources?: string[];
  kinds?: QuestionKind[];
}

/** Builds multiple-choice questions from the dictionary. Same seed → same quiz. */
export function generateQuiz(index: SchemaIndex, opts: QuizOptions = {}): QuizQuestion[] {
  const rng = mulberry32(opts.seed ?? Date.now());
  const resources = (opts.resources?.length ? opts.resources : ['Property', 'Member', 'Office', 'Media', 'OpenHouse', 'Showing']).filter((r) =>
    index.hasResource(r),
  );
  const kinds = opts.kinds?.length ? opts.kinds : (['definition', 'type', 'lookup', 'resource'] as QuestionKind[]);
  const pool = resources.flatMap((r) => index.fieldsFor(r)).filter((f) => f.definition && f.definition.length > 30);
  const count = Math.max(1, Math.min(50, opts.count ?? 10));
  const out: QuizQuestion[] = [];
  const seen = new Set<string>();

  for (let attempts = 0; out.length < count && attempts < count * 20; attempts++) {
    const kind = kinds[Math.floor(rng() * kinds.length)]!;
    const field = pool[Math.floor(rng() * pool.length)];
    if (!field) break;
    const key = `${kind}:${field.resource}.${field.name}`;
    if (seen.has(key)) continue;
    const q = build(index, kind, field, rng);
    if (!q) continue;
    seen.add(key);
    out.push({ ...q, id: `${out.length + 1}` });
  }
  return out;
}

type Rng = () => number;

function build(index: SchemaIndex, kind: QuestionKind, f: FieldDef, rng: Rng): Omit<QuizQuestion, 'id'> | null {
  const same = index.fieldsFor(f.resource).filter((x) => x.name !== f.name);
  const base = { kind, field: f.name, resource: f.resource };
  switch (kind) {
    case 'definition': {
      const distractors = sample(rng, same.filter((x) => x.type === f.type), 3).map((x) => x.name);
      if (distractors.length < 3) return null;
      const { options, answer } = shuffleWith(rng, f.name, distractors);
      return {
        ...base,
        prompt: `Which ${f.resource} field matches this definition?\n\n“${redact(f.definition!, f)}”`,
        options,
        answer,
        explanation: `${f.name}: ${f.definition}`,
      };
    }
    case 'type': {
      if (!f.type) return null;
      const all = ['String', 'Number', 'Boolean', 'Date', 'Timestamp', 'String List, Single', 'String List, Multi'];
      const { options, answer } = shuffleWith(rng, f.type, sample(rng, all.filter((t) => t !== f.type), 3));
      return { ...base, prompt: `What is the data type of ${f.resource}.${f.name}?`, options, answer, explanation: `${f.name} is ${f.type}. ${f.definition ?? ''}`.trim() };
    }
    case 'lookup': {
      const values = index.lookup(f.lookupName).filter((v) => isActive(v.status));
      if (!f.lookupName || values.length < 2) return null;
      const correct = values[Math.floor(rng() * values.length)]!;
      const others = Object.entries(index.schema.lookups)
        .filter(([name]) => name !== f.lookupName)
        .flatMap(([, vs]) => vs.map((v) => v.value))
        .filter((v) => !values.some((x) => x.value === v));
      const distractors = sample(rng, [...new Set(others)], 3);
      const { options, answer } = shuffleWith(rng, correct.value, distractors);
      return {
        ...base,
        prompt: `Which is a standard value for ${f.resource}.${f.name} (lookup ${f.lookupName})?`,
        options,
        answer,
        explanation: `"${correct.value}" is in ${f.lookupName}.${correct.definition ? ` ${correct.definition}` : ''}`,
      };
    }
    case 'resource': {
      const owners = index.schema.fields.filter((x) => x.name === f.name).map((x) => x.resource);
      const wrong = index.resourceNames.filter((r) => !owners.includes(r));
      const { options, answer } = shuffleWith(rng, f.resource, sample(rng, wrong, 3));
      return { ...base, prompt: `The field ${f.name} belongs to which resource?`, options, answer, explanation: `${f.name} is a ${f.resource} field. ${f.definition ?? ''}`.trim() };
    }
  }
}

/** Hides the field's own name in its definition so the answer isn't given away. */
function redact(text: string, f: FieldDef): string {
  const words = [f.name, f.displayName].filter(Boolean) as string[];
  return words.reduce((t, w) => t.replace(new RegExp(escapeRe(w), 'gi'), '____'), text);
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function sample<T>(rng: Rng, arr: T[], n: number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  while (copy.length && out.length < n) out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]!);
  return out;
}

function shuffleWith(rng: Rng, correct: string, distractors: string[]): { options: string[]; answer: number } {
  const options = sample(rng, [correct, ...distractors], distractors.length + 1);
  return { options, answer: options.indexOf(correct) };
}

function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
