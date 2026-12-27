import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

describe('printed pages', () => {
  const css = read('styles.css');
  const print = css.slice(css.indexOf('@media print {'), css.indexOf('@media (prefers-reduced-motion'));
  const hidden = print.match(/([^{}]+)\{ display: none !important; \}/)?.[1]?.split(',').map((s) => s.trim()) ?? [];

  it('keep the shared notice and leave out the rest of the footer', () => {
    expect(hidden).toContain('.no-print');
    expect(hidden).not.toContain('.footer');
    expect(hidden).not.toContain('.site-notice');
    expect(read('App.tsx')).toMatch(/<footer className="footer">\s*<SiteNotice \/>[\s\S]*?<div className="no-print">\s*<div className="footer-row">/);
  });
});

describe('cost calculator on a phone', () => {
  it('lets long labels in the cost table wrap', () => {
    expect(read('pages/CostCalculator.tsx')).toContain('<table className="table compact wrap">');
  });
});
