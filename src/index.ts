import path from 'node:path';
import type { Plugin } from 'vite';
import { brandHtml, loadBrand, type Brand, type Options } from './core';

export * from './core';

/**
 * Brands an app from an optional branding folder: rewrites `index.html`
 * and exposes the wording, icon and colours to the app as `__BRAND__`.
 */
export default function branding(options: Options): Plugin {
  let brand: Brand | undefined;
  const load = (root: string): Brand =>
    (brand = loadBrand(
      path.resolve(root, process.env.BRANDING_DIR || options.dir || 'branding'),
      options.defaults,
    ));

  return {
    name: 'greener-games:branding',
    config(config) {
      const { name, title, tagline, description, icon, colors } = load(
        path.resolve(config.root ?? '.'),
      );
      return {
        define: {
          __BRAND__: JSON.stringify({ name, title, tagline, description, icon, colors }),
        },
      };
    },
    // After other plugins, so nothing rewrites the branded tags again.
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        brandHtml(html, brand ?? load(process.cwd()), options.targets, options.darkRoles),
    },
  };
}
