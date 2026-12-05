// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { PANEL_GLASS } from '@/components/ui/glass/glass';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';

import { PromptAnswersContext } from './PromptAnswer';
import PromptCard, { PromptGhost } from './PromptCard';

const answers = {
  onFinished: vi.fn(),
  onNotNow: vi.fn(),
  onStarting: vi.fn(),
  onUpTo: vi.fn(),
  onUpToIntent: vi.fn(),
};

/**
 * The card is drawn on the server; its buttons run what
 * `FirstTrackingPrompt` gives them
 */
describe('PromptCard', () => {
  it.each([
    ['Just starting', answers.onStarting],
    ['I’m up to…', answers.onUpTo],
    ['Finished it all', answers.onFinished],
    ['Not now', answers.onNotNow],
  ])('%s runs its answer', (name, answer) => {
    render(
      <PromptAnswersContext value={answers}>
        <PromptCard seriesTitle="The Bear" />
      </PromptAnswersContext>,
    );
    fireEvent.click(screen.getByRole('button', { name }));
    expect(answer).toHaveBeenCalledOnce();
  });

  it('fetches the up-to dialog’s code on intent, and says it opens one', () => {
    render(
      <PromptAnswersContext value={answers}>
        <PromptCard seriesTitle="The Bear" />
      </PromptAnswersContext>,
    );
    const upTo = screen.getByRole('button', { name: 'I’m up to…' });
    expect(upTo.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.pointerEnter(upTo);
    fireEvent.focus(upTo);
    expect(answers.onUpToIntent).toHaveBeenCalledTimes(2);
    const others = screen
      .getAllByRole('button')
      .filter((button) => button !== upTo);
    expect(
      others.map((button) => button.getAttribute('aria-haspopup')),
    ).toEqual([null, null, null]);
  });
});

const root = (element: ReactElement) => {
  const card = render(element).container.firstElementChild;
  if (!card) {
    throw new Error('nothing rendered');
  }
  return card;
};

/**
 * The prompt's placeholder is flat ghosts in the card's own layout, never a
 * copy of the card (47827d23a): no words, no controls and no glass, so it
 * can't pass for the real card; its box is held to the card's on the page by
 * `placeholders-show.spec.ts`.
 */
describe('PromptGhost', () => {
  it('has no words and no controls, and is hidden from assistive tech', () => {
    const ghost = root(<PromptGhost />);
    expect(ghost.getAttribute('aria-hidden')).toBe('true');
    expect((ghost.textContent ?? '').replace(/​/g, '').trim()).toBe('');
    expect(ghost.querySelectorAll('button, a, [tabindex]')).toHaveLength(0);
  });

  it('has the card’s parts in the card’s order: the question, three answers, Not now', () => {
    // the question's row first; the ghost also holds Your circle's row
    // (shown with its hint), the card gets it from the page
    const card = root(<PromptCard seriesTitle="The Bear" />).children[0];
    const ghost = root(<PromptGhost />).children[0];
    expect(ghost?.children).toHaveLength(card?.children.length ?? -1);
    expect(ghost?.children[1]?.children).toHaveLength(3);
    expect(card?.children[1]?.children).toHaveLength(3);
    for (const pill of [
      ...(ghost?.children[1]?.children ?? []),
      ghost?.children[2],
    ]) {
      expect(pill?.className).toContain(GHOST_FILL);
    }
  });

  it('draws no glass; the card does', () => {
    const card = root(<PromptCard seriesTitle="The Bear" />);
    const ghost = root(<PromptGhost />);
    for (const glass of PANEL_GLASS.split(' ')) {
      expect(card.classList.contains(glass)).toBe(true);
      expect(ghost.classList.contains(glass)).toBe(false);
    }
  });

  it('holds Your circle under the question, in the card and its ghost', () => {
    const circle = <div data-testid="circle" />;
    const card = root(<PromptCard circle={circle} seriesTitle="The Bear" />);
    expect(card.children[1]?.getAttribute('data-testid')).toBe('circle');
    const ghost = root(<PromptGhost />);
    expect(
      ghost.children[1]?.querySelector('[data-placeholder="circle-card"]'),
    ).not.toBeNull();
  });
});
