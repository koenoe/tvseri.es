/**
 * Reads each key once and shares the answer with every later asker; a
 * failed read (null) is forgotten so the next ask tries again.
 */
export function onceEach<T>(read: (key: string) => Promise<T | null>) {
  const reads = new Map<string, Promise<T | null>>();
  return {
    get(key: string): Promise<T | null> {
      const existing = reads.get(key);
      if (existing) {
        return existing;
      }
      const pending = read(key).then((value) => {
        if (value === null) {
          reads.delete(key);
        }
        return value;
      });
      reads.set(key, pending);
      return pending;
    },
  };
}
