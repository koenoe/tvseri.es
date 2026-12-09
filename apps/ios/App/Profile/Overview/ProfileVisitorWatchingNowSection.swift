import Artwork
import AuthenticationServices
import Core
import SwiftUI

/// Web `WatchingNow` (`visitor/VisitorHero.tsx` + `UpNextCard.tsx`):
/// heading `"Watching now"` with shared `360 / 420 pt` hero card, `NewToYouTag(.hero)`
/// top-left, `WatchlistAdd` top-right, 3 facts, and frosted `UpNextBar`.
struct ProfileVisitorWatchingNowSection: View {
    @Bindable var session: ProfileSession
    let watchingNow: ProfileOverview.WatchingNow?
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    private static let visitorGlassSpace = "tvseries.profile.visitorGlass"

    var body: some View {
        let heroHeight: CGFloat = kitWide ? 420 : 360

        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(
                title: "Watching now",
                dotColor: .cyan,
                dotHollow: watchingNow == nil
            )

            if let watchingNow {
                heroCard(watchingNow, height: heroHeight)
            } else {
                ProfileEmptyState(
                    glyph: .play16,
                    title: "Nothing in progress",
                    subtitle: "Nothing in progress on their side right now.",
                    minHeight: heroHeight
                )
            }
        }
    }

    private func heroCard(_ item: ProfileOverview.WatchingNow, height: CGFloat) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        let watchlist = model.listState(.watchlist, seriesID: item.seriesId, fallback: item.onWatchlist)
        let onWatchlist = watchlist.isOn ?? item.onWatchlist
        let route = SeriesRoute(
            id: item.seriesId,
            source: "profile-visitor-watching",
            color: item.backdropColor,
            backdrop: item.backdrop
        )

        let art = CardArt(backdrop: item.backdrop, poster: item.poster, color: item.backdropColor)

        return GeometryReader { cardProxy in
            let cardSize = cardProxy.size

            ZStack(alignment: .top) {
                NavigationLink(value: route) {
                    ZStack(alignment: .bottomLeading) {
                        CardBackdrop(art: art, size: cardSize)

                        VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : Spacing.s12) {
                            TitleArt(
                                logo: item.logo,
                                title: item.title,
                                variant: .hero,
                                box: CGSize(width: kitWide ? 280 : 220, height: kitWide ? 90 : 67),
                                lines: kitWide ? 3 : 2
                            )

                            if !item.facts.isEmpty {
                                FlowLayout(spacing: kitWide ? Spacing.s16 : Spacing.s12, lineSpacing: Spacing.s4) {
                                    ForEach(Array(item.facts.prefix(3).enumerated()), id: \.offset) { index, fact in
                                        MetaItem(text: fact, glyph: glyphForFact(fact, index: index))
                                    }
                                }
                            }

                            episodeBar(item, art: art, cardSize: cardSize)
                        }
                        .padding(kitWide ? Spacing.s32 + Spacing.s4 : Spacing.s16)
                    }
                    .coordinateSpace(.named(Self.visitorGlassSpace))
                    .frame(width: cardSize.width, height: cardSize.height)
                    .background(Color(.groundDeep))
                    .clipShape(shape)
                    .overlay {
                        shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
                    }
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(route)

                HStack(spacing: Spacing.s8) {
                    if item.isNewToYou {
                        NewToYouTag(variant: .hero)
                    }
                    Spacer(minLength: 0)
                    CircleActionButton(
                        glyph: .plus16,
                        activeGlyph: .check16,
                        isActive: onWatchlist,
                        size: 32,
                        isDisabled: watchlist.isBusy,
                        accessibilityLabel: onWatchlist
                            ? "Remove \(item.title) from watchlist"
                            : "Add \(item.title) to watchlist"
                    ) {
                        model.press(
                            .watchlist,
                            seriesID: item.seriesId,
                            region: session.region,
                            fallback: item.onWatchlist,
                            toast: toast,
                            signIn: webAuthenticationSession
                        )
                    }
                }
                .padding(kitWide ? Spacing.s16 : Spacing.s12)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: height)
        .background {
            if kitWide {
                shape
                    .fill(Color(.groundDeep))
                    .shadow(color: .black.opacity(0.16), radius: 14, y: 6)
                    .allowsHitTesting(false)
            }
        }
    }

    private func episodeBar(_ item: ProfileOverview.WatchingNow, art: CardArt, cardSize: CGSize) -> some View {
        let epTitle = item.episodeTitle.isEmpty ? item.title : item.episodeTitle
        return HStack(spacing: kitWide ? Spacing.s12 : 10) {
            BadgePill(text: item.code, variant: .code())
            Text(epTitle)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .lineLimit(1)
            Spacer(minLength: 0)
        }
        .padding(kitWide ? Spacing.s24 : 14)
        .background {
            WebBackdropGlass(
                shape: RoundedRectangle(cornerRadius: 12),
                tintOpacity: WebGlass.barTintOpacity,
                art: art,
                cardSize: cardSize,
                coordinateSpace: Self.visitorGlassSpace
            )
        }
    }

    private func glyphForFact(_ fact: String, index: Int) -> Glyph {
        let lower = fact.lowercased()
        if lower.contains("season") || lower.contains("miniseries") { return .season13 }
        if lower.contains("ended") || lower.contains("returning") || lower.contains("ongoing") { return .flag13 }
        if lower.contains("h") || lower.contains("m") { return .clock13 }
        return index == 0 ? .season13 : .tag13
    }

}
