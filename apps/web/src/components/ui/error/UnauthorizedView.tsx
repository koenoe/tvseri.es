import { SIGN_IN_SCENE } from '@tvseri.es/constants';
import type { ReactNode } from 'react';

import ButtonLink from '@/components/ui/button/ButtonLink';
import { statsGlyph } from '@/components/ui/icon/glyphs';
import statsPath from '@/lib/routing/statsPath';

import ErrorState from './ErrorState';
import HomeButton from './HomeButton';
import LoginButton from './LoginButton';
import type { ErrorStill, PendingStill } from './stills';

type Props = Readonly<{
  header?: ReactNode;
  /** One of the rotating sign-in scenes, or its ground until one is picked. */
  still: ErrorStill | PendingStill;
}> &
  (
    | Readonly<{
        /** What signing in opens on this page (`signInNeededFor`). */
        body: string;
        title: string;
        variant: 'page';
      }>
    | Readonly<{
        /** The profile's owner (from the URL). */
        username: string;
        variant: 'profile';
        /**
         * The newest year their public Stats page has something to show:
         * the link goes there. `null`: they have nothing to show yet, so no
         * link and the copy says so. `'unknown'`: no such user, or the check
         * failed: nothing is claimed about them. `undefined` while
         * it is being checked: the sentence and button hold their
         * space, hidden.
         */
        statsYear: number | null | 'unknown' | undefined;
      }>
  );

const MEMBERS = 'Profiles are for members, and joining is free.';

/** The 401's body on a profile: the stats sentence only for what is known */
function ProfileBody({
  statsYear,
  username,
}: Readonly<{
  statsYear: number | null | 'unknown' | undefined;
  username: string;
}>) {
  if (statsYear === 'unknown') {
    return MEMBERS;
  }
  if (statsYear === null) {
    return `${MEMBERS} @${username} has no public stats yet.`;
  }
  const stats = `@${username}’s stats are public, so you can look at those now.`;
  return (
    <>
      {MEMBERS}{' '}
      {statsYear === undefined ? (
        <span aria-hidden className="invisible">
          {stats}
        </span>
      ) : (
        stats
      )}
    </>
  );
}

/**
 * The 401: Sign in comes straight back here. The words name the page; a
 * rotating sign-in scene paints the rest. On someone's profile
 * (signed out), the way out is their public stats page, when it has
 * something to show: no dead ends (a new user's stats, an unknown handle).
 *
 * @example
 * <UnauthorizedView variant="page" title="…" body="…" still={still} />
 * <UnauthorizedView variant="profile" username="maria" statsYear={2026} still={still} />
 */
export default function UnauthorizedView(props: Props) {
  if (props.variant === 'profile') {
    const { header, statsYear, still, username } = props;
    const checking = statsYear === undefined;
    const hiddenWhileChecking = checking || undefined;
    const statsLink =
      typeof statsYear === 'number' || checking ? (
        <ButtonLink
          aria-hidden={hiddenWhileChecking}
          className={checking ? 'invisible' : undefined}
          href={statsPath(username, statsYear ?? new Date().getUTCFullYear())}
          icon={statsGlyph}
          tabIndex={checking ? -1 : undefined}
          variant="glass"
        >
          {`See @${username}’s stats`}
        </ButtonLink>
      ) : null;
    const actions = (
      <>
        <LoginButton />
        {statsLink}
      </>
    );
    const title = `Sign in to see @${username}’s profile.`;
    return (
      <ErrorState
        actions={actions}
        body={<ProfileBody statsYear={statsYear} username={username} />}
        code={SIGN_IN_SCENE.code}
        header={header}
        kicker={SIGN_IN_SCENE.kicker}
        reserveCredit
        still={still}
        title={title}
      />
    );
  }

  const actions = (
    <>
      <LoginButton />
      <HomeButton>Not now</HomeButton>
    </>
  );
  return (
    <ErrorState
      actions={actions}
      body={props.body}
      code={SIGN_IN_SCENE.code}
      header={props.header}
      kicker={SIGN_IN_SCENE.kicker}
      reserveCredit
      still={props.still}
      title={props.title}
    />
  );
}
