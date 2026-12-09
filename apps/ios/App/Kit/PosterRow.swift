import Artwork
import Core
import SwiftUI

/// A row of posters (Home's Top Picks and Hidden gems, a series'
/// Recommendations): edge to edge with the next one peeking, a poster
/// pushing its series and zooming out of it.
struct PosterRow: View {
    struct Item: Identifiable {
        let id: Int
        let poster: String
        let title: String
        /// The series' colour, the ground its page zooms in on ('' for none).
        var color = ""
        var hasAired = true
    }

    let items: [Item]
    /// Tells this row's tiles apart from another row's of the same series.
    let source: String

    @Environment(\.displayScale) private var displayScale
    @State private var prefetch = RowPrefetch()

    var body: some View {
        EdgeRow(onTilesShow: tilesShow) {
            ForEach(items) { item in
                PosterTile(
                    id: item.id,
                    poster: item.poster,
                    title: item.title,
                    source: source,
                    color: item.color,
                    hasAired: item.hasAired
                )
            }
        }
        .onScrollVisibilityChange(threshold: 0.01) { shows in
            prefetch.rowShows(shows, addresses: addresses, displayScale: displayScale)
        }
        .onDisappear { prefetch.stop() }
    }

    private func tilesShow(_ ids: [Int]) {
        let indices = ids.compactMap { id in items.firstIndex { $0.id == id } }
        prefetch.tilesShow(indices, addresses: addresses, displayScale: displayScale)
    }

    /// The addresses the tiles will draw, at the poster slot's size.
    private var addresses: [URL?] {
        items.map { Picture.address($0.poster, slot: .poster, displayScale: displayScale) }
    }
}

/// One poster at the pose's width and radius (TOKENS.md, Poster tile).
struct PosterTile: View {
    let id: Int
    let poster: String
    let title: String
    let source: String
    var color = ""
    var hasAired = true

    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model: AppModel?

    var body: some View {
        let route = SeriesRoute(id: id, source: source, color: color, hasAired: hasAired)
        let isWatched = model?.homeViewer.watchedIds.contains(id) == true
        NavigationLink(value: route) {
            Picture(poster, .poster, radius: pose.posterRadius, title: title)
                .frame(width: pose.posterWidth)
                .overlay(alignment: .topLeading) {
                    if isWatched {
                        WatchedBadge(compact: pose.posterWidth < 120)
                            .padding(Spacing.s8)
                    }
                }
                // The web's soft tile shadow (`tile.css`: 0 10 15 −3 and
                // 0 4 6 −4, black/10), not the deep one a few pages set.
                .shadow(color: .black.opacity(0.1), radius: 7.5, y: 10)
                .shadow(color: .black.opacity(0.1), radius: 3, y: 4)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(for: route.id, in: .rect(cornerRadius: pose.posterRadius))
        .accessibilityLabel(isWatched ? "\(title), Watched" : title)
    }
}
