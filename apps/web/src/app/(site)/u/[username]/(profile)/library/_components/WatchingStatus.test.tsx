// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import type { ReactNode } from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import WatchingStatus from './WatchingStatus';
import { WATCHING_STATUS_SLOT } from './WatchingStatusSlot';

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...rest
  }: Readonly<{ children: ReactNode; href: string }>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeAll(async () => {
  // The sheet is a lazy chunk: transformed up front, so a busy full run
  // can't push the click's import past findByRole's wait
  await import('./WatchingStatusSheet');
  MotionGlobalConfig.skipAnimations = true;
  HTMLDialogElement.prototype.showModal = function showModal(
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

// the title row's slot, where Status lands
beforeEach(() => {
  const slot = document.createElement('span');
  slot.id = WATCHING_STATUS_SLOT;
  document.body.append(slot);
});

afterEach(() => {
  cleanup();
  document.getElementById(WATCHING_STATUS_SLOT)?.remove();
});

const COUNTS = { all: 12, snoozed: 2, waiting: 3 };

const hrefOf = (filter: string | null) =>
  filter
    ? `/u/kit/library/watching?filter=${filter}`
    : '/u/kit/library/watching';

const status = () => screen.getByRole('button', { name: /^Status/ });

describe('WatchingStatus', () => {
  it('opens Status: All, Waiting to binge and Snoozed with their counts, All picked', async () => {
    render(
      <WatchingStatus
        active={null}
        counts={COUNTS}
        hrefOf={hrefOf}
        onFilter={vi.fn()}
      />,
    );
    expect(status().textContent).toBe('Status');
    fireEvent.click(status());
    // the sheet loads on the first open
    const rows = (
      await screen.findByRole('dialog', { name: 'Status' })
    ).querySelectorAll('a');
    expect(
      [...rows].map((row) => [
        row.getAttribute('aria-label'),
        row.getAttribute('href'),
        row.getAttribute('aria-current'),
      ]),
    ).toEqual([
      ['All, 12 series', '/u/kit/library/watching', 'true'],
      [
        'Waiting to binge, 3 series',
        '/u/kit/library/watching?filter=waiting',
        null,
      ],
      ['Snoozed, 2 series', '/u/kit/library/watching?filter=snoozed', null],
    ]);
  });

  it('a pick filters through onFilter and closes; the picked pill says it', async () => {
    const onFilter = vi.fn();
    const { rerender } = render(
      <WatchingStatus
        active={null}
        counts={COUNTS}
        hrefOf={hrefOf}
        onFilter={onFilter}
      />,
    );
    fireEvent.click(status());
    fireEvent.click(await screen.findByRole('link', { name: /^Snoozed/ }));
    expect(onFilter).toHaveBeenLastCalledWith('snoozed');
    expect(screen.queryByRole('link', { name: /^Snoozed/ })).toBeNull();
    rerender(
      <WatchingStatus
        active="snoozed"
        counts={COUNTS}
        hrefOf={hrefOf}
        onFilter={onFilter}
      />,
    );
    expect(status().getAttribute('aria-label')).toBe('Status: Snoozed');
    fireEvent.click(status());
    fireEvent.click(await screen.findByRole('link', { name: /^All/ }));
    expect(onFilter).toHaveBeenLastCalledWith(null);
  });

  it('lands on the title row; nothing without counts or with neither filter', () => {
    const { rerender } = render(
      <WatchingStatus
        active={null}
        counts={undefined}
        hrefOf={hrefOf}
        onFilter={vi.fn()}
      />,
    );
    const slot = document.getElementById(WATCHING_STATUS_SLOT);
    expect(slot?.innerHTML).toBe('');
    rerender(
      <WatchingStatus
        active={null}
        counts={{ all: 4, snoozed: 0, waiting: 0 }}
        hrefOf={hrefOf}
        onFilter={vi.fn()}
      />,
    );
    expect(slot?.innerHTML).toBe('');
    rerender(
      <WatchingStatus
        active={null}
        counts={COUNTS}
        hrefOf={hrefOf}
        onFilter={vi.fn()}
      />,
    );
    expect(slot?.contains(status())).toBe(true);
  });
});
