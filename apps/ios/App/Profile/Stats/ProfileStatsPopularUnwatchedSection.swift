import Artwork
import Core
import SwiftUI

/// Web `PopularUnwatched` (`popular/PopularUnwatched.tsx`): `3-col` (`< md`) /
/// `5-col` (`>= md`) poster grid with live `32×32` watchlist circle buttons:
/// the viewer's own watchlist through the shared press (`AppModel.press`), a
/// ghost until the library is known; signed out, a press asks to sign in.
struct ProfileStatsPopularUnwatchedSection: View {
    let items: [ProfileStats.PopularUnwatched]

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let colCount = kitWide ? 5 : 3
        let gap: CGFloat = kitWide ? Spacing.s16 : Spacing.s12
        let columns = Array(repeating: GridItem(.flexible(), spacing: gap, alignment: .top), count: colCount)

        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(title: "Popular unwatched")

            LazyVGrid(columns: columns, spacing: gap) {
                ForEach(items) { item in
                    let isKnown = model.listState(.watchlist, seriesID: item.seriesId).isOn != nil
                    let route = SeriesRoute(id: item.seriesId, source: "profile-stats-unwatched", color: item.backdropColor)

                    VStack(alignment: .leading, spacing: 10) {
                        ZStack(alignment: .topTrailing) {
                            NavigationLink(value: route) {
                                Picture(item.poster, .poster, radius: 10, title: item.title)
                                    .aspectRatio(2 / 3, contentMode: .fit)
                                    .posterRim(cornerRadius: 10)
                            }
                            .buttonStyle(TileButton())
                            .seriesZoomSource(route)
                            // The poster draws no words of its own.
                            .accessibilityLabel(item.title)

                            WatchlistCircle(seriesID: item.seriesId, title: item.title)
                                .disabled(model.isSigningIn)
                                .placeholderState(!isKnown)
                                .padding(Spacing.s8)
                        }

                        VStack(alignment: .leading, spacing: 2) {
                            Text(item.title)
                                .kitFont(kitWide ? .tileTitle : .meta, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)

                            if let meta = item.meta, !meta.isEmpty {
                                Text(meta)
                                    .kitFont(kitWide ? .meta : .caption)
                                    .foregroundStyle(.white.opacity(0.6))
                                    .lineLimit(1)
                            }
                        }
                    }
                }
            }
        }
    }
}
