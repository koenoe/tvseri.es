import { resetBreakers } from '@/lib/upstream/breaker';
import { overrideBudget, resetBudgets } from '@/lib/upstream/budget';
import { resetDedupe } from '@/utils/dedupe';

import { db, sentEmails, sqsMessages } from './db';
import { resetHttp } from './fakeHttp';

/**
 * Closed breakers and an idle budget without a rate cap (tests run TMDB
 * fan-outs in real time; budget.test.ts and the load rig check the cap). Every
 * test starts here (`setup.ts`); a property test resets it per run.
 */
export const resetTestState = () => {
  resetBreakers();
  resetBudgets();
  resetDedupe();
  overrideBudget({ perSecond: Number.POSITIVE_INFINITY });
  db.reset();
  resetHttp();
  sentEmails.length = 0;
  sqsMessages.length = 0;
};
