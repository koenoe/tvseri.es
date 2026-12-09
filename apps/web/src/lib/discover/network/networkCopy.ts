/** A network landing's titles, for the web's landing and the app's answer */
export const networkTitles = (name: string) =>
  ({
    best: `The best of ${name}`,
    end: `That’s ${name}`,
    originals: `${name} originals`,
    running: 'Still running',
  }) as const;
