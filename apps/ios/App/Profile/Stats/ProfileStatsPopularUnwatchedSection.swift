import Artwork
import AuthenticationServices
import Core
import SwiftUI

/// Web `PopularUnwatched` (`popular/PopularUnwatched.tsx`): `3-col` (`< md`) /
/// `5-col` (`>= md`) poster grid with live `32×32` watchlist circle buttons:
/// the viewer's own watchlist (`HomeViewer`, as `WatchlistCapsule` reads it),
/// toggled the same way; signed out, a press asks to sign in.
struct ProfileStatsPopularUnwatchedSection: View {
    let items: [ProfileStats.PopularUnwatched]
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        let colCount = kitWide ? 5 : 3
        let gap: CGFloat = kitWide ? Spacing.s16 : Spacing.s12
        let columns = Array(repeating: GridItem(.flexible(), spacing: gap, alignment: .top), count: colCount)
        let signedIn = model.phase == .signedIn
        let viewer = model.homeViewer

        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(title: "Popular unwatched")

            LazyVGrid(columns: columns, spacing: gap) {
                ForEach(items) { item in
                    let onWatchlist = signedIn && viewer.watchlistIds.contains(item.seriesId)
                    let route = SeriesRoute(id: item.seriesId, source: "profile-stats-unwatched", color: item.backdropColor)

                    VStack(alignment: .leading, spacing: 10) {
                        ZStack(alignment: .topTrailing) {
                            NavigationLink(value: route) {
                                Picture(item.poster, .poster, radius: 10, title: item.title)
                                    .aspectRatio(2 / 3, contentMode: .fit)
                                    .overlay {
                                        RoundedRectangle(cornerRadius: 10)
                                            .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                                    }
                            }
                            .buttonStyle(TileButton())
                            .seriesZoomSource(route)

                            CircleActionButton(
                                glyph: .plus16,
                                activeGlyph: .check16,
                                isActive: onWatchlist,
                                size: 32,
                                isDisabled: model.isSigningIn || (signedIn && viewer.togglingWatchlist.contains(item.seriesId)),
                                accessibilityLabel: onWatchlist
                                    ? "Remove \(item.title) from watchlist"
                                    : "Add \(item.title) to watchlist"
                            ) {
                                toggleWatchlist(item.seriesId, currentlyOn: onWatchlist)
                            }
                            .padding(Spacing.s8)
                        }

                        VStack(alignment: .leading, spacing: 2) {
                            Text(item.title)
                                .kitFont(kitWide ? .tileTitle : .meta, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)

                            if !item.year.isEmpty {
                                Text(item.year)
                                    .kitFont(kitWide ? .meta : .caption)
                                    .monospacedDigit()
                                    .foregroundStyle(.white.opacity(0.6))
                            }
                        }
                    }
                }
            }
        }
    }

    private func toggleWatchlist(_ seriesID: Int, currentlyOn: Bool) {
        guard model.phase == .signedIn else {
            Task { await model.signIn(with: webAuthenticationSession) }
            return
        }
        let viewer = model.homeViewer
        let plan = SeriesAction.toggleWatchlist(
            currentlyOn: currentlyOn,
            started: viewer.inProgressIds.contains(seriesID) || viewer.watchedIds.contains(seriesID),
            allWatched: viewer.watchedIds.contains(seriesID),
            quiet: true
        ).plan()
        switch plan {
        case .blocked(let message):
            toast.show(message)
        case .run:
            viewer.toggleWatchlist(seriesID: seriesID, model: model) {
                toast.show(MarkingCopy.errorMessage, isError: true)
            }
        }
    }
}
