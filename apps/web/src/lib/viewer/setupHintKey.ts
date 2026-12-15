import type { HintKey } from './hintStorage';

/**
 * Finish setting up as Home or the profile last drew it, `{ v, u, c?, n? }`
 * (`persistSetupHint`): its count and next part while it is open,
 * none once it closed. One entry per browser.
 */
export const SETUP_HINT_KEY = 'tvseries:setup-hint';
export const SETUP_HINT_VERSION = 1;
export const SETUP_HINT: HintKey = [SETUP_HINT_KEY, SETUP_HINT_VERSION];
