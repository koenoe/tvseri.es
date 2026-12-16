import type { User } from '@tvseri.es/schemas';

/** Who a sign-in signs in: what the session's subject carries */
export type SignedIn = Pick<User, 'id' | 'role'>;
