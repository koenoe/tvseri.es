'use client';

import { useEffect } from 'react';

import whenIdle, { IDLE_PRELOAD } from '@/lib/lazy/whenIdle';
import { reviewListLoader } from '../_lib/reviewListLoader';

/** Fetches To review's entries once the browser idles, so a press finds them there */
export default function ReviewAhead() {
  useEffect(() => whenIdle(reviewListLoader.preload, IDLE_PRELOAD), []);
  return null;
}
