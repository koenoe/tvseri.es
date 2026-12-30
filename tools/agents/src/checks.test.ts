import { describe, expect, it } from 'vitest';

import { BASE } from './base.ts';
import { checkPhases, gatePhases } from './checks.ts';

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
    ).toEqual(['format-and-lint', 'check-types (affected)', 'test (changed)']);
  });

  it('runs the tests of --quick through the one command for changed files', () => {
    const test = checkPhases(true)
      .flat()
      .find((s) => s.name === 'test (changed)');
    expect(test?.argv).toEqual(['pnpm', 'test:changed']);
    expect(test?.env).toEqual({ AGENTS_BASE: BASE });
  });
});

describe('gatePhases', () => {
  const steps = () => gatePhases().flat();

  it('runs the checks, the iOS Core tests, then the suite, the sign-in pages, then the slow placeholder pass', () => {
    expect(steps().map((s) => s.name)).toEqual([
      'format-and-lint',
      'check-types',
      'knip',
      'test',
      'Core tests',
      'e2e',
      'auth e2e',
      'e2e slow placeholders',
    ]);
  });

  // The deploy runs the auth service's suite too: a gate without it let
  // 238c8a98b's removed provider names reach main and fail the deploy (16 Dec)
  it("runs the auth service's own Playwright suite", () => {
    const auth = steps().find((s) => s.name === 'auth e2e');
    expect(auth?.argv).toEqual(['pnpm', '--filter', '@tvseri.es/auth', 'e2e']);
  });

  it("leaves the web build to the suite's own next build", () => {
    expect(steps().some((s) => s.name === 'web build')).toBe(false);
  });

  it('runs the slow pass on the macOS text project, slowed, without the admin teardown', () => {
    const slow = steps().find((s) => s.name === 'e2e slow placeholders');
    expect(slow?.env).toMatchObject({ E2E_SLOW: '1' });
    expect(slow?.argv).toEqual(
      expect.arrayContaining([
        '--project=chromium-macos',
        '--no-deps',
        'e2e/placeholders-',
      ]),
    );
  });

  it('caps the unit tests at four workers a package, beside lint, types and knip', () => {
    const test = steps().find((s) => s.name === 'test');
    expect(test?.env).toMatchObject({ VITEST_MAX_WORKERS: '4' });
  });

  it('names where each e2e pass keeps its failures, and only those', () => {
    expect(
      steps()
        .filter((s) => s.keepsFailures)
        .map((s) => s.name),
    ).toEqual(['e2e', 'e2e slow placeholders']);
  });

  it('draws classic scrollbars in both e2e passes, as CI does', () => {
    for (const step of steps().filter((s) => s.name.startsWith('e2e'))) {
      expect(step.env).toMatchObject({ E2E_CLASSIC_SCROLLBARS: '1' });
    }
  });
});
