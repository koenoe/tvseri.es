/**
 * TMDB's prose as paragraphs: a biography often comes with blank lines (or
 * single line breaks) between its parts, which the three-line clamp folds
 * away but a sheet with the whole text should keep
 */
export default function paragraphs(text: string): ReadonlyArray<string> {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
