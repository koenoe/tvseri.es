import { AppWelcomeSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { welcomeAnswer } from './answer';

const handles = [
  'calm-otter-1',
  'calm-otter-1',
  'bold-hare-2',
  'me-3',
  'wren-4',
];

const answer = (hasServices: boolean) => {
  let index = 0;
  return welcomeAnswer({
    generate: () => handles[index++ % handles.length] ?? 'x',
    hasServices,
    region: 'GB',
    setup: null,
    top: null,
    username: 'me-3',
  });
};

describe('welcomeAnswer', () => {
  it('is the strict answer the app decodes', () => {
    expect(v.safeParse(AppWelcomeSchema, answer(true)).success).toBe(true);
  });

  it('names the region the suggestions are asked for', () => {
    expect(answer(true).region.code).toBe('GB');
  });

  it('runs the five steps in the welcome’s order', () => {
    expect(answer(false).steps).toEqual([
      'services',
      'watching',
      'watched',
      'username',
      'history',
    ]);
  });

  it('offers other handles than the member’s own, each once', () => {
    expect(answer(false).username.alternatives).toEqual([
      'calm-otter-1',
      'bold-hare-2',
      'wren-4',
    ]);
  });

  it('adds the services tab once one is picked', () => {
    expect(answer(false).watched.tabs.map((tab) => tab.list)).toEqual([
      'top-rated',
      'trending',
    ]);
    expect(answer(true).watched.tabs.map((tab) => tab.label)).toEqual([
      'Top rated',
      'Trending',
      'On your services',
    ]);
  });
});
