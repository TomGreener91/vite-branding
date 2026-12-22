import { describe, expect, it } from 'vitest';
import {
  brandCss,
  brandHtml,
  loadBrand,
  mixHex,
  parseBrand,
  scale,
  type Options,
} from '../src/core';

const d = { name: 'App', title: '{name} Docs', tagline: 'Sign in', description: 'At {name}.' };
const NS = 'xmlns="http://www.w3.org/2000/svg"';
const parse = (
  o: object | string | null,
  icon: string | null = null,
  favicon: string | null = null,
) => parseBrand(o === null || typeof o === 'string' ? o : JSON.stringify(o), icon, favicon, d);
const css = (o: object, targets: Options['targets'] = {}) => brandCss(parse(o), targets);

describe('parseBrand', () => {
  it('uses the app defaults', () => {
    const b = parse(null);
    expect([b.name, b.title, b.description, b.radius, b.icon]).toEqual([
      'App',
      'App Docs',
      'At App.',
      'default',
      null,
    ]);
  });

  it('fills {name} in defaults with the instance name', () => {
    const b = parse({ name: 'CD $&' });
    expect([b.title, b.description]).toEqual(['CD $& Docs', 'At CD $&.']);
  });

  it('accepts a BOM and uppercase hex', () => {
    expect(parse('\uFEFF{"colors":{"primary":"#ABCDEF"}}').colors.primary).toBe('#ABCDEF');
  });

  it.each([
    ['{"colors":{"primary":"#FFF"}}', 'colors.primary'],
    ['{"colors":{"danger":"red"}}', 'colors.danger'],
    ['{"name":""}', 'name'],
    ['{"colour":{}}', 'colour'],
    ['{"dark":{"primary":"#000000"}}', 'dark.primary'],
    ['{"radius":"huge"}', 'radius'],
    ['{"fonts":{"sans":"a\\"b"}}', 'fonts.sans'],
    ['{"colors":[]}', 'colors'],
    ['[]', 'branding.json'],
    ['{', 'branding.json'],
  ])('rejects %s naming the key', (json, key) => {
    expect(() => parse(json)).toThrow(`branding: ${key}`);
  });

  it('rejects icons that would not render', () => {
    expect(() => parse(null, 'PNG')).toThrow('branding: icon.svg');
    expect(() => parse(null, null, 'PNG')).toThrow('branding: favicon.svg');
    expect(() => parse(null, '<svg></svg>')).toThrow('xmlns');
  });

  it('uses the icon as favicon, safely encoded', () => {
    const b = parse(null, `<svg ${NS} fill="#fff"></svg>`);
    expect(b.favicon).toBe(b.icon);
    expect(b.icon).not.toMatch(/[#"]/);
  });

  it('treats a missing folder as defaults', () => {
    expect(loadBrand('no-such-dir', d).name).toBe('App');
  });
});

describe('brandCss', () => {
  it('emits nothing without settings', () => {
    expect(css({}, { primary: scale('brand') })).toBe('');
  });

  it('sets the shared token and only the listed target shades', () => {
    const out = css({ colors: { primary: '#7c3aed' } }, { primary: scale('brand', [50, 600]) });
    expect(out).toContain('--color-primary: #7c3aed;');
    expect(out).toContain('--color-brand-600: #7c3aed;');
    expect(out).toContain('--color-brand-50: color-mix(in oklab, #7c3aed 6%, white);');
    expect(out).not.toContain('--color-brand-400');
  });

  it('keeps light-only roles and their targets out of dark mode', () => {
    const out = css({ colors: { text: '#111111' } }, { text: [['color-ink', 600]] });
    expect(out).toMatch(
      /:root:not\(\.dark\) \{[^}]*--color-content: #111111;[^}]*--color-ink: #111111;/,
    );
    expect(out).not.toMatch(/(^|\n):root \{|:root\.dark/);
  });

  it('applies dark values only in dark mode, under the shared names', () => {
    expect(css({ dark: { textMuted: '#a8a29e' } })).toMatch(
      /^:root\.dark \{\s*--color-content-muted: #a8a29e;\s*\}$/,
    );
  });

  it('sets radius, including the bare rounded class, and fonts', () => {
    const large = css({ radius: 'large' });
    expect(large).toContain('--radius: 0.375rem;');
    expect(large).toContain('--radius-sm: 0.1875rem;');
    expect(css({ radius: 'none' })).toContain('--radius-lg: 0rem;');
    const out = css({
      fonts: { sans: 'Source Sans 3', display: 'Fraunces', mono: 'JetBrains Mono' },
    });
    expect(out).toContain("--font-sans: 'Source Sans 3', sans-serif;");
    expect(out).toContain("--font-display: 'Fraunces', sans-serif;");
    expect(out).toContain("--font-mono: 'JetBrains Mono', monospace;");
  });
});

describe('brandHtml', () => {
  const head =
    '<head><title>Old</title><link\n rel="icon"\n type="image/svg+xml"\n href="data:old"\n /></head>';

  it('escapes the title', () => {
    expect(brandHtml(head, parse({ title: 'A&<B> $&' }))).toContain(
      '<title>A&amp;&lt;B&gt; $&amp;</title>',
    );
  });

  it('swaps the favicon only when given', () => {
    expect(brandHtml(head, parse(null))).toContain('href="data:old"');
    expect(brandHtml(head, parse(null, `<svg ${NS}></svg>`))).toContain(
      'href="data:image/svg+xml,%3Csvg',
    );
  });

  it('adds fonts and overrides only when set', () => {
    expect(brandHtml(head, parse(null))).not.toMatch(/<style|googleapis/);
    const out = brandHtml(head, parse({ fonts: { display: 'Fraunces' } }));
    expect(out).toContain('fonts.googleapis.com/css2?family=Fraunces:wght@');
    expect(out).toMatch(/<style>[^<]*--font-display[^<]*<\/style><\/head>/);
  });
});

it('mixHex blends over white', () => {
  expect(mixHex('#000000', 12)).toBe('#e0e0e0');
});

describe('roles with their own dark values', () => {
  const colors = { primary: '#7c3aed' };
  const targets = { primary: scale('brand', [600]) };

  it('keeps the light setting out of dark mode', () => {
    const out = brandCss(parse({ colors }), targets, ['primary']);
    expect(out).toMatch(/^:root:not\(\.dark\) \{[^}]*--color-primary: #7c3aed;/);
    expect(out).not.toMatch(/(^|\n):root \{|:root\.dark/);
    expect(brandHtml('<head></head>', parse({ colors }), targets, ['primary'])).toContain(
      ':root:not(.dark)',
    );
  });

  it('accepts a dark value for any role, with its targets', () => {
    const out = brandCss(parse({ dark: { primary: '#000000' } }), targets);
    expect(out).toMatch(
      /^:root\.dark \{\s*--color-primary: #000000;\s*--color-brand-600: #000000;\s*\}$/,
    );
  });
});

it('leaves one favicon, so the browser cannot pick the app icon', () => {
  const html =
    '<head><link rel="icon" href="/favicon.ico" sizes="32x32" />\n<link\n type="image/svg+xml" rel="icon" href="/favicon.svg" />\n<link rel="apple-touch-icon" href="/a.png" /></head>';
  const out = brandHtml(html, parse(null, `<svg ${NS}></svg>`));
  expect(out.match(/rel="icon"/g)).toHaveLength(1);
  expect(out).not.toMatch(/favicon\.|sizes=/);
  expect(out).toContain('type="image/svg+xml" href="data:image/svg+xml,%3Csvg');
  expect(out).toContain('rel="apple-touch-icon"');
});
