import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { calendarGlyph } from '@/components/ui/icon/glyphs';

import MetaItem from './MetaItem';

describe('MetaItem', () => {
  // pink is 4.27:1 on the page's ground and 3.71:1 on a card, under AA for
  // a caption; the light pink is 5.40:1 and 4.68:1
  it('writes the pink tone in the light pink that reads AA on every ground', () => {
    const html = renderToStaticMarkup(
      <MetaItem icon={calendarGlyph} tone="pink">
        Series premiere · Nov 9
      </MetaItem>,
    );
    expect(html).toContain('text-pink-light');
    expect(html).not.toMatch(/text-pink(?!-light)/);
  });
});
