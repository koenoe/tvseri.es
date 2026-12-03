import type { SeriesCirclePerson } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { circleGroups, nameCircle } from './circleRules';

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

describe('nameCircle', () => {
  it('names the two closest matches on desktop and one on a phone; +N is everyone else', () => {
    const line = nameCircle([
      person('sable', 'favourite'),
      person('ellis', 'watching'),
      person('piper', 'finished'),
      person('olu', 'wants'),
    ]);
    expect(names(line.named)).toEqual(['sable', 'ellis']);
    expect(line.rest).toEqual({ desktop: 2, phone: 3 });
  });

  it('keeps the taste order across states: a closer match who finished it comes first', () => {
    const line = nameCircle([
      person('piper', 'finished'),
      person('sable', 'favourite'),
    ]);
    expect(names(line.named)).toEqual(['piper', 'sable']);
  });

  it('never names someone who only wants to watch it while anyone has a stronger state', () => {
    const line = nameCircle([
      person('olu', 'wants'),
      person('sable', 'favourite'),
    ]);
    expect(names(line.named)).toEqual(['sable']);
    // olu counts in the +N, at both widths
    expect(line.rest).toEqual({ desktop: 1, phone: 1 });
  });

  it('names the plans when nobody has a stronger state', () => {
    const line = nameCircle([
      person('olu', 'wants'),
      person('eve', 'wants'),
      person('ben', 'wants'),
    ]);
    expect(names(line.named)).toEqual(['olu', 'eve']);
    expect(line.rest).toEqual({ desktop: 1, phone: 2 });
  });

  it('has no opener where everyone is named: two people show both on desktop, +1 on a phone', () => {
    expect(
      nameCircle([person('sable', 'favourite'), person('ellis', 'watching')])
        .rest,
    ).toEqual({ desktop: 0, phone: 1 });
    expect(nameCircle([person('sable', 'favourite')]).rest).toEqual({
      desktop: 0,
      phone: 0,
    });
  });
});

describe('circleGroups', () => {
  it('groups the sheet by state, strongest first, closest match first within', () => {
    const groups = circleGroups([
      person('ellis', 'watching'),
      person('olu', 'wants'),
      person('sable', 'favourite'),
      person('li', 'watching'),
      person('piper', 'finished'),
    ]);
    expect(groups.map(({ label, people }) => [label, names(people)])).toEqual([
      ['Likes it', ['sable']],
      ['Watching', ['ellis', 'li']],
      ['Finished', ['piper']],
      ['Wants to watch', ['olu']],
    ]);
  });

  it('leaves out a state nobody has', () => {
    const groups = circleGroups([person('sable', 'favourite')]);
    expect(groups.map(({ state }) => state)).toEqual(['favourite']);
  });
});
