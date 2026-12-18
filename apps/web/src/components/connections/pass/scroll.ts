/** At once: what moves the page here has its own movement */
export const scrollToY = (top: number) =>
  window.scrollTo({ behavior: 'instant', left: window.scrollX, top });
