import { describe, expect, it } from 'vitest';

import { infraSources } from './infraFiles';

/** Every cron in infra/: the code that holds it (a variable, or the function it runs) */
const crons = () =>
  infraSources().flatMap(({ path, source }) =>
    [...source.matchAll(/new sst\.aws\.Cron\(\s*'(\w+)'/g)].map((match) => {
      const start = match.index ?? 0;
      const declared = /const (\w+) = $/.exec(source.slice(start - 40, start));
      const shared = /function: (\w+),/.exec(source.slice(start, start + 200));
      return {
        alarmed: [declared?.[1], shared?.[1]].some(
          (name) =>
            name !== undefined &&
            new RegExp(`alarmOnFunctionErrors\\([^;]*\\b${name}\\b`).test(
              source,
            ),
        ),
        name: match[1],
        path,
      };
    }),
  );

describe('alerts', () => {
  // A cron's failure reaches no dead-letter queue: only an Errors alarm sees it
  it('every cron has an Errors alarm', () => {
    const all = crons();
    expect(all.length).toBeGreaterThan(4);
    expect(
      all.filter(({ alarmed }) => !alarmed).map(({ name }) => name),
    ).toEqual([]);
  });

  // Publishing to the kill switch's topic disables every distribution
  it('no alarm notifies the kill switch topic', () => {
    const source = infraSources().find(({ path }) =>
      path.endsWith('distributionDisabler.ts'),
    )?.source;
    expect(source).toMatch(
      /emailAlerts\('BudgetAlertEmail', killSwitchSnsTopic/,
    );
    expect(source).not.toMatch(/topicArn: killSwitchSnsTopic/);
  });
});
