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
    }

    let items: [Item]
    /// Tells this row's tiles apart from another row's of the same series.
    let source: String

    @Environment(\.pose) private var pose
    @Environment(\.displayScale) private var displayScale
    @State private var prefetcher = ArtworkPrefetcher()

    var body: some View {
        EdgeRow {
            ForEach(items) { item in
                PosterTile(id: item.id, poster: item.poster, title: item.title, source: source)
            }
        }
        .onAppear {
            let width = pose.posterWidth
            let urls = items.compactMap { URL(string: $0.poster) }
            prefetcher.prefetch(urls, drawnAt: CGSize(width: width, height: width * 1.5), scale: displayScale)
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

    @Environment(\.pose) private var pose

    var body: some View {
        let route = SeriesRoute(id: id, source: source)
        NavigationLink(value: route) {
            Picture(poster, .poster, radius: pose.posterRadius)
                .frame(width: pose.posterWidth)
                .shadow(color: .black.opacity(0.7), radius: 12, y: 10)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(in: .rect(cornerRadius: pose.posterRadius))
        .accessibilityLabel(title)
    }
}
