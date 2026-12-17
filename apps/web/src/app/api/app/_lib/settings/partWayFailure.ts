import 'server-only';

import { apiFailure } from '@/lib/actions/apiFailure';
import { appErrorText } from '@/lib/connections/appState';

import { refusesViewer } from '../../../_lib/answers';

/**
 * A review write that stopped part-way, worded as the web's toast words
 * it; null when it all went through. A refused session is thrown, however
 * far the write got: the door answers it as the 401 it is.
 */
export function partWayFailure(name: string, failed: unknown): string | null {
  if (failed === null) {
    return null;
  }
  if (refusesViewer(failed)) {
    throw failed;
  }
  return appErrorText(name)[apiFailure('app-review', failed).error];
}
