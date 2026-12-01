import * as v from 'valibot';

import { browserStorage } from '@/lib/browserStorage';
import { type HintKey, readHint, writeHint } from '@/lib/viewer/hintStorage';

import type { SheetMode } from './paint';

export const SHEET_MODE_KEY = 'tvseries:history-mode';
/** The browser's, not a viewer's: stored without an owner */
const SHEET_MODE: HintKey = [SHEET_MODE_KEY, 1];
const FIRST_MODE: SheetMode = 'date';

const SheetModeSchema = v.object({
  mode: v.picklist(['mark', 'upto', 'date'] satisfies ReadonlyArray<SheetMode>),
});

/**
 * The mode the viewer last picked in the history sheet, on this browser:
 * "Tap sets a date" until they pick one. An unknown or malformed value, or
 * storage that throws (private mode, blocked), is the first-time mode.
 */
export const readSheetMode = (): SheetMode =>
  readHint(browserStorage(), SHEET_MODE, SheetModeSchema)?.mode ?? FIRST_MODE;

/** No storage: the sheet opens in the first-time mode next time */
export const rememberSheetMode = (mode: SheetMode): void =>
  writeHint(browserStorage(), SHEET_MODE, { mode });
