/**
 * Builds a self-contained "Affordable housing finder" web page from Property records that use
 * the affordability add-on. The page has no external requests, renders listing values as text
 * only (never HTML), and only links to http(s) URLs. Agencies can host the file anywhere.
 */
import type { AreaProfile } from './income-limits.js';
import type { DataRecord } from './types.js';

export interface FinderListing {
  id: string;
  address: string;
  city: string;
  isRental: boolean;
  monthlyCost: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  amiPercent: number | null;
  programs: string[];
  vouchers: boolean | null;
  accessible: boolean;
  accessibilityFeatures: string[];
  waitlist: string | null;
  applyUrl: string | null;
  organization: string | null;
  remarks: string | null;
  populationServed: string[];
  lat: number | null;
  lng: number | null;
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(/[$,]/g, '')) : NaN;
  return Number.isFinite(n) ? n : null;
};
const bool = (v: unknown) => (v === true || /^(true|yes|y|1)$/i.test(String(v)) ? true : v === false || /^(false|no|n|0)$/i.test(String(v)) ? false : null);
const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v.trim() ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);
export const safeUrl = (v: unknown): string | null => {
  const s = str(v);
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
};

/** Normalizes Property records (JSON or CSV rows) into finder listings. */
export function toFinderListings(records: DataRecord[]): FinderListing[] {
  return records.map((r, i) => {
    const street = [str(r.StreetNumber), str(r.StreetName), str(r.StreetSuffix), str(r.UnitNumber) && `#${str(r.UnitNumber)}`].filter(Boolean).join(' ');
    const features = list(r.AccessibilityFeatures);
    const accessibleUnits = num(r.AH_AccessibleUnitsCount) ?? 0;
    return {
      id: str(r.ListingKey) ?? str(r.ListingId) ?? `home-${i + 1}`,
      address: str(r.UnparsedAddress) ?? (street || 'Address on request'),
      city: [str(r.City), str(r.StateOrProvince), str(r.PostalCode)].filter(Boolean).join(', '),
      isRental: /lease/i.test(String(r.PropertyType ?? '')) || num(r.AH_RestrictedRent) !== null,
      monthlyCost: num(r.AH_RestrictedRent) ?? num(r.ListPrice),
      bedrooms: num(r.BedroomsTotal),
      bathrooms: num(r.BathroomsTotalInteger),
      amiPercent: num(r.AH_MaxIncomePercentAMI),
      programs: list(r.AH_AffordabilityProgram),
      vouchers: bool(r.AH_VouchersAcceptedYN),
      accessible: features.length > 0 || accessibleUnits > 0,
      accessibilityFeatures: features,
      waitlist: str(r.AH_WaitlistStatus),
      applyUrl: safeUrl(r.AH_ApplicationURL),
      organization: str(r.AH_ManagingOrganization),
      remarks: str(r.PublicRemarks),
      populationServed: list(r.AH_PopulationServed),
      lat: num(r.Latitude),
      lng: num(r.Longitude),
    };
  });
}

export interface FinderOptions {
  title: string;
  organization: string;
  contact?: string;
  listings: FinderListing[];
  profile?: AreaProfile | null;
  /** ISO date shown as "Updated". */
  updated: string;
  /** base64 SHA-256 of FINDER_SCRIPT, for the page's Content-Security-Policy. */
  scriptHash?: string;
  /** Page language. Default English. */
  lang?: 'en' | 'es';
}

