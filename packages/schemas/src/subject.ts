import {
  createSubjects,
  type SubjectPayload,
} from '@openauthjs/openauth/subject';
import * as v from 'valibot';
import { RoleSchema } from './user';

export const subjects = createSubjects({
  user: v.object({
    id: v.string(),
    role: RoleSchema,
    /**
     * When the member signed in (epoch seconds), kept through every refresh,
     * for what asks for a recent sign-in (adding a passkey). Optional:
     * tokens from before it have none, which counts as not recent.
     */
    signedInAt: v.optional(v.number()),
  }),
});

export type Subject = SubjectPayload<typeof subjects>;
