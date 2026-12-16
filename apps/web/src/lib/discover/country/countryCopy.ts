import type { CountryNames } from '../countryNames';

/** "New from": first aired in this many years */
export const COUNTRY_NEW_YEARS = 3;

/** A country landing's words, for the web's landing and the app's answer */
export const COUNTRY_COPY = {
  freshSubtitle: `First aired in the last ${COUNTRY_NEW_YEARS} years`,
  madeFor: 'Made for',
  madeForSwitch: 'Broadcaster',
  /** Where to start words the weekend pick its own way here */
  startKickers: { weekend: 'One weekend' },
} as const;

/** "New from"'s title without a name: the shell's */
export const COUNTRY_FRESH_SHELL = 'New';

/** "New from the United Kingdom"; the phone's takes the short prose name */
export const newFrom = (name: string) => `New from ${name}`;

export const countryTitles = ({
  name,
  prose,
  proseShort,
}: Pick<CountryNames, 'name' | 'prose' | 'proseShort'>) =>
  ({
    best: `Best from ${name}`,
    end: `That’s ${name}`,
    endPhone: `That’s ${prose}`,
    fresh: newFrom(name),
    freshPhone: newFrom(proseShort),
  }) as const;

/** The hero's language line: "Mostly in Korean"; null when it's unknown */
export const mostlyIn = (languageName: string) =>
  languageName ? `Mostly in ${languageName}` : null;
