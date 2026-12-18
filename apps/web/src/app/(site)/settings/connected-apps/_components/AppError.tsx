'use client';

import { catchError, type ErrorInfo } from 'next/error';
import { type ReactNode, useCallback, useTransition } from 'react';

import AppTile from '@/components/brand/AppTile';
import { APP_NAMES } from '@/components/brand/appNames';
import { GhostBox } from '@/components/connections/pass/PassGhosts';
import PassPlace from '@/components/connections/pass/PassPlace';
import { ROW_BOX } from '@/components/connections/pass/RowGhost';
import { didNotLoad } from '@/components/ui/error/unavailableCopy';
import { TryAgain } from '@/components/ui/failed/FailedCard';
import { ROW_TRY_AGAIN } from '@/components/ui/row/rowFailedLook';
import type { AppBrand } from '@/lib/connections/services';

/** An app whose read failed, in one line as high as its row */
export function FailedApp({
  action,
  app,
}: Readonly<{ action: ReactNode; app: AppBrand }>) {
  const title = didNotLoad(APP_NAMES[app]);
  return (
    <div className={ROW_BOX} role="alert">
      <AppTile app={app} size="row" />
      <p className="min-w-0 flex-1 text-body-sm font-medium">{title}</p>
      {action}
    </div>
  );
}

type Props = Readonly<{
  app: AppBrand;
  /** A pass in the stack: the line takes its head's place there */
  pass: boolean;
}>;

function AppError({
  app,
  pass,
  retry,
}: Props & Readonly<{ retry: () => void }>) {
  const [retrying, startRetry] = useTransition();
  const onRetry = useCallback(() => startRetry(retry), [retry]);
  const action = (
    <TryAgain look={ROW_TRY_AGAIN} onClick={onRetry} pending={retrying} />
  );
  const line = <FailedApp action={action} app={app} />;
  return pass ? (
    <PassPlace ghost id={app}>
      <GhostBox>{line}</GhostBox>
    </PassPlace>
  ) : (
    line
  );
}

function AppErrorFallback(props: Props, { retry }: ErrorInfo) {
  return <AppError {...props} retry={retry} />;
}

/** One app's card failing as it's drawn: said in its own place */
const AppErrorBoundary = catchError(AppErrorFallback);

export default AppErrorBoundary;
