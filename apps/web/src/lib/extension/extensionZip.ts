import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { strToU8, type Zippable, zipSync } from 'fflate';

/** A fixed date for every entry, so the same files always zip to the same bytes */
const MTIME = new Date('2026-01-01T00:00:00Z');

/**
 * The dev copy `pnpm dev` writes inside apps/extension: a visible name, so
 * macOS's folder picker shows it for Load unpacked
 */
export const DEV_FOLDER = 'dev-build';

/** Where `--store` writes the store's upload; never inside a zip */
export const STORE_FOLDER = 'store-build';

/**
 * The dev copy's toolbar icons (a pink ring), so it can't be mistaken for the
 * store's install beside it. Never in a zip: only the dev copy uses them.
 */
const DEV_ICONS_FOLDER = 'dev-icons';

/**
 * Sorted, `/`-separated, so the zip is stable. Without dotfiles, the dev copy
 * or the docs (the README is for developers, not the store)
 */
function filesIn(dir: string): ReadonlyArray<string> {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .flatMap((entry) => {
      if (!entry.isFile()) {
        return [];
      }
      const parts = path
        .relative(dir, path.join(entry.parentPath, entry.name))
        .split(path.sep);
      return parts[0] === DEV_FOLDER ||
        parts[0] === STORE_FOLDER ||
        parts[0] === DEV_ICONS_FOLDER ||
        parts.some((part) => part.startsWith('.')) ||
        entry.name.endsWith('.md')
        ? []
        : [parts.join('/')];
    })
    .sort();
}

type Zip = Readonly<{ bytes: Uint8Array; fileName: string }>;

/**
 * The Chrome Web Store's upload: every file at the zip's root, without the
 * manifest's `key`, which the store refuses (a listed extension gets the
 * store's id)
 */
export function buildStoreZip(dir: string): Zip {
  const text = readFileSync(path.join(dir, 'manifest.json'), 'utf8');
  const { key: _key, ...manifest } = JSON.parse(text) as Record<
    string,
    unknown
  >;
  if (typeof manifest.version !== 'string') {
    throw new Error('The extension’s manifest has no version');
  }
  const entries: Zippable = {};
  for (const file of filesIn(dir)) {
    const bytes =
      file === 'manifest.json'
        ? strToU8(`${JSON.stringify(manifest, null, 2)}\n`)
        : readFileSync(path.join(dir, file));
    entries[file] = [bytes, { level: 9, mtime: MTIME }];
  }
  return {
    bytes: zipSync(entries),
    fileName: `tvseries-extension-${manifest.version}-store.zip`,
  };
}

/** What origins.js says in the source, and what the dev copy says instead */
const SITE_LINE = 'export const SITE_ORIGIN = PRODUCTION_ORIGIN;';
const DEV_ORIGIN = 'http://localhost:3000';
const PRODUCTION_PATTERN = 'https://www.tvseri.es/*';
const DEV_PATTERN = `${DEV_ORIGIN}/*`;

type Manifest = Readonly<{
  externally_connectable?: Readonly<{ matches?: ReadonlyArray<string> }>;
  host_permissions?: ReadonlyArray<string>;
  name?: string;
}>;

const toDev = (patterns: ReadonlyArray<string> = []) =>
  patterns.map((pattern) =>
    pattern === PRODUCTION_PATTERN ? DEV_PATTERN : pattern,
  );

/**
 * Points at localhost:3000 and is renamed so it can't be mistaken for the
 * real one. The key stays: it fixes the id the site messages.
 */
function devManifest(manifest: Manifest): string {
  const dev = {
    ...manifest,
    externally_connectable: {
      ...manifest.externally_connectable,
      matches: toDev(manifest.externally_connectable?.matches),
    },
    host_permissions: toDev(manifest.host_permissions),
    name: `${manifest.name ?? 'tvseri.es'} (localhost)`,
  };
  return `${JSON.stringify(dev, null, 2)}\n`;
}

/** A toolbar icon's dev twin (`icons/idle-16.png` → `dev-icons/idle-16.png`) */
function devIconOf(file: string): string | null {
  const name = /^icons\/((?:active|idle)-\d+\.png)$/.exec(file)?.[1];
  return name ? `${DEV_ICONS_FOLDER}/${name}` : null;
}

/**
 * The unpacked copy a developer loads while `pnpm dev` runs. Written fresh
 * each time, so a file deleted from the source never lingers.
 */
export function writeDevExtension(dir: string, out: string): void {
  const origins = readFileSync(path.join(dir, 'origins.js'), 'utf8');
  if (origins.split(SITE_LINE).length !== 2) {
    throw new Error(
      `origins.js must hold "${SITE_LINE}" once: the dev copy rewrites that SITE_ORIGIN line`,
    );
  }
  const manifest = JSON.parse(
    readFileSync(path.join(dir, 'manifest.json'), 'utf8'),
  ) as Manifest;
  const rewritten: Readonly<Record<string, Uint8Array>> = {
    'manifest.json': strToU8(devManifest(manifest)),
    'origins.js': strToU8(
      origins.replace(SITE_LINE, `export const SITE_ORIGIN = '${DEV_ORIGIN}';`),
    ),
  };
  rmSync(out, { force: true, recursive: true });
  for (const file of filesIn(dir)) {
    const target = path.join(out, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(
      target,
      rewritten[file] ?? readFileSync(path.join(dir, devIconOf(file) ?? file)),
    );
  }
}
