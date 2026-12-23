import type { AppHomeTile, AppIcon } from '@tvseri.es/schemas';

type FactKind = AppHomeTile['meta'][number]['kind'];

/**
 * Each meta fact's icon by name, one rule for both apps: the web's lines
 * draw its glyph (`GLYPH_BY_NAME`), the app's answers carry the name
 */
export const FACT_ICON: Readonly<Record<FactKind, AppIcon>> = {
  date: 'calendar',
  genres: 'tag',
  keyword: 'tag',
  length: 'clock',
  network: 'network',
  recommendation: 'variantBurst',
  seasons: 'season',
};
