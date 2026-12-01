// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { type MouseEvent, Suspense, useCallback } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import MotionProvider from '@/components/motion/MotionProvider';
import { AppBody, AppsAccordion, AppToggle, useAppRow } from './AppsAccordion';
import FlashTarget from './motion/NeedsYouFlash';

afterEach(cleanup);

/** A row's next step, drawn only while the row is shut */
function NextStep({ flash }: Readonly<{ flash: boolean }>) {
  const { open, reveal } = useAppRow('hbomax');
  const press = useCallback(
    (event: MouseEvent<HTMLButtonElement>) =>
      reveal(event.currentTarget, flash),
    [flash, reveal],
  );
  return open ? null : (
    <button onClick={press} type="button">
      Sync now
    </button>
  );
}

const rings = (container: HTMLElement) =>
  container.querySelectorAll('[data-slot="flash-ring"]').length;

async function row(flash: boolean) {
  let view: ReturnType<typeof render> | undefined;
  await act(async () => {
    view = render(
      <MotionProvider>
        <Suspense>
          <AppsAccordion needsYou={Promise.resolve('')}>
            <NextStep flash={flash} />
            <AppToggle app="hbomax" name="HBO Max" />
            <AppBody app="hbomax">
              <FlashTarget>
                <button type="button">Body’s Sync now</button>
              </FlashTarget>
            </AppBody>
          </AppsAccordion>
        </Suspense>
      </MotionProvider>,
    );
  });
  return view?.container as HTMLElement;
}

describe('a row’s next step', () => {
  it('opens its row, and rings the body’s action once its fold has ended', async () => {
    const container = await row(true);
    fireEvent.click(screen.getByRole('button', { name: 'Sync now' }));
    expect(
      screen
        .getByRole('button', { name: 'Hide HBO Max' })
        .getAttribute('aria-expanded'),
    ).toBe('true');
    // the row's own button gives way to the body's
    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
    await waitFor(() => expect(rings(container)).toBe(1));
  });

  it('only opens the row when the body has nothing to point at', async () => {
    const container = await row(false);
    fireEvent.click(screen.getByRole('button', { name: 'Sync now' }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    expect(rings(container)).toBe(0);
  });

  it('never rings a row opened by its toggle', async () => {
    const container = await row(true);
    fireEvent.click(screen.getByRole('button', { name: 'Open HBO Max' }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    expect(rings(container)).toBe(0);
  });
});
