// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setCookie } from '@/test/setCookie';

import OwnerVisitorSync from './OwnerVisitorSync';
import { OWNER_VISITOR_SHEET, VISITOR_RULE } from './ownerVisitorRule';

const params: { username?: string } = {};

vi.mock('next/navigation', () => ({
  useParams: () => params,
}));

/** Stand-in for adopted sheets (jsdom has none) */
class FakeSheet {
  text = '';
  replaceSync(text: string) {
    this.text = text;
  }
}

const rule = () =>
  (window as unknown as Record<string, FakeSheet | undefined>)[
    OWNER_VISITOR_SHEET
  ]?.text;

beforeEach(() => {
  vi.stubGlobal('CSSStyleSheet', FakeSheet);
  Object.defineProperty(document, 'adoptedStyleSheets', {
    configurable: true,
    value: [],
    writable: true,
  });
  setCookie('__tvseries_user=alex; path=/');
});

afterEach(() => {
  vi.unstubAllGlobals();
  setCookie('__tvseries_user=; path=/; max-age=0');
  delete params.username;
  delete (window as unknown as Record<string, unknown>)[OWNER_VISITOR_SHEET];
});

describe('OwnerVisitorSync (client navigations between profiles)', () => {
  it('follows the profile in the URL: someone else’s, your own, someone else’s again', () => {
    params.username = 'juno';
    const { rerender } = render(<OwnerVisitorSync />);
    expect(rule()).toBe(VISITOR_RULE);

    params.username = 'Alex';
    rerender(<OwnerVisitorSync />);
    expect(rule()).toBe('');

    params.username = 'juno';
    rerender(<OwnerVisitorSync />);
    expect(rule()).toBe(VISITOR_RULE);
    // one sheet, rewritten in place
    expect(document.adoptedStyleSheets).toHaveLength(1);
  });

  it('turns the rule off on a page that is not a profile', () => {
    params.username = 'juno';
    const { rerender } = render(<OwnerVisitorSync />);
    delete params.username;
    rerender(<OwnerVisitorSync />);
    expect(rule()).toBe('');
  });

  it('reuses the sheet the pre-paint script made on the hard load', () => {
    const made = new FakeSheet();
    made.text = VISITOR_RULE;
    (window as unknown as Record<string, FakeSheet>)[OWNER_VISITOR_SHEET] =
      made;
    document.adoptedStyleSheets = [made as unknown as CSSStyleSheet];
    params.username = 'alex';
    render(<OwnerVisitorSync />);
    expect(made.text).toBe('');
    expect(document.adoptedStyleSheets).toHaveLength(1);
  });
});
