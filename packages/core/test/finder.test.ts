import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  FINDER_SCRIPT,
  buildFinderHtml,
  checkHousehold,
  estimateProfileFromMedian,
  incomeLimit,
  maxRent,
  safeJson,
  safeUrl,
  sampleAffordableListings,
  toFinderListings,
  validateProfile,
  type AreaProfile,
} from '../src/index.js';

// Round numbers so expected values are easy to check by hand.
const profile: AreaProfile = {
  areaName: 'Test County',
  year: 2026,
  veryLow50: [35000, 40000, 45000, 50000, 54000, 58000, 62000, 66000],
  source: 'hud-published',
};

describe('income limits', () => {
  it('derives tiers from the 50% limit (60% = 1.2x)', () => {
    expect(incomeLimit(profile, 50, 4)).toBe(50000);
    expect(incomeLimit(profile, 60, 4)).toBe(60000);
    expect(incomeLimit(profile, 30, 1)).toBe(21000);
    expect(incomeLimit(profile, 80, 2)).toBe(64000);
  });

  it('uses published 30% and 80% tables when provided', () => {
    const p = { ...profile, low80: [55000, 62000, 70000, 77000, 83000, 89000, 95000, 101000] };
    expect(incomeLimit(p, 80, 2)).toBe(62000);
  });

  it('extends past 8 people by 8% of the 4-person limit per person', () => {
    expect(incomeLimit(profile, 50, 9)).toBe(Math.round(50000 * 1.4));
  });

  it('computes LIHTC-style rents at 1.5 persons per bedroom', () => {
    // 1 BR at 60%: average of 1- and 2-person 60% limits = (42000 + 48000) / 2 = 45000 → 30% / 12 = 1125
    expect(maxRent(profile, 60, 1)).toBe(1125);
    // Studio = 1 person: 42000 * 0.3 / 12 = 1050
    expect(maxRent(profile, 60, 0)).toBe(1050);
    // 2 BR = 3 persons: 54000 * 0.3 / 12 = 1350
    expect(maxRent(profile, 60, 2)).toBe(1350);
  });

  it('matches a real HUD table when estimating from the median (Toledo 2026, 50% AMI)', () => {
    // Toledo publishes 1–3 person 50% limits of $33,400 / $38,200 / $42,950, implying a 4-person limit of $47,700.
    const est = estimateProfileFromMedian(95400);
    expect(est.veryLow50.slice(0, 3)).toEqual([33400, 38200, 42950]);
    expect(est.source).toBe('estimate');
  });

  it('places a household against the tiers', () => {
    const r = checkHousehold(profile, 3, 44000);
    expect(Math.round(r.percentOfAmi)).toBe(49);
    expect(r.qualifiesFor).toEqual([50, 60, 80]);
    expect(checkHousehold(profile, 1, 90000).qualifiesFor).toEqual([]);
  });

  it('validates profiles', () => {
    expect(validateProfile(profile)).toEqual([]);
    expect(validateProfile({ ...profile, veryLow50: [1, 2, 3] })).toHaveLength(1);
    expect(validateProfile({ ...profile, veryLow50: [9, 8, 7, 6, 5, 4, 3, 2] })[0]).toMatch(/go up/);
  });
});

describe('finder', () => {
  it('normalizes listings from JSON and CSV-style rows', () => {
    const [a, b] = toFinderListings([
      { ListingKey: 'x', StreetNumber: '1', StreetName: 'Main St', City: 'Town', PropertyType: 'Residential Lease', AH_RestrictedRent: 800, AH_VouchersAcceptedYN: true },
      { ListingKey: 'y', AH_RestrictedRent: '$950', AH_VouchersAcceptedYN: 'no', AH_AffordabilityProgram: 'HOME Investment Partnerships, Other Local Program' },
    ]);
    expect(a).toMatchObject({ address: '1 Main St', monthlyCost: 800, vouchers: true, isRental: true });
    expect(b).toMatchObject({ monthlyCost: 950, vouchers: false, programs: ['HOME Investment Partnerships', 'Other Local Program'] });
  });

  it('only keeps http(s) links', () => {
    expect(safeUrl('https://example.org/apply')).toBe('https://example.org/apply');
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('data:text/html,hi')).toBeNull();
  });

  it('cannot be broken out of by listing text', () => {
    const evil = toFinderListings([{ PublicRemarks: '</script><script>alert(1)</script>', StreetName: '<img src=x onerror=alert(1)>' }]);
    const html = buildFinderHtml({ title: 'T <b>', organization: 'O & Co', listings: evil, updated: '2026-12-01' });
    expect(html).not.toContain('<script>alert(1)');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('T &lt;b&gt;');
    expect(safeJson({ a: '</script>' })).not.toContain('</');
    // Exactly two <script> tags: the JSON data and the runtime.
    expect(html.match(/<script/g)).toHaveLength(2);
  });

  it('sets a CSP that allows only the finder script', () => {
    const hash = createHash('sha256').update(FINDER_SCRIPT).digest('base64');
    const html = buildFinderHtml({ title: 'T', organization: 'O', listings: [], updated: 'now', scriptHash: hash });
    expect(html).toContain(`script-src 'sha256-${hash}'`);
    expect(html).toContain(`<script>${FINDER_SCRIPT}</script>`);
    expect(html).not.toMatch(/\son[a-z]+=/i); // no inline event handlers
  });

  it('ships fictional sample listings', () => {
    const s = toFinderListings(sampleAffordableListings());
    expect(s.length).toBe(8);
    expect(s.every((l) => /fictional/.test(l.organization ?? ''))).toBe(true);
  });
});
