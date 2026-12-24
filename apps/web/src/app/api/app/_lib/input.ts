import 'server-only';

import {
  type ConnectionService,
  ConnectionServiceSchema,
  type User,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { ViewerContext } from '@/auth/viewerContext';
import { ApiError } from '@/lib/api/client';

import { AppNotFound, AppRefusal } from './appRoute';

/** What a handler reads from its request; anything else is refused here */

/** `input` as the schema reads it, else a 400 `InvalidRequest` */
export function valid<Schema extends v.GenericSchema>(
  schema: Schema,
  input: unknown,
): v.InferOutput<Schema> {
  const parsed = v.safeParse(schema, input);
  if (!parsed.success) {
    throw new AppRefusal('InvalidRequest', 400);
  }
  return parsed.output;
}

/** The JSON body, else a 400 `InvalidRequest` */
export const bodyOf = async <Schema extends v.GenericSchema>(
  req: Request,
  schema: Schema,
): Promise<v.InferOutput<Schema>> =>
  valid(schema, await req.json().catch(() => null));

export type ServiceContext = Readonly<{
  params: Promise<{ service: string }>;
}>;

/** The path's `:service`; one that doesn't exist is a 404 */
export async function serviceOf({
  params,
}: ServiceContext): Promise<ConnectionService> {
  const { service } = await params;
  if (!v.is(ConnectionServiceSchema, service)) {
    throw new AppNotFound();
  }
  return service;
}

/**
 * The viewer's account. One the API doesn't find is a failed read, not a
 * sign-out: only its `AccountGone` says the account is gone.
 */
export async function memberOf(viewer: ViewerContext): Promise<User> {
  const user = await viewer.user();
  if (!user) {
    throw new ApiError(404, 'UserNotFound');
  }
  return user;
}
