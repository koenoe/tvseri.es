import Core
import SwiftUI

/// The series page's facts under its logo, in `SeriesHero`'s order and
/// components: `HeroMetaRow` (year, seasons, shortened genres, age rating
/// and service badge on one line, no genre links), the synopsis excerpt,
/// then `IMDbRating` under it. Before the series lands, their ghosts.
struct WelcomeCardFacts: View {
    let series: Series?
    let provider: Series.Provider?
    /// Whether the series is out (no premiere ahead): only then can it have
    /// an IMDb rating, so only then is the rating's ghost drawn.
    let isOut: Bool
    let compact: Bool

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    @Environment(\.measuringSheet) private var measuringSheet
    @Environment(\.dynamicTypeSize) private var typeSize

    private var metaTop: CGFloat {
        WelcomeCardLayout.metaTop(compact: compact)
    }

    private let blockTop = WelcomeCardLayout.blockTop

    /// A rating with votes: the box a series' rating takes.
    private static let ghostRating = Series.IMDb(rating: Series.IMDb.Rating(value: "0.0", votes: "0K"), url: nil)

    var body: some View {
        if let series {
            loaded(series)
        } else {
            ghost
        }
    }

    @ViewBuilder
    private func loaded(_ series: Series) -> some View {
        let facts = series.meta.prefix(3).map { fact in
            HeroFact(kind: fact.kind, icon: fact.icon, text: fact.text)
        }
        if !facts.isEmpty || series.contentRating != nil || provider != nil {
            Group {
                // In a single line the badges are taller than every fact.
                // Only a wrapping row needs to try the alternative genre lists.
                if measuringSheet, !typeSize.isAccessibilitySize, series.contentRating != nil || provider != nil {
                    Color.clear.frame(height: RatingAndProvider.size)
                } else {
                    HeroMetaRow(facts: facts, rating: series.contentRating, provider: provider)
                }
            }
            .padding(.top, metaTop)
        }
        let synopsis = Welcome.excerpt(series.description)
        if !synopsis.isEmpty {
            Text(verbatim: synopsis)
                .kitFont(.synopsis)
                .foregroundStyle(.white.opacity(horizontalSizeClass == .regular ? 0.8 : 0.85))
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, blockTop)
        }
        if let imdb = series.imdb, imdb.rating != nil {
            IMDbRating(imdb: Series.IMDb(rating: imdb.rating, url: nil))
                .padding(.top, blockTop)
        }
    }

    private var ghost: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: Spacing.s12) {
                GhostLine(.meta, width: .points(44))
                GhostLine(.meta, width: .points(72))
                GhostLine(.meta, width: .points(116))
                Spacer(minLength: 0)
                // The age rating's and the service's 30 pt box.
                Ghost(shape: RoundedRectangle(cornerRadius: 6))
                    .frame(width: RatingAndProvider.size, height: RatingAndProvider.size)
            }
            .padding(.top, metaTop)

            // Each line is the text's own line box, so three stack as three
            // lines of the synopsis do: no gap between them.
            VStack(alignment: .leading, spacing: 0) {
                GhostLine(.synopsis, width: .fraction(0.96))
                GhostLine(.synopsis, width: .fraction(0.88))
                GhostLine(.synopsis, width: .fraction(0.62))
            }
            .padding(.top, blockTop)

            if isOut {
                // The rating's own box, so the card keeps its height when
                // the series lands (16 Dec: 22 here against its 40).
                IMDbRating(imdb: Self.ghostRating)
                    .hidden()
                    .overlay(alignment: .leading) {
                        Ghost(shape: RoundedRectangle(cornerRadius: 6))
                            .frame(width: 84, height: 22)
                    }
                    .padding(.top, blockTop)
            }
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
