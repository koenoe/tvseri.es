import { describe, expect, it } from 'vitest';

import { connectOrder, nextPathOf, primaryAction, stepOf } from './flow';

const STEPS = [
  'services',
  'watching',
  'watched',
  'username',
  'history',
] as const;

describe('stepOf', () => {
  it('opens a step the flow has', () => {
    expect(stepOf('watched', STEPS)).toBe('watched');
  });

  it('opens the intro without a step, or with one the flow lacks', () => {
    expect(stepOf(null, STEPS)).toBe('intro');
    expect(stepOf('connect', STEPS)).toBe('intro');
    expect(stepOf('watched', ['services', 'watching'])).toBe('intro');
  });
});

describe('nextPathOf', () => {
  it('keeps a same-origin path with its query', () => {
    expect(nextPathOf('/u/nina?tab=library')).toBe('/u/nina?tab=library');
  });

  it('lands on Home for anything off the site', () => {
    expect(nextPathOf(null)).toBe('/');
    expect(nextPathOf('https://evil.example')).toBe('/');
    expect(nextPathOf('//evil.example')).toBe('/');
    expect(nextPathOf('/\\evil.example')).toBe('/');
  });

  it('never lands back on the welcome itself', () => {
    expect(nextPathOf('/welcome?step=watching')).toBe('/');
    expect(nextPathOf('/welcome')).toBe('/');
  });
});

describe('primaryAction', () => {
  it('skips a step with nothing picked', () => {
    expect(primaryAction({ count: 0, last: false, step: 'watching' })).toBe(
      'Skip this step',
    );
  });

  it('counts what is picked', () => {
    expect(primaryAction({ count: 3, last: false, step: 'services' })).toBe(
      'Continue with 3',
    );
  });

  it('continues from the username, picked or not', () => {
    expect(primaryAction({ count: 0, last: false, step: 'username' })).toBe(
      'Continue',
    );
  });

  it('ends the last step for now, or done once a service connected', () => {
    expect(primaryAction({ count: 0, last: true, step: 'history' })).toBe(
      'Done for now',
    );
    expect(primaryAction({ count: 1, last: true, step: 'history' })).toBe(
      'Done',
    );
  });
});

describe('connectOrder', () => {
  const provider = (id: number, name: string) => ({ id, logo: '', name });

  it('offers Netflix, Prime Video and HBO Max with nothing picked, the rest behind More', () => {
    expect(connectOrder([])).toEqual({
      lead: ['netflix', 'prime', 'hbomax'],
      more: ['paramount', 'appletv', 'bbc'],
    });
  });

  it('leads with the picked services that sync, at least three', () => {
    expect(connectOrder([provider(38, 'BBC iPlayer')])).toEqual({
      lead: ['bbc', 'netflix', 'prime'],
      more: ['hbomax', 'paramount', 'appletv'],
    });
  });

  it('caps lead to three cards so the step fits on screen and keeps extra picked services first in More', () => {
    const picked = [
      provider(350, 'Apple TV+'),
      provider(531, 'Paramount+'),
      provider(38, 'BBC iPlayer'),
      provider(8, 'Netflix'),
    ];
    expect(connectOrder(picked)).toEqual({
      lead: ['appletv', 'paramount', 'bbc'],
      more: ['netflix', 'prime', 'hbomax'],
    });
  });

  it('orders all five picked services before the unpicked one, keeping three visible at rest', () => {
    const picked = [
      provider(531, 'Paramount+'),
      provider(350, 'Apple TV+'),
      provider(9, 'Prime Video'),
      provider(8, 'Netflix'),
      provider(38, 'BBC iPlayer'),
    ];
    expect(connectOrder(picked)).toEqual({
      lead: ['paramount', 'appletv', 'prime'],
      more: ['netflix', 'bbc', 'hbomax'],
    });
  });

  it('never offers Disney+, picked or not', () => {
    const { lead, more } = connectOrder([provider(337, 'Disney+')]);
    expect([...lead, ...more]).not.toContain('disney');
    expect(lead).toEqual(['netflix', 'prime', 'hbomax']);
  });

  it('leaves out a picked service that can’t sync', () => {
    expect(connectOrder([provider(9999, 'ITVX')]).lead).toEqual([
      'netflix',
      'prime',
      'hbomax',
    ]);
  });
});
