'use client';

import type { AppWelcomeTop } from '@tvseri.es/schemas';
import { useCallback, useState } from 'react';

import type { Art } from '../_components/Ground';

const artOf = (top: AppWelcomeTop | null): Art | null =>
  top ? { color: top.backdropColor, image: top.backdrop } : null;

/**
 * Today's top series (the services step's pill) and the art behind the
 * stage: the top's backdrop until a step shows its own focused series. A new
 * answer from the server (a refresh) starts both again.
 */
export default function useStageArt(serverTop: AppWelcomeTop | null) {
  const [top, setTop] = useState(serverTop);
  const [art, setArt] = useState<Art | null>(() => artOf(serverTop));
  const [drawn, setDrawn] = useState(serverTop);
  if (serverTop !== drawn) {
    setDrawn(serverTop);
    setTop(serverTop);
    setArt(artOf(serverTop));
  }
  const changeTop = useCallback((fresh: AppWelcomeTop | null) => {
    setTop(fresh);
    setArt(artOf(fresh));
  }, []);
  return { art, changeTop, setArt, top };
}
