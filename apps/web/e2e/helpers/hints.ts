import type { Page } from '@playwright/test';

/**
 * A hint the page stored for the next first paint (`persistHomeHint`), or
 * null. Written once the page is live, after its streamed HTML already
 * shows: wait for it (`expect.poll`) before a reload that should read it.
 */
export const storedHint = (page: Page, key: string) =>
  page.evaluate((k) => {
    const raw = window.localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as Readonly<Record<string, unknown>>) : null;
  }, key);