const FINDER_TEXT = {
  en: {
    qualifyLegend: 'Check if you may qualify (optional)', people: 'People in your household', choose: 'Choose', income: 'Yearly household income (before taxes)',
    onlyMine: 'Only show homes I may qualify for', private: 'Nothing you type here is saved or sent anywhere.', maxRent: 'Highest monthly rent', any: 'Any',
    beds: 'Bedrooms (at least)', vouchersF: 'Accepts housing vouchers', accessibleF: 'Accessible features', openF: 'Open to applications now', clear: 'Clear filters',
    updated: 'Updated', questions: 'Questions?', footer: 'Listings are provided by {org}. Income limits and availability change; always confirm with the property before applying. This is equal housing opportunity information.',
    madeWith: 'Made with', filters: 'Filter homes', homes: 'Homes', eg: 'e.g. 32000',
    t: { limits: 'Income limits', estimated: 'estimated', hud: 'HUD published', confirm: 'Always confirm eligibility with the property.', perMonth: '/month', studio: 'Studio', bed: 'bed', bath: 'bath', incomeLimit: 'Income limit', vouchers: 'Accepts vouchers', accessible: 'Accessible features', mayQualify: 'You may qualify', above: 'Income may be above the limit', limitFor: 'Limit for a household of {n}: {v} a year.', program: 'Program', designated: 'Designated for', accessibility: 'Accessibility', apply: 'How to apply', map: 'Map', managedBy: 'Managed by', count: '{a} of {b} homes', none: 'No homes match these filters. Try removing one.', wait: {} as Record<string, string> },
  },
  es: {
    qualifyLegend: 'Vea si podría calificar (opcional)', people: 'Personas en su hogar', choose: 'Elija', income: 'Ingreso anual del hogar (antes de impuestos)',
    onlyMine: 'Mostrar solo viviendas para las que podría calificar', private: 'Nada de lo que escriba aquí se guarda ni se envía.', maxRent: 'Renta mensual máxima', any: 'Cualquiera',
    beds: 'Recámaras (mínimo)', vouchersF: 'Acepta vales de vivienda', accessibleF: 'Características accesibles', openF: 'Aceptando solicitudes ahora', clear: 'Borrar filtros',
    updated: 'Actualizado', questions: '¿Preguntas?', footer: 'Las viviendas son publicadas por {org}. Los límites de ingreso y la disponibilidad cambian; confirme siempre con la propiedad antes de solicitar. Esta es información de igualdad de oportunidades de vivienda.',
    madeWith: 'Hecho con', filters: 'Filtrar viviendas', homes: 'Viviendas', eg: 'p. ej. 32000',
    t: { limits: 'Límites de ingreso', estimated: 'estimados', hud: 'publicados por HUD', confirm: 'Confirme siempre su elegibilidad con la propiedad.', perMonth: '/mes', studio: 'Estudio', bed: 'rec.', bath: 'baño', incomeLimit: 'Límite de ingreso', vouchers: 'Acepta vales', accessible: 'Características accesibles', mayQualify: 'Podría calificar', above: 'Su ingreso podría superar el límite', limitFor: 'Límite para un hogar de {n}: {v} al año.', program: 'Programa', designated: 'Designado para', accessibility: 'Accesibilidad', apply: 'Cómo solicitar', map: 'Mapa', managedBy: 'Administrado por', count: '{a} de {b} viviendas', none: 'Ninguna vivienda coincide con estos filtros. Quite alguno.', wait: { 'Available Now': 'Disponible ahora', 'Waitlist Open': 'Lista de espera abierta', 'Waitlist Closed': 'Lista de espera cerrada', Lottery: 'Sorteo' } as Record<string, string> },
  },
};

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** JSON that is safe to place inside a <script type="application/json"> element. */
export const safeJson = (v: unknown) =>
  JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/** The finder's runtime. Constant, so its hash can be allowed by a Content-Security-Policy. */
