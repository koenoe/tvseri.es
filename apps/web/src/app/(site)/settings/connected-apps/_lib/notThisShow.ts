/** “Task” isn’t Task (2025): the service's title, then the show it is not */
export const notThisShowLine = (serviceTitle: string, show: string): string =>
  `“${serviceTitle}” isn’t ${show}`;

/** Under the list's heading: what remembering does */
export const notThisShowLede = (service: string): string =>
  `${service} titles that later syncs won’t match to these series.`;
