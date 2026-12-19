// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { use } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { type FacePictures, FacePicturesContext } from './FacePicturesContext';
import LiveZone, { LiveZoneGhost } from './LiveZone';
import { PassFace } from './Pass';
import type { WalletSlot } from './WalletContext';

const now = Date.now();
const last = {
  at: { at: now, prefix: '', style: 'day-first' },
  backdrop: 'https://image.tmdb.org/t/p/w1280/bm.jpg',
  code: 'S07E03',
  episode: 3,
  episodeTitle: 'Hotel Reverie',
  heading: 'Last watched',
  logo: 'https://image.tmdb.org/t/p/w500/bm.png',
  poster: null,
  season: 7,
  seriesId: 42009,
  title: 'Black Mirror',
} as const;
const week = {
  label: 'Your week',
  marks: [now],
  title: 'Your week on Netflix',
};

/** The tile, its foot and the foot's boxes: what gives the face its size */
const boxes = (root: ParentNode) => {
  const zone = root.firstElementChild;
  const tile = zone?.firstElementChild;
  const foot = tile?.lastElementChild;
  const words = foot?.lastElementChild;
  return [zone, foot, words, ...(words?.children ?? [])].map(
    (box) => box?.className,
  );
};

const pictures = (root: ParentNode) =>
  [...root.querySelectorAll('img')].map(({ src }) => src);

describe('LiveZone', () => {
  it('names the series by its logo on its picture, with the episode and when', () => {
    const { container } = render(<LiveZone last={last} week={week} />);
    expect(screen.getByRole('img', { name: 'Black Mirror' })).toBeTruthy();
    expect(pictures(container)).toHaveLength(2);
    expect(screen.getByText('S07E03')).toBeTruthy();
    expect(screen.getByText('Hotel Reverie')).toBeTruthy();
    expect(screen.getByText('Last watched').parentElement?.textContent).toMatch(
      /^Last watched Today, \d\d:\d\d$/,
    );
  });

  it('writes the title without a logo, and stands without a picture', () => {
    const { container } = render(
      <LiveZone last={{ ...last, backdrop: null, logo: null }} week={week} />,
    );
    expect(screen.getByRole('heading').textContent).toBe('Black Mirror');
    expect(pictures(container)).toEqual([]);
  });

  it('leads to its series from an opened pass only', () => {
    const { rerender } = render(<LiveZone last={last} week={week} />);
    expect(screen.queryByRole('link')).toBeNull();
    rerender(<LiveZone last={last} opened week={week} />);
    expect(screen.getByRole('link', { name: 'Black Mirror' })).toBeTruthy();
  });

  it('says nothing has come yet without a row of empty days', () => {
    const none = { label: 'No episodes yet', marks: [], title: week.title };
    render(<LiveZone last={null} week={none} />);
    expect(screen.getByText('No episodes yet')).toBeTruthy();
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('shows the code alone when the episode has no name, and neither without both', () => {
    const { rerender } = render(
      <LiveZone last={{ ...last, episodeTitle: null }} week={null} />,
    );
    expect(screen.getByText('S07E03').parentElement?.childElementCount).toBe(1);
    rerender(
      <LiveZone
        last={{ ...last, code: null, episodeTitle: null }}
        week={null}
      />,
    );
    expect(screen.queryByText('S07E03')).toBeNull();
  });

  it('holds its pictures back under another pass, until the browser is idle', async () => {
    let idle = () => {};
    vi.stubGlobal('requestIdleCallback', (task: () => void) => {
      idle = task;
      return 1;
    });
    vi.stubGlobal('cancelIdleCallback', () => {});
    const { container } = render(
      <FacePicturesContext value="idle">
        <LiveZone last={last} week={week} />
      </FacePicturesContext>,
    );
    expect(pictures(container)).toEqual([]);
    act(() => idle());
    expect(pictures(container)).toHaveLength(2);
    vi.unstubAllGlobals();
  });

  it('has its pictures at once as its pass is about to open', () => {
    const face = (when: FacePictures) => (
      <FacePicturesContext value={when}>
        <LiveZone last={last} week={week} />
      </FacePicturesContext>
    );
    const { container, rerender } = render(face('never'));
    expect(pictures(container)).toEqual([]);
    rerender(face('now'));
    expect(pictures(container)).toHaveLength(2);
  });

  it.each([
    ['the last one, in view', { last: true }, 'now'],
    ['a covered one', {}, 'idle'],
    ['a covered one about to open', { seen: true }, 'now'],
    ['an opened one', { open: true }, 'now'],
    ['a covered one where nothing opens', { press: null }, 'never'],
    ['the one in view there', { last: true, press: null }, 'now'],
  ] as const)('%s: its pictures load %o', (_, facts, when) => {
    const Reads = () => <output>{use(FacePicturesContext)}</output>;
    const slot = {
      ...({ at: 0, last: false, open: false, press: () => {} } as const),
      ...facts,
    } as unknown as WalletSlot;
    render(
      <PassFace slot={slot}>
        <Reads />
      </PassFace>,
    );
    expect(screen.getByRole('status', { hidden: true }).textContent).toBe(when);
  });

  it('its ghost has the same boxes', () => {
    const real = render(<LiveZone last={last} week={week} />);
    const ghost = render(<LiveZoneGhost />);
    expect(boxes(ghost.container)).toEqual(boxes(real.container));
  });
});
