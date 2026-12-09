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
    @Environment(AppModel.self) private var model: AppModel?
    @State private var prefetcher = ArtworkPrefetcher()

    var body: some View {
        let watched = model?.homeViewer.watchedIds ?? []
        EdgeRow {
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
        .onAppear {
            // The addresses the tiles will draw, at the poster slot's size.
            let urls = items.compactMap { Picture.address($0.poster, slot: .poster, displayScale: displayScale) }
            prefetcher.prefetch(urls, slot: .poster, displayScale: displayScale)
        }
        .onDisappear { prefetcher.stop() }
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

    var body: some View {
        let route = SeriesRoute(id: id, source: source, color: color, hasAired: hasAired)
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
