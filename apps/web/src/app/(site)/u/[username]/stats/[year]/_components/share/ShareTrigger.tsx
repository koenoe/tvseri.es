'use client';

import {
  type MouseEvent,
  type ReactNode,
  useState,
  useSyncExternalStore,
} from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import { PHONE } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';
import { profileRole } from '@/lib/viewer/profileRole';

import { liftIntoCard } from './liftIntoCard';
import type { ShareCard } from './shareCard';

/**
 * Loaded on first use (or hover, focus), so neither the panels nor the card
 * helpers (paths, file fetching) are in the first-load JS
 */
const dialog = createLoader(() =>
  import('./ShareDialog').then(({ default: Panel }) => ({ Panel })),
);
const sheet = createLoader(() =>
  import('./ShareSheet').then(({ default: Panel, prefetchStory }) => ({
    Panel,
    prefetchStory,
  })),
);

type ShareChunk =
  | NonNullable<ReturnType<typeof dialog.get>>
  | NonNullable<ReturnType<typeof sheet.get>>;

const subscribeNoop = () => () => {};
const getServerOwner = () => true;

/**
 * The phone sheet below `md`, the dialog from it, chosen when it is pressed
 * (one button for every width). The server renders the button's look
 * (`className`, `children`); this owns only the open state and drops the
 * button on the client whenever the viewer is not the profile owner. The
 * dialog opens with the year's glance lifting into its card (`liftIntoCard`)
 * once its code is in (a hover or focus loads it).
 */
export default function ShareTrigger({
  card,
  children,
  className,
  label,
}: Readonly<{
  card: ShareCard;
  children: ReactNode;
  className: string;
  label: string;
}>) {
  const isOwner = useSyncExternalStore(
    subscribeNoop,
    () =>
      profileRole(card.username, readDisplayUsername(document.cookie)) ===
      'owner',
    getServerOwner,
  );
  const [open, setOpen] = useState(false);
  // Each opening starts fresh (format, theme, "Link copied")
  const [session, setSession] = useState(0);
  // The panel of the last press: the sheet in the phone layout, else the
  // dialog (read at each press, so a resized window gets the right one)
  const [phone, setPhone] = useState(false);
  const [dialogChunk, loadDialog] = useLoader<ShareChunk>(dialog);
  const [sheetChunk, loadSheet] = useLoader<ShareChunk>(sheet);
  const chunk = phone ? sheetChunk : dialogChunk;
  const preload = () => (matchesNow(PHONE) ? sheet : dialog).preload();
  const openShare = (event: MouseEvent<HTMLButtonElement>) => {
    const onPhone = matchesNow(PHONE);
    setPhone(onPhone);
    // a failed chunk is tried again on the next tap
    if (onPhone) {
      loadSheet();
      sheet
        .load()
        .then(({ prefetchStory }) => prefetchStory(card))
        .catch(() => undefined);
    } else {
      loadDialog();
    }
    const show = () => {
      setSession((value) => value + 1);
      setOpen(true);
    };
    // The lift needs the dialog drawn inside it: only with its code in
    if (!onPhone && dialog.get()) {
      liftIntoCard(event.currentTarget, show);
    } else {
      show();
    }
  };
  const Panel = chunk?.Panel;
  if (!isOwner) {
    return null;
  }
  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-label={label}
        className={className}
        onClick={openShare}
        onFocus={preload}
        onPointerEnter={preload}
        type="button"
      >
        {children}
      </button>
      {session > 0 && Panel ? (
        <Panel card={card} key={session} onOpenChange={setOpen} open={open} />
      ) : null}
    </>
  );
}
