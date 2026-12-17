'use client';

import type { ReactNode } from 'react';

import FlashRing from '@/components/motion/FlashRing';
import Button from '@/components/ui/button/Button';
import { refreshGlyph } from '@/components/ui/icon/glyphs';
import { MD_BUTTON } from '@/lib/connections/appButtons';
import type { LinkedPlexCard, PlexZone } from '@/lib/connections/plexPassView';
import SetupSteps from '../SetupSteps';
import UrlField from '../UrlField';
import type usePlexUrl from '../usePlexUrl';
import LastLine from './LastLine';
import LiveZone from './LiveZone';
import { PassZone } from './Pass';
import PlexPauseRow from './PlexPauseRow';

type Url = ReturnType<typeof usePlexUrl>;

/** The URL field, on the pass or its page: masked until Show */
export function PlexUrlField({
  prefix,
  url,
}: Readonly<{ prefix: string; url: Url }>) {
  return (
    <UrlField
      connected={false}
      onCopy={url.copy}
      onToggle={url.toggle}
      pending={url.pending}
      prefix={prefix}
      url={url.shown}
    />
  );
}

/**
 * A refused URL's fix: Create a new URL, white, ringed once as it appears
 * (`passes-spec` §3), then the three steps, dimmed until there's a URL
 */
export function PlexFix({
  fresh,
  label,
  onFix,
  onRung,
  pending,
  steps,
}: Readonly<{
  /** The URL just turned refused: ring it */
  fresh: boolean;
  label: string;
  onFix: () => void;
  /** The ring played: not again */
  onRung?: () => void;
  pending: boolean;
  steps: ReadonlyArray<string>;
}>) {
  return (
    <>
      <span className="relative inline-flex self-start rounded-full">
        <Button
          className={MD_BUTTON}
          icon={refreshGlyph}
          onClick={onFix}
          pending={pending}
          variant="primary"
        >
          {label}
        </Button>
        {fresh ? (
          <FlashRing
            className="motion-reduce:hidden"
            delay={0.24}
            onDone={onRung}
          />
        ) : null}
      </span>
      <div className="mt-4 opacity-60">
        <SetupSteps lines={steps} />
      </div>
    </>
  );
}

/**
 * Plex's face under its head (`passes-spec` §1.1, §1.7): the URL and its
 * steps while waiting, the fix for a refused URL, the switch and the last
 * scrobble while paused, the last scrobble and the week while live. Null
 * for the head alone. A function, so the head knows when it is alone.
 */
export default function plexZoneBody({
  card,
  fix,
  fresh,
  onRung,
  paused,
  togglePause,
  url,
  zone,
}: Readonly<{
  card: LinkedPlexCard;
  fix: Readonly<{ onFix: () => void; pending: boolean }>;
  fresh: boolean;
  onRung: () => void;
  paused: boolean;
  togglePause: () => void;
  url: Url;
  zone: PlexZone;
}>): ReactNode {
  switch (zone) {
    case 'setup':
      return (
        <PassZone>
          <PlexUrlField prefix={card.url.prefix} url={url} />
          <div className="mt-4">
            <SetupSteps lines={card.steps} />
          </div>
        </PassZone>
      );
    case 'fix':
      return (
        <PassZone className="flex flex-col">
          <p className="mb-4 text-body-sm text-pretty text-white/85">
            {card.actions.newUrl.message}
          </p>
          <PlexFix
            fresh={fresh}
            label={card.actions.newUrl.confirm}
            onFix={fix.onFix}
            onRung={onRung}
            pending={fix.pending}
            steps={card.steps}
          />
        </PassZone>
      );
    case 'paused': {
      const last = card.lastWatched;
      return (
        <PassZone>
          <PlexPauseRow
            onToggle={togglePause}
            paused={paused}
            words={card.options.pause}
          />
          {last ? <LastLine className="mt-4" last={last} /> : null}
        </PassZone>
      );
    }
    case 'live':
      return card.lastWatched || card.week ? (
        <PassZone>
          <LiveZone last={card.lastWatched} week={card.week} />
        </PassZone>
      ) : null;
    default:
      return null;
  }
}
