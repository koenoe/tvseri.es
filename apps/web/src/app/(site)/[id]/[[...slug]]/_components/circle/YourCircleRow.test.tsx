// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { SeriesCirclePerson } from '@tvseri.es/schemas';
import { MotionGlobalConfig } from 'motion/react';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import YourCircleRow from './YourCircleRow';

vi.mock('../../_lib/ShowProvider', () => ({
  useShow: () => ({ id: 136315, title: 'The Bear' }),
}));

beforeAll(async () => {
  // The sheet is a lazy chunk: transformed up front, as cast & crew's test
  await import('./CircleSheet');
  MotionGlobalConfig.skipAnimations = true;
  // jsdom has no showModal/close: stand in for the browser's part
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

afterEach(cleanup);

const person = (
  username: string,
  state: SeriesCirclePerson['state'],
  level: SeriesCirclePerson['level'] = 'super',
): SeriesCirclePerson => ({
  id: `id-${username}`,
  level,
  sharedCount: 61,
  state,
  username,
});

const FOUR = [
  person('sable', 'favourite'),
  person('ellis', 'watching', 'very-high'),
  person('piper', 'finished', 'high'),
  person('olu', 'wants', 'medium'),
];

const circle = () => screen.getByRole('group', { name: 'Your circle' });

describe.each(['line', 'card'] as const)('the %s', (variant) => {
  it('names the closest matches with what they do, each linking to their profile', () => {
    render(<YourCircleRow people={FOUR} variant={variant} />);
    const sable = within(circle()).getByRole('link', { name: 'sable' });
    expect(sable.getAttribute('href')).toBe('/u/sable');
    expect(within(circle()).getByRole('link', { name: 'ellis' })).toBeTruthy();
    expect(circle().textContent).toContain('sable, Super match, likes it');
    expect(circle().textContent).toContain(
      'ellis, Very high match, is watching it',
    );
    // piper and olu are in the +N
    expect(within(circle()).queryByRole('link', { name: 'piper' })).toBeNull();
  });

  it('names a stop with its season, spelt out for a screen reader', () => {
    const edw1n = {
      ...person('edw1n', 'stopped'),
      stopped: { after: true, season: 1 },
    };
    render(<YourCircleRow people={[edw1n, ...FOUR]} variant={variant} />);
    const drawn = within(circle()).getByText('stopped after S1');
    expect(drawn.getAttribute('aria-hidden')).toBe('true');
    expect(within(circle()).getByText('stopped after season 1').className).toBe(
      'sr-only',
    );
  });

  it('opens the sheet from "+N in your circle", counting the rest for both widths', () => {
    render(<YourCircleRow people={FOUR} variant={variant} />);
    const opener = within(circle()).getByRole('button');
    expect(opener.getAttribute('aria-haspopup')).toBe('dialog');
    // a phone names one person fewer: both counts are in the markup
    expect(opener.textContent).toMatch(/^\+3\+2 in your circle$/);
  });

  it('has no opener where everyone is named', () => {
    render(
      <YourCircleRow
        people={[person('sable', 'favourite')]}
        variant={variant}
      />,
    );
    expect(within(circle()).queryByRole('button')).toBeNull();
  });

  it('keeps a long username whole for its link and tooltip, and the opener whole', () => {
    const long = 'a-very-long-handle-for-follow-007';
    render(
      <YourCircleRow
        people={[person(long, 'favourite'), ...FOUR]}
        variant={variant}
      />,
    );
    const link = within(circle()).getByRole('link', { name: long });
    expect(link.getAttribute('title')).toBe(long);
    expect(within(circle()).getByRole('button').textContent).toMatch(
      /in your circle$/,
    );
  });

  it('skips a person in a state this build does not know (an API deployed ahead of the web)', () => {
    const ahead = person('nova', 'rewatching' as SeriesCirclePerson['state']);
    render(<YourCircleRow people={[ahead, ...FOUR]} variant={variant} />);
    expect(within(circle()).queryByRole('link', { name: 'nova' })).toBeNull();
    expect(within(circle()).getByRole('button').textContent).toMatch(
      /^\+3\+2 in your circle$/,
    );
  });

  it('draws nothing for an empty circle', () => {
    const { container } = render(
      <YourCircleRow people={[]} variant={variant} />,
    );
    expect(container.innerHTML).toBe('');
  });
});

describe('the sheet', () => {
  it('puts the stops second, after Likes it, each with its season', async () => {
    const kai = {
      ...person('kai', 'stopped', 'low'),
      stopped: { after: false, season: 2 },
    };
    render(<YourCircleRow people={[...FOUR, kai]} variant="line" />);
    fireEvent.click(within(circle()).getByRole('button'));
    const sheet = await screen.findByRole('dialog', {
      name: 'Your circle · The Bear',
    });
    expect(
      within(sheet)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([
      'Likes it',
      'Stopped',
      'Watching',
      'Finished',
      'Wants to watch',
    ]);
    expect(within(sheet).getByText('Stopped in S2')).toBeTruthy();
    expect(within(sheet).getByText('Stopped in season 2')).toBeTruthy();
  });

  it('opens from "+N in your circle": everyone, grouped by state, each row their profile; ✕ closes it', async () => {
    render(<YourCircleRow people={FOUR} variant="line" />);
    fireEvent.click(within(circle()).getByRole('button'));

    const sheet = await screen.findByRole('dialog', {
      name: 'Your circle · The Bear',
    });
    expect(
      within(sheet)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Likes it', 'Watching', 'Finished', 'Wants to watch']);
    const rows = within(sheet).getAllByRole('listitem');
    expect(rows.map((row) => row.getAttribute('data-person'))).toEqual([
      'sable',
      'ellis',
      'piper',
      'olu',
    ]);
    const piper = rows[2] as HTMLElement;
    expect(
      within(piper).getByRole('link', { name: 'piper' }).getAttribute('href'),
    ).toBe('/u/piper');
    expect(piper.textContent).toContain('61 shared series');
    expect(piper.textContent).toContain('High match');
    expect(piper.textContent).toContain('Finished');
    // everyone here is followed: no Follow button
    expect(within(sheet).queryByRole('button', { name: /follow/i })).toBeNull();

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
