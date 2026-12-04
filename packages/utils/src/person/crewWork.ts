import type { PersonShow } from '@tvseri.es/schemas';

import { plural } from '../text/count';
import { sentenceCase } from '../text/sentenceCase';
import { upperFirst } from '../text/upperFirst';

/** "Director, executive producer": one sentence */
const crewLine = (jobs: ReadonlyArray<string>) => sentenceCase(jobs.join(', '));

const VERBS: ReadonlyArray<readonly [RegExp, string, boolean]> = [
  // [job, verb, counts episodes]
  [/^creator$/i, 'created', false],
  [/^director$/i, 'directed', true],
  [/writer|screenplay|teleplay|story|novel/i, 'wrote', true],
];

/**
 * His work behind the camera: "Created, wrote 2
 * episodes", "Directed 7 episodes". Producing is left out next to that
 * work; a producer only ("Executive producer") keeps the job titles.
 */
export function crewWork(
  crewJobs: PersonShow['crewJobs'],
  jobs: ReadonlyArray<string>,
): string {
  const done = new Map<string, number>();
  for (const { episodeCount, job } of crewJobs ?? []) {
    const verb = VERBS.find(([pattern]) => pattern.test(job));
    if (verb) {
      done.set(verb[1], Math.max(done.get(verb[1]) ?? 0, episodeCount));
    }
  }
  if (done.size === 0) {
    return crewLine(jobs);
  }
  const phrases = VERBS.filter(([, verb]) => done.has(verb)).map(
    ([, verb, counted]) => {
      const count = done.get(verb) ?? 0;
      return counted && count > 0
        ? `${verb} ${plural(count, 'episode')}`
        : verb;
    },
  );
  return upperFirst(phrases.join(', '));
}
