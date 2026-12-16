import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
  cardSearch,
  scopeSearch,
  suggestionsSearch,
  WelcomeScopeSchema,
  WelcomeSuggestionsQuerySchema,
} from './suggestionsQuery';

const parse = (input: Readonly<Record<string, string | undefined>>) =>
  v.safeParse(WelcomeSuggestionsQuerySchema, input);

describe('WelcomeSuggestionsQuerySchema', () => {
  it('reads a list page in a region, page 1 and no services by default', () => {
    expect(parse({ list: 'watching', region: 'GB' }).output).toEqual({
      list: 'watching',
      page: 1,
      region: 'GB',
      services: [],
    });
  });

  it('canonicalises the services: numeric order, each once', () => {
    const parsed = parse({
      list: 'on-your-services',
      page: '20',
      region: 'gb',
      services: '337,8,119,8',
    });
    expect(parsed.output).toEqual({
      list: 'on-your-services',
      page: 20,
      region: 'GB',
      services: [8, 119, 337],
    });
  });

  // A search's answer is its words alone; older builds still send the rest
  it('reads a search by its normalised words; region, step and services change nothing', () => {
    const plain = parse({ q: '  The   Bear ' });
    const extra = parse({
      q: 'the bear',
      region: 'GB',
      services: '8',
      step: 'watching',
    });
    expect(plain.output).toEqual({ q: 'the bear' });
    expect(extra.output).toEqual(plain.output);
  });

  it.each([
    { list: 'watching' },
    { list: 'watching', region: 'GBR' },
    { list: 'watching', region: '12' },
    { list: 'watching', page: '0', region: 'GB' },
    { list: 'watching', page: '21', region: 'GB' },
    { list: 'watching', page: '1.5', region: 'GB' },
    { list: 'watching', region: 'GB', services: '' },
    { list: 'watching', region: 'GB', services: '8,,9' },
    { list: 'watching', region: 'GB', services: '0' },
    { list: 'watching', region: 'GB', services: '8,abc' },
    {
      list: 'watching',
      region: 'GB',
      services: Array.from({ length: 61 }, (_, i) => i + 1).join(','),
    },
    { list: 'invalid', region: 'GB' },
    { q: '   ', region: 'GB' },
    { q: 'a'.repeat(101), region: 'GB' },
    { q: 'bear', region: 'GB', step: 'services' },
    { list: 'watching', q: 'bear', region: 'GB' },
  ])('refuses %j', (input) => {
    expect(parse(input).success).toBe(false);
  });
});

describe('suggestionsSearch', () => {
  it('spells one set of services one way, so the CDN keeps one copy', () => {
    const a = suggestionsSearch({
      list: 'watching',
      page: 2,
      region: 'gb',
      services: [337, 8, 119, 8],
    });
    const b = suggestionsSearch({
      list: 'watching',
      page: 2,
      region: 'GB',
      services: [8, 119, 337],
    });
    expect(a).toBe('list=watching&page=2&region=GB&services=8%2C119%2C337');
    expect(b).toBe(a);
  });

  it('leaves out page 1 and an empty service set', () => {
    expect(
      suggestionsSearch({
        list: 'top-rated',
        page: 1,
        region: 'US',
        services: [],
      }),
    ).toBe('list=top-rated&region=US');
  });

  it('asks a search by its normalised words only', () => {
    expect(suggestionsSearch({ q: '  The   Bear ' })).toBe('q=the+bear');
  });

  // Neither list reads the services: one copy per region at the CDN
  it.each(['top-rated', 'trending'] as const)(
    'leaves the services out of %s, which never reads them',
    (list) => {
      expect(
        suggestionsSearch({ list, page: 2, region: 'gb', services: [337, 8] }),
      ).toBe(`list=${list}&page=2&region=GB`);
    },
  );

  it.each(['on-your-services', 'watching'] as const)(
    'keeps the services on %s, which reads their catalogues',
    (list) => {
      expect(
        suggestionsSearch({ list, page: 1, region: 'GB', services: [337, 8] }),
      ).toBe(`list=${list}&region=GB&services=8%2C337`);
    },
  );

  it('round-trips through the schema', () => {
    const search = suggestionsSearch({
      list: 'on-your-services',
      page: 3,
      region: 'DE',
      services: [119, 8],
    });
    expect(
      parse(Object.fromEntries(new URLSearchParams(search))).output,
    ).toEqual({
      list: 'on-your-services',
      page: 3,
      region: 'DE',
      services: [8, 119],
    });
  });
});

describe('scopeSearch', () => {
  it('spells a scope one way, and the scope schema reads it back', () => {
    const search = scopeSearch({ region: 'gb', services: [119, 8, 119] });
    expect(search).toBe('region=GB&services=8%2C119');
    expect(
      v.parse(
        WelcomeScopeSchema,
        Object.fromEntries(new URLSearchParams(search)),
      ),
    ).toEqual({ region: 'GB', services: [8, 119] });
    expect(scopeSearch({ region: 'US', services: [] })).toBe('region=US');
  });
});

describe('cardSearch', () => {
  // The card reads where it streams for the region; the member's own
  // service is picked on the client (`cardFor`): one copy per region
  it('asks for the region only, whatever the services', () => {
    expect(cardSearch({ region: 'gb', services: [337, 8] })).toBe('region=GB');
    expect(cardSearch({ region: 'GB', services: [] })).toBe('region=GB');
  });

  it('is read back by the scope schema with no services', () => {
    expect(
      v.parse(
        WelcomeScopeSchema,
        Object.fromEntries(
          new URLSearchParams(cardSearch({ region: 'de', services: [8] })),
        ),
      ),
    ).toEqual({ region: 'DE', services: [] });
  });
});
