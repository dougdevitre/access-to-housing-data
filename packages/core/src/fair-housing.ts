/**
 * Educational Fair Housing language checker for listing remarks and ads.
 *
 * NOT LEGAL ADVICE. It flags wording for human review based on:
 *  - HUD, "Guidance Regarding Advertisements Under §804(c) of the Fair Housing Act" (Jan. 9, 1995)
 *  - 24 CFR 100.75 (discriminatory advertisements, statements and notices)
 * It covers federal protected classes only. State and local laws may protect more classes
 * (for example, source of income), and context matters. A clean result does not mean an ad
 * is compliant, and a flag does not mean it is unlawful.
 */

export type FairHousingCategory =
  | 'familial-status'
  | 'religion'
  | 'race-color-national-origin'
  | 'sex'
  | 'disability'
  | 'steering'
  | 'source-of-income';

/** likely: matches an explicit preference/limitation of the kind HUD's guidance describes. review: depends on context. */
export type FairHousingLevel = 'likely' | 'review';

export type FairHousingSource = 'hud-1995' | 'industry-practice' | 'hud-source-of-income';

export const FAIR_HOUSING_SOURCES: Record<FairHousingSource, { title: string; url: string }> = {
  'hud-1995': {
    title: 'HUD, Guidance Regarding Advertisements Under §804(c) of the Fair Housing Act (Jan. 9, 1995)',
    url: 'https://www.hud.gov/sites/documents/doc_7784.pdf',
  },
  'hud-source-of-income': {
    title: 'HUD, Source of Income Protections for Housing Choice Voucher Holders (map of state and local laws)',
    url: 'https://www.hud.gov/helping-americans/housing-choice-vouchers-income-protect',
  },
  'industry-practice': {
    title: '24 CFR 100.75 (discriminatory advertisements). Flags marked “review” that cite this reflect common brokerage practice, not a specific HUD example.',
    url: 'https://www.ecfr.gov/current/title-24/subtitle-B/chapter-I/subchapter-A/part-100/subpart-B/section-100.75',
  },
};

export const CATEGORY_LABELS_ES: Record<FairHousingCategory, string> = {
  'familial-status': 'Estado familiar',
  religion: 'Religión',
  'race-color-national-origin': 'Raza, color u origen nacional',
  sex: 'Sexo',
  disability: 'Discapacidad',
  steering: 'Posible direccionamiento',
  'source-of-income': 'Fuente de ingresos (leyes estatales y locales)',
};

export const CATEGORY_LABELS: Record<FairHousingCategory, string> = {
  'familial-status': 'Familial status',
  religion: 'Religion',
  'race-color-national-origin': 'Race, color or national origin',
  sex: 'Sex',
  disability: 'Disability',
  steering: 'Possible steering',
  'source-of-income': 'Source of income (state and local laws)',
};

interface Rule {
  id: string;
  es?: { message: string; suggestion: string };
  category: FairHousingCategory;
  level: FairHousingLevel;
  source: FairHousingSource;
  pattern: RegExp;
  message: string;
  suggestion: string;
}

const ETHNIC = 'irish|italian|mexican|chinese|korean|japanese|indian|arab|polish|german|hispanic|latino|latina|chicano|asian|african[- ]american';
const COLOR = 'white|black|caucasian';
const FAITH = 'christian|catholic|protestant|jewish|muslim|moslem|hindu|buddhist|mormon|sikh';
const FAITH_PLURAL = 'christians|catholics|jews|muslims|moslems|hindus|buddhists|mormons|sikhs|atheists';
const PEOPLE = 'only|famil(?:y|ies)|household|neighbou?rhood|community|area|tenants?|buyers?|renters?|residents?|people';

