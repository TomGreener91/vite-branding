/** Defined at build time by the branding plugin. */
declare const __BRAND__: {
  name: string;
  title: string;
  tagline: string;
  description: string;
  /** The instance's icon as a data URI, or null for the app's own mark. */
  icon: string | null;
  colors: import('./dist/core').Brand['colors'];
};
