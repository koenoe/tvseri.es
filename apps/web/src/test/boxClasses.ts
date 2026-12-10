/**
 * An element's corner and padding utilities (`rounded-16`, `md:px-6`…),
 * sorted: a ghost built from its loaded block's own box has the same list.
 */
export default function boxClasses(element: Element | null): string[] {
  const classes = element?.getAttribute('class')?.split(/\s+/) ?? [];
  return classes
    .filter((name) => /^(?:[a-z-]+:)*(?:rounded|p[xytrbl]?)-/.test(name))
    .sort();
}
