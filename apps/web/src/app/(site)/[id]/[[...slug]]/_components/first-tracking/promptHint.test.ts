// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PROMPT_HINT_KEY, PROMPT_HINT_VERSION } from '@/lib/viewer/htmlHints';
import { setCookie } from '@/test/setCookie';

import { rememberPromptAnswer } from './promptHint';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  setCookie('__tvseries_user=; Max-Age=0; path=/');
});

const stored = () =>
  JSON.parse(window.localStorage.getItem(PROMPT_HINT_KEY) ?? 'null');

const store = (hint: unknown) =>
  window.localStorage.setItem(PROMPT_HINT_KEY, JSON.stringify(hint));

describe('rememberPromptAnswer', () => {
  it('keeps a visitor’s dismissals as the empty owner', () => {
    rememberPromptAnswer(136315);
    rememberPromptAnswer(900004);
    expect(stored()).toEqual({
      ids: [136315, 900004],
      u: '',
      v: PROMPT_HINT_VERSION,
    });
  });

  it('keeps a signed-in viewer’s answers under their name, replacing another owner’s', () => {
    store({ ids: [1, 2], u: '', v: PROMPT_HINT_VERSION });
    setCookie('__tvseries_user=kit; path=/');
    rememberPromptAnswer(136315);
    expect(stored()).toEqual({
      ids: [136315],
      u: 'kit',
      v: PROMPT_HINT_VERSION,
    });
  });

  it('starts again over another version', () => {
    store({ ids: [1], u: '', v: PROMPT_HINT_VERSION + 1 });
    rememberPromptAnswer(5);
    expect(stored().ids).toEqual([5]);
  });

  it('writes nothing for a show it already holds', () => {
    store({ ids: [7], u: '', v: PROMPT_HINT_VERSION });
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    rememberPromptAnswer(7);
    expect(setItem).not.toHaveBeenCalled();
  });

  it('drops anything in the list that is not a show id', () => {
    store({ ids: [1, 'x', null, 2], u: '', v: PROMPT_HINT_VERSION });
    rememberPromptAnswer(3);
    expect(stored().ids).toEqual([1, 2, 3]);
  });

  it('keeps the latest 500 shows', () => {
    const ids = Array.from({ length: 500 }, (_, index) => index + 1);
    store({ ids, u: '', v: PROMPT_HINT_VERSION });
    rememberPromptAnswer(1000);
    expect(stored().ids).toEqual([...ids.slice(1), 1000]);
  });

  it('never throws where storage is blocked (private mode)', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => rememberPromptAnswer(1)).not.toThrow();
  });
});
