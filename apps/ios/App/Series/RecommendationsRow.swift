import Core
import SwiftUI

/// Recommendations: the shared poster row under its header.
struct RecommendationsRow: View {
    let recommendations: [Series.Recommendation]

    var body: some View {
        if !recommendations.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                SectionHeader(title: .seriesRecommendations)
                PosterRow(items: recommendations.map { PosterRow.Item(id: $0.id, poster: $0.poster, title: $0.title) }, source: "recommendation")
            }
        }
    }
}
