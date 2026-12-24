import { setLibraryHint, signInAs } from './helpers/session';
import { expect, test } from './helpers/test';

test.describe('canonical URL', () => {
  test('a stale slug lands on the canonical URL, keeping the query', async ({
    page,
  }) => {
    await page.goto('/136315/wrong-slug?season=2&episode=6');
    // Not waitForURL: the redirect can start twice, and the replaced one fails it
    await expect(page).toHaveURL('/136315/the-bear?season=2&episode=6');
  });

  test('the canonical page has its own canonical and Open Graph', async ({
    request,
  }) => {
    const html = await (await request.get('/136315/the-bear')).text();
    expect(html).toMatch(/<title>The Bear – tvseri.es<\/title>/);
    expect(html).toMatch(
      /<link rel="canonical" href="[^"]*\/136315\/the-bear"/,
    );
    expect(html).toContain('<meta property="og:type" content="video.tv_show"');
  });
});

test('a keyword of a theme’s set links to its theme, other keywords stay plain', async ({
  page,
}) => {
  await page.goto('/136315/the-bear');
  const keywords = page.getByRole('list', { name: 'Keywords' });
  // "workplace" is one of Workplace comedies' keywords, not its strongest
  await expect(
    keywords.getByRole('link', { exact: true, name: 'workplace' }),
  ).toHaveAttribute('href', '/theme/workplace-comedies');
  await expect(
    keywords.getByRole('link', { exact: true, name: 'family business' }),
  ).toHaveAttribute('href', '/theme/family-dramas');
  await expect(
    keywords.getByRole('link', { exact: true, name: 'chef' }),
  ).toHaveCount(0);
  await expect(keywords.getByText('chef', { exact: true })).toBeVisible();
});

test.describe('viewer', () => {
  test('a new viewer is asked "Seen The Bear before?" until they answer', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'nina');
    // her (empty) library is known on this browser: without it the prompt
    // stays hidden for the page view (`data-show-prompt="unknown"`)
    await setLibraryHint(context, 'nina', []);
    await page.goto('/136315/the-bear');
    const prompt = page
      .getByRole('group', { name: 'Where are you in this series?' })
      .first();
    await expect(prompt).toContainText('Seen The Bear before?');
    // shell content: answer once the page is live (her marks say ask)
    await expect(page.locator('[data-prompt][data-ask]')).toBeVisible();
    await prompt.getByRole('button', { name: 'Just starting' }).click();
    await expect(prompt).toHaveCount(0);
    // The answer is optimistic and other actions post to the same URL (page
    // colours): reload until the saved answer is what the server renders.
    await expect(async () => {
      await page.reload();
      await expect(
        page.getByRole('group', { name: 'Where are you in this series?' }),
      ).toHaveCount(0, { timeout: 1000 });
    }).toPass({ timeout: 15_000 });
  });

  test('a signed-out visitor gets the prompt (an answer asks to sign in, Not now dismisses it here) and no personal numbers', async ({
    page,
  }) => {
    await page.goto('/136315/the-bear');
    await expect(
      page.getByRole('button', { name: 'More actions for The Bear' }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /open watch history/ }),
    ).toHaveCount(0);
    const prompt = page.getByRole('group', {
      name: 'Where are you in this series?',
    });
    await expect(prompt).toContainText('Seen The Bear before?');
    // it is in the static HTML: no space opens up after hydration
    const html = await (await page.request.get('/136315/the-bear')).text();
    expect(html).toContain('Seen The Bear before?');
    // hydrated (a click before that is the browser's, not ours)
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-prompt]');
      return Boolean(
        node && Object.keys(node).some((key) => key.startsWith('__react')),
      );
    });
    await prompt.getByRole('button', { name: 'Just starting' }).click();
    await expect(
      page.getByText('Please sign in to use this feature'),
    ).toBeVisible();
    await expect(prompt).toBeVisible();
    // Not now: it fades and collapses. On a phone the episodes below glide
    // up (desktop keeps the hero's fixed height: the title block settles
    // instead). Measured in the document: scroll anchoring may keep them
    // still on screen.
    await page.setViewportSize({ height: 844, width: 390 });
    const season = page.locator('[data-slot="episodes-section"]');
    const top = () =>
      season.evaluate(
        (node) => node.getBoundingClientRect().top + window.scrollY,
      );
    const before = await top();
    await prompt.getByRole('button', { name: 'Not now' }).click();
    await expect(page.locator('[data-prompt]')).toHaveCount(0);
    expect(before - (await top())).toBeGreaterThan(50);
    // remembered on this browser: hidden before the first paint next time
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute(
      'data-show-prompt',
      'no',
    );
    await expect(prompt).toBeHidden();
  });

  // The line's layout at every width is `ProgressCaption.test.tsx`'s; the
  // click that asks to sign in is unit-tested nowhere
  test('a signed-out visitor has the progress line too: the series size, and a click asks to sign in', async ({
    page,
  }) => {
    await page.goto('/136315/the-bear');
    const line = page.getByRole('button', { name: /^Watch history: / });
    // the dots are drawn between the facts, without spaces in the text
    await expect(line).toHaveText(/^47 episodes\s*·\s*26h 51m in all$/);
    await expect(line).not.toContainText('%');
    await line.click();
    await expect(
      page.getByText('Please sign in to use this feature'),
    ).toBeVisible();
    await expect(page).not.toHaveURL(/history/);
  });

  test('an unreleased series asks nothing and has no whole-show mark', async ({
    page,
  }) => {
    // 900005: the stub's series that premieres after "today"
    await page.goto('/900005/before-the-premiere');
    await expect(
      page.getByRole('button', {
        name: 'More actions for Before the Premiere',
      }),
    ).toBeVisible();
    await expect(page.locator('[data-prompt]')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Not aired yet' }),
    ).toBeDisabled();
  });
});

// Owner rule 24 Dec 2026: the text sits low, clear of the art's faces. On a
// laptop's window the cast only peeks over the foot; a higher one shows it whole
for (const { height, shown } of [
  { height: 800, shown: 43 },
  { height: 900, shown: 43 },
  { height: 1100, shown: 96 },
]) {
  test(`at 1440×${height} the first screen shows ${shown}px of the cast's faces`, async ({
    page,
  }) => {
    await page.setViewportSize({ height, width: 1440 });
    await page.goto('/136315/the-bear');
    const face = page.locator('[data-slot="cast"] a img').first();
    await expect(face).toBeAttached();
    const inSight = () =>
      face.evaluate((image) => {
        const { bottom, top } = image.getBoundingClientRect();
        return Math.round(Math.min(bottom, window.innerHeight) - top);
      });
    await expect.poll(inSight).toBe(shown);
  });
}
