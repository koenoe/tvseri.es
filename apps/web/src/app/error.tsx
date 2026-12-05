'use client';

import type { ErrorInfo } from 'next/error';

import AppErrorView from '@/components/ui/error/AppErrorView';

/**
 * At the root so it replaces the `(site)` layout; the root layout itself is
 * `global-error.tsx`.
 */
export default function ErrorPage({ error, retry }: ErrorInfo) {
  return <AppErrorView error={error} retry={retry} />;
}
