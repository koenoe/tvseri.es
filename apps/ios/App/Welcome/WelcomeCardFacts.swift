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

    private var metaTop: CGFloat {
        WelcomeCardLayout.metaTop(compact: compact)
    }

    private let blockTop = WelcomeCardLayout.blockTop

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
            HeroMetaRow(facts: facts, rating: series.contentRating, provider: provider)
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
                Ghost(shape: RoundedRectangle(cornerRadius: 6))
                    .frame(width: 24, height: 24)
            }
            .padding(.top, metaTop)

            VStack(alignment: .leading, spacing: Spacing.s6) {
                GhostLine(.synopsis, width: .fraction(0.96))
                GhostLine(.synopsis, width: .fraction(0.88))
                GhostLine(.synopsis, width: .fraction(0.62))
            }
            .padding(.top, blockTop)

            if isOut {
                Ghost(shape: RoundedRectangle(cornerRadius: 6))
                    .frame(width: 84, height: 22)
                    .padding(.top, blockTop)
            }
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
