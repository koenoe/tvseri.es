// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { VIEWER_REVEAL_CLASS } from './reveal';

const viewer: { signedIn: boolean | undefined } = { signedIn: undefined };

vi.mock('@/lib/marking/hooks', () => ({
  useIsSignedIn: () => viewer.signedIn,
}));

import SignedInOnly from './SignedInOnly';

afterEach(() => {
  viewer.signedIn = undefined;
});

/**
 * A visitor reserves nothing for signed-in space (the person page's watched
 * line): the cached shell draws it hidden, and only the pre-paint script's
 * `SIGNED_IN_RULE` (`viewerHintsScript.test.ts`) shows it.
 */
describe('SignedInOnly', () => {
  it('is in the cached shell hidden, until the signed-in rule reveals it', () => {
    const html = renderToString(
      <SignedInOnly className="h-6" placeholder="person-watched" />,
    );
    const span = new DOMParser()
      .parseFromString(html, 'text/html')
      .querySelector('[data-placeholder="person-watched"]') as HTMLElement;
    expect(span.style.display).toBe('none');
    expect(span.classList.contains(VIEWER_REVEAL_CLASS)).toBe(true);
    expect(span.classList.contains('h-6')).toBe(true);
  });

  it('draws nothing for a visitor once the client knows', () => {
    viewer.signedIn = false;
    const { container } = render(
      <SignedInOnly className="h-6" placeholder="person-watched" />,
    );
    expect(container.innerHTML).toBe('');
  });

  it('holds the space for a signed-in viewer', () => {
    viewer.signedIn = true;
    const { container } = render(
      <SignedInOnly className="h-6" placeholder="person-watched" />,
    );
    const span = container.querySelector('[data-placeholder="person-watched"]');
    expect(span?.getAttribute('style')).toBeNull();
    expect(span?.classList.contains('h-6')).toBe(true);
  });
});
