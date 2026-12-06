import Artwork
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
    }

    let items: [Item]
    /// Tells this row's tiles apart from another row's of the same series.
    let source: String

    @Environment(\.displayScale) private var displayScale
    @State private var prefetcher = ArtworkPrefetcher()

    var body: some View {
        EdgeRow {
            ForEach(items) { item in
                PosterTile(id: item.id, poster: item.poster, title: item.title, source: source, color: item.color)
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
struct PosterTile: View {
    let id: Int
    let poster: String
    let title: String
    let source: String
    var color = ""

    @Environment(\.pose) private var pose

    var body: some View {
        let route = SeriesRoute(id: id, source: source, color: color)
        NavigationLink(value: route) {
            Picture(poster, .poster, radius: pose.posterRadius, title: title)
                .frame(width: pose.posterWidth)
                .shadow(color: .black.opacity(0.7), radius: 12, y: 10)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(in: .rect(cornerRadius: pose.posterRadius))
        .accessibilityLabel(title)
    }
}