export const FINDER_SCRIPT = `(function(){
var D=JSON.parse(document.getElementById('finder-data').textContent);
var L=D.listings,P=D.profile,T=D.t;
var $=function(id){return document.getElementById(id)};
function sz(t,n){if(!t)return null;if(n<=8)return t[n-1];return t[3]*(1.32+0.08*(n-8));}
function limit(pct,n){if(!P)return null;if(pct===30&&P.extremelyLow30)return sz(P.extremelyLow30,n);if(pct===80&&P.low80)return sz(P.low80,n);var v=sz(P.veryLow50,n);return v*(pct/50);}
function money(v){return '$'+Math.round(v).toLocaleString('en-US');}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function badge(text,cls){return el('span','badge'+(cls?' '+cls:''),text);}
if(!P){$('household').hidden=true;}
else{$('limits-note').textContent=T.limits+': '+P.areaName+', '+P.year+(P.source==='estimate'?' ('+T.estimated+')':' ('+T.hud+')')+'. '+T.confirm;}
function render(){
 var size=+$('f-size').value||0,inc=+$('f-income').value||0,maxRent=+$('f-rent').value||0,beds=+$('f-beds').value||0;
 var vouch=$('f-vouchers').checked,acc=$('f-accessible').checked,open=$('f-open').checked,mine=$('f-mine').checked;
 var out=$('results');out.textContent='';var shown=0;
 var rows=L.slice().sort(function(a,b){return (a.monthlyCost||1e12)-(b.monthlyCost||1e12)});
 rows.forEach(function(h){
  if(maxRent&&h.isRental&&h.monthlyCost&&h.monthlyCost>maxRent)return;
  if(beds&&(h.bedrooms||0)<beds)return;
  if(vouch&&h.vouchers!==true)return;
  if(acc&&!h.accessible)return;
  if(open&&!(h.waitlist==='Available Now'||h.waitlist==='Waitlist Open'||h.waitlist==='Lottery'))return;
  var q=null;
  if(P&&size&&inc&&h.amiPercent){var lim=limit(h.amiPercent,size);q=inc<=lim;}
  if(mine&&q===false)return;
  shown++;
  var c=el('article','card');
  var head=el('div','card-head');
  var t=el('div');t.appendChild(el('h3',null,h.address));if(h.city)t.appendChild(el('div','muted',h.city));head.appendChild(t);
  if(h.monthlyCost){var p=el('div','price');p.appendChild(document.createTextNode(money(h.monthlyCost)));if(h.isRental)p.appendChild(el('span','muted',' '+T.perMonth));head.appendChild(p);}
  c.appendChild(head);
  var b=el('div','badges');
  if(h.bedrooms!=null)b.appendChild(badge(h.bedrooms===0?T.studio:h.bedrooms+' '+T.bed));
  if(h.bathrooms!=null)b.appendChild(badge(h.bathrooms+' '+T.bath));
  if(h.amiPercent)b.appendChild(badge(T.incomeLimit+': '+h.amiPercent+'% AMI'));
  if(h.vouchers===true)b.appendChild(badge(T.vouchers,'good'));
  if(h.accessible)b.appendChild(badge(T.accessible,'good'));
  if(h.waitlist)b.appendChild(badge(T.wait[h.waitlist]||h.waitlist,h.waitlist==='Waitlist Closed'?'warn':'info'));
  if(q===true)b.appendChild(badge(T.mayQualify,'good strong'));
  if(q===false)b.appendChild(badge(T.above,'warn'));
  c.appendChild(b);
  if(q!==null&&P){c.appendChild(el('p','small muted',T.limitFor.replace('{n}',size).replace('{v}',money(limit(h.amiPercent,size)))));}
  if(h.programs.length)c.appendChild(el('p','small',T.program+': '+h.programs.join(', ')));
  if(h.populationServed.length&&!(h.populationServed.length===1&&h.populationServed[0]==='General'))c.appendChild(el('p','small',T.designated+': '+h.populationServed.join(', ')));
  if(h.accessibilityFeatures.length)c.appendChild(el('p','small',T.accessibility+': '+h.accessibilityFeatures.slice(0,6).join(', ')));
  if(h.remarks)c.appendChild(el('p',null,h.remarks));
  var a=el('div','actions');
  if(h.applyUrl){var l=el('a','btn',T.apply);l.href=h.applyUrl;l.target='_blank';l.rel='noopener noreferrer';a.appendChild(l);}
  if(h.lat!=null&&h.lng!=null){var m=el('a','btn ghost',T.map);m.href='https://www.openstreetmap.org/?mlat='+h.lat+'&mlon='+h.lng+'#map=16/'+h.lat+'/'+h.lng;m.target='_blank';m.rel='noopener noreferrer';a.appendChild(m);}
  if(h.organization)a.appendChild(el('span','muted small',T.managedBy+' '+h.organization));
  c.appendChild(a);
  out.appendChild(c);
 });
 $('count').textContent=T.count.replace('{a}',shown).replace('{b}',L.length);
 if(!shown)out.appendChild(el('p','empty',T.none));
}
['f-size','f-income','f-rent','f-beds','f-vouchers','f-accessible','f-open','f-mine'].forEach(function(id){$(id).addEventListener('input',render);$(id).addEventListener('change',render);});
$('filters').addEventListener('submit',function(e){e.preventDefault();});
$('f-reset').addEventListener('click',function(){$('filters').reset();render();});
render();
})();`;

