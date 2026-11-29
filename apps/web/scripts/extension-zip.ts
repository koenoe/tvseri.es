/**
 * `--dev` (the `dev` script) writes apps/extension/dev-build/, the copy
 * that talks to localhost:3000. `--store` writes the Chrome Web Store's
 * upload (no manifest key) to apps/extension/store-build/; the
 * extension-publish workflow uploads it when the manifest's version changes.
 *
 *   node apps/web/scripts/extension-zip.ts --dev | --store
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import {
  buildStoreZip,
  DEV_FOLDER,
  STORE_FOLDER,
  writeDevExtension,
} from '../src/lib/extension/extensionZip.ts';

const extension = path.resolve(import.meta.dirname, '../../extension');

if (process.argv.includes('--store')) {
  const store = buildStoreZip(extension);
  const folder = path.join(extension, STORE_FOLDER);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, store.fileName), store.bytes);
  console.log(`Wrote apps/extension/${STORE_FOLDER}/${store.fileName}`);
} else if (process.argv.includes('--dev')) {
  writeDevExtension(extension, path.join(extension, DEV_FOLDER));
  console.log(
    `Wrote apps/extension/${DEV_FOLDER} (the extension for localhost:3000)`,
  );
} else {
  console.error(
    'Usage: node apps/web/scripts/extension-zip.ts --dev | --store',
  );
  process.exit(1);
}
