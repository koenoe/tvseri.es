/**
 * From 1280 an opened pass's panel is as high as what's in it, and sticks by
 * its head or its foot: which one, `pass.css` works out from what is written
 * here. The page scrolls; the column under it makes the room
 */
const HEIGHT = '--panel-h';
const START = '--panel-at';

/** The panel's page: how high it is, and how far down the column it starts */
export function setPanel(
  page: HTMLElement | null,
  { at, height }: Readonly<{ at: number; height: number }>,
): void {
  page?.style.setProperty(HEIGHT, `${height}px`);
  page?.style.setProperty(START, `${at}px`);
}

export const setColumn = (column: HTMLElement | null, room: number) =>
  column?.style.setProperty(HEIGHT, `${room}px`);

/**
 * The open panel as high as it is now. Its observer says so too, but only
 * after the commit that changed it: a block that holds its place
 * (`HoldsPlace`) has to measure where the panel ends up
 */
export function fitPanel(block: HTMLElement): void {
  const inner = block.closest<HTMLElement>('[data-pass-inner]');
  const page = inner?.closest<HTMLElement>('[data-pass-page]');
  if (inner && page) {
    const at = Number.parseFloat(page.style.getPropertyValue(START)) || 0;
    const height = inner.offsetHeight;
    setPanel(page, { at, height });
    setColumn(page.closest('[data-wallet-column]'), at + height);
  }
}
