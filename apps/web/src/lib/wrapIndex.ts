/** Any index onto a loop of `count` items (past the last wraps to the first); 0 without items */
export default function wrapIndex(index: number, count: number): number {
  if (count <= 0) {
    return 0;
  }
  return ((index % count) + count) % count;
}
