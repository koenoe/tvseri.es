import 'server-only';

import {
  type AppProfileCalendar,
  type Calendar,
  type ReturnConfidence,
  seasonCode,
} from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';
import type { ViewerContext } from '@/auth/viewerContext';
import { ticketText } from '@/components/ticket/ticketText';
import { apiFetch } from '@/lib/api/client';
import { formatMonthYear } from '@/lib/format/date';
import { MONTH_NAMES } from '@/lib/format/months';
import { estimateLine } from '@/lib/format/returnEstimate';
import { ticketDate } from '@/lib/home/premiereFormat';
import { buildCalendar } from '@/lib/profile/calendarModel';

import { requireAppProfile } from './profileUser';

function mapNoDateItem(
  item: Calendar['noDateYet']['renewed'][number],
): AppProfileCalendar['noDateYet']['renewed'][number] {
  const code = seasonCode(item.nextSeason);
  const est = item.estimate
    ? estimateLine(item.nextSeason, item.estimate)
    : null;
  const fallbackWords = item.resumes
    ? `Rest of ${code} to come`
    : item.listedEpisodes
      ? `${code} · ${plural(item.listedEpisodes, 'episode')} listed`
      : `Renewed for ${code}`;
  return {
    confidence:
      (item.estimate?.confidence as ReturnConfidence | undefined) ?? null,
    estimateCode: est?.code ?? code,
    estimateWords: est?.words ?? fallbackWords,
    lastAiredText: item.lastAired
      ? `Last aired ${formatMonthYear(item.lastAired)}`
      : null,
    poster: item.posterImage,
    seriesId: item.seriesId,
    slug: item.slug,
    title: item.title,
  };
}

/** `GET /api/app/u/[username]/calendar` */
export async function answerProfileCalendar(
  viewer: ViewerContext,
  username: string,
  fallbackRegion: string,
): Promise<AppProfileCalendar> {
  const resolved = await requireAppProfile(viewer, username);
  const { isOwner, user } = resolved;
  const region =
    (isOwner ? (await viewer.user())?.country : null) || fallbackRegion;

  const raw = isOwner
    ? await apiFetch<Calendar>('/me/calendar', {
        accessToken: viewer.accessToken,
        query: { region },
      })
    : await apiFetch<Calendar>('/user/:id/calendar', {
        accessToken: viewer.accessToken,
        params: { id: user.id },
        query: { region },
      });

  const shows = isOwner
    ? raw.shows
    : raw.shows.map((s) => ({ ...s, onWatchlist: false }));
  const showById = new Map(shows.map((s) => [s.seriesId, s]));
  const model = buildCalendar({ ...raw, shows });

  const heldMonths = new Set<string>();
  for (const day of raw.days) {
    if (day.tickets.some((t) => t.held)) {
      heldMonths.add(day.date.slice(0, 7));
    }
  }

  return {
    days: raw.days.map((day) => {
      const m = model.days.get(day.date);
      return {
        allHeld: day.tickets.length > 0 && day.tickets.every((t) => t.held),
        date: day.date,
        daysToGo: day.daysToGo,
        episodeCount: m?.episodes ?? 0,
        hasFinale: day.tickets.some(
          (t) => !t.held && t.kind === 'season-finale',
        ),
        hasPremiere: day.tickets.some(
          (t) => !t.held && t.kind === 'season-premiere',
        ),
        summary: day.summary,
        tickets: day.tickets.map((ticket) => {
          const show = showById.get(ticket.seriesId);
          const tt = ticketText(
            {
              allOut: ticket.allOut,
              date: day.date,
              daysToGo: day.daysToGo,
              episode: ticket.episodes[0]?.episode ?? 1,
              finishedAt: show?.finishedAt,
              kind: ticket.kind,
              onWatchlist: show?.onWatchlist ?? false,
              posterImage: show?.posterImage ?? '',
              provider: show?.provider ?? null,
              release: ticket.release,
              season: ticket.season,
              seriesId: ticket.seriesId,
              slug: show?.slug ?? '',
              title: show?.title ?? '',
              waiting: show?.waiting,
            },
            { episodes: ticket.episodes.length },
          );
          return {
            code: tt.badge,
            dateText: ticketDate(day.date),
            episode: ticket.episodes[0]?.episode ?? 1,
            episodesCount: ticket.episodes.length,
            held: ticket.held,
            kind: tt.kind,
            label: tt.label ?? '',
            note: tt.note,
            onWatchlist: show?.onWatchlist ?? false,
            release: ticket.release === 'weekly' ? 'weekly' : 'full-season',
            season: ticket.season,
            seriesId: ticket.seriesId,
          };
        }),
      };
    }),
    from: raw.from,
    isOwner,
    months: raw.months.map((m) => {
      const [yStr, mStr] = m.month.split('-');
      const year = Number(yStr);
      const monthIndex = Math.max(0, Math.min(11, Number(mStr) - 1));
      return {
        hasHeld: heldMonths.has(m.month),
        key: m.month,
        label: MONTH_NAMES[monthIndex] ?? m.month,
        shows: m.shows,
        summary: m.summary,
        year,
      };
    }),
    noDateYet: {
      listed: raw.noDateYet.listed.map(mapNoDateItem),
      renewed: raw.noDateYet.renewed.map(mapNoDateItem),
      total: raw.noDateYet.listed.length + raw.noDateYet.renewed.length,
    },
    shows: shows.map((s) => ({
      backdropColor: '',
      movedFrom: s.waiting?.movedFrom ?? null,
      onWatchlist: s.onWatchlist,
      poster: s.posterImage,
      provider: s.provider
        ? { logo: s.provider.logoImage, name: s.provider.name }
        : null,
      seriesId: s.seriesId,
      slug: s.slug,
      title: s.title,
    })),
    summary: raw.summary,
    to: raw.to,
    today: raw.today,
    username: user.username,
  };
}
