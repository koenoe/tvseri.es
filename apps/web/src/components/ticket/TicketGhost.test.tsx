// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import TicketGhost from './TicketGhost';

describe('TicketGhost', () => {
  // The bar doesn't shrink, so a narrow rule on its line left the 75px bar
  // sticking out of a phone's ticket (the profile scrolled sideways)
  it('narrows the watchlist tag’s bar itself to the glyph, as the real tag drops its word', () => {
    const { container } = render(<TicketGhost onWatchlist />);
    const bar = container.querySelector('.w-\\[75px\\]');
    expect(bar).not.toBeNull();
    expect(bar?.classList).toContain('shrink-0');
    expect(bar?.classList).toContain('@max-[180px]:w-3.5');
    // its line has no width of its own to disagree with the bar
    expect(
      Array.from(bar?.parentElement?.classList ?? []).filter((name) =>
        /(^|:)w-/.test(name),
      ),
    ).toEqual([]);
  });

  it('has no tag ghost off the watchlist', () => {
    const { container } = render(<TicketGhost onWatchlist={false} />);
    expect(container.querySelector('.w-\\[75px\\]')).toBeNull();
  });
});
