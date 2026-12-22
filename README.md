# @greener-games/vite-branding

Lets each deployment of a Vite app set its own name, icon, colours, fonts and corner radius from a `branding/` folder. Anything left out keeps the app's own value, and with no folder the app is unchanged.

## Use in an app

```ts
// vite.config.ts
import branding, { scale } from '@greener-games/vite-branding';

export default defineConfig({
  plugins: [
    branding({
      defaults: {
        name: 'My App',
        title: '{name}',
        tagline: 'Sign in to continue',
        description: 'Everything at {name}.',
      },
      // Extra CSS variables each role sets, besides --color-<token>.
      targets: { danger: scale('red'), neutral: scale('slate') },
    }),
  ],
});
```

Add `/// <reference types="@greener-games/vite-branding/client" />` to read `__BRAND__` in app code.

| Option      | Meaning                                                                           |
| ----------- | --------------------------------------------------------------------------------- |
| `defaults`  | The app's own `name`, `title`, `tagline`, `description`; `{name}` is filled in    |
| `targets`   | Per colour role, `[variable, shade]` pairs; `scale(palette, shades?)` builds them |
| `darkRoles` | Roles the app gives its own dark values, so their light setting stays light       |
| `dir`       | Branding folder, default `branding`; the `BRANDING_DIR` variable overrides it     |

## The `branding/` folder

`branding.json`, `icon.svg` and `favicon.svg`, all optional. The favicon falls back to the icon.

```json
{
  "name": "Acme",
  "title": "Acme Portal",
  "tagline": "Sign in to continue",
  "description": "The Acme workspace.",
  "colors": { "primary": "#7c3aed", "background": "#fdfcf9", "text": "#111111" },
  "dark": { "background": "#0c0a09" },
  "fonts": { "sans": "Source Sans 3", "display": "Fraunces", "mono": "JetBrains Mono" },
  "radius": "large"
}
```

| Key                 | CSS token       | Use it for                  |
| ------------------- | --------------- | --------------------------- |
| `colors.primary`    | `primary`       | Main actions, links, focus  |
| `colors.secondary`  | `secondary`     | Supporting brand colour     |
| `colors.accent`     | `accent`        | Highlights and tags         |
| `colors.success`    | `success`       | Done, on track              |
| `colors.warning`    | `warning`       | Needs attention             |
| `colors.danger`     | `danger`        | Errors, destructive actions |
| `colors.info`       | `info`          | Neutral information         |
| `colors.neutral`    | `neutral`       | Borders and greys           |
| `colors.background` | `background`    | Page                        |
| `colors.surface`    | `surface`       | Cards and panels            |
| `colors.text`       | `content`       | Headings and body           |
| `colors.textMuted`  | `content-muted` | Secondary text              |

- Colours are 6-digit hex. `background`, `surface`, `text`, `textMuted` and any `darkRoles` apply to light mode only. Every colour can also be set under `dark`.
- `radius` is `none`, `small`, `default` or `large`. Fonts are Google Fonts family names.
- Text is limited to 200 characters; SVGs to 64 KB, with `xmlns="http://www.w3.org/2000/svg"` and explicit colours.
- A misspelt key or bad value fails the build, naming it. A misnamed file is ignored.
- A content security policy must allow inline styles and `fonts.googleapis.com` in `style-src`, and `fonts.gstatic.com` in `font-src`.
- For `radius` to reach plain `rounded` corners in Tailwind 4, the app defines `--radius: 0.25rem` and `--radius-sm: 0.125rem` in `@theme`.
- The folder is read when the dev server starts.

## Development

`npm install`, `npm test`, `npm run typecheck`, `npm run build`.

## Licence

MIT
