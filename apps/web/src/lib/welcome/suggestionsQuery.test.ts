import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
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

  it('reads a search by its normalised words; step and services change nothing', () => {
    const plain = parse({ q: '  The   Bear ', region: 'GB' });
    const extra = parse({
      q: 'the bear',
      region: 'GB',
      services: '8',
      step: 'watching',
    });
    expect(plain.output).toEqual({ q: 'the bear', region: 'GB' });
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
    { q: 'bear' },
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

  it('asks a search by its normalised words and the region only', () => {
    expect(suggestionsSearch({ q: '  The   Bear ', region: 'GB' })).toBe(
      'q=the+bear&region=GB',
    );
  });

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
