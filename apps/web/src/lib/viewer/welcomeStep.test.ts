import { describe, expect, it } from 'vitest';

import { applyWelcomeStep } from './welcomeStep';

const stepOf = (search: string) => {
  const attributes = new Map<string, string>();
  applyWelcomeStep(
    { setAttribute: (name, value) => void attributes.set(name, value) },
    search,
  );
  return attributes.get('data-welcome-step');
};

describe('applyWelcomeStep', () => {
  it('stamps intro without a step, and each step for a deep link', () => {
    expect(stepOf('')).toBe('intro');
    expect(stepOf('?next=%2F')).toBe('intro');
    expect(stepOf('?step=services')).toBe('services');
    expect(stepOf('?step=watching&next=%2F')).toBe('watching');
    expect(stepOf('?next=%2F&step=watched')).toBe('watched');
    expect(stepOf('?step=username')).toBe('username');
    expect(stepOf('?step=history')).toBe('history');
  });

  it('is the intro for a step it doesn’t know', () => {
    expect(stepOf('?step=bogus')).toBe('intro');
    expect(stepOf('?step=servicesx')).toBe('intro');
  });
});
