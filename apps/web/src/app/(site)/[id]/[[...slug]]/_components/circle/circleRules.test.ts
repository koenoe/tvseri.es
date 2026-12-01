import type { SeriesCirclePerson } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { circleGroups, circleLine } from './circleRules';

const person = (
  username: string,
  state: SeriesCirclePerson['state'],
): SeriesCirclePerson => ({
  id: username,
  level: 'high',
  sharedCount: 12,
  state,
  username,
});

const names = (people: ReadonlyArray<SeriesCirclePerson>) =>
  people.map(({ username }) => username);

describe('circleLine', () => {
  it('names the two closest matches on desktop and one on a phone; +N is everyone else', () => {
    const line = circleLine([
      person('mara', 'loves'),
      person('tom', 'watching'),
      person('ines', 'finished'),
      person('olu', 'wants'),
    ]);
    expect(names(line.named)).toEqual(['mara', 'tom']);
    expect(line.rest).toEqual({ desktop: 2, phone: 3 });
  });

  it('keeps the taste order across states: a closer match who finished it comes first', () => {
    const line = circleLine([
      person('ines', 'finished'),
      person('mara', 'loves'),
    ]);
    expect(names(line.named)).toEqual(['ines', 'mara']);
  });

  it('never names someone who only wants to watch it while anyone has a stronger state', () => {
    const line = circleLine([person('olu', 'wants'), person('mara', 'loves')]);
    expect(names(line.named)).toEqual(['mara']);
    // olu counts in the +N, at both widths
    expect(line.rest).toEqual({ desktop: 1, phone: 1 });
  });

  it('names the plans when nobody has a stronger state', () => {
    const line = circleLine([
      person('olu', 'wants'),
      person('eve', 'wants'),
      person('ben', 'wants'),
    ]);
    expect(names(line.named)).toEqual(['olu', 'eve']);
    expect(line.rest).toEqual({ desktop: 1, phone: 2 });
  });

  it('has no opener where everyone is named: two people show both on desktop, +1 on a phone', () => {
    expect(
      circleLine([person('mara', 'loves'), person('tom', 'watching')]).rest,
    ).toEqual({ desktop: 0, phone: 1 });
    expect(circleLine([person('mara', 'loves')]).rest).toEqual({
      desktop: 0,
      phone: 0,
    });
  });
});

describe('circleGroups', () => {
  it('groups the sheet by state, strongest first, closest match first within', () => {
    const groups = circleGroups([
      person('tom', 'watching'),
      person('olu', 'wants'),
      person('mara', 'loves'),
      person('li', 'watching'),
      person('ines', 'finished'),
    ]);
    expect(groups.map(({ label, people }) => [label, names(people)])).toEqual([
      ['Loves it', ['mara']],
      ['Watching', ['tom', 'li']],
      ['Finished', ['ines']],
      ['Wants to watch', ['olu']],
    ]);
  });

  it('leaves out a state nobody has', () => {
    const groups = circleGroups([person('mara', 'loves')]);
    expect(groups.map(({ state }) => state)).toEqual(['loves']);
  });
});
