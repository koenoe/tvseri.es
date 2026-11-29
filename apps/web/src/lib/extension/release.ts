import manifest from '../../../../extension/manifest.json' with {
  type: 'json',
};

/**
 * The extension's current version, which /extension compares an installed
 * build with.
 * Server-only: client islands get it as a prop, so the manifest never ships.
 */
export const EXTENSION_VERSION: string = manifest.version;
