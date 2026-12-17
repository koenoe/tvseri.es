import 'server-only';

import type { AppConnectedApps } from '@tvseri.es/schemas';

import {
  ACROSS_LAYOUT,
  DOWN_LAYOUT,
  type Layout,
  SERVICE_BOX,
} from '@/components/extension/howItWorksData';
import { HOW_IT_WORKS } from '@/components/extension/howItWorksWords';
import { REPO_URL } from '@/lib/repoUrl';

/**
 * How it works in the native app: the web's drawing, word for word, except
 * where it names the extension or a browser. The app's Connect is its own
 * sign-in, linked by the member's account, never a one-time code. Read
 * from the web's drawing (`howItWorksData.ts`), so a word changed there
 * changes here; the geometry stays the app's, in the web's order.
 */

type AppHowItWorks = AppConnectedApps['howItWorks'];

/** The web's words the app says otherwise; every other word is the web's */
const APP_WORDS: Readonly<Record<string, string>> = {
  '+ extension': 'the service’s sign-in',
  'on Connect': 'on Done',
  'one-time code': 'your account',
  'YOUR BROWSER': 'THE APP',
  'Your browser': 'tvseri.es app',
};

const appWord = (word: string): string => APP_WORDS[word] ?? word;

const appLines = (lines: ReadonlyArray<string>) => lines.map(appWord);

const layoutOf = ({ nodes, pills, zones }: Layout) => ({
  nodes: nodes.map(({ accent, icon, lines, step, title }) => ({
    accent: accent === true,
    icon,
    lines: appLines(lines),
    step,
    title: appWord(title),
  })),
  pills: pills.map(({ cyan, lines, step }) => ({
    cyan: cyan === true,
    lines: appLines(lines),
    step,
  })),
  service: {
    line: SERVICE_BOX.line,
    logos: [...SERVICE_BOX.logos],
    title: SERVICE_BOX.title,
  },
  zones: zones.map(({ label, sub }) => ({
    label: appWord(label),
    sub: sub ?? null,
  })),
});

/** The drawing's name for VoiceOver: the web's, told for the app */
const LABEL =
  'How a sign-in moves: when you press Done, the tvseri.es app sends the service’s sign-in over HTTPS, with your account, to the tvseri.es API, which checks it works and encrypts it with a key held in AWS KMS (envelope encryption, AES-256-GCM, tied to your account and the service), storing it in a database in London. Only the sync job can decrypt it; after you connect, then every night, it reads your watch history on the service and marks episodes watched in your tvseri.es history.';

export const HOW_IT_WORKS_APP: AppHowItWorks = {
  across: layoutOf(ACROSS_LAYOUT),
  caption: HOW_IT_WORKS.caption,
  down: layoutOf(DOWN_LAYOUT),
  label: LABEL,
  open: HOW_IT_WORKS.title,
  repo: { label: HOW_IT_WORKS.repo, url: REPO_URL },
  title: HOW_IT_WORKS.title,
};
