// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { SETUP_PARTS } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it } from 'vitest';
import SetupRowGhost from '@/components/setup/SetupRowGhost';
import { SETUP_COPY, WELCOME_COPY } from '@/lib/welcome/copy';
import { HEAD_BODY, HEAD_TITLE } from './layout';
import { StepIndicatorShell } from './StepIndicator';
import WelcomeSkeleton from './WelcomeSkeleton';

afterEach(cleanup);

const STEPS = ['services', 'watching', 'watched', 'username'] as const;

/** The ghost element whose text is these words */
const ghostOf = (container: HTMLElement, words: string) =>
  [...container.querySelectorAll('[aria-hidden="true"]')].find(
    (element) => element.textContent === words,
  );

describe('WelcomeSkeleton', () => {
  // The ghosts wrap where the page's words will only if they are the same
  // words in the same classes
  it('draws each step’s title and line in the head’s own classes', () => {
    const { container } = render(<WelcomeSkeleton />);
    for (const step of [...STEPS, 'intro'] as const) {
      const words = WELCOME_COPY[step];
      const title = ghostOf(container, words.title);
      const body = ghostOf(container, words.body);
      expect(title?.className, step).toBe(HEAD_TITLE);
      expect(body?.className, step).toBe(HEAD_BODY);
    }
    // the last step's line is the device's: both are there, CSS picks one
    expect(container.textContent).toContain(WELCOME_COPY.history.body);
    expect(container.textContent).toContain(WELCOME_COPY.history.laterBody);
  });

  it('has no heading: the page’s own h1 comes with it', () => {
    render(<WelcomeSkeleton />);
    expect(screen.queryAllByRole('heading', { level: 1 })).toEqual([]);
  });
});

describe('StepIndicatorShell', () => {
  // The marks follow the steps' order: the page's indicator counts them so
  it('has a mark per step, each current on its own step', () => {
    const { container } = render(<StepIndicatorShell />);
    const marks = [...container.querySelectorAll('span > span')];
    expect(marks).toHaveLength(SETUP_PARTS.length);
    marks.forEach((mark, index) => {
      expect(mark.className).toContain(
        `[html[data-welcome-step=${SETUP_PARTS[index]}]_&]:scale-x-125`,
      );
    });
  });
});

describe('SetupRowGhost', () => {
  it('draws every step’s heading, body and action, each shown on its own step', () => {
    const { container } = render(<SetupRowGhost />);
    for (const part of SETUP_PARTS) {
      const words = SETUP_COPY.steps[part];
      const heading = ghostOf(container, words.heading);
      expect(heading?.parentElement?.className, part).toContain(
        `[html[data-setup=${part}]_&]:flex`,
      );
      expect(container.textContent).toContain(words.body);
      expect(container.textContent).toContain(words.action);
    }
  });
});
