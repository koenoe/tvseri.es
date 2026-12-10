import type { LanguageName } from '../languageName';

/** A language landing's words, for the web's landing and the app's answer */
export const LANGUAGE_COPY = {
  /** The script switch's group label */
  scripts: 'Show titles in',
  start: 'Start here',
  startSubtitle: 'Most rated',
  written: 'Titles as they were written',
} as const;

export const languageTitles = ({ english }: LanguageName) =>
  ({
    end: `That’s ${english}`,
    wall: `More in ${english}`,
  }) as const;
