// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';
import StableOrder from './StableOrder';

const items = (ids: ReadonlyArray<string>) =>
  ids.map((id) => ({ id, node: <p key={id}>{id}</p> }));

const shown = () => screen.getAllByRole('paragraph').map((p) => p.textContent);

describe('StableOrder', () => {
  // A sync landing or a Disconnect refreshes the page: the card stays where
  // the viewer saw it until the next visit
  it('keeps the order it was first given while the viewer is on the page', () => {
    const { rerender } = render(
      <StableOrder items={items(['bbc', 'prime'])} />,
    );
    expect(shown()).toEqual(['bbc', 'prime']);
    rerender(<StableOrder items={items(['prime', 'bbc'])} />);
    expect(shown()).toEqual(['bbc', 'prime']);
  });

  it('still draws each item’s new content, and adds one it hadn’t seen at the end', () => {
    const { rerender } = render(
      <StableOrder items={items(['bbc', 'prime'])} />,
    );
    rerender(
      <StableOrder
        items={[
          { id: 'netflix', node: <p key="netflix">netflix</p> },
          { id: 'prime', node: <p key="prime">prime, synced</p> },
          { id: 'bbc', node: <p key="bbc">bbc</p> },
        ]}
      />,
    );
    expect(shown()).toEqual(['bbc', 'prime, synced', 'netflix']);
  });

  // "More you can connect": drawn where it was first, and only between cards
  const divider = (at: number, ids: ReadonlyArray<string>) => {
    const list: Array<{ between?: true; id: string; node: JSX.Element }> =
      items(ids);
    list.splice(at, 0, {
      between: true,
      id: 'more',
      node: <p key="more">more</p>,
    });
    return list;
  };

  it('holds a divider where it first was, though the next order puts it elsewhere', () => {
    const { rerender } = render(
      <StableOrder items={divider(1, ['bbc', 'hbomax'])} />,
    );
    expect(shown()).toEqual(['bbc', 'more', 'hbomax']);
    // a Disconnect with "also remove": bbc is now one to connect
    rerender(<StableOrder items={divider(0, ['bbc', 'hbomax'])} />);
    expect(shown()).toEqual(['bbc', 'more', 'hbomax']);
  });

  it('leaves out a divider with nothing on one side of it', () => {
    render(<StableOrder items={divider(0, ['bbc', 'hbomax'])} />);
    expect(shown()).toEqual(['bbc', 'hbomax']);
  });
});
