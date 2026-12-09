import Artwork
import Core
import SwiftUI

/// Web `PopularUnwatched` (`popular/PopularUnwatched.tsx`): `3-col` (`< md`) /
/// `5-col` (`>= md`) poster grid with live `32×32` watchlist circle buttons.
struct ProfileStatsPopularUnwatchedSection: View {
    @Bindable var session: ProfileSession
    let items: [ProfileStats.PopularUnwatched]
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @State private var watchlistIDs: Set<Int> = []
    @State private var busyIDs: Set<Int> = []

    var body: some View {
        let colCount = kitWide ? 5 : 3
        let gap: CGFloat = kitWide ? Spacing.s16 : Spacing.s12
        let columns = Array(repeating: GridItem(.flexible(), spacing: gap, alignment: .top), count: colCount)

        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(title: "Popular unwatched")

            LazyVGrid(columns: columns, spacing: gap) {
                ForEach(items) { item in
                    let onWatchlist = watchlistIDs.contains(item.seriesId)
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
                                darkGlassFill: true,
                                isDisabled: busyIDs.contains(item.seriesId),
                                accessibilityLabel: onWatchlist
                                    ? "Remove \(item.title) from watchlist"
                                    : "Add \(item.title) to watchlist"
                            ) {
                                toggleWatchlist(item, currentlyOn: onWatchlist)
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

    private func toggleWatchlist(_ item: ProfileStats.PopularUnwatched, currentlyOn: Bool) {
        guard !busyIDs.contains(item.seriesId) else { return }
        _ = busyIDs.insert(item.seriesId)
        if currentlyOn {
            _ = watchlistIDs.remove(item.seriesId)
        } else {
            _ = watchlistIDs.insert(item.seriesId)
        }
        Task {
            defer { _ = busyIDs.remove(item.seriesId) }
            do {
                _ = try await model.applyMutation(
                    item.seriesId,
                    region: session.region,
                    command: .setInList(list: .watchlist, value: !currentlyOn)
                )
            } catch {
                if currentlyOn {
                    _ = watchlistIDs.insert(item.seriesId)
                } else {
                    _ = watchlistIDs.remove(item.seriesId)
                }
                toast.show("Couldn’t update watchlist.", isError: true)
            }
        }
    }
}
