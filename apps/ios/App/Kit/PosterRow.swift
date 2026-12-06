import Artwork
import SwiftUI

/// A row of posters that runs on under the side bar and scrolls by touch
/// (the web's ‹ › arrows are for mice). A poster pushes its series, zooming
/// out of it. Home's rows and a series' Recommendations share it.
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
        ScrollView(.horizontal) {
            LazyHStack(spacing: pose.gutter) {
                ForEach(items) { item in
                    poster(item)
                }
            }
            .scrollTargetLayout()
        }
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
        .scrollTargetBehavior(.viewAligned)
        .onAppear {
            let urls = items.compactMap { URL(string: $0.poster) }
            prefetcher.prefetch(urls, drawnAt: CGSize(width: width, height: width * 1.5), scale: displayScale)
        }
        .onDisappear { prefetcher.stop() }
    }

    /// The grid's poster widths: 140 closed, about 172 held tall, 188 open wide.
    private var width: CGFloat {
        switch pose {
        case .closed: 140
        case .tall: 172
        case .wide: 188
        }
    }

    private func poster(_ item: Item) -> some View {
        let route = SeriesRoute(id: item.id, source: source)
        return NavigationLink(value: route) {
            Picture(item.poster, .poster)
                .frame(width: width)
                .shadow(color: .black.opacity(0.7), radius: 12, y: 10)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(in: .rect(cornerRadius: 10))
        .accessibilityLabel(item.title)
    }
}
