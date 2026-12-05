import { pinTestClock } from '@tvseri.es/utils/pinTestClock';
import { afterEach, beforeAll } from 'vitest';

// Every test starts on the same odd day, not the machine's (see pinTestClock)
pinTestClock();

// findBy/waitFor wait 5 s, not Testing Library's 1 s: on a machine shared by
// parallel checks a lazy chunk (sonner) or a debounced answer outlasted the
// second. These tests check what is shown, not how fast.
beforeAll(async () => {
  if (typeof document !== 'undefined') {
    const { configure } = await import('@testing-library/react');
    configure({ asyncUtilTimeout: 5000 });
  }
});

// Testing Library only auto-cleans when globals are on; clean up rendered
// trees after each test in jsdom files.
afterEach(async () => {
  if (typeof document !== 'undefined') {
    const { cleanup } = await import('@testing-library/react');
    cleanup();
  }
});
