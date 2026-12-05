// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { calendarGlyph } from '@/components/ui/icon/glyphs';
import CaptionFacts from './CaptionFacts';
import PosterCaption from './PosterCaption';

describe('PosterCaption', () => {
  it('stacks the title and its lines 4px apart', () => {
    const { container } = render(
      <PosterCaption title="Severance">
        <CaptionFacts facts={[{ text: '2022' }]} />
      </PosterCaption>,
    );
    expect(container.firstElementChild?.className).toContain('gap-1');
    expect(screen.getByText('Severance').className).toContain('truncate');
  });

  it('draws no title row without a title', () => {
    const { container } = render(
      <PosterCaption>
        <CaptionFacts facts={[{ text: '2022' }]} />
      </PosterCaption>,
    );
    expect(container.firstElementChild?.children).toHaveLength(1);
  });
});

describe('CaptionFacts', () => {
  it('stays one 20px line that drops a fact whole and stacks upwards', () => {
    const { container } = render(
      <CaptionFacts facts={[{ text: 'one' }, { text: 'two' }]} />,
    );
    const line = container.firstElementChild;
    expect(line?.className).toContain('h-5');
    expect(line?.className).toContain('overflow-clip');
    // upwards, so a dropped fact's box stays inside the tile
    expect(line?.className).toContain('flex-wrap-reverse');
  });

  it('keeps its 20px line with nothing to say', () => {
    const { container } = render(<CaptionFacts facts={[{ text: '' }]} />);
    expect(container.firstElementChild?.className).toContain('h-5');
    expect(container.firstElementChild?.children).toHaveLength(0);
  });

  it('swaps in a fact’s narrow words on a line too narrow for its own, by the line’s width', () => {
    const { container, rerender } = render(
      <CaptionFacts
        facts={[
          {
            narrow: { below: 155, text: 'Fri Dec 18' },
            text: 'All 10 out Fri Dec 18',
          },
        ]}
      />,
    );
    const line = container.firstElementChild;
    expect(line?.className).toContain('@container');
    const [long, narrow] = [...(line?.firstElementChild?.children ?? [])];
    expect(long?.textContent).toBe('All 10 out Fri Dec 18');
    expect(long?.className).toContain('@max-[155px]:hidden');
    expect(narrow?.textContent).toBe('Fri Dec 18');
    expect(narrow?.className).toContain('@min-[155px]:hidden');
    // a line with no narrow words is no container: other captions are as they were
    rerender(<CaptionFacts facts={[{ text: '2022' }]} />);
    expect(container.firstElementChild?.className).not.toContain('@container');
  });

  it('draws a glyph only for a fact that has one', () => {
    const { container } = render(
      <CaptionFacts
        facts={[{ glyph: calendarGlyph, text: '2022' }, { text: 'plain' }]}
      />,
    );
    const facts = container.firstElementChild?.children;
    expect(facts?.[0]?.querySelector('svg')).not.toBeNull();
    expect(facts?.[1]?.querySelector('svg')).toBeNull();
  });

  it('ends the first fact on the poster edge beside a code badge, no other', () => {
    const { container } = render(
      <CaptionFacts
        code="S01E08"
        facts={[{ text: '11 to go' }, { text: 'later' }]}
      />,
    );
    const [badge, first, second] = [
      ...(container.firstElementChild?.children ?? []),
    ];
    expect(badge?.textContent).toBe('S01E08');
    expect(first?.className).toContain('ml-auto');
    expect(second?.className).not.toContain('ml-auto');
  });

  it('puts no end-aligned fact in a line without a code', () => {
    const { container } = render(<CaptionFacts facts={[{ text: 'a' }]} />);
    expect(container.firstElementChild?.children[0]?.className).not.toContain(
      'ml-auto',
    );
  });
});