const RULES: Rule[] = [
  // ---- Familial status ----
  {
    id: 'no-children',
    es: { message: 'Excluye a niños; es una limitación explícita por estado familiar.', suggestion: 'Elimínelo. Describa la propiedad (por ejemplo, "apartamento de dos recámaras en el segundo piso").' },
    category: 'familial-status',
    level: 'likely',
    source: 'hud-1995',
    pattern: /\b(?:no|not suitable for|unsuitable for|not for)\s+(?:children|kids|minors|infants|babies|toddlers|teens|teenagers)\b/gi,
    message: 'Excludes children, an explicit limitation based on familial status.',
    suggestion: 'Remove it. Describe the property instead (e.g., "two-bedroom, second-floor unit").',
  },
  {
    id: 'adults-only',
    es: { message: 'Indica preferencia por adultos, lo que HUD considera una limitación por estado familiar.', suggestion: 'Elimínelo, salvo que la propiedad califique como vivienda para personas mayores (confirme la exención primero).' },
    category: 'familial-status',
    level: 'likely',
    source: 'hud-1995',
    pattern: /\badults?\s+only\b|\badult\s+(?:building|community|living|complex)\b/gi,
    message: 'States a preference for adults, which HUD lists as a familial-status limitation.',
    suggestion: 'Remove it, unless the property qualifies as housing for older persons (confirm the exemption first).',
  },
  {
    id: 'singles-couples',
    es: { message: 'Expresa preferencia por personas solteras o parejas, lo que HUD considera una preferencia por estado familiar.', suggestion: 'Describa el espacio (por ejemplo, "apartamento de una recámara de bajo mantenimiento").' },
    category: 'familial-status',
    level: 'likely',
    source: 'hud-1995',
    pattern: /\b(?:singles?|couples?)\s+only\b|\b(?:perfect|ideal|great|suited)\s+for\s+(?:singles|a single person|couples|a couple|newlyweds|empty[- ]nesters)\b|\bno\s+families\b/gi,
    message: 'Expresses a preference for singles or couples, which HUD lists as a familial-status preference.',
    suggestion: 'Describe the space instead (e.g., "low-maintenance one-bedroom").',
  },
  {
    id: 'mature-persons',
    es: { message: 'Indica una preferencia por edad o estado familiar.', suggestion: 'Elimínelo, salvo que la propiedad califique como vivienda para personas mayores.' },
    category: 'familial-status',
    level: 'likely',
    source: 'hud-1995',
    pattern: /\bmature\s+(?:persons?|individuals?|adults?|tenants?|residents?|couple)\b/gi,
    message: 'Indicates a preference based on age or familial status.',
    suggestion: 'Remove it, unless the property qualifies as housing for older persons.',
  },
  {
    id: 'child-limits',
    es: { message: 'Limita el número o la edad de los niños, lo que HUD considera una limitación por estado familiar.', suggestion: 'Elimínelo. Las normas de ocupación, si existen, deben aplicarse de forma neutral y no como límites a niños.' },
    category: 'familial-status',
    level: 'likely',
    source: 'hud-1995',
    pattern: /\b(?:max(?:imum)?|limit(?:ed)?(?:\s+to)?|no more than)\s+(?:\d+|one|two|three)\s+(?:children|kids|child)\b|\b(?:\d+|one|two)\s+(?:children|kids|child)\s+(?:max(?:imum)?|limit)\b|\bchildren\s+(?:over|under)\s+\d+\b/gi,
    message: 'Limits the number or ages of children, which HUD lists as a familial-status limitation.',
    suggestion: 'Remove it. Occupancy standards, if any, should be applied neutrally and not stated as limits on children.',
  },
  {
    id: 'older-persons',
    es: { message: 'Texto con restricción de edad. La vivienda para personas mayores puede estar exenta, pero el anunciante debe cumplir las condiciones.', suggestion: 'Manténgalo solo si la comunidad califica como vivienda para personas mayores; confírmelo antes de publicar.' },
    category: 'familial-status',
    level: 'review',
    source: 'hud-1995',
    pattern: /\b(?:55|62)\s*\+|\b(?:55|62)\s+and\s+(?:over|older|up)\b|\bseniors?\s+only\b|\bsenior\s+(?:community|living)\b/gi,
    message: 'Age-restricted wording. Housing for older persons can be exempt, but the advertiser is responsible for meeting the exemption’s conditions.',
    suggestion: 'Keep only if the property is a qualifying housing-for-older-persons community; confirm before publishing.',
  },

  // ---- Religion ----
  {
    id: 'religion-exclusion',
    es: { message: 'Exclusión religiosa explícita.', suggestion: 'Elimínelo.' },
    category: 'religion',
    level: 'likely',
    source: 'hud-1995',
    pattern: new RegExp(`\\bno\\s+(?:${FAITH_PLURAL})\\b`, 'gi'),
    message: 'Explicit religious exclusion.',
    suggestion: 'Remove it.',
  },
  {
    id: 'religion-preference',
    es: { message: 'Describe una preferencia religiosa para compradores, inquilinos o la vivienda (HUD cita "Christian home" como ejemplo).', suggestion: 'Elimínelo. Describir instalaciones (por ejemplo, "cocina kosher" o "capilla en el lugar") generalmente es aceptable.' },
    category: 'religion',
    level: 'likely',
    source: 'hud-1995',
    pattern: new RegExp(`\\b(?:${FAITH})\\s+(?:home|${PEOPLE})\\b`, 'gi'),
    message: 'Describes a religious preference for buyers, renters or the home (HUD cites "Christian home" as an example).',
    suggestion: 'Remove it. Describing facilities (e.g., "kosher kitchen", "chapel on site") is generally acceptable.',
  },

  // ---- Race, color, national origin ----
  {
    id: 'color-preference',
    es: { message: 'Términos raciales que describen a residentes, vecinos o el vecindario (HUD cita "white family home").', suggestion: 'Elimínelo. Describa la propiedad, no a las personas.' },
    category: 'race-color-national-origin',
    level: 'likely',
    source: 'hud-1995',
    pattern: new RegExp(`\\b(?:${COLOR})s?\\s+(?:${PEOPLE})\\b`, 'gi'),
    message: 'Racial terms describing residents, neighbors or the neighborhood (HUD cites "white family home").',
    suggestion: 'Remove it. Describe the property, not the people.',
  },
  {
    id: 'ethnic-preference',
    es: { message: 'Términos étnicos o de origen nacional que describen a residentes, vecinos o el vecindario.', suggestion: 'Elimínelo. Describa la propiedad, no a las personas.' },
    category: 'race-color-national-origin',
    level: 'likely',
    source: 'hud-1995',
    pattern: new RegExp(`\\b(?:${ETHNIC})s?\\s+(?:home|${PEOPLE})\\b`, 'gi'),
    message: 'Ethnic or national-origin terms describing residents, neighbors or the neighborhood.',
    suggestion: 'Remove it. Describe the property, not the people.',
  },
  {
    id: 'origin-exclusion',
    es: { message: 'Exclusión explícita por raza, color u origen nacional (HUD cita "no Irish").', suggestion: 'Elimínelo.' },
    category: 'race-color-national-origin',
    level: 'likely',
    source: 'hud-1995',
    pattern: new RegExp(`\\bno\\s+(?:${ETHNIC}|${COLOR}|immigrants|foreigners)s?\\b`, 'gi'),
    message: 'Explicit exclusion based on race, color or national origin (HUD cites "no Irish").',
    suggestion: 'Remove it.',
  },
  {
    id: 'language-requirement',
    es: { message: 'Exigir un idioma puede indicar preferencia por origen nacional.', suggestion: 'Elimínelo, o describa de forma neutral la necesidad real, si existe.' },
    category: 'race-color-national-origin',
    level: 'review',
    source: 'industry-practice',
    pattern: /\benglish[- ](?:speaking|speakers?)\s+only\b|\bmust\s+speak\s+english\b/gi,
    message: 'A language requirement can indicate a national-origin preference.',
    suggestion: 'Remove it, or describe the business need neutrally if one genuinely exists.',
  },

  // ---- Sex ----
  {
    id: 'sex-preference',
    es: { message: 'Preferencia o limitación explícita por sexo. HUD indica que los anuncios de vivienda compartida (por ejemplo, "se busca compañera de cuarto") pueden estar exentos.', suggestion: 'Elimínelo, salvo que sea un anuncio de vivienda compartida que califique para la exención.' },
    category: 'sex',
    level: 'likely',
    source: 'hud-1995',
    pattern: /\b(?:male|female|men|women|man|woman|ladies|gentlemen)\s+only\b|\bno\s+(?:men|women|males|females)\b/gi,
    message: 'Explicit preference or limitation based on sex. HUD notes shared-living ads (e.g., "female roommate wanted") may be exempt.',
    suggestion: 'Remove it unless this is a shared-living ad that qualifies for the exemption.',
  },

  // ---- Disability ----
  {
    id: 'disability-exclusion',
    es: { message: 'Exclusión o limitación explícita por discapacidad (HUD cita "no wheelchairs").', suggestion: 'Elimínelo. Describir características está bien (por ejemplo, "cuarto piso sin elevador" o "rampa para silla de ruedas").' },
    category: 'disability',
    level: 'likely',
    source: 'hud-1995',
    pattern: /\bno\s+(?:wheelchairs?|handicapped|disabled|service animals|assistance animals|mentally ill)\b|\b(?:must\s+be\s+)?able[- ]bodied\b|\bnot\s+(?:suitable|suited)\s+for\s+(?:the\s+)?(?:handicapped|disabled|wheelchairs?)\b/gi,
    message: 'Explicit exclusion or limitation based on disability (HUD cites "no wheelchairs").',
    suggestion: 'Remove it. Describing features is fine (e.g., "fourth-floor walk-up", "wheelchair ramp").',
  },

  // ---- Source of income (state and local laws; not a federal protected class) ----
  {
    id: 'source-of-income',
    es: { message: 'Rechaza a personas según de dónde viene el dinero de la renta (por ejemplo, un vale de vivienda). La ley federal de Vivienda Justa no lo cubre, pero muchos estados y ciudades lo prohíben.', suggestion: 'Revise la ley de su estado y ciudad. Si evalúa a inquilinos, indique criterios que apliquen a todos, como una proporción ingreso-renta que cuente los pagos del vale.' },
    category: 'source-of-income',
    level: 'review',
    source: 'hud-source-of-income',
    pattern:
      /\bno\s+(?:section\s*8|sec\.?\s*8|(?:housing\s+)?vouchers?|hcv|housing\s+(?:assistance|choice\s+vouchers?)|government\s+assistance|subsid(?:y|ies|ized\s+tenants?))\b|\b(?:section\s*8|(?:housing\s+)?vouchers?)\s+(?:not\s+(?:accepted|allowed)|need\s+not\s+apply)\b|\b(?:employment|job)\s+income\s+only\b|\bmust\s+(?:be\s+employed|have\s+a\s+job)\b/gi,
    message:
      'Turns away people based on where their rent money comes from (for example, a housing voucher). Federal Fair Housing law does not cover this, but many states and cities prohibit it.',
    suggestion: 'Check your state and local law. If you screen tenants, state criteria that apply to everyone, such as an income-to-rent ratio that counts voucher payments.',
  },

  // ---- Steering (industry practice, not in the 1995 memo) ----
  {
    id: 'neighborhood-character',
    es: { message: 'Describe el vecindario o a sus residentes de una forma que puede interpretarse como direccionamiento (steering).', suggestion: 'Use datos verificables (por ejemplo, el nombre del vecindario o la distancia a servicios).' },
    category: 'steering',
    level: 'review',
    source: 'industry-practice',
    pattern: /\b(?:exclusive|integrated|ethnic|diverse|traditional|restricted)\s+(?:neighbou?rhood|area|community|enclave)\b|\b(?:safe|crime[- ]free|low[- ]crime)\s+(?:neighbou?rhood|area|street|community)\b/gi,
    message: 'Characterizes the neighborhood or its residents in a way that can read as steering.',
    suggestion: 'Use verifiable facts instead (e.g., the subdivision name, distance to amenities).',
  },
  {
    id: 'school-quality',
    es: { message: 'Las afirmaciones subjetivas sobre la calidad de las escuelas suelen desaconsejarse porque pueden funcionar como direccionamiento.', suggestion: 'Indique el distrito escolar y deje que los compradores lo investiguen.' },
    category: 'steering',
    level: 'review',
    source: 'industry-practice',
    pattern: /\b(?:good|great|best|top|excellent|bad)\s+schools?\b/gi,
    message: 'Subjective school-quality claims are often discouraged because they can act as a proxy for steering.',
    suggestion: 'Name the school district instead and let buyers research it.',
  },
];

