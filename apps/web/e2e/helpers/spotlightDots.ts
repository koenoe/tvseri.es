import type { Page } from '@playwright/test';

/**
 * The spotlight's dots (`PageDots`): one row, a slider. A press lands on
 * the dot nearest it, so a test presses a drawn dot where it is drawn; the
 * pill pauses or plays, and the row's description says which it offers.
 */
export const spotlightDots = (page: Page) =>
  page
    .getByRole('region', { name: 'Trending spotlight' })
    .getByRole('slider', { name: 'Trending series' });

/** The nth dot as drawn (1-based) */
export const spotlightDot = (page: Page, n: number) =>
  spotlightDots(page).locator(`[data-index="${n - 1}"]`);

/** The current one: the pill */
export const spotlightPill = (page: Page) =>
  spotlightDots(page).locator('[data-current]');

/** What the pill offers now ("Press Space to pause the slideshow") */
export const pillOffers = (page: Page, name: 'Pause' | 'Play') =>
  spotlightDots(page).getByText(
    `Press Space to ${name.toLowerCase()} the slideshow`,
  );
