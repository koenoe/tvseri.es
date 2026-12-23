import { describe, expect, it } from 'vitest';

import { TEXT_ARRIVAL, TEXT_ARRIVAL_GROUP, textArrival } from './textArrival';

const tokens = (classes: string) => classes.split(/\s+/).filter(Boolean);

/** The classes that apply under a variant prefix, without it */
const under = (classes: string, prefix: string) =>
  tokens(classes)
    .filter((token) => token.startsWith(prefix))
    .map((token) => token.slice(prefix.length))
    .sort();

const plain = (classes: string) =>
  tokens(classes)
    .filter((token) => !token.includes(':'))
    .sort();

describe('text arriving behind its picture (the favourites accordion’s values)', () => {
  it('fades and rises over 200ms on the default curve (ease-out)', () => {
    expect(plain(TEXT_ARRIVAL)).toEqual([
      'duration-200',
      'transition-[opacity,translate]',
    ]);
  });

  it('waits 6px down and transparent while its item is not shown', () => {
    expect(under(TEXT_ARRIVAL, 'group-data-[shown=false]/arrival:')).toEqual([
      'opacity-0',
      'translate-y-1.5',
    ]);
  });

  it('arrives 80ms behind the picture; leaving is at once', () => {
    expect(under(TEXT_ARRIVAL, 'group-data-[shown=true]/arrival:')).toEqual([
      'delay-80',
    ]);
  });

  it('is read from the layer that says whether its item is shown', () => {
    expect(TEXT_ARRIVAL_GROUP).toBe('group/arrival');
  });

  it('on an element that knows its own state, the same values', () => {
    expect(tokens(textArrival(true)).sort()).toEqual(
      [...plain(TEXT_ARRIVAL), 'delay-80'].sort(),
    );
    expect(tokens(textArrival(false)).sort()).toEqual(
      [...plain(TEXT_ARRIVAL), 'opacity-0', 'translate-y-1.5'].sort(),
    );
  });
});