/**
 * Phrases HUD's guidance says are not violations. They are masked before matching so they
 * don't trigger rules (for example "family room" or "walk-in closet").
 */
export const ACCEPTABLE_PHRASES = [
  'master bedroom', 'mother-in-law suite', 'mother in law suite', 'bachelor apartment', 'family room', 'two bedroom',
  'walk-in closet', 'walk in closet', 'walking distance', 'walk to', 'walk-up', 'wheelchair ramp', 'great view',
  'jogging trails', 'quiet streets', 'desirable neighborhood', 'rare find', 'non-smoking', 'kosher meals',
  'chapel', 'cozy', 'no bicycles',
];

export interface FairHousingFinding {
  ruleId: string;
  category: FairHousingCategory;
  level: FairHousingLevel;
  source: FairHousingSource;
  /** Character offsets in the original text. */
  start: number;
  end: number;
  match: string;
  message: string;
  suggestion: string;
}

export interface FairHousingResult {
  findings: FairHousingFinding[];
  likely: number;
  review: number;
  disclaimer: string;
}

export const FAIR_HOUSING_DISCLAIMER =
  'Educational tool, not legal advice. It checks wording against federal guidance only; state and local laws may protect additional classes, and context matters. A clean result does not mean an ad is compliant.';

export const FAIR_HOUSING_DISCLAIMER_ES =
  'Herramienta educativa, no es asesoría legal. Revisa el texto según la guía federal; las leyes estatales y locales pueden proteger más grupos y el contexto importa. Un resultado sin alertas no significa que el anuncio cumpla la ley.';

