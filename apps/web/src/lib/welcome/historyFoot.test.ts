import { describe, expect, it } from 'vitest';

import { type FootCard, footBeforeRead, historyFoot } from './historyFoot';

const card = (overrides: Partial<FootCard> = {}): FootCard => ({
  scope: null,
  state: 'none',
  sync: null,
  ...overrides,
});

const SCOPE = { since: 0 };

describe('historyFoot', () => {
  it('skips to Home while nothing is connected', () => {
    expect(historyFoot([card(), card()], false)).toEqual({
      label: 'Skip to Home',
      line: null,
      primary: false,
    });
  });

  it('says nothing comes in until Sync now while a pass waits for it', () => {
    expect(historyFoot([card({ scope: SCOPE, state: 'wait' })], false)).toEqual(
      {
        label: 'Go to Home',
        line: 'Nothing comes in until Sync now.',
        primary: false,
      },
    );
  });

  it('leads the step once history comes in and nothing waits on a pass', () => {
    expect(
      historyFoot([card({ state: 'wait', sync: { running: 1 } })], false),
    ).toEqual({
      label: 'Go to Home',
      line: 'Your history keeps coming in.',
      primary: true,
    });
    expect(historyFoot([card({ state: 'on' })], false)).toMatchObject({
      primary: true,
    });
    expect(historyFoot([], true)).toMatchObject({
      label: 'Go to Home',
      primary: true,
    });
  });

  it('never leads beside a first sync still to start, though another flows', () => {
    expect(
      historyFoot(
        [card({ state: 'on' }), card({ scope: SCOPE, state: 'wait' })],
        false,
      ),
    ).toEqual({
      label: 'Go to Home',
      line: 'Your history keeps coming in.',
      primary: false,
    });
  });
});

describe('footBeforeRead', () => {
  it('guesses from the server’s done before the cards stream in: Go to Home once something is connected', () => {
    expect(footBeforeRead(false)).toEqual(historyFoot([], false));
    expect(footBeforeRead(true)).toEqual({
      label: 'Go to Home',
      line: null,
      primary: false,
    });
  });
});
