'use client';

import Button from '@/components/ui/button/Button';
import { historyGlyph } from '@/components/ui/icon/glyphs';
import { MD_BUTTON } from '@/lib/connections/appButtons';
import type {
  LinkedPlexCard,
  PlexPassView,
} from '@/lib/connections/plexPassView';
import ConfirmRow from '../ConfirmRow';
import SetupSteps from '../SetupSteps';
import type usePlexUrl from '../usePlexUrl';
import { PlexFix, PlexUrlField } from './PlexZone';
import { GROUP, LINE, ROW, TITLE } from './pageGroups';
import type { PlexActions } from './usePlexActions';

/** A fault on the page: the danger tint, as To review's */
const FAULT =
  'flex flex-col gap-0.5 rounded-16 bg-danger/8 px-4 py-3.5 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-danger)_14%,transparent)]';

const URL_HEAD = 'flex flex-col gap-3 py-4';
const FIX_GROUP = `${GROUP} flex flex-col py-4`;
const OVERLINE = 'text-overline text-white/80 uppercase';

/**
 * The URL on Plex's page: a refused one's fault and its fix (Create a new
 * URL, no question: the fault says it), else Your URL with its steps while
 * waiting, or with New URL (behind a confirm) once live
 */
export default function PlexUrlGroups({
  account,
  card,
  fault,
  kind,
  url,
}: Readonly<{
  account: PlexActions;
  card: LinkedPlexCard;
  /** The refused URL's line */
  fault: string;
  kind: PlexPassView['page']['url'];
  url: ReturnType<typeof usePlexUrl>;
}>) {
  const { actions } = card;
  const field = <PlexUrlField prefix={card.url.prefix} url={url} />;
  const regenTrigger = account.trigger('regen');
  return (
    <>
      {kind === 'fix' ? (
        <>
          <section className={FAULT}>
            <h3 className={TITLE}>{fault}</h3>
            <p className={LINE}>{actions.newUrl.message}</p>
          </section>
          <section className={FIX_GROUP}>
            <PlexFix
              fresh={false}
              label={actions.newUrl.confirm}
              onFix={account.fix}
              pending={account.pending}
              steps={card.steps}
            />
          </section>
        </>
      ) : (
        <section className={GROUP}>
          <div className={URL_HEAD}>
            <h3 className={OVERLINE}>{card.url.words.title}</h3>
            {field}
            {kind === 'steps' ? <SetupSteps lines={card.steps} /> : null}
          </div>
          {kind === 'new' && account.asking === 'regen' ? (
            // The row gives way to its confirm, whose question is its
            // message, so the warning reads once (as Disconnect's)
            <ConfirmRow
              confirm={actions.newUrl.confirm}
              onCancel={account.cancel}
              onConfirm={account.regen}
              pending={account.pending}
              tone="danger"
            >
              {actions.newUrl.message}
            </ConfirmRow>
          ) : kind === 'new' ? (
            <div className={ROW}>
              <div className="flex min-w-0 flex-1 flex-col">
                <h3 className={TITLE}>{actions.newUrl.label}</h3>
                <p className={LINE}>{actions.newUrl.message}</p>
              </div>
              <Button
                className={MD_BUTTON}
                icon={historyGlyph}
                onClick={account.askRegen}
                ref={regenTrigger}
                variant="tonal"
              >
                {actions.newUrl.label}
              </Button>
            </div>
          ) : null}
        </section>
      )}
    </>
  );
}
