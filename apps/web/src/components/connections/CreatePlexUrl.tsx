'use client';

import { useTransition } from 'react';

import Button from '@/components/ui/button/Button';
import { linkGlyph } from '@/components/ui/icon/glyphs';
import { showToast } from '@/components/ui/toast/showToast';
import { createPlexUrl } from '@/lib/connections/actions';
import { PRIMARY_BUTTON } from '@/lib/connections/appButtons';
import { PLEX_ERROR_TEXT } from '@/lib/connections/plexCopy';
import { PLEX_WORDS } from '@/lib/connections/plexWords';

export default function CreatePlexUrl() {
  const [pending, startTransition] = useTransition();
  const create = () =>
    startTransition(async () => {
      const result = await createPlexUrl();
      showToast(
        result.ok
          ? {
              title: PLEX_WORDS.create.toast,
            }
          : { title: PLEX_ERROR_TEXT[result.error], tone: 'error' },
      );
    });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        className={PRIMARY_BUTTON}
        icon={linkGlyph}
        onClick={create}
        pending={pending}
        variant="primary"
      >
        {PLEX_WORDS.create.label}
      </Button>
    </div>
  );
}