/** Whole-word match that also works with accented letters (á, ñ, ü). */
const es = (src: string) => new RegExp(`(?<!\\p{L})(?:${src})(?!\\p{L})`, 'giu');
const ES_PEOPLE = 'vecindario|barrio|familia|familias|comunidad|vecinos|inquilinos?|residentes|hogar';

/**
 * Spanish-language ad wording, mapped to the same rules (and explanations) as the English patterns.
 * Conservative on purpose: explicit preferences and exclusions only.
 */
const SPANISH_PATTERNS: Array<[string, RegExp]> = [
  ['no-children', es('no\\s+(?:se\\s+(?:aceptan|permiten)\\s+)?(?:niños|niñas|menores|bebés|chicos)|sin\\s+niños|no\\s+apt[oa]\\s+para\\s+(?:niños|menores)')],
  ['adults-only', es('(?:solo|sólo|únicamente)\\s+(?:para\\s+)?adultos|exclusivo\\s+para\\s+adultos')],
  ['singles-couples', es('(?:ideal|perfect[oa])\\s+para\\s+(?:solteros|solteras|una\\s+pareja|parejas|recién\\s+casados)|(?:solo|sólo)\\s+(?:solteros|solteras|parejas)|no\\s+familias')],
  ['mature-persons', es('personas\\s+maduras|inquilinos\\s+maduros')],
  ['child-limits', es('máximo\\s+(?:\\d+|un|uno|dos|tres)\\s+(?:niños|hijos|menores)')],
  ['older-persons', es('(?:solo|sólo)\\s+(?:para\\s+)?(?:personas\\s+mayores|adultos\\s+mayores)|(?:55|62)\\s+años\\s+o\\s+más')],
  ['religion-exclusion', es('no\\s+(?:cristianos|católicos|judíos|musulmanes|evangélicos|protestantes|ateos)')],
  ['religion-preference', es(`(?:${ES_PEOPLE})\\s+(?:cristian[oa]s?|católic[oa]s?|judí[oa]s?|musulman(?:a|es|as)?|evangélic[oa]s?)|(?:solo|sólo)\\s+(?:cristianos|católicos|judíos|musulmanes|evangélicos)`)],
  ['color-preference', es(`(?:${ES_PEOPLE})\\s+(?:blanc[oa]s?|negr[oa]s?)`)],
  ['ethnic-preference', es(`(?:${ES_PEOPLE})\\s+(?:latin[oa]s?|hispan[oa]s?|mexican[oa]s?|asiátic[oa]s?|afroamerican[oa]s?|anglos?)`)],
  ['origin-exclusion', es('no\\s+(?:extranjeros|inmigrantes|mexicanos|latinos|hispanos|negros|blancos|asiáticos|chinos|árabes)')],
  ['language-requirement', es('(?:solo|sólo|únicamente)\\s+(?:personas\\s+que\\s+)?habl(?:e|en|ante|antes)\\s+(?:de\\s+)?(?:inglés|español)|debe\\s+hablar\\s+(?:inglés|español)')],
  ['sex-preference', es('(?:solo|sólo)\\s+(?:mujeres|hombres|damas|caballeros|señoritas)|no\\s+(?:hombres|mujeres)')],
  ['disability-exclusion', es('no\\s+(?:sillas\\s+de\\s+ruedas|discapacitados|minusválidos|animales\\s+de\\s+(?:servicio|asistencia))')],
  ['source-of-income', es('no\\s+(?:se\\s+aceptan\\s+)?(?:vales(?:\\s+de\\s+vivienda)?|vouchers?|secci[oó]n\\s*8|section\\s*8|asistencia\\s+(?:pública|de\\s+vivienda))')],
  ['neighborhood-character', es('(?:vecindario|barrio|zona|colonia)\\s+exclusiv[oa]')],
  ['school-quality', es('(?:excelentes|mejores|buenas|las\\s+mejores)\\s+escuelas')],
];

