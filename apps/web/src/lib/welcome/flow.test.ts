import { describe, expect, it } from 'vitest';

import { nextPathOf, primaryAction, stepOf } from './flow';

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
