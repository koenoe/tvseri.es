/**
 * A table's own entry for a slug: never one inherited from `Object.prototype`
 * (`constructor`, `__proto__`, `toString`...)
 */
export const ownEntry = <T>(
  table: Readonly<Record<string, T>>,
  slug: string,
): T | undefined => (Object.hasOwn(table, slug) ? table[slug] : undefined);
