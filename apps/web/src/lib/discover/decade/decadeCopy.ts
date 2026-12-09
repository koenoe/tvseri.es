/** A decade landing's words, for the web's landing and the app's answer */
export const DECADE_COPY = {
  missed: 'Missed by most',
  missedSubtitle: 'Rated as well, seen by a fraction',
} as const;

type Decade = Readonly<{ from: number; label: string; to: number }>;

/** The hero's years: "2010 to 2019" */
export const decadeYears = ({ from, to }: Decade) => `${from} to ${to}`;

export const decadeEnd = ({ label }: Decade) => `That’s the ${label}`;
