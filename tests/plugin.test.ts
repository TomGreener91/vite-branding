import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Plugin } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import branding, { parseBrand, scale } from '../src/index';

const defaults = { name: 'App', title: '{name} Docs', tagline: 't', description: 'd' };
const dirs: string[] = [];

function folder(json: object): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'brand-'));
  writeFileSync(path.join(dir, 'branding.json'), JSON.stringify(json));
  dirs.push(dir);
  return dir;
}

function run(plugin: Plugin, html = '<head><title>Old</title></head>') {
  const config = (plugin.config as (c: object) => { define: { __BRAND__: string } })({});
  const transform = plugin.transformIndexHtml as { order: string; handler: (h: string) => string };
  return {
    brand: JSON.parse(config.define.__BRAND__),
    order: transform.order,
    html: transform.handler(html),
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }));
});

describe('plugin', () => {
  it('defines __BRAND__ and rewrites the page after other plugins', () => {
    const dir = folder({ name: 'CD', colors: { primary: '#000000' } });
    const out = run(branding({ defaults, dir, targets: { primary: scale('brand', [600]) } }));
    expect(out.brand).toMatchObject({
      name: 'CD',
      title: 'CD Docs',
      icon: null,
      colors: { primary: '#000000' },
    });
    expect(out.order).toBe('post');
    expect(out.html).toContain('<title>CD Docs</title>');
    expect(out.html).toContain('--color-brand-600: #000000;');
  });

  it('prefers BRANDING_DIR over the dir option', () => {
    vi.stubEnv('BRANDING_DIR', folder({ name: 'FromEnv' }));
    expect(run(branding({ defaults, dir: folder({ name: 'FromOption' }) })).brand.name).toBe(
      'FromEnv',
    );
  });

  it('falls back to <root>/branding', () => {
    const plugin = branding({ defaults });
    const config = (plugin.config as (c: object) => { define: { __BRAND__: string } })({
      root: folder({}),
    });
    expect(JSON.parse(config.define.__BRAND__).name).toBe('App');
  });

  it('re-exports the core', () => {
    expect(parseBrand(null, null, null, defaults).name).toBe('App');
  });
});

describe('plugin options', () => {
  it('passes darkRoles to the page', () => {
    const dir = folder({ colors: { primary: '#000000' } });
    expect(run(branding({ defaults, dir, darkRoles: ['primary'] })).html).toContain(
      ':root:not(.dark)',
    );
  });

  it('ignores an empty BRANDING_DIR', () => {
    vi.stubEnv('BRANDING_DIR', '');
    expect(run(branding({ defaults, dir: folder({ name: 'FromOption' }) })).brand.name).toBe(
      'FromOption',
    );
  });
});
