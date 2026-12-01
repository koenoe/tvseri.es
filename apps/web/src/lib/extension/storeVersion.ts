/** The listing's Details row: "Version", then the published version */
const VERSION_ROW = />Version<\/div>\s*<div[^>]*>\s*(\d+(?:\.\d+){1,3})\s*</;

/** The version the Chrome Web Store serves, read from its listing page; null when unread */
export const storeVersionOf = (html: string): string | null =>
  VERSION_ROW.exec(html)?.[1] ?? null;
