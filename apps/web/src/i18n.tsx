import { createContext, useContext } from 'react';
import type { Language } from '@access-to-housing-data/core';

/** Interface language. French is offered for dictionary field names only. */
export type UiLang = 'en' | 'es';

export const LangContext = createContext<{ lang: Language; ui: UiLang }>({ lang: 'en', ui: 'en' });

export const uiFor = (lang: Language): UiLang => (lang === 'es' ? 'es' : 'en');

/** Returns a picker: tr('English text', 'Texto en español'). */
export function useTr() {
  const { ui } = useContext(LangContext);
  return (en: string, es: string) => (ui === 'es' ? es : en);
}

export function useUi(): UiLang {
  return useContext(LangContext).ui;
}

export function useLang(): Language {
  return useContext(LangContext).lang;
}
