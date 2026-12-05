/** Each dot's value text (`PageDots`' `labels`) */
export const dotLabels = (names: ReadonlyArray<string>) =>
  names.map((name, index) => `${index + 1} of ${names.length}: ${name}`);
