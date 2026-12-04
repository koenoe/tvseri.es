/** "Executive Producer" → "Executive producer": the site writes job titles in sentence case. */
export const sentenceCase = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
