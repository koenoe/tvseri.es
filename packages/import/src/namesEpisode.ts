/** A row without a show or an episode is never kept for review as a nameless show */
export const namesEpisode = (
  row: Readonly<{ title: string; episode: string | number }>,
) => row.title.trim() !== '' && String(row.episode).trim() !== '';
