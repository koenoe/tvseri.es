import { pinTestClock } from '@tvseri.es/utils/pinTestClock';
import { afterEach, beforeAll } from 'vitest';

// Every test starts on the same odd day, not the machine's (see pinTestClock)
pinTestClock();

// jsdom has no ResizeObserver, which every browser the site supports has: a
// no-op one, so code needn't guard for tests (a test that needs sizes stubs
// its own)
if (typeof window !== 'undefined' && !('ResizeObserver' in window)) {
  globalThis.ResizeObserver = class {
    disconnect() {}
    observe() {}
    unobserve() {}
  };
}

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
