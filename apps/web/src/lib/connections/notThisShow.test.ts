import { describe, expect, it } from 'vitest';

import { forgetLabel, notThisShowLede, notThisShowLine } from './notThisShow';

describe('the Not this show list (HS States 4, step 6)', () => {
  it('names the service’s title and the show it isn’t', () => {
    expect(notThisShowLine('Task', 'Task (2025)')).toBe(
      '“Task” isn’t Task (2025)',
    );
  });

  it('says what the list does, per service', () => {
    expect(notThisShowLede('Netflix')).toBe(
      'Netflix titles that later syncs won’t match to these series.',
    );
  });

  it('names Forget by the line it forgets', () => {
    expect(forgetLabel('“Task” isn’t Task (2025)')).toBe(
      'Forget “Task” isn’t Task (2025)',
    );
  });
});
