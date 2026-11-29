// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { PHONE } from '@/lib/media/breakpoints';

import ReadMoreText from './ReadMoreText';

const TEXT = `A chef comes home to run his family's sandwich shop. ${'x'.repeat(400)}`;
const FIT = { base: 120 };

beforeAll(async () => {
  // The sheet is a lazy chunk: transformed up front, so a busy full run
  // can't push the click's import past findByRole's wait
  await import('./TextSheet');
  MotionGlobalConfig.skipAnimations = true;
  // jsdom has no showModal/close: stand in for the browser's part
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

beforeEach(() => {
  // jsdom has no layout: the clamp cuts the text
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(66);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(140);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      disconnect() {}
      observe() {}
    },
  );
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      addEventListener: () => undefined,
      matches: false,
      removeEventListener: () => undefined,
    })),
  );
});

afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

describe('ReadMoreText', () => {
  it('Read more opens the whole synopsis in a sheet headed Synopsis, and ✕ closes it', async () => {
    render(
      <ReadMoreText
        fit={FIT}
        subtitle="The Bear"
        text={TEXT}
        textClassName=""
        title="Synopsis"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Read more' }));

    const sheet = await screen.findByRole('dialog', { name: 'Synopsis' });
    expect(sheet.textContent).toContain(TEXT);
    // whose synopsis, under the heading (desktop)
    expect(sheet.textContent).toContain('The Bear');

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Read more' }),
    );
  });

  it("keeps TMDB's paragraphs apart in the sheet", async () => {
    const bio = `Born in Ohio. ${'x'.repeat(200)}\n\nStarted acting at 12.`;
    render(
      <ReadMoreText
        fit={FIT}
        subtitle="Ayo Edebiri"
        text={bio}
        textClassName=""
        title="Biography"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Read more' }));
    const sheet = await screen.findByRole('dialog', { name: 'Biography' });
    // the body's paragraphs, not the header's line
    const parts = [...sheet.querySelectorAll('p')]
      .filter((p) => !p.closest('header'))
      .map((p) => p.textContent);
    expect(parts).toContain('Started acting at 12.');
    expect(parts.length).toBe(2);
  });

  it('a tap on the clamped text opens it on a phone; focus lands on Read more after', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        addEventListener: () => undefined,
        matches: query === PHONE,
        removeEventListener: () => undefined,
      })),
    );
    render(
      <ReadMoreText
        fit={FIT}
        subtitle="The Bear"
        text={TEXT}
        textClassName=""
        title="Synopsis"
      />,
    );
    fireEvent.click(screen.getByText(TEXT));

    expect(
      await screen.findByRole('dialog', { name: 'Synopsis' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Read more' }),
    );
  });

  it('Back closes it, as every side panel, and focus lands on Read more', async () => {
    render(
      <ReadMoreText
        fit={FIT}
        subtitle="The Bear"
        text={TEXT}
        textClassName=""
        title="Synopsis"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Read more' }));
    await screen.findByRole('dialog', { name: 'Synopsis' });

    window.history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Read more' }),
    );
  });
});
