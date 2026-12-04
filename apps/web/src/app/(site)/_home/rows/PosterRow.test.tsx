import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import PosterRow from './PosterRow';

describe('PosterRow (server markup)', () => {
  it('draws nothing, heading included, when it has no series', () => {
    const markup = renderToStaticMarkup(
      <PosterRow
        id="top-picks"
        items={[]}
        name="top-picks"
        title="Top Picks"
      />,
    );
    expect(markup).toBe('');
  });
});
