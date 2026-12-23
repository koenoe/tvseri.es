import type { Page } from '@playwright/test';

/** The longest name a series on Home has had */
export const LONGEST_TITLE = 'Law & Order: Special Victims Unit';

/**
 * Writes the longest real name over every series' name on the page, wherever
 * it stands ("Open The Bear" too). In the page rather than in what the API
 * answers: Home is built once, with the build, so no answer can change for
 * one test. A link to a series names it, by its label, its text or its
 * logo's.
 */
export const lengthenTitles = (page: Page): Promise<void> =>
  page.evaluate((longest) => {
    const names = new Set<string>();
    for (const link of document.querySelectorAll('main a[href]')) {
      // its page, not a season or an episode there
      if (!/^\/\d+\/[^/?#]+$/.test(link.getAttribute('href') ?? '')) {
        continue;
      }
      for (const image of link.querySelectorAll('img[alt]')) {
        names.add(image.getAttribute('alt') ?? '');
      }
      names.add(link.textContent?.trim().replace(/^Open /, '') ?? '');
      names.add(link.getAttribute('aria-label')?.replace(/^Open /, '') ?? '');
    }
    names.delete('');
    // the longest first: a name can hold another
    const known = [...names].sort((a, b) => b.length - a.length);
    const walker = document.createTreeWalker(
      document.querySelector('main') ?? document.body,
      NodeFilter.SHOW_TEXT,
    );
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      const words = text.textContent ?? '';
      const name = known.find(
        (each) => words === each || words === `Open ${each}`,
      );
      if (name) {
        text.textContent = words.replace(name, () => longest);
      }
    }
  }, LONGEST_TITLE);
