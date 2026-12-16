import { createCore, type MarkingDeps } from './core';
import { createToggleList } from './lists';
import { createMarkNext } from './markNext';
import { createMarks } from './marks';
import { createMarkUpTo } from './markUpTo';
import { createPause } from './pause';
import { createPicker } from './picker';
import { createPrefs } from './prefs';
import { refuseUnavailable } from './refuseUnavailable';
import { createScope } from './scope';
import { createStopAt } from './stopAt';
import { createUndo } from './undo';

export type { MarkingDeps } from './core';

/**
 * The marking commands: optimistic store change → server action → settle or
 * roll back, with the one toast (Undo, at most one more action) and the
 * sign-in prompt. Pure apart from its deps, so it is unit-tested. Every
 * family shares one core (`core.ts`): one write chain per show and one
 * merge run for the tab.
 */
export function createMarkingCommands(deps: MarkingDeps) {
  const core = createCore(deps);
  const undo = createUndo(core);
  const marks = createMarks(core, undo);
  const scope = createScope(core, undo, marks);
  const pause = createPause(core);
  const prefs = createPrefs(core);
  const commands = {
    answerFirstTracking: scope.answerFirstTracking,
    /** Marks `refs` with one picker answer ("Marked S03E05 Children · Yesterday"). */
    markEpisodes: marks.markWith,
    markNext: createMarkNext(core, marks),
    markSeen: scope.markSeen,
    markUpTo: createMarkUpTo(core, marks),
    paintRun: marks.paintRun,
    resume: pause.resume,
    setNeverAskBefore: prefs.setNeverAskBefore,
    setWait: prefs.setWait,
    setWhen: createPicker(core, undo, marks).setWhen,
    snooze: pause.snooze,
    stop: pause.stop,
    /** Stopped after… (the welcome's Watched step): marks up to `ref`, then stops there */
    stopAt: createStopAt(core, undo),
    toggleEpisode: marks.toggleEpisode,
    toggleList: createToggleList(core),
    toggleScope: scope.toggleScope,
    unmarkScope: scope.unmarkScope,
  };
  return refuseUnavailable(commands, deps);
}

export type MarkingCommands = ReturnType<typeof createMarkingCommands>;
