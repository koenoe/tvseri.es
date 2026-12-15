// @vitest-environment node
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { APP_TILES } from '@/components/brand/appTiles';

import { STAGE_MARKS, type StageApp } from './stageMarks';

/** Each tile's ink (`APP_TILES`'s class, as a colour: an image can't take `currentColor`); Plex draws its own */
const INK: Readonly<Record<StageApp, string | null>> = {
  appletv: '#f5f5f7',
  bbc: '#ff4c98',
  disney: '#fff',
  netflix: '#e50914',
  paramount: '#fff',
  plex: null,
  prime: '#fff',
};

/** The brand's own component as a standalone file */
function markFile(app: StageApp): string {
  const markup = renderToStaticMarkup(
    createElement(APP_TILES[app].Logo, { className: '' }),
  )
    .replace(' aria-hidden="true"', '')
    .replace(' class=""', '')
    .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const ink = INK[app];
  return `${ink ? markup.replaceAll('currentColor', ink) : markup}\n`;
}

/** Each element with its attributes in order: what Biome's formatting of the files (`biome.json`'s html) leaves alone */
const shape = (svg: string) =>
  [...svg.matchAll(/<(\w+)([^>]*)>/g)].map(([, tag, attributes = '']) =>
    [
      tag,
      ...[...attributes.matchAll(/[\w:-]+="[^"]*"/g)].map(String).sort(),
    ].join(' '),
  );

describe('the setup stage’s mark files', () => {
  // `UPDATE_MARKS=1 vitest run src/components/setup/stageMarks.test.ts` rewrites them
  it.each(Object.keys(STAGE_MARKS) as StageApp[])(
    '%s is its brand component’s mark',
    (app) => {
      const path = join(import.meta.dirname, 'marks', `${app}.svg`);
      if (process.env.UPDATE_MARKS) {
        writeFileSync(path, markFile(app));
      }
      expect(shape(readFileSync(path, 'utf8'))).toEqual(shape(markFile(app)));
    },
  );
});
