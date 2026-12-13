'use client';

import type {
  AppWelcome,
  AppWelcomeTile,
  ConnectionService,
  WatchProvider,
} from '@tvseri.es/schemas';
import { useMemo, useState } from 'react';
import AppTile from '@/components/brand/AppTile';
import { APP_NAMES } from '@/components/brand/appNames';
import ButtonLink from '@/components/ui/button/ButtonLink';
import CopyButton from '@/components/ui/button/CopyButton';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import ExpandButton, {
  type ExpandLayout,
} from '@/components/ui/fold/ExpandButton';
import {
  externalGlyph,
  laptopGlyph,
  plugGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import { connectOrder, primaryAction } from '@/lib/welcome/flow';

import type { WelcomeDevice } from '../../_data/loadWelcome';
import { useTiles } from '../../_lib/TilesContext';
import ActionBar from '../ActionBar';
import { NARROW_COLUMN } from '../layout';
import ProfileRail from '../ProfileRail';
import StepHead from '../StepHead';
import type { StepNav } from '../Welcome';

const MORE_LAYOUT: ExpandLayout = {
  button:
    'mx-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white/8 px-4 text-body-sm font-medium text-white/80 transition-colors hover:bg-white/14 hover:text-white',
  chevron: 13,
};

function ServiceCard({ service }: Readonly<{ service: ConnectionService }>) {
  const name = APP_NAMES[service];
  const href = `/settings/connected-apps?app=${service}`;
  const label = fill(WELCOME_COPY.history.connectLabel, { service: name });
  const rowClass = cn(
    CARD_SURFACE,
    'flex items-center justify-between gap-4 px-4 py-3.5',
  );
  return (
    <div className={rowClass}>
      <div className="flex min-w-0 items-center gap-3.5">
        <AppTile app={service} size="row" />
        <span className="truncate text-body font-medium text-white">
          {name}
        </span>
      </div>
      <ButtonLink
        aria-label={label}
        href={href}
        icon={plugGlyph}
        rel="noopener noreferrer"
        size="sm"
        target="_blank"
        variant="tonal"
      >
        {WELCOME_COPY.history.connect}
      </ButtonLink>
    </div>
  );
}

type Props = Readonly<{
  device: WelcomeDevice;
  nav: StepNav;
  picked: ReadonlyArray<WatchProvider>;
  welcome: AppWelcome;
}>;

/**
 * Step 5 (Bring in the rest): on desktop Chromium, offers the picked syncable
 * services first (at least three, the rest behind "More services · n"); on
 * phones and other browsers, explains how to connect on a computer with a
 * copyable link.
 */
export default function HistoryStep({ device, nav, picked, welcome }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { known, states } = useTiles();
  const { lead, more } = useMemo(() => connectOrder(picked), [picked]);
  const pickedTiles = useMemo<ReadonlyArray<AppWelcomeTile>>(() => {
    const list: AppWelcomeTile[] = [];
    for (const tile of known.values()) {
      if (states.get(tile.seriesId) ?? tile.state) {
        list.push(tile);
      }
    }
    return list;
  }, [known, states]);
  const shown = expanded ? [...lead, ...more] : lead;
  const isChromium = device === 'chromium';

  const body = isChromium
    ? WELCOME_COPY.history.body
    : WELCOME_COPY.history.laterBody;
  const moreLabel = expanded
    ? WELCOME_COPY.history.fewer
    : fill(WELCOME_COPY.history.more, { n: more.length });
  const toggleMore = () => setExpanded((value) => !value);

  const computer = WELCOME_COPY.history.computer;
  const browser =
    device === 'phone' ? computer.browserPhone : computer.browserAny;
  const computerBody = fill(computer.body, { browser });
  const linkUrl = `https://www.tvseri.es${welcome.history.link.path}`;
  const computerCardClass = cn(
    CARD_SURFACE,
    CARD_PAD,
    'flex flex-col items-start gap-4',
  );
  const actionLabel = primaryAction({
    count: 0,
    last: nav.last,
    step: 'history',
  });

  return (
    <main className={NARROW_COLUMN}>
      <StepHead body={body} title={welcome.history.title} />
      {isChromium ? (
        <div className="flex flex-col gap-3">
          {shown.map((service) => (
            <ServiceCard key={service} service={service} />
          ))}
          {more.length > 0 ? (
            <div className="pt-2 flex justify-center">
              <ExpandButton
                label={moreLabel}
                layout={MORE_LAYOUT}
                onClick={toggleMore}
                open={expanded}
              />
            </div>
          ) : null}
        </div>
      ) : (
        <div className={computerCardClass}>
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-12 bg-white/8 text-white/80">
              <Icon glyph={laptopGlyph} size={20} />
            </span>
            <h2 className="text-title-3 text-white">{computer.title}</h2>
          </div>
          <p className="text-body-sm text-white/75">{computerBody}</p>
          <p className="text-caption text-white/60">{computer.waits}</p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <CopyButton copied={computer.copied} text={linkUrl}>
              {computer.copy}
            </CopyButton>
            <ButtonLink
              href={welcome.history.link.path}
              icon={externalGlyph}
              size="md"
              variant="quiet"
            >
              Connected apps
            </ButtonLink>
          </div>
        </div>
      )}
      {pickedTiles.length > 0 ? (
        <section className="flex flex-col gap-3 pt-2">
          <h2 className="text-overline text-white/60 tabular-nums uppercase">
            {`On your profile so far · ${pickedTiles.length}`}
          </h2>
          <ProfileRail tiles={pickedTiles} />
        </section>
      ) : null}
      <ActionBar
        label={actionLabel}
        last={nav.last}
        onBack={nav.back}
        onPrimary={nav.forward}
      />
    </main>
  );
}
