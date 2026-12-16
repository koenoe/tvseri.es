/**
 * How it works' words around the drawing, the site's dialog and the
 * native app's sheet alike (`lib/connections/howItWorks.ts`). Apart from
 * the drawing's data, which loads only when the dialog opens.
 */
export const HOW_IT_WORKS = {
  caption:
    'Encrypted with a key held in AWS KMS (AES-256-GCM, tied to your account and the service). Only the sync job can decrypt it.',
  /** The repository link's words: the address, as the footer's */
  repo: 'github.com/koenoe/tvseri.es',
  title: 'How it works',
} as const;
