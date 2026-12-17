/**
 * The extension's words on Connected apps, said once: the rail's card,
 * the extension's note in the welcome and each service's actions.
 */
export const EXTENSION_WORDS = {
  installed: (version: string) => `Installed · ${version}`,
  name: 'Chrome extension',
  needsChrome: 'Needs Chrome on a computer',
  notInstalled: 'Not installed',
  open: 'Open the extension',
  update: 'Update the extension',
} as const;

/**
 * What the extension is needed for: a Connect, or a manual-sync service's
 * Sync now (Disney+), which goes through it each time
 */
export type ExtensionVerb = 'connect' | 'sync';

/** Why the action waits, while the extension can't take it */
export const waitingReasons = (verb: ExtensionVerb, name: string) =>
  verb === 'connect'
    ? {
        missing: 'Add the extension to Chrome first, then connect here.',
        outdated: `This version of the extension can’t connect ${name} yet. Update it first.`,
      }
    : {
        missing: 'Add the extension to Chrome first, then sync here.',
        outdated: `This version of the extension can’t sync ${name} yet. Update it first.`,
      };

/**
 * The rail's card in a browser that can't run it (P, `passes-spec` §4.1):
 * already on the page to open there, so nothing waits in the welcome.
 * `browser`: the welcome's "With Chrome on a computer" and the rest.
 */
export const computerHereBody = (browser: string) =>
  `${browser}, open this page and connect Netflix, Prime Video and the rest. Every episode you’ve watched comes in, with its date.`;
