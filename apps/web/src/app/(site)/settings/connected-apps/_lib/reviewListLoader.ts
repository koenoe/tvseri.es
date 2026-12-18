import { createLoader } from '@/lib/lazy/createLoader';

/** To review's entries: fetched as the browser idles where there are any (`ReviewAhead`) */
export const reviewListLoader = createLoader(
  () => import('../_components/ReviewList'),
);
