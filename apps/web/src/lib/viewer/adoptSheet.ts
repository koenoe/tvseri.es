type SheetWindow = Window & Record<string, CSSStyleSheet | undefined>;

/**
 * Puts `css` in the sheet kept on the window under `key`, making it when there
 * is none: the pre-paint script makes it on a hard load where it applies, and a
 * client navigation rewrites it.
 */
export function adoptSheet(key: string, css: string): void {
  const target = window as unknown as SheetWindow;
  let sheet = target[key];
  if (!sheet) {
    if (!css) {
      return;
    }
    sheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    target[key] = sheet;
  }
  sheet.replaceSync(css);
}