export function checkFairHousing(text: string, lang: 'en' | 'es' = 'en'): FairHousingResult {
  // Mask acceptable phrases with spaces (same length, so offsets stay aligned).
  let masked = text;
  for (const phrase of ACCEPTABLE_PHRASES) {
    masked = masked.replace(new RegExp(phrase.replace(/[-]/g, '[- ]?'), 'gi'), (m) => ' '.repeat(m.length));
  }

  const findings: FairHousingFinding[] = [];
  const byId = new Map(RULES.map((r) => [r.id, r]));
  const passes: Array<[Rule, RegExp]> = [
    ...RULES.map((r) => [r, r.pattern] as [Rule, RegExp]),
    ...SPANISH_PATTERNS.flatMap(([id, re]) => (byId.has(id) ? [[byId.get(id)!, re] as [Rule, RegExp]] : [])),
  ];
  for (const [rule, pattern] of passes) {
    pattern.lastIndex = 0;
    for (const m of masked.matchAll(pattern)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (findings.some((f) => start < f.end && end > f.start && (f.level === 'likely' || f.ruleId === rule.id))) continue;
      findings.push({
        ruleId: rule.id,
        category: rule.category,
        level: rule.level,
        source: rule.source,
        start,
        end,
        match: text.slice(start, end),
        message: lang === 'es' && rule.es ? rule.es.message : rule.message,
        suggestion: lang === 'es' && rule.es ? rule.es.suggestion : rule.suggestion,
      });
    }
  }
  findings.sort((a, b) => a.start - b.start);
  return {
    findings,
    likely: findings.filter((f) => f.level === 'likely').length,
    review: findings.filter((f) => f.level === 'review').length,
    disclaimer: lang === 'es' ? FAIR_HOUSING_DISCLAIMER_ES : FAIR_HOUSING_DISCLAIMER,
  };
}
