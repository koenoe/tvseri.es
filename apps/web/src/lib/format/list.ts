const AND_LIST = new Intl.ListFormat('en-GB', {
  style: 'long',
  type: 'conjunction',
});

/** "Netflix, Hulu and Max": the site's one way to word a list of names */
export const andList = (names: ReadonlyArray<string>): string =>
  AND_LIST.format(names);
