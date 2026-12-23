import { useSyncExternalStore } from 'react';

const never = () => () => {};
const unknown = () => null;

/** "en-AU" → "AU"; null for a language without a country, or none we can read */
export function languageCountry(language: string): string | null {
  try {
    return new Intl.Locale(language).region ?? null;
  } catch {
    return null;
  }
}

const read = () => languageCountry(navigator.language);

/**
 * The country the browser's language names, for words on a page that is the
 * same for everyone (no request, so no better answer is at hand): null on the
 * server and through hydration, so the HTML matches.
 */
export const useBrowserCountry = (): string | null =>
  useSyncExternalStore(never, read, unknown);
