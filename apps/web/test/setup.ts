import { pinTestClock } from '@tvseri.es/utils/pinTestClock';
import { afterEach } from 'vitest';

// Every test starts on the same odd day, not the machine's (see pinTestClock)
pinTestClock();

// Testing Library only auto-cleans when globals are on; clean up rendered
// trees after each test in jsdom files.
afterEach(async () => {
  if (typeof document !== 'undefined') {
    const { cleanup } = await import('@testing-library/react');
    cleanup();
  }
});
