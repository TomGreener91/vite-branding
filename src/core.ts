import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const COLOR_KEYS = [
  'primary',
  'secondary',
  'accent',
  'success',
  'warning',
  'danger',
  'info',
  'neutral',
  'background',
  'surface',
  'text',
  'textMuted',
] as const;
const MODE_KEYS = ['background', 'surface', 'text', 'textMuted'] as const;
const FONT_KEYS = ['sans', 'display', 'mono'] as const;
const RADII = ['none', 'small', 'default', 'large'] as const;
const MAX_TEXT = 200;
const MAX_SVG_BYTES = 64 * 1024;

export type ColorKey = (typeof COLOR_KEYS)[number];
export type ModeKey = (typeof MODE_KEYS)[number];
export type FontKey = (typeof FONT_KEYS)[number];
export type Shade = (typeof SCALE)[number];
/** A CSS variable (without the leading dashes) and the shade of the role's colour it receives. */
export type Target = [variable: string, shade: Shade];

/** An app's own wording; `{name}` is replaced by the instance's name. */
export interface Defaults {
  name: string;
  title: string;
  tagline: string;
  description: string;
}

export interface Options {
  defaults: Defaults;
  /** Extra variables each colour role sets, besides its own `--color-<token>`. */
  targets?: Partial<Record<ColorKey, Target[]>>;
  /** Roles the app gives its own dark values, so a light setting must not reach dark mode. */
  darkRoles?: ColorKey[];
  /** Branding folder; `BRANDING_DIR` overrides it. */
  dir?: string;
}

export interface Brand {
  name: string;
  title: string;
  tagline: string;
  description: string;
  colors: Partial<Record<ColorKey, string>>;
  dark: Partial<Record<ColorKey, string>>;
  fonts: Partial<Record<FontKey, string>>;
  radius: (typeof RADII)[number];
  icon: string | null;
  favicon: string | null;
}

/** Fails the build with the offending setting, so a bad brand never reaches a live site. */
function fail(at: string, problem: string): never {
  throw new Error(`branding: ${at} ${problem}`);
}

/** Rejects non-objects and misspelt keys, which would otherwise be silently ignored. */
function section(value: unknown, at: string, keys: readonly string[]): Record<string, unknown> {
  if (value === undefined) return {};
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(at || 'branding.json', 'must be an object');
  }
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) fail(at ? `${at}.${key}` : key, 'is not a known setting');
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, at: string, fallback: string): string {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !value.trim() || value.length > MAX_TEXT) {
    fail(at, `must be 1 to ${MAX_TEXT} characters`);
  }
  return value;
}

/** Keeps only the keys that were given, each matching the pattern. */
function matching<K extends string>(
  value: unknown,
  at: string,
  keys: readonly K[],
  pattern: RegExp,
  expected: string,
): Partial<Record<K, string>> {
  const entries = Object.entries(section(value, at, keys)).map(([key, item]) => {
    if (typeof item !== 'string' || !pattern.test(item))
      fail(`${at}.${key}`, `must be ${expected}`);
    return [key, item];
  });
  return Object.fromEntries(entries) as Partial<Record<K, string>>;
}

