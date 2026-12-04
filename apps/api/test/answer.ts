import { OverviewSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { expect } from 'vitest';

/**
 * A response schema whose output is `T`. Typed by its `~types` rather than
 * `v.GenericSchema<unknown, T>`: the schemas package builds its schemas with
 * its own copy of valibot, and `T` isn't inferred across the two copies.
 */
export type AnswerSchema<T> = v.GenericSchema &
  Readonly<{ '~types'?: Readonly<{ output: T }> | undefined }>;

type Issue = Readonly<{
  issues?: ReadonlyArray<Issue> | undefined;
  message: string;
  path?: ReadonlyArray<Readonly<{ key: unknown }>> | undefined;
}>;

/** Every issue's path and message, a union's options' too (its own says only "Expected Object") */
const describeIssues = (issues: ReadonlyArray<Issue>): ReadonlyArray<string> =>
  issues.flatMap((issue) =>
    issue.issues
      ? describeIssues(issue.issues)
      : [
          `${(issue.path ?? []).map(({ key }) => String(key)).join('.')}: ${issue.message}`,
        ],
  );

/**
 * A response's body, held to its response schema when the request
 * succeeded: the schema accepts the body and gives back every key that was
 * sent, unchanged (a key the schema lacks would be stripped), so the schema
 * stays the wire's contract. Error bodies (and calls without a schema) pass
 * through unchecked.
 */
export const readAnswer = async <T = unknown>(
  response: Response,
  schema?: AnswerSchema<T>,
): Promise<T> => {
  const body: unknown = await response.json();
  if (!schema || !response.ok) {
    return body as T;
  }
  const result = v.safeParse(schema, body);
  if (!result.success) {
    throw new Error(
      `The answer doesn't match its schema:\n${describeIssues(result.issues).join('\n')}`,
    );
  }
  const parsed: T = result.output;
  expect(parsed).toMatchObject(body as object);
  return parsed;
};

/**
 * An overview answer (`/me/overview`, `/user/:id/overview`), held to
 * `OverviewSchema`; each test names the blocks it reads
 */
export const readOverview = (response: Response): Promise<unknown> =>
  readAnswer(response, OverviewSchema);
