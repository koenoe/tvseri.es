/**
 * A fake ULID-shaped id: `01STUB<NAME>` padded with zeros to 26 chars. A leaf
 * with no imports: the auth stub reads show/store.ts on plain Node, so nothing
 * it imports may reach the packages' extensionless imports.
 */
export const fakeId = (name: string): string =>
  `01STUB${name.toUpperCase()}`.padEnd(26, '0');
