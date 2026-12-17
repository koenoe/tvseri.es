// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ToastCard, { type ToastAction } from './ToastCard';

const ignore = () => {};

const renderCard = (
  actions: Readonly<{ action?: ToastAction; secondaryAction?: ToastAction }>,
) =>
  render(
    <ToastCard
      duration={6000}
      icon={null}
      title="Please sign in to keep track of what you watch"
      toastId="t"
      tone="default"
      version={0}
      {...actions}
    />,
  );

describe('ToastCard', () => {
  // On every phone the signed-out toast read "Sign in to keep track of w…"
  // (405864439): one fixed line had no room for the message
  // and Setup's close cut on a phone, beside Undo and ✕, after two lines
  // ("…connect a service any ti…")
  it('lets the message take more lines instead of cutting it short', () => {
    renderCard({ action: { label: 'Sign in', onClick: ignore } });

    const message = screen.getByText(/^Please sign in/);
    expect(message.classList).toContain('line-clamp-3');
    expect(message.classList).not.toContain('truncate');
    expect(message.classList).not.toContain('whitespace-nowrap');
  });

  // "Mark the one before too", Undo and ✕ on one line squeezed the message
  // to nothing at 360 (d4cbb043c)
  it('on a phone, two actions go on a line of their own under the message', () => {
    const { container } = renderCard({
      action: { label: 'Undo', onClick: ignore },
      secondaryAction: { label: 'Mark the one before too', onClick: ignore },
    });

    const card = container.firstElementChild;
    expect(card?.classList).toContain('max-[600px]:flex-wrap');
    const actions = screen.getByRole('button', { name: 'Undo' }).parentElement;
    expect(actions?.classList).toContain('max-[600px]:basis-full');
    expect(actions?.classList).toContain('max-[600px]:order-last');
    // the row is the card's full width: its 12px lead-in pushed Undo 4px
    // past the card's right edge (iPhone Duo, 466)
    expect(actions?.classList).toContain('max-[600px]:ml-0');
  });

  // The toaster sits 24px in from the right: a card capped at the phone's
  // 100vw - 32px sat 8px from the left at 669 (iPhone Duo held tall)
  it('past a phone, the widest card keeps 24px clear on its left too', () => {
    const { container } = renderCard({
      action: { label: 'Undo', onClick: ignore },
    });

    const card = container.firstElementChild;
    expect(card?.classList).toContain(
      'max-w-[min(var(--width),calc(100vw-48px))]',
    );
    expect(card?.classList).toContain('max-[600px]:max-w-none');
  });

  it('keeps one action beside the message', () => {
    const { container } = renderCard({
      action: { label: 'Undo', onClick: ignore },
    });

    expect(container.firstElementChild?.classList).not.toContain(
      'max-[600px]:flex-wrap',
    );
    const actions = screen.getByRole('button', { name: 'Undo' }).parentElement;
    expect(actions?.classList).not.toContain('max-[600px]:basis-full');
  });
});
