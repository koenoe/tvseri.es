/** A decade landing's words, for the web's landing and the app's answer */
export const DECADE_COPY = {
  /** The landscape's name (no heading of its own: its label) */
  landscape: 'The decade by attention',
  missed: 'Missed by most',
  missedSubtitle: 'Rated as well, seen by a fraction',
  /** The hero's line on how the landscape is sized: a phone's ranked list, the wider treemap */
  sizedBy: {
    phone: 'By votes',
    wide: 'Sized by how many people rated them',
  },
} as const;

type Decade = Readonly<{ from: number; label: string; to: number }>;

/** The hero's years: "2010 to 2019" */
export const decadeYears = ({ from, to }: Decade) => `${from} to ${to}`;

export const decadeEnd = ({ label }: Decade) => `That’s the ${label}`;
