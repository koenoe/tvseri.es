import type { AppService } from './app';

/** Plex's colours as values, for the app's Plex card: `PLEX_BRAND`'s, held alike by a test */
export const PLEX_APP_COLOURS: AppService['colours'] = {
  brand: '#e5a00d',
  ground: '#1f2425',
  pill: { fill: '#e5a00d', ink: '#1d1400' },
};
