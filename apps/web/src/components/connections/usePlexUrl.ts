'use client';

import { useRef, useState, useTransition } from 'react';

import { showToast } from '@/components/ui/toast/showToast';
import { revealPlexUrl } from '@/lib/connections/actions';
import { PLEX_ERROR_TEXT } from '@/lib/connections/plexCopy';
import { PLEX_WORDS } from '@/lib/connections/plexWords';

/**
 * The webhook URL, fetched only when the viewer asks (Show, Copy) and kept in
 * this tab's memory after that; never in the page's HTML or RSC payload.
 * `shown` is the full URL while revealed, else null (the field draws dots).
 */
export default function usePlexUrl() {
  const [url, setUrl] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [pending, startTransition] = useTransition();
  // The fetch in flight, so Show and Copy pressed together share one call
  const inFlight = useRef<Promise<string | null> | null>(null);

  const fetchUrl = (): Promise<string | null> => {
    inFlight.current ??= revealPlexUrl()
      .then((result) => {
        if (!result.ok) {
          const title =
            result.error === 'failed'
              ? PLEX_WORDS.url.loadFailed
              : PLEX_ERROR_TEXT[result.error];
          showToast({ title, tone: 'error' });
          return null;
        }
        setUrl(result.data.url);
        return result.data.url;
      })
      .finally(() => {
        inFlight.current = null;
      });
    return inFlight.current;
  };

  const show = (fresh: boolean) => {
    setRevealed(true);
    if (url && !fresh) {
      return;
    }
    startTransition(async () => {
      const value = await fetchUrl();
      if (!value) {
        setRevealed(false);
      }
    });
  };

  const toggle = () => (revealed ? setRevealed(false) : show(false));

  /** The URL for Copy (`CopyButton` writes and confirms it); null when it couldn't load */
  const copy = async () => url ?? fetchUrl();

  /** After New URL: the old one is gone; show the new one. */
  const showFresh = () => {
    setUrl(null);
    show(true);
  };

  /** After Disconnect: nothing to show any more. */
  const forget = () => {
    setUrl(null);
    setRevealed(false);
  };

  const shown = revealed ? url : null;
  return { copy, forget, pending, showFresh, shown, toggle };
}
