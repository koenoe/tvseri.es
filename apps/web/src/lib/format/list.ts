// Made on first use: building an Intl formatter loads its locale data,
// which every page that imports this module would pay on load
let andFormat: Intl.ListFormat | undefined;
let orFormat: Intl.ListFormat | undefined;

/** "Netflix, Hulu and Max": the site's one way to word a list of names (British: no serial comma) */
export const andList = (names: ReadonlyArray<string>): string => {
  andFormat ??= new Intl.ListFormat('en-GB', { type: 'conjunction' });
  return andFormat.format(names);
};

/** "January, February or March", worded as `andList` */
export const orList = (names: ReadonlyArray<string>): string => {
  orFormat ??= new Intl.ListFormat('en-GB', { type: 'disjunction' });
  return orFormat.format(names);
};
