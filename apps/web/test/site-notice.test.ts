import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LangContext, type UiLang } from '../src/i18n';
import { SiteNotice } from '../src/SiteNotice';

const text = (ui: UiLang) =>
  renderToStaticMarkup(createElement(LangContext.Provider, { value: { lang: ui, ui } }, createElement(SiteNotice)))
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ');

describe('site notice', () => {
  // The hub owns this wording (dougdevitre/access-to, .github/disclaimer). If it changes there, copy it here.
  it('shows the shared English notice word for word', () => {
    expect(text('en')).toContain(
      'Educational information only. Access To Housing Data is not legal, medical, mental health, financial or safety advice, and using it creates no professional relationship. In danger now? Call 911. For crisis support, call or text 988. Confirm anything important with the official source or a licensed professional.',
    );
    expect(text('en')).not.toContain('español');
  });

  it('shows the shared Spanish notice word for word, and says it is not reviewed yet', () => {
    expect(text('es')).toContain(
      'Solo información educativa. Access To Housing Data no ofrece asesoramiento legal, médico, de salud mental, financiero ni de seguridad, y usarlo no crea ninguna relación profesional. ¿Está en peligro ahora? Llame al 911. Para apoyo en crisis, llame o envíe un texto al 988. Confirme todo lo importante con la fuente oficial o con un profesional con licencia.',
    );
    expect(text('es')).toContain('todavía no ha sido revisada');
  });
});
