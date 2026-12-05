/**
 * Hidden before the first paint when this browser knows it isn't for this
 * viewer (`data-show-prompt="no"`, `lib/viewer/htmlHints`), unless the viewer's
 * own marks say ask (`data-ask`). Hidden for the page view when this browser
 * knows nothing of the viewer's library yet (`unknown`): opened by their marks,
 * it would push the page down.
 */
export const PROMPT_FRAME =
  'grid grid-cols-[minmax(0,1fr)] grid-rows-[1fr] [html[data-show-prompt=no]_&:not([data-ask])]:hidden [html[data-show-prompt=unknown]_&]:hidden';

export const PROMPT_CELL = 'min-h-0 min-w-0';
