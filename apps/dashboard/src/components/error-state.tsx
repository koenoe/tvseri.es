import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { type ErrorComponentProps, useRouter } from '@tanstack/react-router';
import { useCallback } from 'react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { AuthUnavailableError, SessionEndedError } from '@/lib/auth-session';

function copyFor(error: unknown) {
  if (error instanceof AuthUnavailableError) {
    return {
      action: 'Try again',
      description: 'You are still signed in. Try again in a moment.',
      title: 'Can’t reach the sign-in service',
    };
  }
  if (error instanceof SessionEndedError) {
    return {
      action: 'Sign in',
      description: 'Sign in again to continue.',
      title: 'Your session has ended',
    };
  }
  return {
    action: 'Try again',
    description: 'This page could not be loaded.',
    title: 'Something went wrong',
  };
}

type ErrorCardProps = Readonly<{
  error: unknown;
  onRetry: () => void;
}>;

function ErrorCard({ error, onRetry }: ErrorCardProps) {
  const { action, description, title } = copyFor(error);
  return (
    <div className="flex min-h-[60svh] w-full flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm" role="alert">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={onRetry}>{action}</Button>
        </CardContent>
      </Card>
    </div>
  );
}

ErrorCard.displayName = 'ErrorCard';

/**
 * The router's error state. "Try again" re-runs the route (and the root's
 * sign-in check) and lets failed queries fetch again; after a session ended,
 * that same re-run sends the admin to sign in.
 */
export function ErrorState({ error }: ErrorComponentProps) {
  const router = useRouter();
  const queryErrorResetBoundary = useQueryErrorResetBoundary();

  const handleRetry = useCallback(() => {
    queryErrorResetBoundary.reset();
    void router.invalidate();
  }, [queryErrorResetBoundary, router]);

  return <ErrorCard error={error} onRetry={handleRetry} />;
}

ErrorState.displayName = 'ErrorState';

/**
 * A page's own query that failed (a 5xx, the network): the same card in place
 * of what it would have drawn, never its numbers read as zeros. Only auth
 * failures reach the router's error state (`throwOnError` in `main.tsx`), so
 * "Try again" here fetches the query again.
 *
 * @example
 * if (summary.isError) return <QueryErrorState query={summary} />;
 */
export function QueryErrorState({
  query,
}: Readonly<{ query: Readonly<{ error: unknown; refetch: () => unknown }> }>) {
  const { refetch } = query;
  const handleRetry = useCallback(() => {
    void refetch();
  }, [refetch]);
  return <ErrorCard error={query.error} onRetry={handleRetry} />;
}

QueryErrorState.displayName = 'QueryErrorState';
