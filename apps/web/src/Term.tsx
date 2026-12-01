import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useUi } from './i18n';
import { useAudio } from './audio/AudioProvider';

/** Short plain-language definitions for jargon, in English and Spanish. */
export const TERMS: Record<string, { en: string; es: string }> = {
  AMI: {
    en: 'Area Median Income: the middle income for your area, by household size, set each year by HUD. "60% AMI" means a household can earn up to 60% of that amount.',
    es: 'Ingreso medio del área: el ingreso del punto medio en su área, por tamaño del hogar, fijado cada año por HUD. "60% AMI" significa que un hogar puede ganar hasta el 60% de ese monto.',
  },
  'cost-burden': {
    en: 'Paying more than 30% of income for housing. More than 50% is "severely cost-burdened."',
    es: 'Pagar más del 30% del ingreso en vivienda. Más del 50% es "carga de costo severa".',
  },
  voucher: {
    en: 'Federal rent help (often called Section 8). The household pays about 30% of income and the voucher pays the rest, up to a limit.',
    es: 'Ayuda federal para la renta (conocida como Sección 8). El hogar paga cerca del 30% de su ingreso y el vale paga el resto, hasta un límite.',
  },
  LIHTC: {
    en: 'Low-Income Housing Tax Credit: the largest federal program for building affordable rentals. Rents are capped by income limits.',
    es: 'Crédito fiscal para vivienda de bajos ingresos: el mayor programa federal para construir renta asequible. Las rentas tienen un tope según los límites de ingreso.',
  },
  'utility-allowance': {
    en: 'An amount for utilities the tenant pays, subtracted from the maximum rent so total housing cost stays within the limit.',
    es: 'Un monto para los servicios que paga el inquilino, que se resta de la renta máxima para que el costo total quede dentro del límite.',
  },
  HOA: {
    en: 'Homeowners association fee: a monthly or yearly charge for shared costs in a condo or planned community.',
    es: 'Cuota de la asociación de propietarios: un cargo mensual o anual por gastos comunes en un condominio o comunidad planificada.',
  },
  embed: {
    en: 'Show one web page inside another. Paste the code into a page on your site.',
    es: 'Mostrar una página web dentro de otra. Pegue el código en una página de su sitio.',
  },
  steering: {
    en: 'Pushing buyers or renters toward or away from a neighborhood based on who lives there.',
    es: 'Empujar a compradores o inquilinos hacia o lejos de un vecindario según quién vive ahí.',
  },
  'income-limit': {
    en: 'The most a household can earn and still qualify for a home. It depends on household size.',
    es: 'Lo máximo que un hogar puede ganar y aún calificar para una vivienda. Depende del tamaño del hogar.',
  },
};

/** A "?" button next to a word. Shows a short definition on click, hover or keyboard focus. */
export function Term({ id, children }: { id: keyof typeof TERMS | string; children?: ReactNode }) {
  const ui = useUi();
  const [open, setOpen] = useState(false);
  const tipId = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const def = TERMS[id];
  const { sfx } = useAudio();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!def) return <>{children}</>;
  const label = typeof children === 'string' ? children : id;
  return (
    <span className="term" ref={ref}>
      {children}
      <button
        type="button"
        className="term-btn"
        aria-label={ui === 'es' ? `¿Qué es ${label}?` : `What is ${label}?`}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={(e) => {
          e.preventDefault();
          if (!open) sfx('tooltip');
          setOpen((o) => !o);
        }}
      >
        ?
      </button>
      {open && (
        <span role="tooltip" id={tipId} className="term-tip">
          {def[ui]}
        </span>
      )}
    </span>
  );
}
