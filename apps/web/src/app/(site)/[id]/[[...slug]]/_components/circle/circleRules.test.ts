import type { SeriesCirclePerson } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { circleGroups, nameCircle, stateLabel, stateLine } from './circleRules';

const person = (
  username: string,
  state: SeriesCirclePerson['state'],
  stopped?: SeriesCirclePerson['stopped'],
): SeriesCirclePerson => ({
  id: username,
  level: 'high',
  sharedCount: 12,
  state,
  ...(stopped && { stopped }),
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
      person('kai', 'stopped', { after: false, season: 2 }),
      person('sable', 'favourite'),
      person('li', 'watching'),
      person('piper', 'finished'),
    ]);
    expect(groups.map(({ label, people }) => [label, names(people)])).toEqual([
      ['Likes it', ['sable']],
      ['Stopped', ['kai']],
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

describe('a stop says its season', () => {
  const after = person('edw1n', 'stopped', { after: true, season: 1 });
  const mid = person('kai', 'stopped', { after: false, season: 2 });

  it('on the line: "stopped after S1" at a season’s end, "stopped in S2" mid-season, spelt out for a screen reader', () => {
    expect(stateLine(after)).toEqual({
      spoken: 'stopped after season 1',
      text: 'stopped after S1',
    });
    expect(stateLine(mid)).toEqual({
      spoken: 'stopped in season 2',
      text: 'stopped in S2',
    });
  });

  it('in the sheet: "Stopped after S1", "Stopped in S2"', () => {
    expect(stateLabel(after)).toEqual({
      spoken: 'Stopped after season 1',
      text: 'Stopped after S1',
    });
    expect(stateLabel(mid).text).toBe('Stopped in S2');
  });

  it('says it plainly when its place is unknown', () => {
    expect(stateLine(person('max', 'stopped')).text).toBe('stopped it');
    expect(stateLabel(person('max', 'stopped')).text).toBe('Stopped');
  });

  it('leaves every other state as it reads', () => {
    expect(stateLine(person('sable', 'favourite'))).toEqual({
      spoken: 'likes it',
      text: 'likes it',
    });
    expect(stateLabel(person('li', 'watching')).text).toBe('Watching');
  });
});

describe('caught up: Up to date on a series still running, Finished once it is over', () => {
  it('reads "is up to date" on the line and "Up to date" in the sheet', () => {
    const ellis = person('ellis', 'up-to-date');
    expect(stateLine(ellis)).toEqual({
      spoken: 'is up to date',
      text: 'is up to date',
    });
    expect(stateLabel(ellis).text).toBe('Up to date');
    expect(stateLine(person('piper', 'finished')).text).toBe('finished it');
  });

  it('groups Up to date between Watching and Finished', () => {
    const groups = circleGroups([
      person('piper', 'finished'),
      person('ellis', 'up-to-date'),
      person('sable', 'watching'),
    ]);
    expect(groups.map((group) => group.label)).toEqual([
      'Watching',
      'Up to date',
      'Finished',
    ]);
  });
});
