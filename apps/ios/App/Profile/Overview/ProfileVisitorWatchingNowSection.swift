import Core
import SwiftUI

/// Web `WatchingNow` (`visitor/VisitorHero.tsx` + `UpNextCard.tsx`):
/// heading `"Watching now"` with shared `360 / 420 pt` hero card, `NewToYouTag(.hero)`
/// top-left, `WatchlistAdd` top-right, 3 facts, and frosted `UpNextBar`.
struct ProfileVisitorWatchingNowSection: View {
    let watchingNow: ProfileOverview.WatchingNow?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(
                title: "Watching now",
                dotColor: .cyan,
                dotHollow: watchingNow == nil
            )

            if let watchingNow {
                heroCard(watchingNow)
            } else {
                ProfileEmptyState(
                    glyph: .play16,
                    title: "Nothing in progress",
                    subtitle: "Nothing in progress on their side right now."
                )
            }
        }
    }

    private func heroCard(_ item: ProfileOverview.WatchingNow) -> some View {
        ProfileHeroCard(
            route: SeriesRoute(
                id: item.seriesId,
                source: "profile-visitor-watching",
                color: item.backdropColor,
                backdrop: item.backdrop
            ),
            art: CardArt(backdrop: item.backdrop, poster: item.poster, color: item.backdropColor),
            title: item.title,
            logo: item.logo,
            facts: item.facts,
            wrapsFacts: true,
            code: item.code,
            episodeTitle: item.episodeTitle
        ) { _ in
            if item.isNewToYou {
                NewToYouTag(variant: .hero)
            }
            Spacer(minLength: 0)
            WatchlistCircle(seriesID: item.seriesId, title: item.title, fallback: item.onWatchlist)
        }
    }
}
