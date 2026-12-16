/**
 * Where the region came from: the visitor's own location (the saved country
 * is the detected one, or none is saved) or a choice they made.
 */
export const regionSource = (
  region: string,
  detected: string | null,
): 'chosen' | 'detected' => (region === detected ? 'detected' : 'chosen');

export const regionSourceLine = (region: string, detected: string | null) =>
  `${
    regionSource(region, detected) === 'detected'
      ? 'Detected from your location'
      : 'Chosen by you'
  } · decides which services and release dates you see`;

export const hasMismatch = (region: string, detected: string | null) =>
  detected !== null && detected !== region;
