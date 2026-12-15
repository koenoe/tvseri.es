/**
 * Reads each key once and shares the answer with every later asker; a
 * failed read (null) is forgotten so the next ask tries again. `clear`
 * starts over, and a read still in flight from before it can't put its
 * answer back.
 */
export function onceEach<T>(read: (key: string) => Promise<T | null>) {
  let reads = new Map<string, Promise<T | null>>();
  return {
    clear() {
      reads = new Map();
    },
    get(key: string): Promise<T | null> {
      const existing = reads.get(key);
      if (existing) {
        return existing;
      }
      const own = reads;
      const pending = read(key).then((value) => {
        if (value === null && own.get(key) === pending) {
          own.delete(key);
        }
        return value;
      });
      reads.set(key, pending);
      return pending;
    },
  };
}
