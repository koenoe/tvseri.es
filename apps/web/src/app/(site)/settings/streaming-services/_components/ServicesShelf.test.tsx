// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { WatchProvider } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RowSyncProvider } from './RowSync';
import ServicesShelf from './ServicesShelf';

const NO_FACTS = Promise.resolve({});

const service = (id: number, name: string): WatchProvider => ({
  id,
  logo: `https://image.tmdb.org/t/p/w92/${id}.jpg`,
  logoPath: `/${id}.jpg`,
  name,
});
// Services that can't sync: their rows are as they always were (`RowSync`
// covers the ones that can, in ServicesEditor's tests)
const channel4 = service(103, 'Channel 4');
const itvx = service(41, 'ITVX');
const plex = service(538, 'Plex');

const renderShelf = (selected: ReadonlyArray<WatchProvider>) => {
  const onReorder = vi.fn();
  const onToggle = vi.fn();
  render(
    <RowSyncProvider
      browser="unsupported"
      facts={NO_FACTS}
      providers={[]}
      region="GB"
    >
      <ServicesShelf
        onReorder={onReorder}
        onToggle={onToggle}
        popularTitle="Popular in the United Kingdom"
        selected={selected}
      />
    </RowSyncProvider>,
  );
  return { onReorder, onToggle };
};

const live = () => document.querySelector('[aria-live="polite"]')?.textContent;

afterEach(cleanup);

describe('ServicesShelf', () => {
  it('lists the services in order', () => {
    renderShelf([channel4, itvx, plex]);
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
      'Channel 4, 1 of 3',
      'ITVX, 2 of 3',
      'Plex, 3 of 3',
    ]);
    expect(screen.getByText('Drag to reorder')).toBeTruthy();
  });

  it('the Move menu offers only the moves that apply and saves the new order', () => {
    const { onReorder } = renderShelf([channel4, itvx, plex]);
    fireEvent.click(screen.getByRole('button', { name: 'Move Plex, 3 of 3' }));
    const items = screen
      .getAllByRole('menuitem')
      .map((item) => item.textContent);
    expect(items).toEqual(['Move to top', 'Move up']);

    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to top' }));
    expect(onReorder).toHaveBeenCalledWith([plex.id, channel4.id, itvx.id]);
    expect(live()).toBe('Plex moved from 3 to 1 of 3.');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('× removes the service, reads it out and moves focus to the next row’s ×', () => {
    const { onToggle } = renderShelf([channel4, itvx, plex]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove ITVX' }));
    expect(onToggle).toHaveBeenCalledWith(itvx);
    expect(live()).toBe('ITVX removed. 2 services.');
    expect(document.activeElement?.getAttribute('aria-label')).toBe(
      'Remove Plex',
    );
  });

  it('one service has nothing to order; none points down to Popular', () => {
    renderShelf([channel4]);
    expect(
      screen.getByText(/Where to watch shows this one on every series/),
    ).toBeTruthy();
    cleanup();
    renderShelf([]);
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByText('Popular in the United Kingdom')).toBeTruthy();
  });

  it('Space on a row picks it up and shows the keys; Escape puts it back', () => {
    renderShelf([channel4, itvx]);
    const row = screen.getByRole('listitem', { name: 'ITVX, 2 of 2' });
    fireEvent.keyDown(row, { key: ' ' });
    expect(live()).toBe('ITVX picked up, 2 of 2.');
    expect(screen.getByText('ITVX picked up.')).toBeTruthy();
    fireEvent.keyDown(row, { key: 'Escape' });
    expect(live()).toBe('ITVX back at 2 of 2.');
    expect(screen.queryByText('ITVX picked up.')).toBeNull();
  });
});
