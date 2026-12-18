import { appAsked } from '@/lib/connections/appNeedingYou';
import type { AppBrand } from '@/lib/connections/services';

/** The app the address names (`?app=`), as the browser has it now */
export const appInAddress = (): AppBrand | null =>
  appAsked(new URLSearchParams(window.location.search).get('app') ?? undefined);
