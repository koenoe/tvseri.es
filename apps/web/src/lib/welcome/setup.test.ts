import { describe, expect, it } from 'vitest';

import { historySettled, setupAnswer } from './setup';

const NONE = {
  history: false,
  services: false,
  username: false,
  watched: false,
  watching: false,
};

describe('setupAnswer', () => {
  it('is nothing once hidden', () => {
    expect(
      setupAnswer({
        doneCount: 1,
        hidden: true,
        parts: NONE,
        welcomeSeen: true,
      }),
    ).toBeNull();
  });

  it('names the first open part and counts the done ones', () => {
    const setup = setupAnswer({
      doneCount: 2,
      hidden: false,
      parts: { ...NONE, services: true, watched: true },
      welcomeSeen: true,
    });
    expect(setup).toMatchObject({
      action: 'Add watching',
      count: '2 of 5',
      doneCount: 2,
      heading: 'Say what you’re watching',
      line: 'What you’re watching next · 2 of 5 done',
      next: 'watching',
      title: 'Finish setting up',
      total: 5,
    });
    expect(setup?.bars).toEqual([
      { done: true, part: 'services' },
      { done: false, part: 'watching' },
      { done: true, part: 'watched' },
      { done: false, part: 'username' },
      { done: false, part: 'history' },
    ]);
  });

  it('leads the empty states into the watching step', () => {
    const setup = setupAnswer({
      doneCount: 0,
      hidden: false,
      parts: NONE,
      welcomeSeen: false,
    });
    expect(setup?.empty.thisWeek).toEqual({
      action: 'Add series you follow',
      body: 'Follow a series and its next episodes and premieres land on your calendar.',
      part: 'watching',
      title: 'Nothing coming up yet',
    });
    expect(setup?.empty.thisWeek.part).toBe('watching');
  });
});

describe('historySettled', () => {
  const open = { doneCount: 0, hidden: false, welcomeSeen: true } as const;

  it('follows the server’s history part while setup is open', () => {
    expect(historySettled({ ...open, parts: NONE })).toBe(false);
    expect(historySettled({ ...open, parts: { ...NONE, history: true } })).toBe(
      true,
    );
  });

  it('is settled once setup is closed for good, whatever its placeholder parts say', () => {
    expect(
      historySettled({
        doneCount: 0,
        hidden: true,
        parts: NONE,
        welcomeSeen: true,
      }),
    ).toBe(true);
  });
});
