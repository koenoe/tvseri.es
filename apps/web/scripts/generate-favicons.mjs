/**
 * Generates every app's `tv.` icon set from the drawings in
 * apps/web/design/logo (“tv.” on the #1c2223 tile, cyan #0ff full stop):
 *
 * - Web (`apps/web/src/app`): `icon.svg`, `favicon.ico` (16 + 32), `apple-icon.png` (180)
 * - Dashboard (`apps/dashboard/public`): `icon.svg`, `favicon.ico` (16 + 32),
 *   `logo192.png`, `logo512.png`
 * - iOS (`apps/ios` AppIcon.appiconset): `AppIcon-1024.png` (square, opaque)
 * - Extension (`apps/extension/icons` + `dev-icons`):
 *   - `active`: white `tv` + cyan `#0ff` dot (connected / store / extensions page)
 *   - `idle`: muted off-white `#8f9899` `tv.` (not connected / disabled)
 *   - `dev-icons`: the same tiles inside a `#ff0080` dev border
 *
 * Re-run after the logo spec changes:
 *
 *   node apps/web/scripts/generate-favicons.mjs
 *
 * Rasterises with sharp, which Next already brings in (resolved through
 * `next`), and packs the ICO with png-to-ico.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import pngToIco from 'png-to-ico';

const root = path.resolve(import.meta.dirname, '../../..');
const source = path.join(root, 'apps/web/design/logo');
const webTarget = path.join(root, 'apps/web/src/app');
const dashboardTarget = path.join(root, 'apps/dashboard/public');
const extensionIcons = path.join(root, 'apps/extension/icons');
const extensionDevIcons = path.join(root, 'apps/extension/dev-icons');

const fromNext = createRequire(
  createRequire(import.meta.url).resolve('next/package.json'),
);
const sharp = fromNext('sharp');

const read = (name) => readFileSync(path.join(source, name), 'utf8');

/**
 * The spec files draw with `currentColor` and a `color` style for previews;
 * a favicon has no CSS context, so the glyph is painted white directly.
 */
function standalone(svg) {
  return svg
    .replace(/ class="[^"]*"/, '')
    .replace(/ aria-hidden="true"/, '')
    .replace(/ style="color: #fff;"/, '')
    .replace('fill="currentColor"', 'fill="#fff"')
    .trim();
}

/** Extension `idle` (not connected): disabled off-white `tv.` on the tile. */
const IDLE_INK = '#8f9899';
function disabledVariant(svg) {
  return svg
    .replace('fill="#fff"', `fill="${IDLE_INK}"`)
    .replace(' fill="#0ff"', '');
}

/** Extension dev icons: the same tile inside a 3-unit `#ff0080` dev border. */
function devVariant(svg) {
  return svg.replace(
    '<rect width="32" height="32" rx="7.0" fill="#1c2223"/>',
    '<rect width="32" height="32" rx="7" fill="#ff0080"/><rect x="3" y="3" width="26" height="26" rx="4" fill="#1c2223"/>',
  );
}

/** Rendered at 4× the target size, then downsampled. */
function png(svg, size) {
  const drawn = Number(/ width="([\d.]+)"/.exec(svg)?.[1] ?? size);
  return sharp(Buffer.from(svg), { density: (72 * 4 * size) / drawn })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const fav16 = standalone(read('favicon-16.svg'))
  // the 16px source draws on a 32 viewBox at width/height 16
  .replace('width="16" height="16"', 'width="32" height="32"');
const fav32 = standalone(read('favicon-32.svg'));
// App icons (apple-touch-icon, PWA manifest, iOS AppIcon) stay square and
// opaque: iOS and launchers mask corners themselves and paint alpha black.
const appSquare = standalone(read('apple-icon-180.svg')).replace(
  ' rx="40"',
  '',
);
const opaquePng = async (svg, size) =>
  sharp(await png(svg, size))
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();
const ico = await pngToIco([await png(fav16, 16), await png(fav32, 32)]);

// Web
writeFileSync(path.join(webTarget, 'icon.svg'), `${fav32}\n`);
writeFileSync(path.join(webTarget, 'favicon.ico'), ico);
writeFileSync(
  path.join(webTarget, 'apple-icon.png'),
  await opaquePng(appSquare, 180),
);

// Dashboard
writeFileSync(path.join(dashboardTarget, 'icon.svg'), `${fav32}\n`);
writeFileSync(path.join(dashboardTarget, 'favicon.ico'), ico);
writeFileSync(
  path.join(dashboardTarget, 'logo192.png'),
  await opaquePng(appSquare, 192),
);
writeFileSync(
  path.join(dashboardTarget, 'logo512.png'),
  await opaquePng(appSquare, 512),
);

// iOS
const iosIcon = path.join(
  root,
  'apps/ios/App/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png',
);
writeFileSync(iosIcon, await opaquePng(appSquare, 1024));

// Extension
const extActive = fav32.replace('rx="7.0"', 'rx="7"');
const extIdle = disabledVariant(extActive);
const extDevActive = devVariant(fav32);
const extDevIdle = disabledVariant(extDevActive);

writeFileSync(path.join(extensionIcons, 'active.svg'), `${extActive}\n`);
writeFileSync(path.join(extensionIcons, 'idle.svg'), `${extIdle}\n`);
for (const size of [16, 32, 48, 128]) {
  writeFileSync(
    path.join(extensionIcons, `active-${size}.png`),
    await png(extActive, size),
  );
  writeFileSync(
    path.join(extensionIcons, `idle-${size}.png`),
    await png(extIdle, size),
  );
  writeFileSync(
    path.join(extensionDevIcons, `active-${size}.png`),
    await png(extDevActive, size),
  );
  writeFileSync(
    path.join(extensionDevIcons, `idle-${size}.png`),
    await png(extDevIdle, size),
  );
}

console.log('Web icons written to', webTarget);
console.log('Dashboard icons written to', dashboardTarget);
console.log('iOS icon written to', iosIcon);
console.log(
  'Extension icons written to',
  extensionIcons,
  'and',
  extensionDevIcons,
);
