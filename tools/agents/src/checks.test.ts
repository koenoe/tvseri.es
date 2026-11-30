import { describe, expect, it } from 'vitest';

import { checkPhases } from './checks.ts';

const phaseOf = (quick: boolean, name: string) =>
  checkPhases(quick).findIndex((phase) => phase.some((s) => s.name === name));

describe('checkPhases', () => {
  it('keeps every gate', () => {
    const names = checkPhases(false).flatMap((phase) =>
      phase.map((s) => s.name),
    );
    expect(names.sort()).toEqual(
      ['check-types', 'format-and-lint', 'knip', 'test', 'web build'].sort(),
    );
  });

  it('builds the web last, with its own TypeScript pass', () => {
    const build = checkPhases(false)
      .flat()
      .find((s) => s.name === 'web build');
    // Cached check-types misses files outside the web package; the build's
    // own pass catches them.
    expect(build?.env).toBeUndefined();
    expect(phaseOf(false, 'web build')).toBeGreaterThan(phaseOf(false, 'test'));
  });

  it('keeps --quick to lint, affected types and affected tests, without the build', () => {
    expect(
      checkPhases(true).flatMap((phase) => phase.map((s) => s.name)),
    ).toEqual(['format-and-lint', 'check-types (affected)', 'test (affected)']);
  });
});
