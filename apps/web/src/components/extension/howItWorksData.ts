/**
 * The two How it works drawings as data: across on a computer, top to bottom
 * on a tablet or a phone. Each part carries its build step (`s0`–`s6` in
 * drawing.module.css); cyan marks the path only the sync job takes.
 */

import type { ConnectionService } from '@tvseri.es/schemas';

export type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * The watch history on the service: the box with logos in place of lines,
 * the same in both drawings (and the native app's). Disney+ is left out:
 * it syncs only when the member presses Sync now.
 */
export const SERVICE_BOX = {
  line: 'on the service',
  /** Two balanced rows of three, BBC iPlayer third in the first */
  logos: ['netflix', 'prime', 'bbc', 'hbomax', 'paramount', 'appletv'],
  title: 'Watch history',
} as const satisfies Readonly<{
  line: string;
  logos: ReadonlyArray<Exclude<ConnectionService, 'disney'>>;
  title: string;
}>;

export type Icon = 'browser' | 'api' | 'key' | 'database' | 'lock' | 'history';

/** A dashed box around where each part runs */
export type Zone = Readonly<{
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  sub?: string;
}>;

export type Arrow = Readonly<{ step: Step; d: string; cyan?: boolean }>;

export type DrawingNode = Readonly<{
  step: Step;
  icon: Icon;
  x: number;
  y: number;
  width: number;
  title: string;
  lines: readonly string[];
  /** The sync job: the only part that can decrypt */
  accent?: boolean;
}>;

/**
 * A label on an arrow. `x` and `width` stay strings as drawn, decimals and
 * all, so the markup doesn't change; `cx` centres the text.
 */
export type Pill = Readonly<{
  step: Step;
  x: string;
  y: number;
  width: string;
  cx: number;
  lines: readonly string[];
  cyan?: boolean;
}>;

export type Layout = Readonly<{
  /** Marker id prefix, unique per drawing */
  markers: string;
  viewBox: string;
  zones: readonly Zone[];
  arrows: readonly Arrow[];
  nodes: readonly DrawingNode[];
  /** Where the watch history on the service sits, with its logos */
  service: Readonly<{ x: number; y: number; width: number }>;
  pills: readonly Pill[];
}>;

const BROWSER = 'YOUR BROWSER';
const AWS = 'TVSERI.ES · AWS';
const LONDON = 'eu-west-2 (London)';
const SERVICE = 'THE SERVICE';

export const ACROSS_LAYOUT: Layout = {
  arrows: [
    { d: 'M146 190 L242 190', step: 1 },
    { d: 'M390 172 L450 96', step: 2 },
    { d: 'M390 208 L450 208', step: 3 },
    { d: 'M622 214 L714 214 L714 314', step: 4 },
    { cyan: true, d: 'M770 314 L770 74 L624 74', step: 4 },
    { cyan: true, d: 'M792 340 L882 340', step: 5 },
    { d: 'M884 368 L794 368', step: 6 },
    { d: 'M636 350 L392 350', step: 6 },
  ],
  markers: 'pdm',
  nodes: [
    {
      icon: 'browser',
      lines: ['+ extension', 'on Connect'],
      step: 0,
      title: 'Your browser',
      width: 130,
      x: 16,
      y: 156,
    },
    {
      icon: 'api',
      lines: ['checks it works', 'encrypts it'],
      step: 1,
      title: 'tvseri.es API',
      width: 146,
      x: 244,
      y: 156,
    },
    {
      icon: 'key',
      lines: ['envelope encryption', 'tied to you + the service'],
      step: 2,
      title: 'AWS KMS',
      width: 170,
      x: 452,
      y: 40,
    },
    {
      icon: 'database',
      lines: [
        'encrypted at rest',
        'AES-256-GCM ciphertext',
        '+ wrapped data key',
      ],
      step: 3,
      title: 'Database',
      width: 170,
      x: 452,
      y: 172,
    },
    {
      accent: true,
      icon: 'lock',
      lines: ['nightly or Sync now', 'only it can decrypt'],
      step: 4,
      title: 'Sync job',
      width: 156,
      x: 636,
      y: 316,
    },
    {
      icon: 'history',
      lines: ['on tvseri.es', 'tagged by service'],
      step: 6,
      title: 'Your history',
      width: 146,
      x: 244,
      y: 316,
    },
  ],
  pills: [
    {
      cx: 195,
      lines: ['HTTPS (TLS)', 'one-time code'],
      step: 1,
      width: '87.4',
      x: '151.3',
      y: 172,
    },
    {
      cx: 419,
      lines: ['new data key'],
      step: 2,
      width: '84.0',
      x: '377.0',
      y: 124,
    },
    {
      cx: 419,
      lines: ['stores it'],
      step: 3,
      width: '58.0',
      x: '390.0',
      y: 198,
    },
    {
      cx: 714,
      lines: ['after Connect', 'then again'],
      step: 4,
      width: '86',
      x: '671',
      y: 250,
    },
    {
      cx: 770,
      cyan: true,
      lines: ['decrypt', 'only here'],
      step: 4,
      width: '81.6',
      x: '729.2',
      y: 152,
    },
    {
      cx: 837,
      cyan: true,
      lines: ['reads'],
      step: 5,
      width: '41.0',
      x: '816.5',
      y: 330,
    },
    {
      cx: 839,
      lines: ['episodes'],
      step: 6,
      width: '58.4',
      x: '809.8',
      y: 358,
    },
    {
      cx: 513,
      lines: ['marks episodes watched'],
      step: 6,
      width: '139.6',
      x: '443.2',
      y: 340,
    },
  ],
  service: { width: 116, x: 884, y: 280 },
  viewBox: '0 0 1020 420',
  zones: [
    { height: 404, label: BROWSER, width: 152, x: 8, y: 8 },
    { height: 404, label: AWS, sub: LONDON, width: 630, x: 180, y: 8 },
    { height: 404, label: SERVICE, width: 182, x: 830, y: 8 },
  ],
};

export const DOWN_LAYOUT: Layout = {
  arrows: [
    { d: 'M179 96 L179 188', step: 1 },
    { d: 'M140 266 L100 302', step: 3 },
    { d: 'M220 266 L262 302', step: 2 },
    { d: 'M60 404 L60 508 L94 508', step: 4 },
    { cyan: true, d: 'M264 508 L300 508 L300 396', step: 4 },
    { d: 'M120 550 L120 616', step: 6 },
    { cyan: true, d: 'M240 550 L240 774', step: 5 },
  ],
  markers: 'ppm',
  nodes: [
    {
      icon: 'browser',
      lines: ['+ extension'],
      step: 0,
      title: 'Your browser',
      width: 166,
      x: 96,
      y: 36,
    },
    {
      icon: 'api',
      lines: ['checks it works', 'encrypts it'],
      step: 1,
      title: 'tvseri.es API',
      width: 166,
      x: 96,
      y: 190,
    },
    {
      icon: 'key',
      lines: ['envelope encryption', 'tied to you', '+ the service'],
      step: 2,
      title: 'AWS KMS',
      width: 165,
      x: 183,
      y: 304,
    },
    {
      icon: 'database',
      lines: ['encrypted at rest', 'AES-256-GCM', '+ wrapped data key'],
      step: 3,
      title: 'Database',
      width: 165,
      x: 10,
      y: 304,
    },
    {
      accent: true,
      icon: 'lock',
      lines: ['nightly or Sync now', 'only it can decrypt'],
      step: 4,
      title: 'Sync job',
      width: 166,
      x: 96,
      y: 474,
    },
    {
      icon: 'history',
      lines: ['on tvseri.es'],
      step: 6,
      title: 'Your history',
      width: 165,
      x: 10,
      y: 618,
    },
  ],
  pills: [
    {
      cx: 179,
      lines: ['HTTPS (TLS)', 'one-time code'],
      step: 1,
      width: '87.4',
      x: '135.3',
      y: 116,
    },
    {
      cx: 120,
      lines: ['stores it'],
      step: 3,
      width: '58.0',
      x: '91.0',
      y: 270,
    },
    {
      cx: 248,
      lines: ['new data key'],
      step: 2,
      width: '84.0',
      x: '206.0',
      y: 270,
    },
    {
      cx: 60,
      lines: ['after Connect', 'then again'],
      step: 4,
      width: '86',
      x: '17',
      y: 432,
    },
    {
      cx: 300,
      cyan: true,
      lines: ['decrypt'],
      step: 4,
      width: '75.8',
      x: '262.1',
      y: 444,
    },
    {
      cx: 120,
      lines: ['marks watched'],
      step: 6,
      width: '87.4',
      x: '76.3',
      y: 570,
    },
    {
      cx: 240,
      cyan: true,
      lines: ['reads history'],
      step: 5,
      width: '87.4',
      x: '196.3',
      y: 712,
    },
  ],
  service: { width: 165, x: 183, y: 776 },
  viewBox: '0 0 358 926',
  zones: [
    { height: 114, label: BROWSER, width: 350, x: 4, y: 4 },
    { height: 556, label: AWS, sub: LONDON, width: 350, x: 4, y: 150 },
    { height: 184, label: SERVICE, width: 350, x: 4, y: 738 },
  ],
};
