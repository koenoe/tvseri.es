import Core
import SwiftUI

/// Recommendations (the web's `Recommendations`; Show · lower page): the
/// section header on the page margin, then the shared poster row 24 under
/// it, edge to edge under the vertical bar (140 closed, 188 open wide, the
/// pose's gutter apart).
struct RecommendationsRow: View {
    let recommendations: [Series.Recommendation]

    var body: some View {
        if !recommendations.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.headGap) {
                SectionHeader(title: .seriesRecommendations)
                    .padding(.horizontal, Spacing.page)
                PosterRow(
                    items: recommendations.map {
                        PosterRow.Item(id: $0.id, poster: $0.poster, title: $0.title, color: $0.color)
                    },
                    source: "recommendation"
                )
            }
        }
    }
}
