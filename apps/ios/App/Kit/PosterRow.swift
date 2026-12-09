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
    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model: AppModel?
    @State private var prefetch = RowPrefetch()

    var body: some View {
        let watched = model?.homeViewer.watchedIds ?? []
        EdgeRow(onTilesShow: tilesShow) {
            ForEach(items) { item in
                PosterTile(
                    id: item.id,
                    poster: item.poster,
                    title: item.title,
                    source: source,
                    color: item.color,
                    hasAired: item.hasAired,
                    isWatched: watched.contains(item.id)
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

    /// The addresses the tiles will draw.
    private var addresses: [URL?] {
        items.map { Picture.address($0.poster, slot: .poster, pose: pose, displayScale: displayScale) }
    }
}

/// One poster at the pose's width and radius (TOKENS.md, Poster tile).
/// Its row reads the watched set once and hands each tile its answer: a
/// tile reading it would copy the set and walk the store's placed series
/// per tile, and redraw on every change to it.
struct PosterTile: View {
    let id: Int
    let poster: String
    let title: String
    let source: String
    var color = ""
    var hasAired = true
    var isWatched = false

    @Environment(\.pose) private var pose
    @Environment(\.redactionReasons) private var redactionReasons
    /// The poster or its placeholder art is drawn (opaque), so the shadow
    /// shows; over the loading frame the live shadow fell on almost nothing.
    @State private var artDrawn = false

    var body: some View {
        let route = SeriesRoute(id: id, source: source, color: color, hasAired: hasAired)
        let size = CGSize(width: pose.posterWidth, height: pose.posterWidth * 3 / 2)
        // A missing poster draws its placeholder art at once, unless the
        // whole page is a redacted ghost.
        let showsShadow = artDrawn || (poster.isEmpty && !redactionReasons.contains(.placeholder))
        NavigationLink(value: route) {
            Picture(
                poster,
                .poster,
                radius: pose.posterRadius,
                title: title,
                onLoad: { _ in artDrawn = true },
                onFailure: { artDrawn = true }
            )
            .frame(width: pose.posterWidth)
            .overlay(alignment: .topLeading) {
                if isWatched {
                    WatchedBadge(compact: pose.posterWidth < 120)
                        .padding(Spacing.s8)
                }
            }
            // The web's soft tile shadow, not the deep one a few pages set.
            .tileShadow(size: size, radius: pose.posterRadius, shows: showsShadow)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(for: route.id, in: .rect(cornerRadius: pose.posterRadius))
        .accessibilityLabel(isWatched ? "\(title), Watched" : title)
    }
}
