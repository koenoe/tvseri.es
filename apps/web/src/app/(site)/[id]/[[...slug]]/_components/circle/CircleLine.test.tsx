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

import CircleCardRow from './CircleCardRow';
import CircleLine from './CircleLine';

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
  person('mara', 'loves'),
  person('tom', 'watching', 'very-high'),
  person('ines', 'finished', 'high'),
  person('olu', 'wants', 'medium'),
];

const circle = () => screen.getByRole('group', { name: 'Your circle' });

/** The element (or an ancestor) is hidden at a width by its class */
const hiddenOn = (element: Element, width: 'phone' | 'desktop') => {
  const hide = width === 'phone' ? 'max-md:hidden' : 'md:hidden';
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.classList.contains(hide)) {
      return true;
    }
  }
  return false;
};

describe.each([
  ['the line', CircleLine],
  ['the card’s row', CircleCardRow],
])('%s', (_, Component) => {
  it('names the closest matches with what they do, each linking to their profile', () => {
    render(<Component people={FOUR} />);
    const mara = within(circle()).getByRole('link', { name: 'mara' });
    expect(mara.getAttribute('href')).toBe('/u/mara');
    expect(within(circle()).getByRole('link', { name: 'tom' })).toBeTruthy();
    expect(circle().textContent).toContain('mara, Super match, loves it');
    expect(circle().textContent).toContain(
      'tom, Very high match, is watching it',
    );
    // ines and olu are in the +N
    expect(within(circle()).queryByRole('link', { name: 'ines' })).toBeNull();
  });

  it('names one person on a phone, two on desktop; the +N counts the rest', () => {
    render(<Component people={FOUR} />);
    const tom = within(circle()).getByRole('link', { name: 'tom' });
    expect(hiddenOn(tom, 'phone')).toBe(true);
    expect(hiddenOn(tom, 'desktop')).toBe(false);
    const opener = within(circle()).getByRole('button');
    expect(opener.getAttribute('aria-haspopup')).toBe('dialog');
    const counts = [...opener.querySelectorAll('span span')];
    const phone = counts.find((count) => !hiddenOn(count, 'phone'));
    const desktop = counts.find((count) => !hiddenOn(count, 'desktop'));
    expect(phone?.textContent).toBe('+3');
    expect(desktop?.textContent).toBe('+2');
    expect(opener.textContent).toContain('in your circle');
  });

  it('has no opener where everyone is named', () => {
    render(
      <Component
        people={[person('mara', 'loves'), person('tom', 'watching')]}
      />,
    );
    // two people: both named on desktop, "+1" on a phone
    expect(hiddenOn(within(circle()).getByRole('button'), 'desktop')).toBe(
      true,
    );
    cleanup();
    render(<Component people={[person('mara', 'loves')]} />);
    expect(within(circle()).queryByRole('button')).toBeNull();
  });

  it('draws nothing for an empty circle', () => {
    const { container } = render(<Component people={[]} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('the sheet', () => {
  it('opens from "+N in your circle": everyone, grouped by state, each row their profile; ✕ closes it', async () => {
    render(<CircleLine people={FOUR} />);
    fireEvent.click(within(circle()).getByRole('button'));

    const sheet = await screen.findByRole('dialog', {
      name: 'Your circle · The Bear',
    });
    expect(
      within(sheet)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Loves it', 'Watching', 'Finished', 'Wants to watch']);
    const rows = within(sheet).getAllByRole('listitem');
    expect(rows.map((row) => row.getAttribute('data-person'))).toEqual([
      'mara',
      'tom',
      'ines',
      'olu',
    ]);
    const ines = rows[2] as HTMLElement;
    expect(
      within(ines).getByRole('link', { name: 'ines' }).getAttribute('href'),
    ).toBe('/u/ines');
    expect(ines.textContent).toContain('61 shared series');
    expect(ines.textContent).toContain('High match');
    expect(ines.textContent).toContain('Finished');
    // everyone here is followed: no Follow button
    expect(within(sheet).queryByRole('button', { name: /follow/i })).toBeNull();

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