function svgUri(svg: string | null, file: string): string | null {
  if (svg === null) return null;
  if (!svg.includes('<svg') || Buffer.byteLength(svg) > MAX_SVG_BYTES) {
    fail(file, 'must be an SVG of at most 64 KB');
  }
  if (!svg.includes('xmlns="http://www.w3.org/2000/svg"')) {
    fail(file, 'needs xmlns="http://www.w3.org/2000/svg" to display as an image');
  }
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function parseJson(json: string): unknown {
  try {
    return JSON.parse(json.replace(/^\uFEFF/, ''));
  } catch (error) {
    fail('branding.json', `is not valid JSON: ${(error as Error).message}`);
  }
}

/** Validates an instance's branding files and fills in the app's defaults. */
export function parseBrand(
  json: string | null,
  icon: string | null,
  favicon: string | null,
  defaults: Defaults,
): Brand {
  const root = section(json === null ? {} : parseJson(json), '', [
    'name',
    'title',
    'tagline',
    'description',
    'colors',
    'dark',
    'fonts',
    'radius',
  ]);
  const name = text(root.name, 'name', defaults.name);
  const filled = (value: string): string => value.replace(/\{name\}/g, () => name);
  const radius = root.radius ?? 'default';
  if (!RADII.includes(radius as Brand['radius'])) fail('radius', `must be ${RADII.join(', ')}`);
  const hex = /^#[0-9a-f]{6}$/i;
  const iconUri = svgUri(icon, 'icon.svg');

  return {
    name,
    title: text(root.title, 'title', filled(defaults.title)),
    tagline: text(root.tagline, 'tagline', filled(defaults.tagline)),
    description: text(root.description, 'description', filled(defaults.description)),
    colors: matching(root.colors, 'colors', COLOR_KEYS, hex, 'a 6-digit hex colour'),
    dark: matching(root.dark, 'dark', COLOR_KEYS, hex, 'a 6-digit hex colour'),
    fonts: matching(
      root.fonts,
      'fonts',
      FONT_KEYS,
      /^[a-z0-9 ]{1,40}$/i,
      'a Google Fonts family name',
    ),
    radius: radius as Brand['radius'],
    icon: iconUri,
    favicon: svgUri(favicon, 'favicon.svg') ?? iconUri,
  };
}

/** Reads a branding folder; a missing folder or file leaves the defaults. */
export function loadBrand(dir: string, defaults: Defaults): Brand {
  const read = (file: string): string | null => {
    const full = path.resolve(dir, file);
    return existsSync(full) ? readFileSync(full, 'utf8') : null;
  };
  return parseBrand(read('branding.json'), read('icon.svg'), read('favicon.svg'), defaults);
}

const SCALE = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

/** How much of the given colour each shade keeps; 600 is the colour itself. */
const MIX: Record<Shade, [number, 'white' | 'black' | null]> = {
  50: [6, 'white'],
  100: [12, 'white'],
  200: [25, 'white'],
  300: [45, 'white'],
  400: [70, 'white'],
  500: [88, 'white'],
  600: [100, null],
  700: [85, 'black'],
  800: [70, 'black'],
  900: [55, 'black'],
  950: [35, 'black'],
};

/** Every shade of a palette (or the ones listed), as targets for `Options.targets`. */
export function scale(palette: string, shades: readonly Shade[] = SCALE): Target[] {
  return shades.map((shade) => [`color-${palette}-${shade}`, shade]);
}

/** The suite's token name for each role; only the two text roles differ from their key. */
const token = (key: ColorKey): string =>
  ({ text: 'content', textMuted: 'content-muted' })[key as string] ?? key;

const isModeKey = (key: ColorKey): boolean => (MODE_KEYS as readonly string[]).includes(key);

/** Theme defaults by variable suffix; the empty one is the bare `rounded` class. */
const RADIUS_REM = {
  '': 0.25,
  '-sm': 0.125,
  '-md': 0.375,
  '-lg': 0.5,
  '-xl': 0.75,
  '-2xl': 1,
  '-3xl': 1.5,
};
const RADIUS_SCALE = { none: 0, small: 0.5, default: 1, large: 1.5 };

function rule(selector: string, declarations: string[]): string {
  return declarations.length ? `${selector} {\n  ${declarations.join('\n  ')}\n}` : '';
}

function shadeOf(hex: string, shade: Shade): string {
  const [percent, other] = MIX[shade];
  return other ? `color-mix(in oklab, ${hex} ${percent}%, ${other})` : hex;
}

function declarations(
  colors: Brand['colors'],
  keys: readonly ColorKey[],
  targets: NonNullable<Options['targets']>,
): string[] {
  return keys.flatMap((key) => {
    const hex = colors[key];
    if (!hex) return [];
    return [
      `--color-${token(key)}: ${hex};`,
      ...(targets[key] ?? []).map(([variable, shade]) => `--${variable}: ${shadeOf(hex, shade)};`),
    ];
  });
}

/** Theme overrides for whatever the instance set; empty when it set nothing. */
export function brandCss(
  brand: Brand,
  targets: NonNullable<Options['targets']> = {},
  darkRoles: readonly ColorKey[] = [],
): string {
  const lightOnly = COLOR_KEYS.filter((key) => isModeKey(key) || darkRoles.includes(key));
  const shared = COLOR_KEYS.filter((key) => !lightOnly.includes(key));
  const root = declarations(brand.colors, shared, targets);
  if (brand.radius !== 'default') {
    for (const [size, rem] of Object.entries(RADIUS_REM)) {
      root.push(`--radius${size}: ${rem * RADIUS_SCALE[brand.radius]}rem;`);
    }
  }
  for (const key of FONT_KEYS) {
    const family = brand.fonts[key];
    if (family)
      root.push(`--font-${key}: '${family}', ${key === 'mono' ? 'monospace' : 'sans-serif'};`);
  }

  return [
    rule(':root', root),
    rule(':root:not(.dark)', declarations(brand.colors, lightOnly, targets)),
    rule(':root.dark', declarations(brand.dark, COLOR_KEYS, targets)),
  ]
    .filter(Boolean)
    .join('\n');
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Writes the brand into index.html so it is right on first paint. */
export function brandHtml(
  html: string,
  brand: Brand,
  targets?: Options['targets'],
  darkRoles?: Options['darkRoles'],
): string {
  let out = html.replace(
    /<title>[^<]*<\/title>/,
    () => `<title>${escapeHtml(brand.title)}</title>`,
  );
  if (brand.favicon) {
    // One icon link only: browsers may otherwise choose the app's own.
    let replaced = false;
    out = out.replace(/<link\b[^>]*?\srel="icon"[^>]*>/g, () => {
      if (replaced) return '';
      replaced = true;
      return `<link rel="icon" type="image/svg+xml" href="${brand.favicon}" />`;
    });
  }
  const fonts = FONT_KEYS.map((key) => brand.fonts[key]).flatMap((family) =>
    family
      ? [
          `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:wght@400;500;600;700&display=swap" />`,
        ]
      : [],
  );
  const css = brandCss(brand, targets, darkRoles);
  const extra = [...fonts, css ? `<style>${css}</style>` : ''].join('');
  return out.replace('</head>', () => `${extra}</head>`);
}

/** Blends a hex colour over white, for tools that cannot read CSS colour functions. */
export function mixHex(hex: string, percent: number): string {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16);
    return Math.round(255 - ((255 - value) * percent) / 100)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${channels.join('')}`;
}
