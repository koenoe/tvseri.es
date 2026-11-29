/**
 * Each dot's value text (`PageDots`' `labels`): its position and its name,
 * "3 of 10: Andor"
 */
export const dotLabels = (names: ReadonlyArray<string>) =>
  names.map((name, index) => `${index + 1} of ${names.length}: ${name}`);