const STYLE = `
:root{--ink:#1d2a2e;--muted:#5f6b6e;--line:#e2dfd7;--bg:#f6f5f1;--accent:#1f5f5b;--soft:#e3efed;--good:#2f6f3e;--goodbg:#e4f1e6;--warn:#8a5a00;--warnbg:#fbf0d9}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:var(--ink);background:var(--bg)}
header{background:#fff;border-bottom:1px solid var(--line);padding:18px 20px}h1{margin:0 0 4px;font-size:1.5rem}
main{max-width:1000px;margin:0 auto;padding:16px 20px 40px}.muted{color:var(--muted)}.small{font-size:.86rem}
form{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 16px;display:grid;gap:12px;margin-bottom:14px}
.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px 14px}
label{display:grid;gap:4px;font-size:.88rem;font-weight:600}input,select{font:inherit;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:#fff;width:100%}
.checks{display:flex;flex-wrap:wrap;gap:8px 18px}.checks label{display:flex;align-items:center;gap:6px;font-weight:500}.checks input{width:18px;height:18px}
fieldset{border:1px dashed var(--line);border-radius:10px;padding:10px 12px;margin:0}legend{font-weight:700;font-size:.9rem;padding:0 4px}
.bar{display:flex;flex-wrap:wrap;gap:4px 16px;justify-content:space-between;align-items:baseline;margin:4px 0 10px}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin-bottom:12px}
.card-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.card h3{margin:0;font-size:1.08rem}.price{font-weight:800;font-size:1.25rem;white-space:nowrap}
.badges{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 6px}.badge{font-size:.78rem;padding:2px 9px;border-radius:999px;background:var(--bg)}
.badge.good{background:var(--goodbg);color:var(--good)}.badge.warn{background:var(--warnbg);color:var(--warn)}.badge.info{background:var(--soft);color:var(--accent)}.badge.strong{font-weight:700}
.card p{margin:6px 0}.actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:10px}
.btn{display:inline-block;padding:8px 14px;border-radius:8px;background:var(--accent);color:#fff;text-decoration:none;font-weight:600;border:1px solid var(--accent);font:inherit;cursor:pointer}
.btn.ghost{background:#fff;color:var(--accent)}.empty{text-align:center;color:var(--muted);padding:30px}
footer{max-width:1000px;margin:0 auto;padding:0 20px 30px;font-size:.8rem;color:var(--muted)}footer a{color:var(--accent)}
a:focus-visible,input:focus-visible,select:focus-visible,button:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
@media print{form,.actions{display:none}body{background:#fff}.card{break-inside:avoid}}`;

export function buildFinderHtml(o: FinderOptions): string {
  const lang = o.lang ?? 'en';
  const X = FINDER_TEXT[lang];
  const csp = o.scriptHash
    ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${o.scriptHash}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">`
    : '';
  const sizes = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}">${n}</option>`).join('');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${csp}
