/** The site's one way to word a list of names, the British way: no serial comma */
const listFormat = (type: 'conjunction' | 'disjunction') =>
  new Intl.ListFormat('en-GB', { style: 'long', type });

const AND_LIST = listFormat('conjunction');
const OR_LIST = listFormat('disjunction');

/** "Netflix, Hulu and Max" */
export const andList = (names: ReadonlyArray<string>): string =>
  AND_LIST.format(names);

/** "January, February or March" */
export const orList = (names: ReadonlyArray<string>): string =>
  OR_LIST.format(names);
