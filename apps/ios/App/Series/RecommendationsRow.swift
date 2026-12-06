import Artwork
import Core
import SwiftUI

/// Recommendations: a row of posters that runs on under the side bar and
/// scrolls by touch (the web's ‹ › arrows are for mice). A poster pushes its
/// series, zooming out of it.
struct RecommendationsRow: View {
    let recommendations: [Series.Recommendation]

    @Environment(\.pose) private var pose
    @Environment(\.displayScale) private var displayScale
    @State private var prefetcher = ArtworkPrefetcher()

    var body: some View {
        if !recommendations.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                SectionHeader(title: .seriesRecommendations)
                ScrollView(.horizontal) {
                    LazyHStack(spacing: pose.gutter) {
                        ForEach(recommendations) { recommendation in
                            poster(recommendation)
                        }
                    }
                    .scrollTargetLayout()
                }
                .scrollIndicators(.hidden)
                .scrollClipDisabled()
                .scrollTargetBehavior(.viewAligned)
            }
            .onAppear {
                let urls = recommendations.compactMap { URL(string: $0.poster) }
                prefetcher.prefetch(urls, drawnAt: CGSize(width: width, height: width * 1.5), scale: displayScale)
            }
            .onDisappear { prefetcher.stop() }
        }
    }

    /// The grid's poster widths: 140 closed, about 172 held tall, 188 open wide.
    private var width: CGFloat {
        switch pose {
        case .closed: 140
        case .tall: 172
        case .wide: 188
        }
    }

    private func poster(_ recommendation: Series.Recommendation) -> some View {
        let route = SeriesRoute(id: recommendation.id, source: "recommendation")
        return NavigationLink(value: route) {
            Picture(recommendation.poster, .poster)
                .frame(width: width)
                .shadow(color: .black.opacity(0.7), radius: 12, y: 10)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityLabel(recommendation.title)
    }
}