<meta name="referrer" content="no-referrer">
<title>${escapeHtml(o.title)}</title>
<style>${STYLE}</style>
</head>
<body>
<header>
<h1>${escapeHtml(o.title)}</h1>
<div class="muted">${escapeHtml(o.organization)} · ${X.updated} ${escapeHtml(o.updated)}${o.contact ? ` · ${X.questions} ${escapeHtml(o.contact)}` : ''}</div>
</header>
<main>
<form id="filters" aria-label="${X.filters}">
<fieldset id="household">
<legend>${X.qualifyLegend}</legend>
<div class="row">
<label>${X.people}<select id="f-size"><option value="">${X.choose}</option>${sizes}</select></label>
<label>${X.income}<input id="f-income" type="number" min="0" step="100" inputmode="numeric" placeholder="${X.eg}"></label>
</div>
<div class="checks"><label><input id="f-mine" type="checkbox"> ${X.onlyMine}</label></div>
<p class="small muted" style="margin:6px 0 0">${X.private}</p>
</fieldset>
<div class="row">
<label>${X.maxRent}<input id="f-rent" type="number" min="0" step="25" inputmode="numeric" placeholder="${X.any}"></label>
<label>${X.beds}<select id="f-beds"><option value="">${X.any}</option><option value="1">1+</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option></select></label>
</div>
<div class="checks">
<label><input id="f-vouchers" type="checkbox"> ${X.vouchersF}</label>
<label><input id="f-accessible" type="checkbox"> ${X.accessibleF}</label>
<label><input id="f-open" type="checkbox"> ${X.openF}</label>
</div>
<div><button type="button" id="f-reset" class="btn ghost">${X.clear}</button></div>
</form>
<div class="bar"><strong id="count" aria-live="polite"></strong><span class="small muted" id="limits-note"></span></div>
<section id="results" aria-label="${X.homes}"></section>
</main>
<footer>
${X.footer.replace('{org}', escapeHtml(o.organization))} ${X.madeWith} <a href="https://housing-data.dougdevitre.org" target="_blank" rel="noopener noreferrer">Access To Housing Data</a>.
</footer>
<script id="finder-data" type="application/json">${safeJson({ listings: o.listings, profile: o.profile ?? null, t: X.t })}</script>
<script>${FINDER_SCRIPT}</script>
</body>
</html>`;
}

/** Fictional affordable listings for demos and training. */
export function sampleAffordableListings(): DataRecord[] {
  const base = (n: number, o: DataRecord): DataRecord => ({
    ListingKey: `sample-ah-${n}`,
    PropertyType: 'Residential Lease',
    City: 'Sample City',
    StateOrProvince: 'MO',
    PostalCode: '63000',
    AH_IncomeRestrictedYN: true,
    AH_ApplicationURL: 'https://example.org/apply',
    ...o,
  });
  return [
    base(1, { StreetNumber: '1200', StreetName: 'Juniper Ln', BedroomsTotal: 1, BathroomsTotalInteger: 1, AH_RestrictedRent: 640, AH_MaxIncomePercentAMI: 30, AH_AffordabilityProgram: ['Low-Income Housing Tax Credit (LIHTC)'], AH_VouchersAcceptedYN: true, AH_WaitlistStatus: 'Waitlist Open', AH_ManagingOrganization: 'Cedar Hollow Housing (fictional)', PublicRemarks: 'One-bedroom with in-unit laundry, on a bus line.', AccessibilityFeatures: ['Accessible Entrance', 'Accessible Full Bath'] }),
    base(2, { StreetNumber: '1200', StreetName: 'Juniper Ln', BedroomsTotal: 2, BathroomsTotalInteger: 1, AH_RestrictedRent: 890, AH_MaxIncomePercentAMI: 60, AH_AffordabilityProgram: ['Low-Income Housing Tax Credit (LIHTC)'], AH_VouchersAcceptedYN: true, AH_WaitlistStatus: 'Available Now', AH_ManagingOrganization: 'Cedar Hollow Housing (fictional)', PublicRemarks: 'Two-bedroom apartment near a park and grocery store.' }),
    base(3, { StreetNumber: '88', StreetName: 'Bluebird Ct', BedroomsTotal: 3, BathroomsTotalInteger: 2, AH_RestrictedRent: 1050, AH_MaxIncomePercentAMI: 60, AH_AffordabilityProgram: ['HOME Investment Partnerships'], AH_VouchersAcceptedYN: true, AH_WaitlistStatus: 'Lottery', AH_ManagingOrganization: 'Riverbend Community Partners (fictional)', PublicRemarks: 'Three-bedroom townhome with a small yard. Application window opens next month.' }),
    base(4, { StreetNumber: '415', StreetName: 'Meadowlark Dr', BedroomsTotal: 0, BathroomsTotalInteger: 1, AH_RestrictedRent: 520, AH_MaxIncomePercentAMI: 50, AH_AffordabilityProgram: ['Section 811 (People with Disabilities)'], AH_PopulationServed: ['People with Disabilities'], AH_VouchersAcceptedYN: true, AH_WaitlistStatus: 'Waitlist Open', AH_ManagingOrganization: 'Maple Crossing Supportive Housing (fictional)', PublicRemarks: 'Studio in supportive housing with on-site services.', AccessibilityFeatures: ['Accessible Approach with Ramp', 'Accessible Kitchen', 'Accessible Doors'] }),
    base(5, { StreetNumber: '415', StreetName: 'Meadowlark Dr', BedroomsTotal: 1, BathroomsTotalInteger: 1, AH_RestrictedRent: 610, AH_MaxIncomePercentAMI: 50, AH_AffordabilityProgram: ['Section 202 (Older Adults)'], AH_PopulationServed: ['Older Adults 62+'], AH_VouchersAcceptedYN: true, AH_WaitlistStatus: 'Waitlist Closed', AH_ManagingOrganization: 'Maple Crossing Senior Homes (fictional)', PublicRemarks: 'One-bedroom in a qualifying 62+ community with elevator and community room.' }),
    base(6, { StreetNumber: '27', StreetName: 'Copperfield Way', BedroomsTotal: 2, BathroomsTotalInteger: 1, AH_RestrictedRent: 1180, AH_MaxIncomePercentAMI: 80, AH_AffordabilityProgram: ['Inclusionary Zoning'], AH_VouchersAcceptedYN: false, AH_WaitlistStatus: 'Available Now', AH_ManagingOrganization: 'Harbor Point Apartments (fictional)', PublicRemarks: 'Two-bedroom with balcony in a new mixed-income building.' }),
    base(7, { PropertyType: 'Residential', StreetNumber: '903', StreetName: 'Sycamore St', BedroomsTotal: 3, BathroomsTotalInteger: 1, ListPrice: 145000, AH_RestrictedRent: undefined, AH_MaxIncomePercentAMI: 80, AH_AffordabilityProgram: ['Community Land Trust'], AH_ResaleRestrictedYN: true, AH_WaitlistStatus: 'Available Now', AH_ManagingOrganization: 'Willow Glen Land Trust (fictional)', PublicRemarks: 'Three-bedroom home for sale through a community land trust. Homebuyer class required.' }),
    base(8, { StreetNumber: '12', StreetName: 'Hawthorn Ave', BedroomsTotal: 4, BathroomsTotalInteger: 2, AH_RestrictedRent: 1240, AH_MaxIncomePercentAMI: 60, AH_AffordabilityProgram: ['Project-Based Voucher or Section 8'], AH_VouchersAcceptedYN: true, AH_WaitlistStatus: 'Waitlist Open', AH_ManagingOrganization: 'Pine Valley Housing Authority (fictional)', PublicRemarks: 'Four-bedroom home. Rent is based on household income for eligible families.' }),
  ];
}
