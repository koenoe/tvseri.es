import { configure } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

import { CONNECTED_APPS } from '@/lib/connections/connectedAppHref';

/**
 * For tests (jsdom reads no stylesheet): the page as under 1280, where the
 * panel's own copy of the pass isn't drawn, at Connected apps' address.
 * `PANEL_FACE` as `pass.css` has it.
 */
const PANEL_FACE = '[data-pass-page] article';
const OPENED_BUTTON = '[data-wallet="open"] [data-on] [data-head-action]';

export const atAddress = (app: string | null) =>
  window.history.replaceState(
    null,
    '',
    app === null ? CONNECTED_APPS : `${CONNECTED_APPS}?app=${app}`,
  );

export function phoneWallet(): void {
  const sheet = document.createElement('style');
  sheet.textContent = `${PANEL_FACE}, ${OPENED_BUTTON} { display: none }`;
  beforeEach(() => {
    document.head.append(sheet);
    configure({ defaultIgnore: `script, style, ${PANEL_FACE} *` });
    atAddress(null);
  });
  afterEach(() => {
    sheet.remove();
    configure({ defaultIgnore: 'script, style' });
  });
}

/** `next/navigation` for a wallet: the address as the browser has it */
export const navigation = () => {
  let query = new URLSearchParams();
  return {
    usePathname: () => window.location.pathname,
    useSearchParams: () => {
      const now = new URLSearchParams(window.location.search);
      // The same object while the query is the same, as Next's is
      if (now.toString() !== query.toString()) {
        query = now;
      }
      return query;
    },
  };
};
