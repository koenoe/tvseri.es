// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { SETUP_PARTS, type SetupStatus } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { showToast } from '@/components/ui/toast/showToast';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import { dismissWelcome } from '@/lib/welcome/actions';

import { setupAnswer } from '@/lib/welcome/setup';

import SetupRow from './SetupRow';
import { SETUP_HELD_BACK } from './setupLayout';

vi.mock('@/lib/welcome/actions', () => ({
  dismissWelcome: vi.fn(async () => ({ data: undefined, ok: true })),
}));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const status = (done: ReadonlyArray<string>): SetupStatus => ({
  doneCount: done.length,
  hidden: false,
  parts: Object.fromEntries(
    SETUP_PARTS.map((part) => [part, done.includes(part)]),
  ) as SetupStatus['parts'],
  welcomeSeen: true,
});

const draw = (
  done: ReadonlyArray<string>,
  next?: string,
  options?: Parameters<typeof setupAnswer>[1],
) => {
  const setup = setupAnswer(status(done), options);
  if (!setup) {
    throw new Error('open setup expected');
  }
  render(<SetupRow next={next} setup={setup} />);
  return screen.getByRole('region', { name: 'Finish setting up' });
};

describe('SetupRow', () => {
  // Home's and the overview's columns put a gap before every box they hold:
  // an empty wrapper left in the flow pushed everything under it down once
  it('holds its whole box back for a first view, wrapper and all', () => {
    const setup = setupAnswer(status(['services']));
    if (!setup) throw new Error('open setup expected');
    const { container } = render(<SetupRow setup={setup} />);
    expect(container.firstElementChild?.className).toContain(SETUP_HELD_BACK);
  });

  it('shows the next step heading, count, and step-specific CTA into welcome', () => {
    const row = draw(['services', 'watching']);
    expect(row.textContent).toContain('2 of 5 done');
    expect(
      within(row).getByRole('heading', { name: 'Mark what you’ve seen' }),
    ).toBeTruthy();
    expect(
      within(row)
        .getByRole('link', { name: 'Add finished series' })
        .getAttribute('href'),
    ).toBe('/welcome?step=watched');
  });

  it('draws five pills as plain progress, whichever parts were done', () => {
    const row = draw(['services', 'username']);
    const bars = row.querySelectorAll('[data-bar]');
    expect([...bars].map((bar) => bar.getAttribute('data-bar'))).toEqual([
      'done',
      'done',
      'next',
      'open',
      'open',
    ]);
  });

  it('comes back to where it was opened from', () => {
    const row = draw([], '/u/nina');
    expect(
      within(row)
        .getByRole('link', { name: 'Pick services' })
        .getAttribute('href'),
    ).toBe('/welcome?step=services&next=%2Fu%2Fnina');
  });

  it('renders real poster artwork and colour aura on the watching stage', () => {
    const row = draw(['services'], undefined, {
      posters: [
        'https://img.test/center.jpg',
        'https://img.test/left.jpg',
        'https://img.test/right.jpg',
      ],
    });
    const imgs = [...row.querySelectorAll('img')].map((img) =>
      img.getAttribute('src'),
    );
    expect(imgs).toContain('https://img.test/center.jpg');
    expect(imgs).toContain('https://img.test/left.jpg');
    expect(imgs).toContain('https://img.test/right.jpg');
  });

  it('draws the server’s services in the stage, by their logos, ticking only the member’s own', () => {
    const row = draw([], undefined, {
      services: [
        {
          connection: 'netflix',
          id: 8,
          logo: 'https://image.tmdb.org/t/p/w92/netflix.jpg',
          name: 'Netflix',
          picked: true,
        },
        {
          connection: null,
          id: 41,
          logo: 'https://image.tmdb.org/t/p/w92/itvx.jpg',
          name: 'ITVX',
          picked: false,
        },
      ],
    });
    const logos = [...row.querySelectorAll('img')].map((img) =>
      img.getAttribute('src'),
    );
    expect(logos).toHaveLength(2);
    expect(logos[0]).toContain('netflix.jpg');
    expect(logos[1]).toContain('itvx.jpg');
    // one tick, on the member's own
    const ticks = [...row.querySelectorAll('img')].map(
      (img) => img.parentElement?.querySelectorAll('span.rounded-full').length,
    );
    expect(ticks).toEqual([1, 0]);
  });

  it('draws the history stage’s services flowing into tvseri.es, and nothing invented without them', () => {
    const history = ['services', 'watching', 'watched', 'username'];
    const row = draw(history, undefined, {
      services: [
        {
          connection: null,
          id: 0,
          logo: 'https://image.tmdb.org/t/p/w92/plex.jpg',
          name: 'Plex',
          picked: false,
        },
      ],
    });
    expect(
      [...row.querySelectorAll('img')].map((img) => img.getAttribute('src')),
    ).toEqual([expect.stringContaining('plex.jpg')]);
    cleanup();
    const bare = draw(history);
    expect(bare.querySelectorAll('img')).toHaveLength(0);
  });
});

// `passes-spec` §1.9: the × closes setup for good, with Undo in its toast
describe('SetupRow’s close', () => {
  const card = () =>
    screen.queryByRole('region', { name: 'Finish setting up' });

  it('comes after the CTA, named for what it closes', () => {
    const row = draw(['services']);
    const cta = within(row).getByRole('link', { name: /./ });
    const close = within(row).getByRole('button', {
      name: 'Close Finish setting up',
    });
    expect(
      cta.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('closes setup for good, says so with Undo, and Undo brings it back', async () => {
    draw(['services']);
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Close Finish setting up' }),
      );
    });
    expect(dismissWelcome).toHaveBeenCalledWith(true);
    const [[toast]] = vi.mocked(showToast).mock.calls as unknown as [
      [{ action: { label: string; onClick: () => void }; title: string }],
    ];
    expect(toast.title).toBe(
      'Setup closed. You can connect a service any time in Settings.',
    );
    expect(toast.action.label).toBe('Undo');
    await act(async () => toast.action.onClick());
    expect(dismissWelcome).toHaveBeenLastCalledWith(false);
    expect(card()).not.toBeNull();
  });

  it('comes back, saying so, when the close didn’t save', async () => {
    vi.mocked(dismissWelcome).mockResolvedValueOnce({
      error: 'unavailable',
      ok: false,
    } as never);
    draw(['services']);
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Close Finish setting up' }),
      );
    });
    expect(card()).not.toBeNull();
    expect(vi.mocked(showToast)).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: SAVE_FAILED, tone: 'error' }),
    );
  });

  it('goes again, saying so, when the Undo didn’t save', async () => {
    vi.mocked(dismissWelcome)
      .mockResolvedValueOnce({ data: undefined, ok: true })
      .mockRejectedValueOnce(new Error('offline'));
    vi.mocked(showToast).mockClear();
    draw(['services']);
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Close Finish setting up' }),
      );
    });
    const [[toast]] = vi.mocked(showToast).mock.calls as unknown as [
      [{ action: { onClick: () => void } }],
    ];
    await act(async () => toast.action.onClick());
    expect(vi.mocked(showToast)).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: SAVE_FAILED, tone: 'error' }),
    );
    await waitFor(() => expect(card()).toBeNull());
  });
});
