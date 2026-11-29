import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import PageDotsGhost from './PageDotsGhost';

const scales = (html: string) =>
  [
    ...html.matchAll(
      /<span class="([^"]*)"(?: style="scale:([^"]*)")?><\/span>/g,
    ),
  ].map(([, classes, scale]) =>
    classes?.includes('w-6') ? 'pill' : (scale ?? '').trim(),
  );

describe('PageDotsGhost', () => {
  it('draws the pill first, then the other dots', () => {
    const html = renderToStaticMarkup(<PageDotsGhost count={3} fill="ghost" />);
    expect(scales(html)).toEqual(['pill', '1', '1']);
    expect(html.match(/ghost/g)).toHaveLength(3);
  });

  it('past eight, the window PageDots shows: its far end shrunk', () => {
    const html = renderToStaticMarkup(
      <PageDotsGhost count={10} fill="ghost" />,
    );
    expect(scales(html)).toEqual([
      'pill',
      '1',
      '1',
      '1',
      '1',
      '1',
      '0.75',
      '0.5',
    ]);
  });
});
