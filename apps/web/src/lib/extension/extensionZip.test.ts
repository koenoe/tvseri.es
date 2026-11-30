import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { buildStoreZip, DEV_FOLDER, writeDevExtension } from './extensionZip';

const REAL_EXTENSION = fileURLToPath(
  new URL('../../../../extension', import.meta.url),
);

/** A folder shaped like apps/extension */
function extensionFolder(
  version: string,
  manifest: Readonly<Record<string, unknown>> = {},
): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'extension-'));
  writeFileSync(
    path.join(dir, 'manifest.json'),
    JSON.stringify({ key: 'MIIB', name: 'tvseri.es', version, ...manifest }),
  );
  writeFileSync(path.join(dir, 'popup.js'), 'console.log(1);');
  writeFileSync(path.join(dir, 'README.md'), '# How to develop it');
  mkdirSync(path.join(dir, 'fonts'));
  writeFileSync(path.join(dir, 'fonts', 'Inter-OFL.txt'), 'licence');
  mkdirSync(path.join(dir, 'icons', 'services'), { recursive: true });
  writeFileSync(path.join(dir, 'icons', 'services', 'bbc.svg'), '<svg/>');
  writeFileSync(path.join(dir, '.DS_Store'), 'finder');
  mkdirSync(path.join(dir, DEV_FOLDER));
  writeFileSync(path.join(dir, DEV_FOLDER, 'manifest.json'), '{}');
  mkdirSync(path.join(dir, 'dev-icons'));
  writeFileSync(path.join(dir, 'dev-icons', 'idle-16.png'), 'pink ring');
  return dir;
}

describe('buildStoreZip', () => {
  it('names the zip after the manifest’s version', () => {
    expect(buildStoreZip(extensionFolder('0.4.1')).fileName).toBe(
      'tvseries-extension-0.4.1-store.zip',
    );
  });

  it('holds every file at the zip’s root without the key, no dev copy, no docs: the store gives its own', () => {
    const files = unzipSync(buildStoreZip(extensionFolder('0.1.0')).bytes);
    expect(Object.keys(files).sort()).toEqual([
      'fonts/Inter-OFL.txt',
      'icons/services/bbc.svg',
      'manifest.json',
      'popup.js',
    ]);
    expect(
      JSON.parse(strFromU8(files['manifest.json'] ?? new Uint8Array())),
    ).toEqual({ name: 'tvseri.es', version: '0.1.0' });
  });

  it('names no local server anywhere in the real extension’s shipped manifest', () => {
    const { bytes } = buildStoreZip(REAL_EXTENSION);
    const manifest = strFromU8(
      unzipSync(bytes)['manifest.json'] ?? new Uint8Array(),
    );
    expect(manifest).toContain('https://www.tvseri.es/*');
    expect(manifest).not.toMatch(/localhost|127\.0\.0\.1/);
  });

  it('names no local server in any shipped script or page', () => {
    const files = unzipSync(buildStoreZip(REAL_EXTENSION).bytes);
    const code = Object.entries(files).filter(([name]) =>
      /\.(js|html|json)$/.test(name),
    );
    expect(code.length).toBeGreaterThan(3);
    for (const [name, bytes] of code) {
      expect(strFromU8(bytes), name).not.toMatch(/localhost|127\.0\.0\.1/);
    }
  });

  it('is the same bytes for the same files, so a rebuild changes nothing', () => {
    const dir = extensionFolder('0.1.0');
    expect(buildStoreZip(dir).bytes).toEqual(buildStoreZip(dir).bytes);
  });
});

describe('writeDevExtension', () => {
  const devCopy = () => {
    const out = path.join(mkdtempSync(path.join(tmpdir(), 'dev-')), DEV_FOLDER);
    writeDevExtension(REAL_EXTENSION, out);
    return out;
  };

  it('targets localhost:3000 only: it answers, and posts to, no other site', () => {
    const manifest = JSON.parse(
      readFileSync(path.join(devCopy(), 'manifest.json'), 'utf8'),
    );
    expect(manifest.externally_connectable.matches).toEqual([
      'http://localhost:3000/*',
    ]);
    expect(manifest.host_permissions).toContain('http://localhost:3000/*');
    expect(JSON.stringify(manifest)).not.toContain('tvseri.es/*');
    // The same key: the id the site messages
    expect(manifest.key).toMatch(/^MIIB/);
  });

  it('links against localhost, and still knows it isn’t www.tvseri.es', async () => {
    const { allowedOrigin, PRODUCTION_ORIGIN, SITE_ORIGIN } = (await import(
      pathToFileURL(path.join(devCopy(), 'origins.js')).href
    )) as Readonly<{
      allowedOrigin: (origin: string) => boolean;
      PRODUCTION_ORIGIN: string;
      SITE_ORIGIN: string;
    }>;
    expect(SITE_ORIGIN).toBe('http://localhost:3000');
    expect(PRODUCTION_ORIGIN).toBe('https://www.tvseri.es');
    expect(allowedOrigin('http://localhost:3000')).toBe(true);
    expect(allowedOrigin('https://www.tvseri.es')).toBe(false);
  });

  it('wears the pink-ringed toolbar icons, so it never passes for the store’s install', () => {
    const out = devCopy();
    for (const variant of ['active', 'idle']) {
      for (const size of [16, 32, 48, 128]) {
        const icon = `${variant}-${size}.png`;
        expect(readFileSync(path.join(out, 'icons', icon))).toEqual(
          readFileSync(path.join(REAL_EXTENSION, 'dev-icons', icon)),
        );
        expect(readFileSync(path.join(out, 'icons', icon))).not.toEqual(
          readFileSync(path.join(REAL_EXTENSION, 'icons', icon)),
        );
      }
    }
    expect(existsSync(path.join(out, 'dev-icons'))).toBe(false);
  });

  it('carries every other file as is, and starts clean each time', () => {
    const out = devCopy();
    writeFileSync(path.join(out, 'stale.js'), 'old');
    writeDevExtension(REAL_EXTENSION, out);
    expect(existsSync(path.join(out, 'stale.js'))).toBe(false);
    expect(readFileSync(path.join(out, 'popup.js'), 'utf8')).toBe(
      readFileSync(path.join(REAL_EXTENSION, 'popup.js'), 'utf8'),
    );
  });

  it('refuses a source whose site line it can’t find', () => {
    const dir = extensionFolder('0.1.0');
    writeFileSync(path.join(dir, 'origins.js'), 'export const X = 1;');
    expect(() => writeDevExtension(dir, path.join(dir, DEV_FOLDER))).toThrow(
      /SITE_ORIGIN/,
    );
  });
});
