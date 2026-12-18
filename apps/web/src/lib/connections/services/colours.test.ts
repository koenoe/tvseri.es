import { readFileSync } from 'node:fs';
import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { PLEX_BRAND } from '../plexBrand';
import { appService } from './app';
import { connectedService } from './index';
import { PLEX_APP_COLOURS } from './plexColours';

const THEME = readFileSync(
  new URL('../../../app/globals.css', import.meta.url),
  'utf8',
);

/** A theme colour's value: `--color-netflix: #e50914;` */
const token = (name: string): string | undefined =>
  new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(THEME)?.[1];

/** A class's colour: a theme token (`bg-netflix`), white, black or a literal (`text-[#00141c]`) */
const colourOf = (kind: 'bg' | 'text', classes: string): string | undefined => {
  const name = new RegExp(`(?:^|\\s)${kind}-(\\S+)`).exec(classes)?.[1];
  if (!name) {
    return undefined;
  }
  const literal = /^\[(#[0-9a-f]{6})\]$/i.exec(name)?.[1];
  if (literal) {
    return literal;
  }
  return { black: '#000000', white: '#ffffff' }[name] ?? token(name);
};

// The native app draws a card from `colours`; the web from its classes
describe('a service’s colours as values', () => {
  it.each(CONNECTION_SERVICES)('match %s’s classes', (id) => {
    const { pill, surface } = connectedService(id);
    const { colours } = appService(id);
    const brand = /--card-brand:var\(--color-([a-z-]+)\)/.exec(surface)?.[1];
    expect(brand && token(brand)).toBe(colours.brand);
    expect(surface).toContain(`[--card-ground:${colours.ground}]`);
    expect(colourOf('bg', pill)).toBe(colours.pill.fill);
    expect(colourOf('text', pill)).toBe(colours.pill.ink);
  });
});

describe('Plex’s colours as values', () => {
  it('match its classes', () => {
    const { pill, surface } = PLEX_BRAND;
    const brand = /--card-brand:var\(--color-([a-z-]+)\)/.exec(surface)?.[1];
    expect(brand && token(brand)).toBe(PLEX_APP_COLOURS.brand);
    expect(surface).toContain(`[--card-ground:${PLEX_APP_COLOURS.ground}]`);
    expect(colourOf('bg', pill)).toBe(PLEX_APP_COLOURS.pill.fill);
    expect(colourOf('text', pill)).toBe(PLEX_APP_COLOURS.pill.ink);
  });
});
