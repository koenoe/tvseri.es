/** Where are they set?'s words: the picture's chip and the show's link name */

/** The chip on the picture: "Set in Baltimore" */
export const setIn = (place: string) => `Set in ${place}`;

/** A show's link name: "The Wire, set in Baltimore" */
export const setInLabel = (title: string, place: string) =>
  `${title}, set in ${place}`;
